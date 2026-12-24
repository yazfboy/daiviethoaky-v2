"use client";

import { applySfx, applyTts, useAudioPrefs } from "@/components/AudioControls";
import { setTextSize, useTextSize } from "@/lib/client/textSizePref";
import { TEXT_SIZES } from "@/lib/textSize";
import { BTN_PRIMARY, Dialog } from "./Dialog";
import { closePanel } from "./uiStore";

/** Cài đặt (Phase 12): cùng một chỗ nhớ với nút loa và công tắc giọng đọc cũ, nên đổi bên nào bên kia cũng đổi theo. */
export function SettingsDialog() {
  const { sfx, tts } = useAudioPrefs();
  const size = useTextSize();
  return (
    <Dialog title="Cài đặt" onClose={closePanel}>
      <div className="mt-3 divide-y divide-line">
        <Switch label="Tiếng hiệu ứng" note="Tiếng rồng gầm và tiếng lửa" on={sfx} onChange={applySfx} />
        <Switch label="Giọng đọc" note="Đọc lời đáp của nhân vật thành tiếng, giọng do AI tạo" on={tts} onChange={applyTts} />
        <fieldset className="py-4">
          <legend className="float-left text-[15.5px] text-ink">Cỡ chữ lời thoại</legend>
          <div className="clear-both flex flex-wrap gap-2 pt-2.5">
            {TEXT_SIZES.map((s) => (
              <label
                key={s.id}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line px-4 text-[15px] text-ink-soft transition-colors hover:border-ink-faint has-checked:border-cinnabar has-checked:bg-cinnabar has-checked:text-scroll has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cinnabar"
              >
                <input type="radio" name="co-chu" value={s.id} checked={size === s.id} onChange={() => setTextSize(s.id)} className="sr-only" />
                {s.label}
              </label>
            ))}
          </div>
          <p className="loi-thoai mt-3 rounded bg-paper-deep/50 px-3 py-2 text-[15.5px] leading-relaxed text-ink sm:text-base">
            Lời thoại sẽ hiện cỡ chữ này.
          </p>
        </fieldset>
      </div>
      <p className="text-[13.5px] text-ink-faint">Các lựa chọn được nhớ trong trình duyệt này.</p>
      <div className="mt-5">
        <button type="button" className={BTN_PRIMARY} onClick={closePanel}>
          Xong
        </button>
      </div>
    </Dialog>
  );
}

function Switch({ label, note, on, onChange }: { label: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left">
      <span>
        <span className="block text-[15.5px] text-ink">{label}</span>
        <span className="block text-[13.5px] leading-snug text-ink-faint">{note}</span>
      </span>
      <span
        aria-hidden
        className={`min-w-14 shrink-0 rounded border px-3 py-1.5 text-center text-[13.5px] ${on ? "border-cinnabar bg-cinnabar text-scroll" : "border-line text-ink-soft"}`}
      >
        {on ? "Bật" : "Tắt"}
      </span>
    </button>
  );
}
