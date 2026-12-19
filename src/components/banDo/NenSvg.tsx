"use client";

import { memo, useMemo, type ReactElement } from "react";
import { chaikin } from "@/lib/banDo/smooth";
import type { NenBanDo } from "@/lib/banDo/types";

/**
 * Nền bản đồ kiểu thủy mặc, tự vẽ từ src/lib/banDo/nen.json (Natural Earth + độ cao AWS Terrain Tiles):
 * biển loang màu nước đậm dần về phía bờ, đất màu giấy sẫm ở mép, sông xanh xám, núi vẽ nét bút lông chồng lớp
 * (gần che xa), đất nước bạn phủ một lớp giấy mờ để nổi hình Việt Nam, biên giới trên bộ nét đứt nhạt.
 * Nét vẽ giữ bề dày theo px khi phóng (vector-effect). Không có chữ: chữ nằm ở lớp trên (HTML).
 */

export const MAU = {
  bien: "#cad9d5",
  quang: "#8fb0b4",
  datMep: "#e4d8bf",
  dat1: "#ece2cc",
  dat2: "#f2e9d6",
  bo: "#647f82",
  song: "#6f99a1",
  bienGioi: "#8a6c50",
  dao: "#4f6f73",
};

function Nui({ data, glyphs }: { data: number[]; glyphs: number }) {
  const items: ReactElement[] = [];
  for (let i = 0; i < data.length; i += 6) {
    const [x, y, w, hp, v] = data.slice(i, i + 5);
    const sx = w / 2;
    const sy = (w * hp) / 100;
    items.push(<use key={i} href={`#nui-${v % glyphs}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} />);
  }
  return <>{items}</>;
}

export const NenSvg = memo(function NenSvg({
  nen,
  viewBox,
  lod,
  pxKm,
}: {
  nen: NenBanDo;
  viewBox: string;
  lod: "xa" | "gan";
  /** Số km ứng với 1 px ở khung đang vẽ (chấm đảo, nét đứt, độ nhòe tính theo px). */
  pxKm: number;
}) {
  const [bx0, by0, bx1, by1] = nen.bounds;
  const song = useMemo(() => nen.song.map((d) => chaikin(d)), [nen]);
  const blur = Math.max(3, 4 * pxKm);
  const islandR = 2 * pxKm;
  return (
    <svg viewBox={viewBox} className="ban-do-nen" aria-hidden focusable="false" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="nui-muc" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7b837f" stopOpacity="0.42" />
          <stop offset="0.45" stopColor="#a3a8a0" stopOpacity="0.16" />
          <stop offset="1" stopColor={MAU.dat2} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="nui-khuat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f4643" stopOpacity="0.72" />
          <stop offset="0.5" stopColor="#5f6763" stopOpacity="0.3" />
          <stop offset="1" stopColor="#8d928a" stopOpacity="0" />
        </linearGradient>
        {/* Loang màu nước: quầng ven bờ và mép đất nhòe ra như màu thấm giấy. */}
        <filter id="loang" x="-2%" y="-2%" width="104%" height="104%">
          <feGaussianBlur stdDeviation={blur} />
        </filter>
        {nen.nui.map((g, k) => (
          <g id={`nui-${k}`} key={k}>
            <path d={g.body} fill={MAU.dat2} />
            <path d={g.body} fill="url(#nui-muc)" />
            <path d={g.shade} fill="url(#nui-khuat)" />
            <path d={g.cuts} fill="none" stroke="#5f6662" strokeOpacity="0.4" strokeWidth="0.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
            <path d={g.ridge} fill="none" stroke="#3c423f" strokeOpacity="0.72" strokeWidth="0.9" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
          </g>
        ))}
      </defs>

      <rect x={bx0} y={by0} width={bx1 - bx0} height={by1 - by0} fill={MAU.bien} />
      <g filter="url(#loang)">
        {nen.quangNuoc.map((d, k) => (
          <path key={k} d={d} fill={MAU.quang} fillOpacity={0.16 + k * 0.02} />
        ))}
      </g>

      <path d={nen.ban} fill={MAU.datMep} />
      <path d={nen.vn} fill={MAU.datMep} />
      <g filter="url(#loang)">
        <path d={nen.mepDat[0]} fill={MAU.dat1} />
        <path d={nen.mepDat[1]} fill={MAU.dat2} />
      </g>

      <g fill="none" stroke={MAU.song} strokeLinecap="round" strokeLinejoin="round">
        <path d={song[0]} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
        <path d={song[1]} strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
        <path d={song[2]} strokeWidth="0.9" strokeOpacity="0.8" vectorEffect="non-scaling-stroke" />
      </g>

      <g className="ban-do-nui" key={lod}>
        <Nui data={lod === "xa" ? nen.nuiXa : nen.nuiGan} glyphs={nen.nui.length} />
      </g>

      {/* Đất nước bạn: phủ giấy mờ để hình Việt Nam nổi lên; không ghi tên, không kẻ biên giới giữa các nước bạn. */}
      <path d={nen.ban} fill="#ece5d5" fillOpacity="0.42" />
      <g fill="none" stroke={MAU.bo} strokeLinejoin="round" strokeLinecap="round">
        <path d={nen.boBan} strokeOpacity="0.5" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
        <path d={nen.boVn} strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </g>
      <path
        d={nen.bienGioi}
        fill="none"
        stroke={MAU.bienGioi}
        strokeOpacity="0.8"
        strokeWidth="1.1"
        strokeDasharray={`${(5 * pxKm).toFixed(2)} ${(3.5 * pxKm).toFixed(2)}`}
        vectorEffect="non-scaling-stroke"
      />

      <g fill={MAU.dao}>
        {[...nen.hoangSa, ...nen.truongSa].map(([x, y, r], k) => (
          <circle key={k} cx={x} cy={y} r={Math.max(r, islandR)} />
        ))}
      </g>
    </svg>
  );
});
