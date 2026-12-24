"use client";

import { useSyncExternalStore } from "react";
import {
  getAudioPrefsSnapshot,
  getServerAudioPrefsSnapshot,
  setSfxEnabled,
  setTtsEnabled,
  subscribeAudioPrefs,
} from "@/lib/client/audioPrefs";
import { stopAllSfx, unlockAudioContext } from "@/lib/client/sfxPlayer";
import {
  getServerVoiceSnapshot,
  getVoiceSnapshot,
  stopVoice,
  subscribeVoice,
} from "@/lib/client/voicePlayer";

/** Hook đọc trạng thái bật/tắt tiếng hiệu ứng và giọng đọc (nhớ trong localStorage, đồng bộ toàn app). */
export function useAudioPrefs() {
  return useSyncExternalStore(subscribeAudioPrefs, getAudioPrefsSnapshot, getServerAudioPrefsSnapshot);
}

/** Hook đọc trạng thái phát giọng đọc hiện tại. */
export function useVoiceState() {
  return useSyncExternalStore(subscribeVoice, getVoiceSnapshot, getServerVoiceSnapshot);
}

/** Bật/tắt tiếng hiệu ứng: dùng chung cho các nút loa và mục Cài đặt (Phase 12). */
export function applySfx(on: boolean): void {
  setSfxEnabled(on);
  if (!on) stopAllSfx();
  else unlockAudioContext();
}

/** Bật/tắt giọng đọc: dùng chung cho công tắc ở màn chat và mục Cài đặt (Phase 12). */
export function applyTts(on: boolean): void {
  setTtsEnabled(on);
  if (!on) stopVoice({ clearPaused: true });
  else unlockAudioContext();
}

/** Nút loa nhỏ gọn tắt/bật tiếng hiệu ứng ở chân trang chủ (mặc định bật, không tải trước file tiếng nào). */
export function HomeSfxToggle({ className = "" }: { className?: string }) {
  const { sfx } = useAudioPrefs();
  const toggle = () => applySfx(!sfx);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={sfx}
      aria-label={sfx ? "Tắt tiếng hiệu ứng rồng và lửa" : "Bật tiếng hiệu ứng rồng và lửa"}
      title={sfx ? "Tiếng hiệu ứng: đang bật (bấm để tắt)" : "Tiếng hiệu ứng: đang tắt (bấm để bật)"}
      className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition active:scale-[0.96] ${
        sfx
          ? "border-dong/50 text-quy hover:border-quy hover:bg-quy/10"
          : "border-then-line text-cream-muted hover:border-dong/60 hover:text-cream"
      } ${className}`}
    >
      <SpeakerIcon on={sfx} className="h-4 w-4 shrink-0" />
    </button>
  );
}

/** Hai nút điều khiển độc lập ở thanh phụ màn chat: nút loa gọn cho hiệu ứng và công tắc giọng đọc (AC3, AC6, AC8). */
export function ChatAudioBar() {
  const { sfx, tts } = useAudioPrefs();
  const voice = useVoiceState();

  const toggleSfx = () => applySfx(!sfx);
  const toggleTts = () => applyTts(!tts);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 py-0.5">
      <button
        type="button"
        onClick={toggleSfx}
        aria-pressed={sfx}
        aria-label={sfx ? "Tắt tiếng hiệu ứng rồng và lửa" : "Bật tiếng hiệu ứng rồng và lửa"}
        title={sfx ? "Tiếng hiệu ứng: đang bật (bấm để tắt)" : "Tiếng hiệu ứng: đang tắt (bấm để bật)"}
        className={`inline-flex h-9 w-9 items-center justify-center rounded border transition active:scale-[0.96] ${
          sfx
            ? "border-line bg-scroll text-ink hover:border-ink-soft"
            : "border-line/70 bg-transparent text-ink-faint hover:border-line hover:text-ink-soft"
        }`}
      >
        <SpeakerIcon on={sfx} className="h-4 w-4 shrink-0" />
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={tts}
        onClick={toggleTts}
        aria-label={tts ? "Tắt giọng đọc nhân vật" : "Bật giọng đọc nhân vật"}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded border px-2.5 text-[12.5px] transition active:scale-[0.97] ${
          tts
            ? "border-cinnabar bg-cinnabar text-scroll hover:bg-cinnabar-deep"
            : "border-cinnabar/45 bg-scroll text-cinnabar hover:bg-cinnabar/5"
        }`}
      >
        <VoiceWaveIcon on={tts} />
        <span>Giọng đọc: {tts ? "Bật" : "Tắt"}</span>
      </button>

      {voice.pausedNotice && (
        <span
          role="status"
          className="inline-flex items-center rounded border border-line bg-scroll px-2 py-0.5 text-[12px] text-ink-soft"
        >
          Giọng đọc tạm nghỉ
        </span>
      )}
    </div>
  );
}

export function SpeakerIcon({ on, className = "h-3.5 w-3.5 shrink-0" }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden focusable="false">
      <path
        d="M3.5 7.5h3l4-3.5v12l-4-3.5h-3z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {on ? (
        <path d="M13.5 6.8a4.2 4.2 0 0 1 0 6.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M13.5 7.5 17 12.5M17 7.5 13.5 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function VoiceWaveIcon({ on, className = "h-3.5 w-3.5 shrink-0" }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden focusable="false">
      <path
        d="M4 10v0M7 7v6M10 4.5v11M13 7v6M16 10v0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        opacity={on ? 1 : 0.7}
      />
      {!on && <path d="M3.5 16.5 16.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}
    </svg>
  );
}

export function StopIcon({ className = "h-3 w-3 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden focusable="false">
      <rect x="3.5" y="3.5" width="9" height="9" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function PlayIcon({ className = "h-3 w-3 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden focusable="false">
      <path d="M4.2 3.2 12.8 8l-8.6 4.8z" fill="currentColor" />
    </svg>
  );
}
