"use client";

import { m } from "motion/react";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AiNotice } from "@/components/AiNotice";
import { ChatAudioBar, PlayIcon, StopIcon, useVoiceState } from "@/components/AudioControls";
import { ConsentDialog } from "@/components/ConsentDialog";
import { IllustrationPanel } from "@/components/IllustrationPanel";
import { PulseStar } from "@/components/motion/DrumStar";
import { TransitionLink } from "@/components/motion/PageTransition";
import { MAX_USER_MESSAGE_CHARS, type Character } from "@/lib/characters";
import { errorMessage, type ChatErrorCode } from "@/lib/chatProtocol";
import { checkHealth, onApiNotice, wakeServer } from "@/lib/client/apiStatus";
import { getTtsEnabled } from "@/lib/client/audioPrefs";
import { ClientChatError, streamChat } from "@/lib/client/chatClient";
import { loginHref } from "@/lib/authProtocol";
import { preloadImage, requestShot } from "@/lib/client/directorClient";
import { createPacer } from "@/lib/client/pacer";
import { OPEN_LATEST_EVENT } from "@/lib/client/events";
import { newId, type StoredMessage } from "@/lib/client/chatStorage";
import {
  latestLocal,
  loadConversation,
  loadLatest,
  onConversationGone,
  readLocal,
  saveConversation,
  useSyncState,
} from "@/lib/client/historyStore";
import { isConversationId } from "@/lib/historyProtocol";
import { requestPainting } from "@/lib/client/paintingClient";
import { unlockAudioContext } from "@/lib/client/sfxPlayer";
import {
  beginTurnStream,
  GREETING_TURN_ID,
  hasCachedTurnAudio,
  playGreetingVoice,
  playOrReplayTurn,
  pushTurnText,
  stopVoice,
} from "@/lib/client/voicePlayer";
import { getImage } from "@/lib/media/catalog";
import { paintingUrl } from "@/lib/media/painting";
import { isSmallTalk } from "@/lib/media/smallTalk";
import type { ImageMedia, PaintingRef, VideoClip } from "@/lib/media/types";
import { imageSrcSet, imageUrl, PANEL_SIZES, PANEL_WIDTHS } from "@/lib/media/urls";
import { rateLimitMessage, type RateFlow } from "@/lib/guardProtocol";
import { PAINTING_DEADLINE_MS, type SignedPaintingBrief } from "@/lib/paintingProtocol";
import { saBanCode } from "@/lib/saBan/catalog";
import { hasSaBanData, loadSaBan } from "@/lib/saBan/load";
import type { SaBanRef } from "@/lib/saBan/types";
import { cleanModelText } from "@/lib/text";
import { Portrait } from "@/components/Portrait";
import { MenuButton } from "@/components/topbar/TopBar";
import { openFeedback } from "@/components/topbar/uiStore";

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

/** Đoạn video cũ của một lượt đáp (Phase 4, đã gỡ ở Phase 8): chỉ còn thẻ link mở YouTube đúng mốc. */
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

/** Sa bàn của một lượt đáp (Phase 8): trận và giai đoạn AI Đạo diễn chọn cho lượt đó. */
function saBanOf(m: UiMessage): SaBanRef | null {
  if (m.role !== "model" || m.status === "error" || !m.media) return null;
  const s = m.media.find((r): r is SaBanRef => r.kind === "sa-ban");
  return s && hasSaBanData(s.battle) ? s : null;
}

/** Mã tranh AI ghi trong một lượt đáp (kể cả tranh đã mất). */
function paintingIdOf(m: StoredMessage): string | null {
  return m.media?.find((r): r is PaintingRef => r.kind === "painting")?.id ?? null;
}

/** Lời gọi chat lỗi kiểu này có thể do máy chủ đang khởi động lại hoặc chưa thức dậy: hỏi /api/health để biết. */
const sameTurns = (a: StoredMessage[], b: StoredMessage[]) =>
  a.length === b.length && a.every((m, i) => m.id === b[i].id && m.text === b[i].text && (m.media?.length ?? 0) === (b[i].media?.length ?? 0));

const MAYBE_SERVER_DOWN = new Set<string>(["SERVER_DOWN", "NETWORK", "TIMEOUT"]);

/** Chờ máy chủ trả lịch sử tối đa chừng này rồi cho chat luôn (CSDL có thể đang ngủ). */
const HISTORY_WAIT_MS = 6_000;

/** Phiên đăng nhập hết hoặc bị hủy giữa chừng (Phase 12): sang trang đăng nhập, xong quay lại đúng màn chat này. */
function goLogin(): void {
  window.location.assign(loginHref(window.location.pathname + window.location.search));
}

export function ChatScreen({ character }: { character: Character }) {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChatErrorCode | null>(null);
  const [input, setInput] = useState("");
  // Phase 12: cuộc trò chuyện đang mở (mã nằm trên URL, ?c=<mã>, nên tải lại trang vẫn ở cuộc đó).
  const [convId, setConvId] = useState<string | null>(null);
  const convIdRef = useRef<string | null>(null);
  /** failed: chưa lấy được lịch sử từ máy chủ; missing: mã trên URL không còn; gone: cuộc đang mở vừa bị xóa (ở máy khác). */
  const [historyNotice, setHistoryNotice] = useState<"failed" | "missing" | "gone" | null>(null);
  const sync = useSyncState();
  // Vừa lưu bù được: máy chủ đã trả lời lại, bỏ dòng "chưa tải được lịch sử".
  const wasRetryingRef = useRef(false);
  useEffect(() => {
    if (sync.state === "ok" && wasRetryingRef.current) setHistoryNotice((n) => (n === "failed" ? null : n));
    wasRetryingRef.current = sync.state === "retry";
  }, [sync.state]);
  // Minh họa: lượt đáp đang được hiện ảnh (null: ảnh của lượt gần nhất có ảnh), đạo diễn đang tìm, ảnh hỏng link.
  const [activeMediaMsgId, setActiveMediaMsgId] = useState<string | null>(null);
  const [seeking, setSeeking] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  // Tranh AI dự phòng (Phase 5).
  const [seekingPainting, setSeekingPainting] = useState(false);
  const [brokenPaintings, setBrokenPaintings] = useState<Set<string>>(() => new Set());
  // Minh họa tới muộn (người dùng đã hỏi câu mới): gắn vào lượt cũ nhưng không tự chiếm vùng minh họa, chờ bấm "Có tư liệu".
  // Phase 5 chỉ có tranh tới muộn; Phase 8 không hủy đạo diễn của lượt cũ nữa nên sa bàn và ảnh cũng có thể tới muộn.
  const [lateMedia, setLateMedia] = useState<Set<string>>(() => new Set());
  // Giai đoạn sa bàn người dùng đang xem (bấm tới/lui) của lượt đang hiện; null: giai đoạn AI Đạo diễn chọn cho lượt.
  const [saBanNav, setSaBanNav] = useState<{ msgId: string; stage: string } | null>(null);
  // Phase 12: xác nhận 18+ đã chuyển sang bước đồng ý lúc tạo tài khoản; ở đây chỉ còn tờ thiếp xem lại thông báo dữ liệu.
  const [noticeOpen, setNoticeOpen] = useState(false);
  // Hết giới hạn tần suất: mốc thời gian được gửi tiếp (chat) và lời báo minh họa tạm nghỉ (đạo diễn, tranh).
  const [chatRetryAt, setChatRetryAt] = useState(0);
  const [mediaLimit, setMediaLimit] = useState<{ flow: RateFlow; until: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(true);
  // Máy chủ không trả lời (đang khởi động lại / chưa thức dậy): chờ /api/health rồi báo sẵn sàng.
  const [serverWait, setServerWait] = useState<{ since: number; ready: boolean } | null>(null);
  // Tranh của lượt cũ đã mất trên máy chủ (ổ đĩa Render bị xóa khi khởi động lại). null: chưa hỏi xong.
  const [lostPaintings, setLostPaintings] = useState<Set<string> | null>(null);
  const restoredPaintingsRef = useRef(new Set<string>());
  const voice = useVoiceState();
  const greetingAutoPlayedRef = useRef<string | null>(null);

  const busyRef = useRef(false);
  const runIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  // Các lượt gọi đạo diễn đang chạy: lượt của câu hỏi cũ chạy tiếp khi người dùng hỏi câu mới (Phase 8, AC6).
  const directorJobsRef = useRef(new Set<AbortController>());
  // Sa bàn đang mở ở khung minh họa ("<trận>/<giai đoạn>"), gửi kèm câu hỏi mới cho đạo diễn.
  const openSaBanRef = useRef<string | null>(null);
  // Các lượt vẽ tranh đang chạy: lượt của câu hỏi cũ vẫn chạy tiếp khi người dùng hỏi câu mới.
  const paintingJobsRef = useRef(new Set<AbortController>());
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

  // Tranh AI của các lượt cũ: hỏi máy chủ một lần tranh nào còn, trước khi hiện (không tải ảnh hỏng, không lỗi 404).
  const paintingCheckRef = useRef(0);
  const checkPaintings = useCallback((saved: StoredMessage[]) => {
    const run = ++paintingCheckRef.current;
    const ids = [...new Set(saved.map(paintingIdOf).filter((x): x is string => !!x))];
    restoredPaintingsRef.current = new Set(ids);
    if (ids.length === 0) {
      setLostPaintings(new Set());
      return;
    }
    setLostPaintings(null);
    const live = () => paintingCheckRef.current === run;
    void (async () => {
      for (let attempt = 0; attempt < 3 && live(); attempt++) {
        try {
          const res = await fetch("/api/paintings/check", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids }),
          });
          if (res.ok) {
            const data = (await res.json()) as { missing?: unknown };
            const missing = Array.isArray(data.missing) ? data.missing.filter((x): x is string => typeof x === "string") : ids;
            if (live()) setLostPaintings(new Set(missing));
            return;
          }
        } catch {
          // máy chủ chưa trả lời: thử lại
        }
        await new Promise((r) => setTimeout(r, 3_000 * (attempt + 1)));
      }
      // Không hỏi được: coi như tranh cũ không còn, hiện dòng chữ thay vì khung ảnh có thể vỡ.
      if (live()) setLostPaintings(new Set(ids));
    })();
  }, []);

  /** Mở một cuộc trong màn chat: đặt mã lên URL, thay lời thoại, đưa vùng minh họa về lượt gần nhất. */
  const showConversation = useCallback(
    (id: string, saved: StoredMessage[]) => {
      const switching = convIdRef.current !== id;
      convIdRef.current = id;
      setConvId(id);
      window.history.replaceState(null, "", `${window.location.pathname}?c=${id}`);
      setMessages(saved);
      // Cuộc chưa có lời nào cũng ghi ở máy (không gửi lên), để tải lại trang vẫn ở đúng cuộc mới này.
      if (saved.length === 0) saveConversation(id, character.id, []);
      if (switching) {
        stopVoice({ clearPaused: true });
        setActiveMediaMsgId(null);
        setLateMedia(new Set());
        setSaBanNav(null);
      }
      // Câu hỏi cuối chưa có lời đáp (vd tải lại trang giữa lúc đang trả lời): cho phép gửi lại.
      setError(saved.length > 0 && saved[saved.length - 1].role === "user" ? "INTERRUPTED" : null);
      checkPaintings(saved);
      setHydrated(true);
    },
    [character.id, checkPaintings],
  );

  /** Người dùng đã gõ hay đã gửi gì chưa: rồi thì kết quả tới muộn từ máy chủ không được đổi cuộc dưới tay họ. */
  const touchedRef = useRef(false);
  const loadRunRef = useRef(0);

  // Mở cuộc trò chuyện (Phase 12). Có ?c=<mã> thì đúng cuộc đó, không thì cuộc gần nhất với nhân vật này, chưa có thì cuộc
  // mới. Bản nhớ ở máy hiện ngay; bản của máy chủ tới sau thì ghép vào (lượt chat ở máy khác).
  const openConversation = useCallback(
    async (wanted: string | null) => {
      const run = ++loadRunRef.current;
      const live = () => loadRunRef.current === run;
      touchedRef.current = false;
      setHistoryNotice(null);
      const known = wanted ? readLocal(wanted) : latestLocal(character.id);
      const local = known?.characterId === character.id ? known : null;
      if (local) showConversation(local.id, local.messages);

      const startNew = () => showConversation(newId(), []);
      let timer: ReturnType<typeof setTimeout> | undefined;
      if (!local) {
        timer = setTimeout(() => {
          if (!live()) return;
          setHistoryNotice("failed");
          startNew();
        }, HISTORY_WAIT_MS);
      }
      // Cuộc vừa bấm "mới" chưa có lời nào thì máy chủ chưa biết: khỏi hỏi.
      if (wanted && local && !local.synced && local.messages.length === 0) return;

      const r = wanted ? await loadConversation(wanted) : await loadLatest(character.id);
      clearTimeout(timer);
      if (!live()) return;
      if (r.kind === "auth") {
        goLogin();
        return;
      }
      if (r.kind === "error") {
        setHistoryNotice("failed");
        if (!convIdRef.current) startNew();
        return;
      }
      if (r.kind !== "ok") {
        if (r.kind === "none" && local) return; // cuộc mới ở máy này, chưa lên máy chủ
        if (touchedRef.current || busyRef.current) return;
        if (!wanted) {
          if (!convIdRef.current) startNew();
          return;
        }
        convIdRef.current = null;
        await openConversation(null);
        setHistoryNotice("missing");
        return;
      }
      const c = r.conversation;
      if (c.characterId !== character.id) {
        // Mã đúng nhưng của nhân vật khác (URL bị sửa tay): sang đúng nhân vật.
        window.location.replace(`/tro-chuyen/${c.characterId}?c=${c.id}`);
        return;
      }
      setHistoryNotice(null);
      if (busyRef.current) return;
      const switching = convIdRef.current !== c.id;
      if (switching && touchedRef.current) return;
      if (switching && local && local.updatedAt > c.updatedAt) return; // cuộc ở máy này mới hơn, đang chờ lưu
      if (!switching && sameTurns(c.messages, shownRef.current)) return;
      showConversation(c.id, c.messages);
    },
    [character.id, showConversation],
  );

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("c");
    void openConversation(isConversationId(wanted) ? wanted : null);
    const latest = () => {
      if (!busyRef.current) void openConversation(null);
    };
    window.addEventListener(OPEN_LATEST_EVENT, latest);
    const offGone = onConversationGone((id) => {
      if (id === convIdRef.current) setHistoryNotice("gone");
    });
    return () => {
      loadRunRef.current++;
      paintingCheckRef.current++;
      window.removeEventListener(OPEN_LATEST_EVENT, latest);
      offGone();
    };
  }, [openConversation]);

  // Lời gọi minh họa bị chặn (vượt giới hạn / phiên đăng nhập đã hết): báo trong vùng minh họa hoặc mời đăng nhập lại.
  useEffect(
    () =>
      onApiNotice((n) => {
        if (n.type === "auth-required") {
          goLogin();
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

  // Lưu những lượt đã hoàn tất (bỏ qua lượt đang chạy / bị lỗi), kèm minh họa của từng lượt: ở máy ngay, lên tài khoản bằng
  // request riêng (historyStore). Trong lúc chữ đang chạy các lượt đã xong không đổi nên không ghi lại.
  const shownRef = useRef<UiMessage[]>([]);
  useEffect(() => {
    const done = messages.filter((m) => !m.status);
    const before = shownRef.current;
    shownRef.current = done;
    if (!hydrated || !convId || convIdRef.current !== convId) return;
    if (before.length === done.length && before.every((m, i) => m === done[i])) return;
    saveConversation(
      convId,
      character.id,
      done.map(({ id, role, text, media }) => (media?.length ? { id, role, text, media } : { id, role, text })),
    );
  }, [messages, hydrated, convId, character.id]);

  // Hủy luồng chat, giọng đọc, yêu cầu đạo diễn và vẽ tranh khi rời trang (kể cả đổi nhân vật, AC6).
  useEffect(() => {
    const pJobs = paintingJobsRef.current;
    const dJobs = directorJobsRef.current;
    return () => {
      abortRef.current?.abort();
      stopVoice({ clearPaused: true });
      for (const job of dJobs) job.abort();
      for (const job of pJobs) job.abort();
    };
  }, [character.id]);

  // Nếu người dùng đã bật công tắc giọng đọc từ trước và mở cuộc trò chuyện mới: tự phát lời chào từ file thu sẵn (AC7).
  useEffect(() => {
    if (!hydrated || messages.length > 0 || !character.greeting) return;
    if (greetingAutoPlayedRef.current === character.id) return;
    if (!getTtsEnabled()) return;
    greetingAutoPlayedRef.current = character.id;
    const t = setTimeout(() => {
      if (busyRef.current || !getTtsEnabled()) return;
      void playGreetingVoice(character.id, false);
    }, 950);
    return () => clearTimeout(t);
  }, [hydrated, messages.length, character.id, character.greeting]);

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
      stopVoice({ clearPaused: true });
      stickToBottomRef.current = true;
      setMessages([...history, { id: replyId, role: "model", text: "", status: "streaming" }]);

      const pacer = createPacer((piece) => {
        if (runIdRef.current !== runId) return;
        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, text: m.text + piece } : m)));
      });
      ac.signal.addEventListener("abort", () => pacer.cancel(), { once: true });

      // AI Đạo diễn chạy song song với lời thoại: không chờ, không chặn; lỗi thì chỉ là không có minh họa.
      // Lượt mới KHÔNG hủy đạo diễn hay lượt vẽ tranh của lượt trước: minh họa tới muộn (sa bàn, ảnh, tranh) vẫn gắn
      // vào đúng lượt của nó, không chiếm vùng minh họa của lượt mới (Phase 5 AC6, Phase 8 AC6).
      setSeekingPainting(false);
      const dac = new AbortController();
      directorJobsRef.current.add(dac);
      const paintingJob: { ac: AbortController | null } = { ac: null };
      let chatFailed = false;
      let markSpoken: () => void = () => {};
      const spoken = new Promise<void>((resolve) => (markSpoken = resolve));
      const question = history[history.length - 1]?.text ?? "";
      setSeeking(!isSmallTalk(question));
      // Sa bàn đang mở lúc gửi câu hỏi, để câu nối tiếp ("rồi sao nữa") chọn được giai đoạn kế.
      const open = openSaBanRef.current;

      // Gắn minh họa vào lượt đáp: sa bàn, ảnh tư liệu và tranh AI là các phần riêng, không ghi đè nhau.
      const attach = (ref: { kind: "image"; id: string } | PaintingRef | SaBanRef) =>
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replyId ? { ...m, media: [...(m.media ?? []).filter((r) => r.kind !== ref.kind), ref] } : m,
          ),
        );
      // Minh họa vừa gắn: lượt đang hỏi thì hiện ngay ở vùng minh họa; lượt đã cũ thì chờ người dùng bấm "Có tư liệu".
      const reveal = () => {
        if (runIdRef.current === runId) setActiveMediaMsgId(replyId);
        else setLateMedia((prev) => new Set(prev).add(replyId));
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
          // Tranh tới muộn (người dùng đã hỏi câu mới): gắn vào lượt cũ, không chiếm vùng minh họa của lượt mới (AC6).
          reveal();
        })()
          .catch(() => {})
          .finally(() => {
            paintingJobsRef.current.delete(pac);
            if (runIdRef.current === runId) setSeekingPainting(false);
          });
      };

      void (async () => {
        // Chờ lời thoại ra chữ đầu (tối đa 1,5 s) rồi mới gọi đạo diễn để phần minh họa (ảnh, tranh AI)
        // không tranh chấp mạng / hạn mức lúc mở luồng chat, giữ chữ đầu không bị chậm (AC4).
        await Promise.race([spoken, new Promise<void>((resolve) => setTimeout(resolve, 1_500))]);
        if (dac.signal.aborted) return;
        const { shot, painting: paintingBrief } = await requestShot({
          characterId: character.id,
          messages: history.map(({ role, text }) => ({ role, text })),
          shown: history.flatMap((m) => m.media?.flatMap((r) => (r.kind === "image" ? [r.id] : [])) ?? []),
          open,
          signal: dac.signal,
        });
        // Thứ tự lùi: sa bàn → ảnh tư liệu → tranh AI → không minh họa.
        // Sa bàn: tải trước dữ liệu trận và nền bản đồ; không tải được thì hiện ảnh tư liệu của cùng trận (nếu có).
        let imageId = shot.kind === "image" ? shot.mediaId : null;
        if (shot.kind === "sa-ban") {
          const ok = hasSaBanData(shot.battle) && (await loadSaBan(shot.battle).then(() => true, () => false));
          if (dac.signal.aborted) return;
          if (ok) {
            await spoken;
            if (dac.signal.aborted || chatFailed) return;
            attach({ kind: "sa-ban", battle: shot.battle, stage: shot.stage });
            reveal();
            return;
          }
          imageId = shot.fallbackMediaId ?? null;
        }
        const img = imageId ? getImage(imageId) : undefined;
        if (img) {
          // Kho đã có ảnh tư liệu: ưu tiên ảnh tư liệu, không vẽ tranh AI (AC2).
          if (!(await preloadImage(imageUrl(img, 500), imageSrcSet(img, PANEL_WIDTHS), PANEL_SIZES, dac.signal))) return;
          await spoken;
          if (dac.signal.aborted || chatFailed) return;
          attach({ kind: "image", id: img.id });
          reveal();
          return;
        }
        // Kho không có ảnh và đạo diễn quyết định vẽ tranh dự phòng: chạy song song. Lượt đã cũ (người dùng hỏi câu
        // mới) thì không bắt đầu vẽ, giữ đúng chuỗi vẽ tranh như trước Phase 8.
        if (paintingBrief && !dac.signal.aborted && runIdRef.current === runId) startPainting(paintingBrief);
      })()
        .catch(() => {})
        .finally(() => {
          directorJobsRef.current.delete(dac);
          if (runIdRef.current === runId) setSeeking(false);
        });

      let rawAcc = "";
      let ttsStarted = false;
      try {
        await streamChat({
          characterId: character.id,
          messages: history.map(({ role, text }) => ({ role, text })),
          signal: ac.signal,
          onDelta: (delta) => {
            pacer.push(delta);
            markSpoken();
            rawAcc += delta;
            // Chỉ kích hoạt TTS sau khi đã có chữ đầu và tích đủ câu đầu tiên → không làm chậm TTFT (AC4, AC9).
            // Truyền rawAcc (chỉ nối thêm, không co lại) để chỉ số sentOffset ổn định; voicePlayer tự gọi normalizeForTts.
            if (getTtsEnabled()) {
              if (!ttsStarted) {
                ttsStarted = true;
                beginTurnStream(replyId, character.id);
              }
              pushTurnText(replyId, rawAcc, false);
            }
          },
        });
        if (ttsStarted && getTtsEnabled()) {
          pushTurnText(replyId, rawAcc, true);
        }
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
        // Lượt chat lỗi hoặc bị hủy: bỏ luôn minh họa và giọng đọc của lượt này.
        chatFailed = true;
        if (ttsStarted) stopVoice();
        dac.abort();
        paintingJob.ac?.abort();
        if (runIdRef.current !== runId) return;
        const code = err instanceof ClientChatError ? err.code : "INTERRUPTED";
        if (code === "ABORTED") return;
        if (code === "RATE_LIMITED") {
          setChatRetryAt(Date.now() + ((err as ClientChatError).retryAfterSec ?? 60) * 1000);
          setNow(Date.now());
        }
        if (code === "AUTH_REQUIRED") goLogin();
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
    touchedRef.current = true;
    if (getTtsEnabled()) unlockAudioContext();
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
    touchedRef.current = true;
    if (getTtsEnabled()) unlockAudioContext();
    const history = messages.filter((m) => !m.status);
    if (history.length === 0 || history[history.length - 1].role !== "user") {
      setError(null);
      return;
    }
    void run(history);
  };

  /** Cuộc trò chuyện mới (Phase 12): cuộc đang mở giữ nguyên trong Lịch sử. */
  const newConversation = () => {
    runIdRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    stopVoice({ clearPaused: true });
    for (const job of directorJobsRef.current) job.abort();
    directorJobsRef.current.clear();
    for (const job of paintingJobsRef.current) job.abort();
    paintingJobsRef.current.clear();
    setSeeking(false);
    setSeekingPainting(false);
    setActiveMediaMsgId(null);
    setLateMedia(new Set());
    setSaBanNav(null);
    busyRef.current = false;
    loadRunRef.current++;
    setHistoryNotice(null);
    setBusy(false);
    setInput("");
    showConversation(newId(), []);
    stickToBottomRef.current = true;
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Không gửi khi bộ gõ tiếng Việt (Telex/VNI/IME) đang ghép chữ.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const chatWaitSec = Math.max(0, Math.ceil((chatRetryAt - now) / 1000));
  const blocked = !online || chatWaitSec > 0 || serverWaiting;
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

  // Vùng minh họa hiện tư liệu của lượt người dùng vừa bấm "Có tư liệu", nếu không thì của lượt gần nhất có tư liệu.
  // Thứ tự lùi: sa bàn → ảnh tư liệu → tranh AI → không minh họa. Lượt cũ có video (Phase 4) hiện thẻ link mở YouTube.
  // Minh họa tới muộn (lateMedia) không tự chiếm vùng minh họa: chỉ hiện khi người dùng bấm "Có tư liệu".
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
  const paintingShown = (m: UiMessage) => (lateMedia.has(m.id) ? null : paintingOfTurn(m));
  const hasMark = (m: UiMessage) =>
    !!saBanOf(m) || !!imageOf(m, brokenImages) || !!paintingOfTurn(m) || !!videoOf(m);
  const hasMedia = (m: UiMessage) => !lateMedia.has(m.id) && hasMark(m);
  /** Tên minh họa của lượt, đọc cho trình đọc màn hình ở dấu "Có tư liệu". */
  const mediaNounOf = (m: UiMessage) =>
    saBanOf(m)
      ? "sa bàn"
      : imageOf(m, brokenImages)
        ? "ảnh tư liệu"
        : paintingOfTurn(m)
          ? "tranh minh họa"
          : videoOf(m)
            ? "link đoạn video cũ"
            : "tư liệu";
  // Ổn định qua các lần render (chỉ dùng hàm set state) để bong bóng lời thoại được memo, gõ phím không vẽ lại cả danh sách.
  // Bấm "Có tư liệu": sa bàn mở lại đúng giai đoạn AI Đạo diễn chọn cho lượt đó.
  const showMediaOf = useCallback((id: string) => {
    setLateMedia((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setSaBanNav(null);
    setActiveMediaMsgId(id);
  }, []);
  const withMedia = messages.filter(hasMedia);
  const shownMsg =
    withMedia.find((m) => m.id === activeMediaMsgId) ?? (withMedia.length > 0 ? withMedia[withMedia.length - 1] : null);
  const shownSaBan = shownMsg ? saBanOf(shownMsg) : null;
  const saBanTurn = shownSaBan ? shownMsg!.id : null;
  const saBanBattle = shownSaBan?.battle ?? null;
  const saBanStage = shownSaBan ? (saBanNav?.msgId === saBanTurn ? saBanNav!.stage : shownSaBan.stage) : null;
  // Đối tượng ổn định (chỉ đổi khi đổi trận / giai đoạn / lượt) để khung minh họa được memo, gõ phím không vẽ lại bản đồ.
  const panelSaBan = useMemo(
    () => (saBanTurn && saBanBattle && saBanStage ? { turn: saBanTurn, battle: saBanBattle, stage: saBanStage } : null),
    [saBanTurn, saBanBattle, saBanStage],
  );
  const openCode = panelSaBan ? saBanCode(panelSaBan.battle, panelSaBan.stage) : null;
  useEffect(() => {
    openSaBanRef.current = openCode;
  }, [openCode]);
  const changeSaBanStage = useCallback((turn: string, stage: string) => setSaBanNav({ msgId: turn, stage }), []);
  const panelImage = shownMsg ? imageOf(shownMsg, brokenImages) : null;
  const panelPainting = shownMsg ? paintingShown(shownMsg) : null;
  const legacyVideo = shownMsg ? videoOf(shownMsg) : null;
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
  const playTurnVoice = useCallback(
    (turnId: string, text: string) => {
      void playOrReplayTurn(turnId, character.id, text);
    },
    [character.id],
  );
  // "Báo sai sử" (Phase 12): gửi kèm nhân vật, câu hỏi và đúng lời đáp bị báo.
  const reportTurn = useCallback(
    (turnId: string) => {
      const list = shownRef.current;
      const i = list.findIndex((m) => m.id === turnId);
      if (i < 0) return;
      const question = list.slice(0, i).reverse().find((m) => m.role === "user")?.text ?? null;
      openFeedback({ characterId: character.id, question, reply: list[i].text });
    },
    [character.id],
  );
  const stopTurnVoice = useCallback(() => {
    stopVoice();
  }, []);

  return (
    // chat-root: cao bằng màn hình trừ thanh trên cùng; trên điện thoại thanh chung ẩn (globals.css, Phase 12).
    <div className="chat-root flex h-[calc(100dvh-var(--topbar-h))] flex-col">
      {/* Thanh đầu: sơn then, nền đặc (không kính mờ). */}
      <header className="lacquer-bar on-then shrink-0">
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-1.5 py-1.5 sm:gap-3 sm:px-6 sm:py-2.5">
          <TransitionLink
            href="/"
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded px-2 text-sm text-cream-muted transition-colors hover:text-quy"
            aria-label="Về trang chọn nhân vật"
          >
            <BackMark />
            <img src="/nhan-dien/logo-nho.webp" alt="" width={224} height={224} className="hidden h-11 w-11 sm:block" />
            <span className="hidden sm:inline">Chọn người khác</span>
          </TransitionLink>
          <Portrait character={character} face className="h-10 w-9 shrink-0 sm:h-12 sm:w-11" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-[1.05rem] leading-tight text-quy sm:text-2xl">{character.name}</h1>
            <p className="truncate text-[13px] text-cream-muted">{character.title}</p>
          </div>
          <button
            type="button"
            onClick={newConversation}
            disabled={messages.length === 0 && !error}
            aria-label="Cuộc trò chuyện mới"
            className="min-h-11 shrink-0 rounded-md border border-dong/60 px-2 text-[13px] text-quy transition hover:border-quy hover:bg-quy/10 active:scale-[0.97] disabled:border-dong/30 disabled:text-cream-muted disabled:hover:bg-transparent sm:px-3 sm:text-sm"
          >
            <span className="sm:hidden">Cuộc mới</span>
            <span className="hidden sm:inline">Cuộc trò chuyện mới</span>
          </button>
          {/* Phase 12, phương án A: trên điện thoại thanh chung ẩn, nút mục lục nằm ở đây. */}
          <MenuButton className="md:hidden" />
        </div>
      </header>
      {/* Thông báo AI, link về dữ liệu trò chuyện và hai nút âm thanh độc lập (Phase 10). */}
      <div className="shrink-0 border-b border-line bg-paper-deep/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <AiNotice short className="min-w-0" />
            <button
              type="button"
              onClick={() => setNoticeOpen(true)}
              className="text-[13px] text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar"
            >
              Về dữ liệu trò chuyện
            </button>
          </div>
          <ChatAudioBar />
        </div>
      </div>

      {/* Thân: cột chat + vùng minh họa */}
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-0 md:flex-row md:gap-6 md:px-6 md:py-4">
        <IllustrationPanel
          saBan={panelSaBan}
          onSaBanStage={changeSaBanStage}
          image={panelImage}
          painting={panelPainting}
          legacyVideo={legacyVideo}
          seeking={seeking}
          seekingPainting={seekingPainting}
          earlier={panelEarlier}
          onBroken={markBroken}
          onPaintingBroken={markPaintingBroken}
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
                <ModelBubble
                  name={character.title}
                  characterId={character.id}
                  text={character.greeting}
                  className="fade-in"
                  turnId={GREETING_TURN_ID}
                  voiceActive={voice.activeTurnId === GREETING_TURN_ID}
                  voiceLoading={voice.activeTurnId === GREETING_TURN_ID && voice.status === "loading"}
                  voiceCached
                  onPlayVoice={playTurnVoice}
                  onStopVoice={stopTurnVoice}
                />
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
                    mediaNoun={mediaNounOf(m)}
                    mediaActive={shownMsg?.id === m.id}
                    turnId={m.id}
                    onShowMedia={showMediaOf}
                    paintingLost={paintingLost(m)}
                    voiceActive={voice.activeTurnId === m.id}
                    voiceLoading={voice.activeTurnId === m.id && voice.status === "loading"}
                    voiceCached={voice.cacheVersion >= 0 && hasCachedTurnAudio(m.id)}
                    onPlayVoice={playTurnVoice}
                    onStopVoice={stopTurnVoice}
                    onReport={reportTurn}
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

          {/* Lịch sử theo tài khoản (Phase 12): đang tải, chưa lưu được, cuộc đã bị xóa. */}
          <HistoryLine loading={!hydrated} notice={historyNotice} sync={sync.state} onNew={newConversation} />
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
                onChange={(e) => {
                  touchedRef.current = true;
                  setInput(e.target.value);
                }}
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

      {/* Xem lại thông báo dữ liệu (Phase 7; Phase 12 cập nhật nội dung theo tài khoản). */}
      {noticeOpen && <ConsentDialog mode="read" onClose={() => setNoticeOpen(false)} />}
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
  mediaNoun = "tư liệu",
  mediaActive = false,
  turnId,
  onShowMedia,
  paintingLost = false,
  voiceActive = false,
  voiceLoading = false,
  voiceCached = false,
  onPlayVoice,
  onStopVoice,
  onReport,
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
  /** Tên minh họa của lượt (vd "ảnh tư liệu"), đọc cho trình đọc màn hình. */
  mediaNoun?: string;
  mediaActive?: boolean;
  /** Mã lượt đáp, truyền lại cho onShowMedia và giọng đọc. */
  turnId?: string;
  onShowMedia?: (turnId: string) => void;
  /** Lượt này từng có tranh AI nhưng tranh không còn trên máy chủ (Phase 7). */
  paintingLost?: boolean;
  voiceActive?: boolean;
  voiceLoading?: boolean;
  voiceCached?: boolean;
  onPlayVoice?: (turnId: string, text: string) => void;
  onStopVoice?: () => void;
  /** Báo sai sử cho lượt này (Phase 12); lời chào không có. */
  onReport?: (turnId: string) => void;
}) {
  const shown = cleanModelText(text, characterId);
  const canPlayVoice = !!turnId && !!shown && (!streaming || voiceActive);
  return (
    <article className={`max-w-[92%] self-start sm:max-w-[85%] ${className}`}>
      <p className="font-display mb-1 text-[15px] text-cinnabar">{name}</p>
      <div className="loi-thoai frame-double rounded-lg bg-scroll px-4 py-3 text-[15.5px] leading-relaxed sm:text-base">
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
      {(hasMedia || canPlayVoice) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {hasMedia && (
            // Dấu "Có tư liệu" đóng xuống như ấn son khi xuất hiện (CSS .stamp-in), nảy nhẹ khi được chọn.
            // Hình nhỏ nhưng vùng bấm cao 44px (lớp ::before nới ra trên dưới).
            <m.button
              type="button"
              onClick={() => turnId && onShowMedia?.(turnId)}
              aria-pressed={mediaActive}
              aria-label={`Có tư liệu: hiện ${mediaNoun} của câu trả lời này ở khung minh họa`}
              initial={false}
              animate={{ scale: mediaActive ? [1.12, 1] : 1 }}
              transition={{ type: "spring", stiffness: 480, damping: 22 }}
              whileTap={{ scale: 0.94 }}
              className={`stamp-in relative inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[13px] transition-colors before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${
                mediaActive
                  ? "border-cinnabar bg-cinnabar text-scroll"
                  : "border-cinnabar/50 bg-scroll text-cinnabar hover:bg-cinnabar/5"
              }`}
            >
              <span aria-hidden className={`inline-block h-2 w-2 rotate-45 ${mediaActive ? "bg-scroll" : "bg-cinnabar"}`} />
              Có tư liệu
            </m.button>
          )}
          {canPlayVoice && (
            <button
              type="button"
              onClick={() => (voiceActive ? onStopVoice?.() : turnId && onPlayVoice?.(turnId, shown))}
              aria-pressed={voiceActive}
              aria-label={
                voiceActive
                  ? `Dừng giọng đọc của ${name}`
                  : voiceCached
                    ? `Nghe lại lời của ${name}`
                    : `Nghe lời của ${name}`
              }
              className={`relative inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[13px] transition-colors active:scale-[0.97] before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] ${
                voiceActive
                  ? "border-cinnabar bg-cinnabar text-scroll"
                  : "border-line bg-scroll text-ink-soft hover:border-cinnabar/50 hover:text-cinnabar"
              }`}
            >
              {voiceActive ? <StopIcon /> : <PlayIcon />}
              <span>{voiceActive ? (voiceLoading ? "Đang tải giọng…" : "Dừng đọc") : voiceCached ? "Nghe lại" : "Nghe"}</span>
            </button>
          )}
          {onReport && turnId && shown && !streaming && !broken && (
            <button
              type="button"
              onClick={() => onReport(turnId)}
              className="relative px-1 py-0.5 text-[13px] text-ink-soft underline decoration-ink-faint/40 underline-offset-2 transition-colors before:absolute before:-inset-y-2.5 before:inset-x-0 before:content-[''] hover:text-cinnabar hover:decoration-cinnabar"
            >
              Báo sai sử
            </button>
          )}
        </div>
      )}
    </article>
  );
});

/** Một dòng nhỏ trên ô nhập về việc lưu lịch sử. Không chặn trò chuyện. */
function HistoryLine({
  loading,
  notice,
  sync,
  onNew,
}: {
  loading: boolean;
  notice: "failed" | "missing" | "gone" | null;
  sync: "ok" | "retry" | "full";
  onNew: () => void;
}) {
  const text =
    notice === "gone"
      ? "Cuộc trò chuyện này đã bị xóa khỏi tài khoản nên lượt mới không được lưu."
      : sync === "full"
        ? "Tài khoản đã đủ số lượt lưu tối đa. Xóa bớt cuộc cũ ở trang Lịch sử để lưu tiếp; lượt mới tạm giữ ở máy này."
        : sync === "retry"
          ? "Chưa lưu được lên tài khoản. Lượt vừa rồi vẫn giữ ở máy này và sẽ tự lưu khi kết nối lại."
          : notice === "missing"
            ? "Cuộc trò chuyện trong đường dẫn không còn trong tài khoản."
            : notice === "failed"
              ? "Chưa tải được lịch sử từ tài khoản. Bạn cứ trò chuyện, lịch sử cũ vẫn còn trên máy chủ."
              : loading
                ? "Đang mở lịch sử…"
                : null;
  if (!text) return null;
  return (
    <p role="status" className="status-line fade-in mx-3 mb-2 rounded bg-paper-deep/80 px-3 py-2 text-sm text-ink-soft md:mx-0">
      {text}
      {notice === "gone" && (
        <button type="button" onClick={onNew} className="ml-2 text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar">
          Mở cuộc mới
        </button>
      )}
    </p>
  );
}

const UserBubble = memo(function UserBubble({ text }: { text: string }) {
  return (
    <article className="max-w-[88%] self-end sm:max-w-[75%]">
      <p className="mb-1 text-right text-[13px] text-ink-faint">Bạn</p>
      <div className="loi-thoai rounded-lg bg-ink/90 px-4 py-2.5 text-[15.5px] leading-relaxed text-scroll sm:text-base">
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
