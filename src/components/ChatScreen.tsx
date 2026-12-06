"use client";

import { m } from "motion/react";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { ConsentDialog } from "@/components/ConsentDialog";
import { IllustrationPanel } from "@/components/IllustrationPanel";
import { PulseStar } from "@/components/motion/DrumStar";
import { TransitionLink, usePageTransition } from "@/components/motion/PageTransition";
import { VideoToggle } from "@/components/VideoToggle";
import { MAX_USER_MESSAGE_CHARS, type Character } from "@/lib/characters";
import { errorMessage, type ChatErrorCode } from "@/lib/chatProtocol";
import { checkHealth, onApiNotice, wakeServer } from "@/lib/client/apiStatus";
import { ClientChatError, streamChat } from "@/lib/client/chatClient";
import { acceptConsent, forgetConsent, hasConsentCookie } from "@/lib/client/consent";
import { preloadImage, requestShot } from "@/lib/client/directorClient";
import { createPacer } from "@/lib/client/pacer";
import { clearHistory, loadHistory, newId, saveHistory, type StoredMessage } from "@/lib/client/chatStorage";
import { requestPainting } from "@/lib/client/paintingClient";
import { requestVideo } from "@/lib/client/videoClient";
import { useVideoSetting } from "@/lib/client/videoSetting";
import { getImage } from "@/lib/media/catalog";
import { paintingUrl } from "@/lib/media/painting";
import { isSmallTalk } from "@/lib/media/smallTalk";
import type { ImageMedia, PaintingRef, VideoClip } from "@/lib/media/types";
import { imageSrcSet, imageUrl, PANEL_SIZES, PANEL_WIDTHS } from "@/lib/media/urls";
import { thumbnailUrl } from "@/lib/media/video";
import { rateLimitMessage, type RateFlow } from "@/lib/guardProtocol";
import { PAINTING_DEADLINE_MS, type SignedPaintingBrief } from "@/lib/paintingProtocol";
import { cleanModelText } from "@/lib/text";
import { HOME_PANELS } from "@/lib/ui/homeCopy";
import { VIDEO_DEADLINE_MS, type SignedVideoBrief } from "@/lib/videoProtocol";

interface UiMessage extends StoredMessage {
  /** streaming: đang chạy chữ; error: bị lỗi giữa chừng (không lưu vào lịch sử). */
  status?: "streaming" | "error";
}

/** Ảnh dùng được của một lượt đáp (bỏ mã không còn trong kho và ảnh đã hỏng link). */
function imageOf(m: UiMessage, broken: Set<string>): ImageMedia | null {
  if (m.role !== "model" || m.status === "error" || !m.media) return null;
  for (const ref of m.media) {
    const img = ref.kind === "image" ? getImage(ref.id) : undefined;
    if (img && !broken.has(img.id)) return img;
  }
  return null;
}

/** Đoạn video của một lượt đáp (Phase 4). Video lỗi vẫn trả về để vùng minh họa hiện phương án dự phòng. */
function videoOf(m: UiMessage): VideoClip | null {
  if (m.role !== "model" || m.status === "error" || !m.media) return null;
  return m.media.find((r): r is VideoClip => r.kind === "video") ?? null;
}

/** Tranh AI vẽ dự phòng của một lượt đáp (Phase 5; bỏ tranh hỏng tải hoặc không còn trên máy chủ). */
function paintingOf(m: UiMessage, broken: Set<string>): PaintingRef | null {
  if (m.role !== "model" || m.status === "error" || !m.media) return null;
  const p = m.media.find((r): r is PaintingRef => r.kind === "painting");
  return p && !broken.has(p.id) ? p : null;
}

/** Mã tranh AI ghi trong một lượt đáp (kể cả tranh đã mất). */
function paintingIdOf(m: StoredMessage): string | null {
  return m.media?.find((r): r is PaintingRef => r.kind === "painting")?.id ?? null;
}

/** Lời gọi chat lỗi kiểu này có thể do máy chủ đang khởi động lại hoặc chưa thức dậy: hỏi /api/health để biết. */
const MAYBE_SERVER_DOWN = new Set<string>(["SERVER_DOWN", "NETWORK", "TIMEOUT"]);

export function ChatScreen({ character }: { character: Character }) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatErrorCode | null>(null);
  const [input, setInput] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  // Minh họa: lượt đáp đang được hiện ảnh (null: ảnh của lượt gần nhất có ảnh), đạo diễn đang tìm, ảnh hỏng link.
  const [activeMediaMsgId, setActiveMediaMsgId] = useState<string | null>(null);
  const [seeking, setSeeking] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  // Video (Phase 4) và Tranh AI dự phòng (Phase 5).
  const [videoOn, setVideoOn] = useVideoSetting();
  const [seekingVideo, setSeekingVideo] = useState(false);
  const [seekingPainting, setSeekingPainting] = useState(false);
  const [brokenVideos, setBrokenVideos] = useState<Set<string>>(() => new Set());
  const [brokenPaintings, setBrokenPaintings] = useState<Set<string>>(() => new Set());
  // Minh họa tới muộn (người dùng đã hỏi câu mới): gắn vào lượt cũ nhưng không tự chiếm vùng minh họa, chờ bấm "Có tư liệu".
  const [lateVideos, setLateVideos] = useState<Set<string>>(() => new Set());
  const [latePaintings, setLatePaintings] = useState<Set<string>>(() => new Set());
  // Phase 7. consent: "unknown" lúc dựng sẵn trên server (CSS lo việc ẩn/hiện tờ thiếp theo cookie), rồi "yes"/"no".
  const [consent, setConsent] = useState<"unknown" | "yes" | "no">("unknown");
  const [consentBusy, setConsentBusy] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);
  // Hết giới hạn tần suất: mốc thời gian được gửi tiếp (chat) và lời báo minh họa tạm nghỉ (đạo diễn, video, tranh).
  const [chatRetryAt, setChatRetryAt] = useState(0);
  const [mediaLimit, setMediaLimit] = useState<{ flow: RateFlow; until: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(true);
  // Máy chủ không trả lời (đang khởi động lại / chưa thức dậy): chờ /api/health rồi báo sẵn sàng.
  const [serverWait, setServerWait] = useState<{ since: number; ready: boolean } | null>(null);
  // Tranh của lượt cũ đã mất trên máy chủ (ổ đĩa Render bị xóa khi khởi động lại). null: chưa hỏi xong.
  const [lostPaintings, setLostPaintings] = useState<Set<string> | null>(null);
  const restoredPaintingsRef = useRef(new Set<string>());
  const { navigate } = usePageTransition();

  const busyRef = useRef(false);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const directorAbortRef = useRef<AbortController | null>(null);
  // Các lượt tìm video và vẽ tranh đang chạy: lượt của câu hỏi cũ vẫn chạy tiếp khi người dùng hỏi câu mới.
  const videoJobsRef = useRef(new Set<AbortController>());
  const paintingJobsRef = useRef(new Set<AbortController>());
  const videoOnRef = useRef(videoOn);
  videoOnRef.current = videoOn;
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Ô nhập tự giãn theo nội dung. Chrome lo bằng CSS field-sizing; Firefox/Safari chưa hỗ trợ thì đo scrollHeight.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content"))) return;
    el.style.height = "auto";
    const border = el.offsetHeight - el.clientHeight;
    el.style.height = `${el.scrollHeight + border}px`;
  }, [input]);

  // Nạp lịch sử từ localStorage (chỉ chạy ở trình duyệt).
  useEffect(() => {
    const saved = loadHistory(character.id);
    setMessages(saved);
    // Câu hỏi cuối chưa có lời đáp (vd tải lại trang giữa lúc đang trả lời): cho phép gửi lại.
    if (saved.length > 0 && saved[saved.length - 1].role === "user") setError("INTERRUPTED");
    setHydrated(true);

    // Tranh AI của các lượt cũ: hỏi máy chủ một lần tranh nào còn, trước khi hiện (không tải ảnh hỏng, không lỗi 404).
    const ids = [...new Set(saved.map(paintingIdOf).filter((x): x is string => !!x))];
    restoredPaintingsRef.current = new Set(ids);
    if (ids.length === 0) {
      setLostPaintings(new Set());
      return;
    }
    let cancelled = false;
    void (async () => {
      for (let attempt = 0; attempt < 3 && !cancelled; attempt++) {
        try {
          const res = await fetch("/api/paintings/check", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids }),
          });
          if (res.ok) {
            const data = (await res.json()) as { missing?: unknown };
            const missing = Array.isArray(data.missing) ? data.missing.filter((x): x is string => typeof x === "string") : ids;
            if (!cancelled) setLostPaintings(new Set(missing));
            return;
          }
        } catch {
          // máy chủ chưa trả lời: thử lại
        }
        await new Promise((r) => setTimeout(r, 3_000 * (attempt + 1)));
      }
      // Không hỏi được: coi như tranh cũ không còn, hiện dòng chữ thay vì khung ảnh có thể vỡ.
      if (!cancelled) setLostPaintings(new Set(ids));
    })();
    return () => {
      cancelled = true;
    };
  }, [character.id]);

  // Bước xác nhận 18+: đọc cookie sau khi dựng trang.
  useEffect(() => {
    setConsent(hasConsentCookie() ? "yes" : "no");
  }, []);

  // Lời gọi minh họa bị chặn (vượt giới hạn / mất xác nhận): báo trong vùng minh họa hoặc hỏi xác nhận lại.
  useEffect(
    () =>
      onApiNotice((n) => {
        if (n.type === "consent-required") {
          forgetConsent();
          setConsent("no");
          return;
        }
        const until = Date.now() + n.retryAfterSec * 1000;
        setMediaLimit((prev) => (prev && prev.until > until ? prev : { flow: n.flow, until }));
        setNow(Date.now());
      }),
    [],
  );

  // Đồng hồ đếm lùi cho các lời báo có thời gian chờ.
  const ticking = chatRetryAt > now || (!!mediaLimit && mediaLimit.until > now) || (!!serverWait && !serverWait.ready);
  useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, [ticking]);

  // Mất mạng / có mạng lại.
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Máy chủ không trả lời: hỏi /api/health mỗi 3 giây tới khi sẵn sàng.
  const serverWaiting = !!serverWait && !serverWait.ready;
  useEffect(() => {
    if (!serverWaiting) return;
    let stop = false;
    void (async () => {
      while (!stop) {
        if (navigator.onLine && (await checkHealth(10_000))) {
          if (!stop) setServerWait((w) => (w ? { ...w, ready: true } : w));
          return;
        }
        await new Promise((r) => setTimeout(r, 3_000));
      }
    })();
    return () => {
      stop = true;
    };
  }, [serverWaiting]);

  // Mở trang: đánh thức máy chủ sớm nếu nó đang ngủ (không chờ kết quả).
  useEffect(() => {
    wakeServer(0);
  }, []);

  // Lưu những lượt đã hoàn tất (bỏ qua lượt đang chạy / bị lỗi), kèm minh họa của từng lượt.
  useEffect(() => {
    if (!hydrated) return;
    saveHistory(
      character.id,
      messages
        .filter((m) => !m.status)
        .map(({ id, role, text, media }) => (media?.length ? { id, role, text, media } : { id, role, text })),
    );
  }, [messages, hydrated, character.id]);

  // Hủy luồng chat, yêu cầu đạo diễn, tìm video và vẽ tranh khi rời trang (kể cả đổi nhân vật).
  useEffect(() => {
    const vJobs = videoJobsRef.current;
    const pJobs = paintingJobsRef.current;
    return () => {
      abortRef.current?.abort();
      directorAbortRef.current?.abort();
      for (const job of vJobs) job.abort();
      for (const job of pJobs) job.abort();
    };
  }, []);

  // Tắt công tắc video: bỏ luôn mọi lượt tìm video đang chạy (trình phát thì tự gỡ vì vùng minh họa thôi hiện video).
  useEffect(() => {
    if (videoOn) return;
    for (const job of videoJobsRef.current) job.abort();
    videoJobsRef.current.clear();
    setSeekingVideo(false);
  }, [videoOn]);

  // Tự cuộn xuống cuối nếu người dùng đang ở gần cuối.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, error, hydrated]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const run = useCallback(
    async (history: StoredMessage[]) => {
      if (busyRef.current) return;
      busyRef.current = true;
      const runId = ++runIdRef.current;
      const sentAt = Date.now();
      const ac = new AbortController();
      abortRef.current = ac;
      const replyId = newId();

      setBusy(true);
      setError(null);
      setServerWait(null);
      stickToBottomRef.current = true;
      setMessages([...history, { id: replyId, role: "model", text: "", status: "streaming" }]);

      const pacer = createPacer((piece) => {
        if (runIdRef.current !== runId) return;
        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, text: m.text + piece } : m)));
      });
      ac.signal.addEventListener("abort", () => pacer.cancel(), { once: true });

      // AI Đạo diễn chạy song song với lời thoại: không chờ, không chặn; lỗi thì chỉ là không có minh họa.
      // Lượt mới hủy đạo diễn của lượt trước nhưng KHÔNG hủy lượt tìm video / vẽ tranh của lượt trước:
      // minh họa tới muộn vẫn gắn vào đúng lượt của nó, không chiếm vùng minh họa của lượt mới (AC6).
      directorAbortRef.current?.abort();
      setSeekingVideo(false);
      setSeekingPainting(false);
      const dac = new AbortController();
      directorAbortRef.current = dac;
      const videoJob: { ac: AbortController | null } = { ac: null };
      const paintingJob: { ac: AbortController | null } = { ac: null };
      let chatFailed = false;
      let markSpoken: () => void = () => {};
      const spoken = new Promise<void>((resolve) => (markSpoken = resolve));
      const question = history[history.length - 1]?.text ?? "";
      const wantVideo = videoOnRef.current;
      if (!isSmallTalk(question)) setSeeking(true);

      // Gắn minh họa vào lượt đáp: ảnh tư liệu, tranh AI và video là các phần riêng, không ghi đè nhau.
      const attach = (ref: { kind: "image"; id: string } | VideoClip | PaintingRef) =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replyId ? { ...m, media: [...(m.media ?? []).filter((r) => r.kind !== ref.kind), ref] } : m,
          ),
        );

      // Video (công tắc bật): đề bài do đạo diễn viết trong cùng lượt gọi → /api/video tìm và cắt đoạn.
      // Hạn: video phải hiện chậm nhất VIDEO_DEADLINE_MS (50 giây) kể từ lúc gửi câu hỏi; quá hạn thì bỏ, giữ ảnh/tranh.
      const startVideo = (brief: SignedVideoBrief) => {
        const deadline = sentAt + VIDEO_DEADLINE_MS;
        const budgetMs = deadline - Date.now() - 1_000; // chừa 1 giây cho ảnh xem trước và hiển thị
        if (budgetMs < 8_000) return;
        const vac = new AbortController();
        videoJob.ac = vac;
        videoJobsRef.current.add(vac);
        if (runIdRef.current === runId) setSeekingVideo(true);
        void (async () => {
          const clip = await requestVideo({ characterId: character.id, question, brief, budgetMs, signal: vac.signal });
          if (!clip || vac.signal.aborted) return;
          // Tải trước ảnh xem trước (chỉ ảnh, chưa tải trình phát), không để lố hạn; lỗi thì vẫn hiện thẻ video.
          const left = deadline - Date.now() - 300;
          if (left > 0) {
            await Promise.race([
              preloadImage(thumbnailUrl(clip.videoId), "", "", vac.signal),
              new Promise<void>((resolve) => setTimeout(resolve, Math.min(left, 3_000))),
            ]);
          }
          await spoken;
          if (vac.signal.aborted || chatFailed) return;
          attach(clip);
          if (runIdRef.current === runId) setActiveMediaMsgId(replyId);
          // Video tới muộn (người dùng đã hỏi câu mới): gắn vào lượt cũ, có dấu "Có tư liệu", không đổi vùng minh họa.
          else setLateVideos((prev) => new Set(prev).add(replyId));
        })()
          .catch(() => {})
          .finally(() => {
            videoJobsRef.current.delete(vac);
            if (runIdRef.current === runId) setSeekingVideo(false);
          });
      };

      // Tranh AI dự phòng (Phase 5): chỉ chạy khi kho không có ảnh; vẽ song song, hạn 30 giây từ lúc gửi (AC1).
      const startPainting = (brief: SignedPaintingBrief) => {
        const deadline = sentAt + PAINTING_DEADLINE_MS;
        const budgetMs = deadline - Date.now() - 800;
        if (budgetMs < 4_000) return;
        const pac = new AbortController();
        paintingJob.ac = pac;
        paintingJobsRef.current.add(pac);
        if (runIdRef.current === runId) setSeekingPainting(true);
        void (async () => {
          const painting = await requestPainting({ characterId: character.id, question, brief, budgetMs, signal: pac.signal });
          if (!painting || pac.signal.aborted) return;
          // Tải trước ảnh từ chính server của app (/api/paintings/[id]); tải lỗi thì bỏ, không hiện khung vỡ (AC5).
          const left = deadline - Date.now() - 200;
          const loaded =
            left > 0
              ? await Promise.race([
                  preloadImage(paintingUrl(painting.id), "", "", pac.signal),
                  new Promise<boolean>((resolve) => setTimeout(() => resolve(true), Math.min(left, 3_000))),
                ])
              : true;
          if (!loaded || pac.signal.aborted) return;
          await spoken;
          if (pac.signal.aborted || chatFailed) return;
          attach(painting);
          if (runIdRef.current === runId) setActiveMediaMsgId(replyId);
          // Tranh tới muộn (người dùng đã hỏi câu mới): gắn vào lượt cũ, không chiếm vùng minh họa của lượt mới (AC6).
          else setLatePaintings((prev) => new Set(prev).add(replyId));
        })()
          .catch(() => {})
          .finally(() => {
            paintingJobsRef.current.delete(pac);
            if (runIdRef.current === runId) setSeekingPainting(false);
          });
      };

      void (async () => {
        // Chờ lời thoại ra chữ đầu (tối đa 1,5 s) rồi mới gọi đạo diễn để phần minh họa (ảnh, video, tranh AI)
        // không tranh chấp mạng / hạn mức lúc mở luồng chat, giữ chữ đầu không bị chậm (AC4).
        await Promise.race([spoken, new Promise<void>((resolve) => setTimeout(resolve, 1_500))]);
        if (dac.signal.aborted) return;
        const { shot, video: brief, painting: paintingBrief } = await requestShot({
          characterId: character.id,
          messages: history.map(({ role, text }) => ({ role, text })),
          shown: history.flatMap((m) => m.media?.flatMap((r) => (r.kind === "image" ? [r.id] : [])) ?? []),
          video: wantVideo,
          signal: dac.signal,
        });
        if (brief && wantVideo && videoOnRef.current && !dac.signal.aborted) startVideo(brief);
        const img = shot.kind === "image" ? getImage(shot.mediaId) : undefined;
        if (img) {
          // Kho đã có ảnh tư liệu: ưu tiên ảnh tư liệu, không vẽ tranh AI (AC2).
          if (!(await preloadImage(imageUrl(img, 500), imageSrcSet(img, PANEL_WIDTHS), PANEL_SIZES, dac.signal))) return;
          await spoken;
          if (dac.signal.aborted || chatFailed) return;
          attach({ kind: "image", id: img.id });
          if (runIdRef.current === runId) setActiveMediaMsgId(replyId);
          return;
        }
        // Kho không có ảnh và đạo diễn quyết định vẽ tranh dự phòng: chạy song song (kể cả khi đang tìm video, AC7).
        if (paintingBrief && !dac.signal.aborted) startPainting(paintingBrief);
      })()
        .catch(() => {})
        .finally(() => {
          if (directorAbortRef.current === dac) setSeeking(false);
        });

      try {
        await streamChat({
          characterId: character.id,
          messages: history.map(({ role, text }) => ({ role, text })),
          signal: ac.signal,
          onDelta: (delta) => {
            pacer.push(delta);
            markSpoken();
          },
        });
        // Chờ nhả hết chữ rồi mới coi là trả lời xong (trong lúc này vẫn chặn gửi câu mới).
        await pacer.drain();
        if (runIdRef.current !== runId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replyId
              ? { id: m.id, role: m.role, text: cleanModelText(m.text, character.id), ...(m.media ? { media: m.media } : {}) }
              : m,
          ),
        );
      } catch (err) {
        // Lượt chat lỗi hoặc bị hủy: bỏ luôn minh họa của lượt này.
        chatFailed = true;
        dac.abort();
        videoJob.ac?.abort();
        paintingJob.ac?.abort();
        if (runIdRef.current !== runId) return;
        const code = err instanceof ClientChatError ? err.code : "INTERRUPTED";
        if (code === "ABORTED") return;
        if (code === "RATE_LIMITED") {
          setChatRetryAt(Date.now() + ((err as ClientChatError).retryAfterSec ?? 60) * 1000);
          setNow(Date.now());
        }
        if (code === "CONSENT_REQUIRED") {
          forgetConsent();
          setConsent("no");
        }
        if (MAYBE_SERVER_DOWN.has(code) && navigator.onLine) {
          // Hỏi nhanh /api/health: máy chủ trả lời ngay thì giữ lỗi gốc; không thì báo máy chủ đang khởi động lại.
          const since = Date.now();
          void checkHealth(3_000).then((ok) => {
            if (runIdRef.current !== runId) return;
            if (ok && code !== "SERVER_DOWN") return;
            setServerWait({ since, ready: ok });
            setNow(Date.now());
          });
        }
        pacer.flush(); // hiện nốt phần chữ đã nhận trước khi báo lỗi
        // Giữ phần chữ đã nhận (đánh dấu lỗi); nếu chưa có chữ nào thì bỏ bong bóng trống.
        setMessages((prev) =>
          prev.flatMap((m) =>
            m.id !== replyId ? [m] : m.text ? [{ ...m, status: "error" as const, media: undefined }] : [],
          ),
        );
        setError(code);
      } finally {
        markSpoken();
        if (runIdRef.current === runId) {
          busyRef.current = false;
          abortRef.current = null;
          setBusy(false);
          // Trên điện thoại không tự bật bàn phím; trên máy tính trả con trỏ về ô nhập.
          if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
        }
      }
    },
    [character.id],
  );

  const send = () => {
    const text = input.trim();
    if (!text || busyRef.current || !hydrated || blocked) return;
    const history: StoredMessage[] = [
      ...messages.filter((m) => !m.status),
      { id: newId(), role: "user", text: text.slice(0, MAX_USER_MESSAGE_CHARS) },
    ];
    // Nếu lượt trước bị lỗi mà người dùng gõ câu mới: bỏ câu hỏi cũ chưa được đáp để lịch sử xen kẽ gọn.
    const lastDone = messages.filter((m) => !m.status);
    if (lastDone.length > 0 && lastDone[lastDone.length - 1].role === "user") {
      history.splice(history.length - 2, 1);
    }
    setInput("");
    void run(history);
  };

  const retry = () => {
    if (busyRef.current || blocked) return;
    const history = messages.filter((m) => !m.status);
    if (history.length === 0 || history[history.length - 1].role !== "user") {
      setError(null);
      return;
    }
    void run(history);
  };

  const resetConversation = () => {
    runIdRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    directorAbortRef.current?.abort();
    directorAbortRef.current = null;
    for (const job of videoJobsRef.current) job.abort();
    videoJobsRef.current.clear();
    for (const job of paintingJobsRef.current) job.abort();
    paintingJobsRef.current.clear();
    setSeeking(false);
    setSeekingVideo(false);
    setSeekingPainting(false);
    setActiveMediaMsgId(null);
    setLateVideos(new Set());
    setLatePaintings(new Set());
    busyRef.current = false;
    clearHistory(character.id);
    setMessages([]);
    setError(null);
    setBusy(false);
    setInput("");
    setConfirmReset(false);
    stickToBottomRef.current = true;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Không gửi khi bộ gõ tiếng Việt (Telex/VNI/IME) đang ghép chữ.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const chatWaitSec = Math.max(0, Math.ceil((chatRetryAt - now) / 1000));
  const blocked = !online || chatWaitSec > 0 || serverWaiting || consent === "no";
  const canSend = hydrated && !busy && !blocked && input.trim().length > 0;
  const mediaWaitSec = mediaLimit ? Math.max(0, Math.ceil((mediaLimit.until - now) / 1000)) : 0;
  const limitNotice = mediaLimit && mediaWaitSec > 0 ? rateLimitMessage(mediaLimit.flow, mediaWaitSec) : null;
  // Lời báo lỗi chat: thời gian chờ đếm lùi, máy chủ khởi động lại / đã sẵn sàng.
  const errorText = (code: ChatErrorCode): string => {
    if (code === "RATE_LIMITED") {
      return chatWaitSec > 0 ? rateLimitMessage("chat", chatWaitSec) : "Đã hết lúc chờ, bạn gửi tiếp được rồi.";
    }
    if (serverWait) {
      if (serverWait.ready) return "Máy chủ đã sẵn sàng. Bấm Gửi lại để hỏi lại câu này.";
      const waited = Math.max(0, Math.round((now - serverWait.since) / 1000));
      return `Máy chủ đang khởi động lại, thường mất chừng một phút (đã chờ ${waited} giây). Trang sẽ báo khi sẵn sàng.`;
    }
    return errorMessage(code, character.title);
  };

  const acceptNotice = async () => {
    setConsentBusy(true);
    await acceptConsent();
    setConsentBusy(false);
    setConsent("yes");
    if (error === "CONSENT_REQUIRED") setError(null);
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  };

  // Vùng minh họa hiện tư liệu của lượt người dùng vừa bấm "Có tư liệu", nếu không thì của lượt gần nhất có tư liệu.
  // Thứ tự lùi: video (khi công tắc bật) → ảnh tư liệu → tranh AI → không minh họa.
  // Minh họa tới muộn (lateVideos / latePaintings) không tự chiếm vùng minh họa: chỉ hiện khi người dùng bấm "Có tư liệu".
  const videoOfTurn = (m: UiMessage) => (videoOn ? videoOf(m) : null);
  const videoShown = (m: UiMessage) => (lateVideos.has(m.id) ? null : videoOfTurn(m));
  // Tranh của lượt cũ: chỉ hiện sau khi máy chủ xác nhận còn (lostPaintings khác null) và không nằm trong danh sách mất.
  const paintingGone = (id: string) =>
    brokenPaintings.has(id) || (restoredPaintingsRef.current.has(id) && (lostPaintings === null || lostPaintings.has(id)));
  const paintingLost = (m: UiMessage) => {
    const id = m.role === "model" && !m.status ? paintingIdOf(m) : null;
    return !!id && lostPaintings !== null && (lostPaintings.has(id) || brokenPaintings.has(id)) && !imageOf(m, brokenImages);
  };
  const paintingOfTurn = (m: UiMessage) => {
    const p = paintingOf(m, brokenPaintings);
    return p && !paintingGone(p.id) ? p : null;
  };
  const paintingShown = (m: UiMessage) => (latePaintings.has(m.id) ? null : paintingOfTurn(m));
  const hasMedia = (m: UiMessage) => !!imageOf(m, brokenImages) || !!videoShown(m) || !!paintingShown(m);
  const hasMark = (m: UiMessage) => !!imageOf(m, brokenImages) || !!videoOfTurn(m) || !!paintingOfTurn(m);
  // Ổn định qua các lần render (chỉ dùng hàm set state) để bong bóng lời thoại được memo, gõ phím không vẽ lại cả danh sách.
  const showMediaOf = useCallback((id: string) => {
    setLateVideos((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setLatePaintings((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setActiveMediaMsgId(id);
  }, []);
  const withMedia = messages.filter(hasMedia);
  const shownMsg =
    withMedia.find((m) => m.id === activeMediaMsgId) ?? (withMedia.length > 0 ? withMedia[withMedia.length - 1] : null);
  const panelImage = shownMsg ? imageOf(shownMsg, brokenImages) : null;
  const panelPainting = shownMsg ? paintingShown(shownMsg) : null;
  const panelVideo = shownMsg ? videoShown(shownMsg) : null;
  const latestReply = [...messages].reverse().find((m) => m.role === "model" && m.status !== "error");
  const panelEarlier = !!shownMsg && !!latestReply && shownMsg.id !== latestReply.id;
  const markBroken = useCallback(
    (id: string) => setBrokenImages((prev) => (prev.has(id) ? prev : new Set(prev).add(id))),
    [],
  );
  const markPaintingBroken = useCallback(
    (id: string) => setBrokenPaintings((prev) => (prev.has(id) ? prev : new Set(prev).add(id))),
    [],
  );
  const markVideoBroken = useCallback(
    (videoId: string) => setBrokenVideos((prev) => (prev.has(videoId) ? prev : new Set(prev).add(videoId))),
    [],
  );

  return (
    <div className="flex h-dvh flex-col">
      {/* Thanh đầu: sơn then, nền đặc (không kính mờ). */}
      <header className="lacquer-bar on-then shrink-0">
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-2 py-1.5 sm:gap-3 sm:px-6 sm:py-2.5">
          <TransitionLink
            href="/"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded px-2 text-sm text-cream-muted transition-colors hover:text-quy"
            aria-label="Về trang chọn nhân vật"
          >
            <BackMark />
            <span className="hidden sm:inline">Chọn người khác</span>
          </TransitionLink>
          <span
            aria-hidden
            className={`seal seal-${HOME_PANELS[character.id].seal} hidden h-10 w-10 shrink-0 text-[13px] sm:inline-grid`}
          >
            {character.seal}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-xl leading-tight text-quy sm:text-2xl">{character.name}</h1>
            <p className="truncate text-[13px] text-cream-muted">{character.title}</p>
          </div>
          {confirmReset ? (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={resetConversation}
                className="min-h-11 rounded-md bg-cinnabar px-2.5 text-[13px] font-medium text-seal-ink transition hover:bg-seal active:scale-[0.97] sm:px-3 sm:text-sm"
              >
                Xóa và bắt đầu lại
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-11 rounded-md px-2.5 text-[13px] text-cream transition hover:text-quy active:scale-[0.97] sm:text-sm"
              >
                Giữ lại
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => (messages.length === 0 && !error ? resetConversation() : setConfirmReset(true))}
              className="min-h-11 shrink-0 rounded-md border border-dong/60 px-2.5 text-[13px] text-quy transition hover:border-quy hover:bg-quy/10 active:scale-[0.97] sm:px-3 sm:text-sm"
            >
              Cuộc trò chuyện mới
            </button>
          )}
        </div>
      </header>
      {/* Thông báo AI và công tắc video gom chung một dòng gọn. */}
      <div className="shrink-0 border-b border-line bg-paper-deep/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 py-1">
            <AiNotice short className="min-w-0" />
            <button
              type="button"
              onClick={() => setNoticeOpen(true)}
              className="text-[13px] text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar"
            >
              Về dữ liệu trò chuyện
            </button>
          </div>
          <VideoToggle on={videoOn} onChange={setVideoOn} />
        </div>
      </div>

      {/* Thân: cột chat + vùng minh họa */}
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-0 md:flex-row md:gap-6 md:px-6 md:py-4">
        <IllustrationPanel
          image={panelImage}
          painting={panelPainting}
          video={panelVideo}
          videoBroken={!!panelVideo && brokenVideos.has(panelVideo.videoId)}
          mediaKey={shownMsg?.id ?? ""}
          seeking={seeking}
          seekingVideo={videoOn && seekingVideo}
          seekingPainting={seekingPainting}
          earlier={panelEarlier}
          onBroken={markBroken}
          onPaintingBroken={markPaintingBroken}
          onVideoBroken={markVideoBroken}
          character={character}
          limitNotice={limitNotice}
        />

        <section aria-label={`Trò chuyện với ${character.name}`} className="flex min-h-0 min-w-0 flex-1 flex-col md:order-first">
          <div
            ref={scrollRef}
            onScroll={onScroll}
            role="log"
            aria-live="polite"
            aria-busy={busy}
            // contain: strict: kích thước vùng lời thoại do khung cha quyết định, nên gõ phím (ô nhập giãn ra) không bắt
            // trình duyệt tính lại bố cục cả lịch sử dài. Đo ở CPU chậm 4 lần: từ 23 tác vụ dài xuống 0 khi gõ.
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 [contain:strict] md:px-1"
          >
            <div className="mx-auto flex max-w-3xl flex-col gap-4">
              {character.greeting && (
                <ModelBubble name={character.title} characterId={character.id} text={character.greeting} className="fade-in" />
              )}
              {messages.map((m) =>
                m.role === "user" ? (
                  <UserBubble key={m.id} text={m.text} />
                ) : (
                  <ModelBubble
                    key={m.id}
                    name={character.title}
                    characterId={character.id}
                    text={m.text}
                    streaming={m.status === "streaming"}
                    broken={m.status === "error"}
                    hasMedia={hasMark(m)}
                    mediaIsVideo={!!videoOfTurn(m)}
                    mediaActive={shownMsg?.id === m.id}
                    turnId={m.id}
                    onShowMedia={showMediaOf}
                    paintingLost={paintingLost(m)}
                  />
                ),
              )}
              {error && (
                <div
                  role="alert"
                  className="fade-in rounded-lg border border-cinnabar/50 bg-scroll px-4 py-3 text-sm text-cinnabar-deep"
                >
                  <p>{errorText(error)}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={retry}
                      disabled={busy || blocked}
                      className="min-h-11 rounded-md bg-cinnabar px-4 text-sm font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.97] disabled:opacity-50"
                    >
                      Gửi lại
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setServerWait(null);
                      }}
                      className="min-h-11 rounded-md px-4 text-sm text-ink-soft transition hover:bg-paper-deep active:scale-[0.97]"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mất mạng: báo ngay trên ô nhập, có mạng lại thì tự mở. */}
          {!online && (
            <p role="status" className="status-line fade-in mx-3 mb-2 rounded bg-paper-deep/80 px-3 py-2 text-sm text-ink-soft md:mx-0">
              Máy bạn đang mất mạng. Có mạng lại thì gửi tiếp được, câu đang gõ vẫn giữ nguyên.
            </p>
          )}
          {/* Ô nhập */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="border-t border-line bg-scroll px-3 py-2.5 md:mb-1 md:rounded-lg md:border md:px-4 md:py-3"
          >
            <div className="mx-auto flex max-w-3xl items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">
                Câu hỏi của bạn
              </label>
              <textarea
                id="chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                onFocus={() => wakeServer()}
                rows={1}
                maxLength={MAX_USER_MESSAGE_CHARS}
                placeholder={`Thưa ${character.title}…`}
                className="autogrow max-h-36 min-h-11 min-w-0 flex-1 resize-none rounded-md border border-line bg-paper/70 px-3 py-2.5 text-base leading-snug text-ink transition-[border-color,box-shadow] duration-200 placeholder:text-ink-faint hover:border-ink-faint/60 focus:border-cinnabar focus:shadow-[0_0_0_3px_rgba(155,44,31,0.12)] focus-visible:outline-none"
              />
              <button
                type="submit"
                disabled={!canSend}
                className="h-11 shrink-0 rounded-md bg-cinnabar px-4 text-sm font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-ink-faint disabled:active:scale-100"
              >
                {busy ? "Đang trả lời" : chatWaitSec > 0 ? `Chờ ${chatWaitSec} giây` : "Gửi"}
              </button>
            </div>
            <p className="mx-auto mt-1.5 hidden max-w-3xl text-xs text-ink-faint sm:block">
              Nhấn Enter để gửi, Shift + Enter để xuống dòng.
            </p>
          </form>
        </section>
      </div>

      {/* Bước xác nhận 18+ và thông báo dữ liệu (Phase 7). */}
      {consent !== "yes" && (
        <ConsentDialog
          mode="ask"
          ssrGate={consent === "unknown"}
          busy={consentBusy}
          onAccept={() => void acceptNotice()}
          onDecline={() => navigate("/")}
        />
      )}
      {consent === "yes" && noticeOpen && <ConsentDialog mode="read" onClose={() => setNoticeOpen(false)} />}
    </div>
  );
}

// memo: ô nhập nằm cùng component cha nên mỗi lần gõ phím cha render lại; bong bóng chỉ vẽ lại khi lời thoại đổi.
const ModelBubble = memo(function ModelBubble({
  name,
  characterId,
  text,
  streaming = false,
  broken = false,
  className = "",
  hasMedia = false,
  mediaIsVideo = false,
  mediaActive = false,
  turnId,
  onShowMedia,
  paintingLost = false,
}: {
  name: string;
  /** Mã nhân vật, cho bước làm sạch chữ (vd Nguyễn Trãi không tự xưng "ta"). */
  characterId?: string;
  text: string;
  streaming?: boolean;
  broken?: boolean;
  className?: string;
  /** Lượt này có minh họa: hiện dấu "Có tư liệu", bấm vào thì vùng minh họa hiện lại minh họa của lượt. */
  hasMedia?: boolean;
  /** Minh họa của lượt là video (công tắc video bật). */
  mediaIsVideo?: boolean;
  mediaActive?: boolean;
  /** Mã lượt đáp, truyền lại cho onShowMedia. */
  turnId?: string;
  onShowMedia?: (turnId: string) => void;
  /** Lượt này từng có tranh AI nhưng tranh không còn trên máy chủ (Phase 7). */
  paintingLost?: boolean;
}) {
  const shown = cleanModelText(text, characterId);
  return (
    <article className={`max-w-[92%] self-start sm:max-w-[85%] ${className}`}>
      <p className="font-display mb-1 text-[15px] text-cinnabar">{name}</p>
      <div className="frame-double rounded-lg bg-scroll px-4 py-3 text-[15.5px] leading-relaxed sm:text-base">
        {streaming && !shown ? (
          <p className="flex items-center gap-2.5 text-ink-soft italic">
            <PulseStar size={18} className="text-cinnabar not-italic" />
            {name} đang nghĩ cách trả lời
          </p>
        ) : (
          <p className={`break-words whitespace-pre-wrap ${streaming ? "caret" : ""}`}>{shown}</p>
        )}
        {broken && <p className="mt-2 text-[13px] text-cinnabar italic">Câu trả lời bị ngắt giữa chừng.</p>}
        {paintingLost && <p className="mt-2 text-[13px] text-ink-faint italic">Tranh vẽ cho lượt này không còn trên máy chủ.</p>}
      </div>
      {hasMedia && (
        // Dấu "Có tư liệu" đóng xuống như ấn son khi xuất hiện (CSS .stamp-in), nảy nhẹ khi được chọn.
        // Hình nhỏ nhưng vùng bấm cao 44px (lớp ::before nới ra trên dưới).
        <m.button
          type="button"
          onClick={() => turnId && onShowMedia?.(turnId)}
          aria-pressed={mediaActive}
          aria-label={`Có tư liệu: hiện ${mediaIsVideo ? "video" : "ảnh"} của câu trả lời này ở khung minh họa`}
          initial={false}
          animate={{ scale: mediaActive ? [1.12, 1] : 1 }}
          transition={{ type: "spring", stiffness: 480, damping: 22 }}
          whileTap={{ scale: 0.94 }}
          className={`stamp-in relative mt-1.5 inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[13px] transition-colors before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${
            mediaActive
              ? "border-cinnabar bg-cinnabar text-scroll"
              : "border-cinnabar/50 bg-scroll text-cinnabar hover:bg-cinnabar/5"
          }`}
        >
          <span aria-hidden className={`inline-block h-2 w-2 rotate-45 ${mediaActive ? "bg-scroll" : "bg-cinnabar"}`} />
          Có tư liệu
        </m.button>
      )}
    </article>
  );
});

const UserBubble = memo(function UserBubble({ text }: { text: string }) {
  return (
    <article className="max-w-[88%] self-end sm:max-w-[75%]">
      <p className="mb-1 text-right text-[13px] text-ink-faint">Bạn</p>
      <div className="rounded-lg bg-ink/90 px-4 py-2.5 text-[15.5px] leading-relaxed text-scroll sm:text-base">
        <p className="break-words whitespace-pre-wrap">{text}</p>
      </div>
    </article>
  );
});

/** Dấu quay lại: nét móc vẽ tay, không dùng ký tự mũi tên. */
function BackMark() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden focusable="false">
      <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
