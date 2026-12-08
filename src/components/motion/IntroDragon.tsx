"use client";

import { useEffect, useRef, useState } from "react";
import { setSfxEnabled } from "@/lib/client/audioPrefs";
import { playIntroSfx, probeIntroAutoplay, stopIntroSfx, unlockAudioContext } from "@/lib/client/sfxPlayer";
import { whenLoaded } from "./afterLoad";
import { bayIntro, dungBay, nap } from "./rong/dieuKhien";

/** Mốc (giây): kịch bản rồng hết ở HET; cả intro phải xong trước TRAN; nạp muộn thì phát nhanh hơn, tối đa NHANH lần. */
const HET = 4.6;
const TRAN = 4.65;
const NHANH = 1.25;

interface IntroClock {
  t0: number;
  rate: number;
  startedAt: number;
}

/**
 * Nạp bộ máy rồng và gắn tiếng hiệu ứng cho intro (Phase 10).
 * Hiện nút loa nhỏ trong lúc intro đang chạy: bấm nút loa bật/tắt tiếng khớp đúng mốc rồng mà không bỏ qua intro (AC2).
 */
export function IntroDragon() {
  const [introActive, setIntroActive] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const clockRef = useRef<IntroClock | null>(null);
  const wantSoundRef = useRef(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const html = document.documentElement;
    const troi = () => (performance.now() - ((window as { __introT0?: number }).__introT0 ?? 0)) / 1000;
    if (html.dataset.intro !== "play" || troi() > 1.6) {
      void whenLoaded().then(nap);
      return;
    }

    setIntroActive(true);
    let alive = true;
    // Thử mở khóa sớm ngay ở t = 0: nếu trình duyệt cho tự phát thì bật biểu tượng loa và nạp sẵn tiếng ngay.
    void probeIntroAutoplay().then((allowed) => {
      if (alive && allowed) {
        wantSoundRef.current = true;
        setSoundOn(true);
      }
    });
    let cho: ReturnType<typeof setTimeout> | undefined;
    const onDone = () => {
      alive = false;
      dungBay();
      stopIntroSfx(0.12);
      setIntroActive(false);
      setSoundOn(false);
    };
    window.addEventListener("dvhk-intro-done", onDone, { once: true });

    void nap().then((ok) => {
      if (!ok) return;
      const bay = () => {
        if (html.dataset.intro !== "play") return;
        const e = troi();
        const t0 = Math.min(0.88, e);
        const rate = Math.max(1, (HET - t0) / (TRAN - e));
        if (e >= TRAN || rate > NHANH) return; // nạp muộn quá: để intro mờ dần như thường

        const startedAt = performance.now();
        clockRef.current = { t0, rate, startedAt };
        const getCur = () => t0 + ((performance.now() - startedAt) / 1000) * rate;

        bayIntro(t0, rate, (s) => {
          if (s === "first" && html.dataset.intro === "play") {
            html.dataset.intro = "fly";
            // Thử phát tiếng khớp rồng nếu người dùng đã bật tiếng ở intro hoặc từng bật trước đó và trình duyệt cho phép.
            void playIntroSfx(getCur, rate, wantSoundRef.current).then((played) => {
              if (played) setSoundOn(true);
            });
          }
          if (s === "burn" && html.dataset.intro === "fly") html.dataset.intro = "burn";
          if (s === "end") {
            html.dataset.intro = "done";
            stopIntroSfx(0.14);
            setIntroActive(false);
            setSoundOn(false);
            window.removeEventListener("dvhk-intro-done", onDone);
          }
        });
      };
      cho = setTimeout(bay, Math.max(0, 0.6 - troi()) * 1000);
    });

    return () => {
      alive = false;
      clearTimeout(cho);
      window.removeEventListener("dvhk-intro-done", onDone);
      stopIntroSfx(0.08);
    };
  }, []);

  if (!introActive) return null;

  const toggleIntroSound = () => {
    if (soundOn) {
      wantSoundRef.current = false;
      setSoundOn(false);
      setSfxEnabled(false);
      stopIntroSfx(0.08);
      return;
    }
    wantSoundRef.current = true;
    setSfxEnabled(true);
    unlockAudioContext();
    const clk = clockRef.current;
    if (clk) {
      const getCur = () => clk.t0 + ((performance.now() - clk.startedAt) / 1000) * clk.rate;
      void playIntroSfx(getCur, clk.rate, true).then((played) => {
        if (played) setSoundOn(true);
      });
    } else {
      // Người dùng bấm nút loa trong 0,6 s đầu trước khi rồng rời logo: đánh dấu sẵn để phát ngay khi rồng bắt đầu bay.
      setSoundOn(true);
    }
  };

  return (
    <button
      type="button"
      data-intro-audio=""
      onClick={toggleIntroSound}
      aria-pressed={soundOn}
      aria-label={soundOn ? "Tắt tiếng mở đầu" : "Bật tiếng mở đầu"}
      title={soundOn ? "Tắt tiếng mở đầu" : "Bật tiếng mở đầu"}
      className="intro-audio-btn on-then"
    >
      <IntroSpeakerMark on={soundOn} />
    </button>
  );
}

function IntroSpeakerMark({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden focusable="false">
      <path
        d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {on ? (
        <>
          <path d="M13.5 7.3a3.6 3.6 0 0 1 0 5.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M15.8 5.2a6.4 6.4 0 0 1 0 9.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : (
        <path d="M13.5 7.5 17 12.5M17 7.5 13.5 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}
