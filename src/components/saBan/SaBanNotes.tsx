import { useMemo } from "react";
import { LegendGlyphSvg } from "@/components/saBan/glyphs";
import { legendOf } from "@/lib/saBan/legend";
import type { BaseMap, BattleData, Source } from "@/lib/saBan/types";

// Chú giải và nguồn của sa bàn (Phase 8), dùng ở khung minh họa và chế độ xem lớn.

/** Chú giải: chỉ ký hiệu có trong trận, dòng "Sơ đồ gần đúng", nghĩa nét đứt, địa lý thời ấy và nguồn dữ liệu nền. */
export function SaBanLegend({ battle, base, wide = false }: { battle: BattleData; base: BaseMap; wide?: boolean }) {
  const legend = useMemo(() => legendOf(battle), [battle]);
  return (
    <section aria-label="Chú giải sa bàn">
      <h3 className="text-[13px] font-semibold text-ink">Chú giải</h3>
      <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
        Sơ đồ gần đúng. Nét đứt là vị trí hoặc hướng đi ước đoán theo sử liệu.
      </p>
      <ul className={`mt-2 grid gap-x-3 gap-y-1 ${wide ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
        {[...legend.sides, ...legend.symbols].map((e) => (
          <li key={e.key} className="flex min-h-6 items-center gap-2 text-[13px] leading-tight text-ink-soft">
            <LegendGlyphSvg glyph={e.glyph} />
            <span>{e.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-ink-faint">{battle.geoNote}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-faint">{base.credit}</p>
    </section>
  );
}

/** "quyển 8", "số 01" không bị ngắt dòng giữa chữ và số. */
const keepNumber = (s: string) => s.replace(/(quyển|số|năm|tr\.) (?=\d)/g, "$1 ");

/** Nguồn sử liệu của giai đoạn đang xem. */
export function StageSources({ sources }: { sources: readonly Source[] }) {
  return (
    <section aria-label="Nguồn sử liệu của giai đoạn này">
      <h3 className="text-[13px] font-semibold text-ink">Nguồn của giai đoạn này</h3>
      <ul className="mt-1 space-y-0.5 text-[13px] leading-snug text-ink-soft">
        {sources.map((s) => (
          <li key={`${s.work}|${s.at}`}>
            <cite>{s.work}</cite>, {keepNumber(s.at)}
          </li>
        ))}
      </ul>
    </section>
  );
}
