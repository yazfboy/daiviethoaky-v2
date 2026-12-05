// Ngôi sao 14 cánh ở tâm mặt trống đồng, cùng công thức với scripts/ve-trong-dong.mjs.
// Trả về một chuỗi path cho viewBox "-70 -70 140 140".

function pt(r: number, deg: number): string {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`;
}

function buildStar(): string {
  const parts: string[] = [];
  for (let i = 0; i < 14; i++) {
    const a = (i * 360) / 14;
    parts.push(`M${pt(15, a - 9.5)}L${pt(64, a)}L${pt(15, a + 9.5)}Z`);
  }
  // Vòng tâm sao.
  parts.push("M11,0a11,11 0 1 0 -22,0a11,11 0 1 0 22,0Z");
  return parts.join("");
}

export const DRUM_STAR_PATH = buildStar();
