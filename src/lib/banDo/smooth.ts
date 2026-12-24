/**
 * Làm mượt nét gấp khúc (Chaikin) cho path dạng "Mx y x y ...[Z]" do scripts/ban-do/dung-nen.mjs sinh ra.
 * Dữ liệu nền lưu nét đã giản lược cho nhẹ; trình duyệt làm mượt một lần lúc nạp để sông không gãy khúc khi phóng to.
 */
export function chaikin(d: string, iterations = 2): string {
  return d
    .split("M")
    .filter(Boolean)
    .map((part) => {
      const closed = part.trimEnd().endsWith("Z");
      const nums = part.replace("Z", "").trim().split(/\s+/).map(Number);
      let pts: [number, number][] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      for (let it = 0; it < iterations && pts.length > 2; it++) {
        const out: [number, number][] = closed ? [] : [pts[0]];
        const n = closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
        }
        if (!closed) out.push(pts[pts.length - 1]);
        pts = out;
      }
      return "M" + pts.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join(" ") + (closed ? "Z" : "");
    })
    .join("");
}
