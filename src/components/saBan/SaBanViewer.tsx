"use client";

import { useId } from "react";
import { MapArea, ScrollCue, StepButton, useStageNav } from "@/components/saBan/SaBanPanel";
import { SaBanLegend, StageSources } from "@/components/saBan/SaBanNotes";
import { useSaBanData } from "@/components/saBan/useSaBanData";
import { getBattleInfo } from "@/lib/saBan/catalog";

// Sa bàn ở chế độ xem lớn (Phase 8), nằm trong <dialog> của MediaViewer.
// Máy tính: bản đồ lớn bên trái, cột phải có danh sách giai đoạn, diễn biến, nguồn, chú giải.
// Điện thoại: bản đồ ở trên, phần chữ cuộn bên dưới. Giai đoạn dùng chung với khung minh họa.

export default function SaBanViewer({
  turn,
  battle,
  stage,
  onStage,
  onClose,
}: {
  turn: string;
  battle: string;
  stage: string;
  onStage: (turn: string, stage: string) => void;
  onClose: () => void;
}) {
  const info = getBattleInfo(battle);
  const sumId = useId();
  const titleId = useId();
  const { data, failed, retry } = useSaBanData(battle);
  const nav = useStageNav(info ?? { id: "", name: "", year: 0, topic: null, stages: [{ id: "", title: "", short: "", when: "" }] }, stage, (s) =>
    onStage(turn, s),
  );
  if (!info) return null;
  const st = data?.battle.stages[nav.idx];
  return (
    <div
      onKeyDown={nav.onKeyDown}
      aria-keyshortcuts="ArrowLeft ArrowRight"
      className="flex h-full min-h-0 flex-col md:flex-row"
    >
      <div className="relative h-[46dvh] shrink-0 md:h-auto md:min-h-0 md:flex-1">
        <MapArea
          data={data}
          failed={failed}
          retry={retry}
          stage={nav.idx}
          big
          label={`Sa bàn ${info.name}. Giai đoạn ${nav.idx + 1}/${nav.n}: ${nav.cur.title}`}
          describedBy={sumId}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-line md:w-[23rem] md:flex-none md:border-t-0 md:border-l">
        <div className="flex shrink-0 items-start gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-xl leading-tight text-balance text-ink">
              {info.name}
            </h2>
            <p aria-live="polite" className="mt-1 text-sm font-semibold text-pretty text-cinnabar">
              Giai đoạn {nav.idx + 1}/{nav.n}: {nav.cur.title}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="min-h-11 shrink-0 rounded-md border border-line px-3 text-sm text-ink-soft hover:bg-paper-deep"
          >
            Đóng
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2">
          <StepButton dir={-1} disabled={nav.idx === 0} onClick={() => nav.step(-1)} />
          <StepButton dir={1} disabled={nav.idx === nav.n - 1} onClick={() => nav.step(1)} />
          <p className="ml-auto hidden text-xs text-ink-faint md:block">Phím mũi tên trái, phải cũng đổi giai đoạn.</p>
        </div>
        <ScrollCue className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <nav aria-labelledby={titleId}>
            <ol className="space-y-0.5">
              {info.stages.map((s, i) => {
                const on = i === nav.idx;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-current={on ? "step" : undefined}
                      onClick={() => onStage(turn, s.id)}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left text-sm transition-colors ${
                        on ? "bg-cinnabar/10 text-ink" : "text-ink-soft hover:bg-paper-deep"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`grid h-6 w-6 shrink-0 place-items-center rounded-sm text-xs ${
                          on ? "bg-cinnabar text-seal-ink" : "border border-line text-ink-soft"
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className={on ? "font-semibold text-pretty" : "text-pretty"}>{s.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          {st && data && (
            <>
              <p id={sumId} className="mt-3 text-[15px] leading-relaxed text-ink">
                <span className="text-ink-soft">{st.time}.</span> {st.summary}
              </p>
              <div className="mt-4">
                <StageSources sources={st.sources} />
              </div>
              <div className="mt-4 border-t border-line/70 pt-3">
                <SaBanLegend battle={data.battle} base={data.base} />
              </div>
            </>
          )}
        </ScrollCue>
      </div>
    </div>
  );
}
