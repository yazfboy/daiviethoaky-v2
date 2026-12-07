"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { PulseStar } from "@/components/motion/DrumStar";
import { SaBanMap } from "@/components/saBan/SaBanMap";
import { SaBanLegend, StageSources } from "@/components/saBan/SaBanNotes";
import { useSaBanData } from "@/components/saBan/useSaBanData";
import { getBattleInfo, stageIndex, type BattleInfo } from "@/lib/saBan/catalog";

// Sa bàn ở khung minh họa (Phase 8). Chunk riêng: chỉ tải khi có sa bàn để hiện.
// - Máy tính: bản đồ, hàng nút Trước / Sau / Xem lớn, tên trận và giai đoạn, rồi diễn biến, nguồn, chú giải (cuộn).
// - Điện thoại 375 px: bản đồ 16:9 (tối đa 40% chiều cao màn hình) và một hàng nút cao 44 px; chú giải mở đè lên
//   bản đồ, không đẩy lời thoại; thu gọn được về dải 56 px như ảnh tư liệu.

export interface SaBanPanelProps {
  /** Mã lượt đáp có sa bàn. */
  turn: string;
  battle: string;
  stage: string;
  onStage: (turn: string, stage: string) => void;
  onOpenLarge: () => void;
  /** Chữ "Đang tìm tư liệu" khi đạo diễn đang tìm cho lượt mới. */
  seekingText?: string;
  /** Sa bàn thuộc một lượt hỏi trước. */
  earlier?: boolean;
}

/** Điều hướng giai đoạn dùng chung: chỉ số, tới/lui, phím mũi tên trái/phải. */
export function useStageNav(info: BattleInfo, stage: string, go: (stageId: string) => void) {
  const idx = Math.max(0, stageIndex(info, stage));
  const n = info.stages.length;
  const step = (d: number) => {
    const next = idx + d;
    if (next >= 0 && next < n) go(info.stages[next].id);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    }
  };
  return { idx, n, cur: info.stages[idx], step, onKeyDown };
}

export function SaBanDesktop({ turn, battle, stage, onStage, onOpenLarge, seekingText = "", earlier = false }: SaBanPanelProps) {
  const info = getBattleInfo(battle);
  const sumId = useId();
  const { data, failed, retry } = useSaBanData(battle);
  const nav = useStageNav(info ?? EMPTY, stage, (s) => onStage(turn, s));
  if (!info) return null;
  const st = data?.battle.stages[nav.idx];
  const title = `Giai đoạn ${nav.idx + 1}/${nav.n}: ${nav.cur.title}`;
  return (
    <section
      aria-label={`Sa bàn ${info.name}`}
      aria-keyshortcuts="ArrowLeft ArrowRight"
      onKeyDown={nav.onKeyDown}
      // Màn thấp (điện thoại xoay ngang): bản đồ cao cố định, cả khung cuộn được để còn bấm tới hàng nút.
      className="flex min-h-0 flex-1 flex-col [@media(max-height:500px)]:overflow-y-auto"
    >
      <div className="relative min-h-48 flex-1 border-b border-line [@media(max-height:500px)]:flex-none">
        <MapArea
          data={data}
          failed={failed}
          retry={retry}
          stage={nav.idx}
          label={`Sa bàn ${info.name}. ${title}`}
          describedBy={sumId}
        />
      </div>
      <div className="shrink-0 px-4 pt-2.5 pb-2">
        {seekingText && <SeekingLine text={seekingText} className="mb-1.5" />}
        <h2 className="font-display text-[17px] leading-tight text-ink">{info.name}</h2>
        <p aria-live="polite" className="mt-0.5 text-sm font-semibold text-pretty text-cinnabar">
          {title}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <StepButton dir={-1} disabled={nav.idx === 0} onClick={() => nav.step(-1)} />
          <StepButton dir={1} disabled={nav.idx === nav.n - 1} onClick={() => nav.step(1)} />
          <button
            type="button"
            onClick={onOpenLarge}
            className="ml-auto inline-flex min-h-11 items-center px-1 text-[13px] font-medium text-cinnabar underline decoration-cinnabar/50 underline-offset-2 hover:decoration-cinnabar"
          >
            Xem lớn
          </button>
        </div>
      </div>
      <ScrollCue className="max-h-[34dvh] min-h-0 shrink overflow-y-auto border-t border-line px-4 py-3 [@media(max-height:500px)]:max-h-none [@media(max-height:500px)]:shrink-0">
        {earlier && !seekingText && <p className="mb-1.5 text-xs text-ink-faint italic">Sa bàn này đi kèm một câu hỏi trước</p>}
        {st && data && (
          <>
            <p id={sumId} className="text-sm leading-relaxed text-ink">
              <span className="text-ink-soft">{st.time}.</span> {st.summary}
            </p>
            <div className="mt-3">
              <StageSources sources={st.sources} />
            </div>
            <div className="mt-3 border-t border-line/70 pt-3">
              <SaBanLegend battle={data.battle} base={data.base} />
            </div>
          </>
        )}
      </ScrollCue>
    </section>
  );
}

/**
 * Vùng cuộn có dấu "còn nữa": nội dung dài hơn khung (diễn biến, nguồn, chú giải) thì chữ mờ dần ở mép dưới cho tới
 * khi cuộn hết. Theo dõi cả cỡ khung lẫn cỡ nội dung (đổi giai đoạn thì nội dung dài ngắn khác nhau).
 */
export function ScrollCue({ className, children }: { className: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const check = () => setMore(o.scrollHeight - o.scrollTop - o.clientHeight > 2);
    check();
    o.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(o);
    ro.observe(i);
    return () => {
      o.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);
  return (
    <div ref={outer} data-more={more} className={`scroll-cue ${className}`}>
      <div ref={inner}>{children}</div>
    </div>
  );
}

export function SaBanMobile({
  turn,
  battle,
  stage,
  onStage,
  onOpenLarge,
  seekingText = "",
  collapsed,
  onCollapsed,
}: SaBanPanelProps & { collapsed: boolean; onCollapsed: (v: boolean) => void }) {
  const info = getBattleInfo(battle);
  const legendId = useId();
  const [legendOpen, setLegendOpen] = useState(false);
  const { data, failed, retry } = useSaBanData(battle);
  const nav = useStageNav(info ?? EMPTY, stage, (s) => onStage(turn, s));
  if (!info) return null;
  const st = data?.battle.stages[nav.idx];

  if (collapsed) {
    return (
      <div className="flex min-h-14 items-center gap-3 bg-paper-deep/50 px-4 py-1.5">
        <button
          type="button"
          onClick={() => onCollapsed(false)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
          aria-label={`Mở sa bàn ${info.name}, giai đoạn ${nav.idx + 1}/${nav.n}: ${nav.cur.title}`}
        >
          <MapMark />
          <span className="min-w-0 flex-1">
            <span className="block text-xs leading-tight font-semibold text-cinnabar">
              {seekingText ? `${seekingText}…` : `Sa bàn, giai đoạn ${nav.idx + 1}/${nav.n}: ${nav.cur.short}`}
            </span>
            <span className="block truncate text-xs text-ink-soft">{info.name}</span>
          </span>
          <span className="shrink-0 text-[13px] font-medium text-cinnabar underline underline-offset-2">Mở</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label={`Sa bàn ${info.name}`}
      aria-keyshortcuts="ArrowLeft ArrowRight"
      onKeyDown={nav.onKeyDown}
      className="bg-paper-deep/50"
    >
      {seekingText && <SeekingLine text={seekingText} className="px-4 py-1" />}
      <div className="relative aspect-video max-h-[40dvh] w-full">
        <MapArea
          data={data}
          failed={failed}
          retry={retry}
          stage={nav.idx}
          label={`Sa bàn ${info.name}. Giai đoạn ${nav.idx + 1}/${nav.n}: ${nav.cur.title}`}
          button
        />
        {legendOpen && st && data && (
          <div id={legendId} className="absolute inset-0 z-10 bg-scroll">
            <ScrollCue className="h-full overflow-y-auto px-4 py-3">
              <p className="text-sm leading-relaxed text-ink">
                <span className="font-semibold text-cinnabar">{nav.cur.title}.</span> <span className="text-ink-soft">{st.time}.</span>{" "}
                {st.summary}
              </p>
              <div className="mt-3">
                <StageSources sources={st.sources} />
              </div>
              <div className="mt-3 border-t border-line/70 pt-3">
                <SaBanLegend battle={data.battle} base={data.base} />
              </div>
            </ScrollCue>
          </div>
        )}
        {/* Đang đọc chú giải thì cất nút thu gọn, để chữ cuộn lên không chui dưới nút. */}
        {!legendOpen && (
          <button
            type="button"
            onClick={() => onCollapsed(true)}
            aria-label="Thu gọn sa bàn"
            className="absolute top-0 right-0 z-20 grid h-11 w-11 place-items-center"
          >
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded border border-line bg-scroll/95 text-cinnabar">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" focusable="false">
                <path d="M3.5 10.5 8 6l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        )}
      </div>
      <div className="flex h-11 items-center gap-0.5 border-t border-line/70 pr-1">
        <StepButton dir={-1} compact disabled={nav.idx === 0} onClick={() => nav.step(-1)} />
        <p aria-live="polite" className="min-w-0 flex-1 truncate text-center text-[13px] text-ink">
          <span className="font-semibold text-cinnabar">
            {nav.idx + 1}/{nav.n}
          </span>{" "}
          {nav.cur.short}
        </p>
        <StepButton dir={1} compact disabled={nav.idx === nav.n - 1} onClick={() => nav.step(1)} />
        <button
          type="button"
          aria-expanded={legendOpen}
          aria-controls={legendId}
          // Bản đồ chưa tải xong hoặc tải lỗi thì chưa có chú giải để mở.
          disabled={!st}
          onClick={() => setLegendOpen((v) => !v)}
          className={`inline-flex h-11 shrink-0 items-center px-2 text-[13px] font-medium underline-offset-2 disabled:text-ink-faint/60 disabled:no-underline ${
            legendOpen ? "text-ink underline" : "text-cinnabar underline decoration-cinnabar/50"
          }`}
        >
          {legendOpen ? "Đóng chú giải" : "Chú giải"}
        </button>
        <button
          type="button"
          onClick={onOpenLarge}
          className="inline-flex h-11 shrink-0 items-center px-2 text-[13px] font-medium text-cinnabar underline decoration-cinnabar/50 underline-offset-2"
        >
          Xem lớn
        </button>
      </div>
    </section>
  );
}

const EMPTY: BattleInfo = { id: "", name: "", year: 0, topic: null, stages: [{ id: "", title: "", short: "", when: "" }] };

/** Bản đồ, hoặc dòng chờ tải, hoặc lời báo tải lỗi kèm nút thử lại. */
export function MapArea({
  data,
  failed,
  retry,
  stage,
  label,
  describedBy,
  big = false,
  button = false,
}: {
  data: ReturnType<typeof useSaBanData>["data"];
  failed: boolean;
  retry: () => void;
  stage: number;
  label: string;
  describedBy?: string;
  big?: boolean;
  /** Khung chứa có nút thu gọn đè ở góc trên phải bản đồ. */
  button?: boolean;
}) {
  if (data) {
    return (
      <SaBanMap battle={data.battle} base={data.base} stage={stage} label={label} describedBy={describedBy} big={big} button={button} />
    );
  }
  return (
    <div className="absolute inset-0 grid place-items-center bg-[#efe4cc] px-4 text-center">
      {failed ? (
        <div role="alert">
          <p className="text-sm text-ink-soft">Không tải được sa bàn. Kiểm tra mạng rồi thử lại.</p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 min-h-11 rounded-md border border-dong/60 px-4 text-sm text-ink transition hover:bg-paper-deep active:scale-[0.97]"
          >
            Thử lại
          </button>
        </div>
      ) : (
        <SeekingLine text="Đang mở sa bàn" />
      )}
    </div>
  );
}

export function StepButton({
  dir,
  disabled,
  onClick,
  compact = false,
}: {
  dir: -1 | 1;
  disabled: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  const label = dir < 0 ? "Giai đoạn trước" : "Giai đoạn sau";
  const icon = (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" aria-hidden focusable="false">
      <path
        d={dir < 0 ? "M10 3.5 5.5 8l4.5 4.5" : "M6 3.5 10.5 8 6 12.5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className="grid h-11 w-11 shrink-0 place-items-center text-cinnabar transition active:scale-[0.94] disabled:text-ink-faint/50"
      >
        {icon}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-dong/60 px-3 text-sm text-ink transition hover:border-cinnabar/60 hover:bg-paper-deep active:scale-[0.97] disabled:cursor-not-allowed disabled:border-line disabled:text-ink-faint/60 disabled:hover:bg-transparent disabled:active:scale-100"
    >
      {dir < 0 && <span className="text-cinnabar">{icon}</span>}
      {dir < 0 ? "Trước" : "Sau"}
      {dir > 0 && <span className="text-cinnabar">{icon}</span>}
    </button>
  );
}

function SeekingLine({ text, className = "" }: { text: string; className?: string }): ReactNode {
  return (
    <p className={`flex items-center gap-2.5 text-[13px] text-ink-soft ${className}`} role="status">
      <PulseStar size={18} className="text-cinnabar" />
      {text}
    </p>
  );
}

/** Dấu sa bàn nhỏ cho dải thu gọn: khung bản đồ có dòng sông và mũi tên. */
function MapMark() {
  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0 rounded border border-line" aria-hidden focusable="false">
      <rect width="44" height="44" fill="#efe4cc" />
      <path d="M0 27c9-4 15 3 23 0s13-9 21-7v8c-8-2-13 4-21 7S9 31 0 35Z" fill="#c9d3cc" />
      <path d="M6 22 25 20.5V17l9 5-9 5v-3.5Z" fill="#9b2c1f" />
    </svg>
  );
}
