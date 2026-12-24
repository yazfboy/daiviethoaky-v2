import { NUI_GAN_DUOI_KM, thayRong, transformFor, unionCam, type Cam, type Le } from "@/lib/banDo/camera";
import { chaikin } from "@/lib/banDo/smooth";
import type { NenBanDo } from "@/lib/banDo/types";

/**
 * Bản đồ làm nền trang chủ: nét vàng trên sơn then, tự vẽ từ src/lib/banDo/nen.json (Natural Earth + độ cao AWS
 * Terrain Tiles). Biển chính là màu nền của trang (không tô), ven bờ có ánh gỉ đồng; đất nâu sơn mài, bờ biển và sống
 * núi nét vàng quỳ, núi gần che núi xa; đất nước bạn chìm hẳn xuống để nổi hình Việt Nam; biên giới trên bộ nét đứt.
 * Rìa vùng dữ liệu tan vào nền. Không có chữ: chữ ở lớp trên (HTML).
 *
 * Vẽ bằng canvas, mỗi khung nhìn một lần; lúc lia chỉ dời tấm đã vẽ bằng CSS transform nên không phải vẽ lại từng khung
 * hình. Hai tấm thay phiên: lùi ra xa thì tấm rộng nằm dưới, tấm cũ mờ đi trên nó; tới nơi thì tấm nét hiện dần lên.
 */
export const MAU = {
  then: "#15100c",
  quang: "#3f7a70",
  dat: "#38271a",
  datBan: "#2a1d13",
  /** Đất vùng xa: đúng bằng datBan sau khi phủ lớp sơn then 0,45, để không lộ ranh giới với vùng vẽ kỹ. */
  datXa: "#211710",
  bo: "#e6c88a",
  song: "#6d9f95",
  bienGioi: "#d9b673",
  dao: "#f0d79f",
};
/** Ánh nước ven bờ: nét bờ rộng dần, nhạt dần, xếp chồng (px, ở vùng xem rộng từ 560 px). */
const ANH_NUOC = [50, 43, 36, 30, 24, 18, 12, 7];

type Pt = [number, number];
const pointsOf = (d: string): Pt[][] =>
  d
    .split("M")
    .filter(Boolean)
    .map((part) => {
      const n = part.replace("Z", "").trim().split(/\s+/).map(Number);
      const out: Pt[] = [];
      for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i], n[i + 1]]);
      return out;
    });

function chuanBi(nen: NenBanDo) {
  return {
    ban: new Path2D(nen.ban),
    // Vùng xa giản lược mạnh nên bo tròn góc cho mềm.
    xa: new Path2D(chaikin(nen.xa)),
    boXa: new Path2D(chaikin(nen.boXa)),
    vn: new Path2D(nen.vn),
    boBan: new Path2D(nen.boBan),
    boVn: new Path2D(nen.boVn),
    bo: new Path2D(nen.boBan + nen.boVn),
    bienGioi: new Path2D(nen.bienGioi),
    song: nen.song.map((d) => new Path2D(chaikin(d))),
    nui: nen.nui.map((g) => ({ body: pointsOf(g.body), shade: pointsOf(g.shade), ridge: pointsOf(g.ridge), cuts: pointsOf(g.cuts) })),
  };
}

interface Tam {
  el: HTMLCanvasElement;
  cam: Cam | null;
}

export class LopNen {
  private tam: [Tam, Tam];
  private truoc = 0;
  private moDan: Tam | null = null;
  private W = 0;
  private H = 0;
  private le: Le = { l: 0, t: 0, r: 0, b: 0 };
  private p: ReturnType<typeof chuanBi>;
  private anh = document.createElement("canvas");

  constructor(
    host: HTMLElement,
    private nen: NenBanDo,
  ) {
    this.p = chuanBi(nen);
    const make = (): Tam => {
      const el = document.createElement("canvas");
      el.className = "ban-do-nen";
      host.appendChild(el);
      return { el, cam: null };
    };
    this.tam = [make(), make()];
  }

  huy() {
    for (const t of this.tam) t.el.remove();
  }

  /** Đổi cỡ: mọi tấm đã vẽ đều bỏ. */
  coGian(W: number, H: number, le: Le) {
    Object.assign(this, { W, H, le });
    const w = W + le.l + le.r;
    const h = H + le.t + le.b;
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(7e6 / (w * h)));
    for (const t of this.tam) {
      t.cam = null;
      t.el.width = Math.round(w * dpr);
      t.el.height = Math.round(h * dpr);
      t.el.style.transformOrigin = `${le.l}px ${le.t}px`;
    }
  }

  /** Hiện thẳng khung c, không hoạt ảnh. */
  hien(c: Cam) {
    this.moDan = null;
    const [f, b] = [this.tam[this.truoc], this.tam[1 - this.truoc]];
    this.ve(f, c);
    this.xep(f, b);
    b.cam = null;
    b.el.style.opacity = "0";
    this.dat(c, 1);
  }

  /** Bắt đầu lia: bảo đảm có tấm phủ kín cả đường đi. */
  batDau(from: Cam, to: Cam) {
    const aspect = this.W / this.H;
    const u = unionCam(from, to, aspect);
    const f = this.tam[this.truoc];
    if (f.cam && thayRong(f.cam, u, aspect)) return;
    const b = this.tam[1 - this.truoc];
    this.ve(b, u);
    this.xep(f, b);
    this.moDan = f;
    this.truoc = 1 - this.truoc;
    this.dat(from, 0);
  }

  /** Dời hai tấm theo khung đang xem c; t là tiến độ lia 0–1. */
  dat(c: Cam, t: number) {
    for (const x of this.tam) if (x.cam) x.el.style.transform = transformFor(x.cam, c, this.W, this.H);
    if (this.moDan) {
      const o = Math.max(0, 1 - t / 0.35);
      this.moDan.el.style.opacity = o.toFixed(3);
      if (!o) this.moDan = null;
    }
  }

  /** Tới nơi: vẽ tấm nét đúng khung đích, hiện dần lên trên tấm đang dời. */
  toiNoi(c: Cam) {
    const [f, b] = [this.tam[this.truoc], this.tam[1 - this.truoc]];
    this.moDan = null;
    this.ve(b, c);
    this.xep(b, f);
    this.truoc = 1 - this.truoc;
    this.dat(c, 1);
    b.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }

  private xep(tren: Tam, duoi: Tam) {
    for (const t of this.tam) for (const a of t.el.getAnimations()) a.cancel();
    tren.el.style.zIndex = "2";
    duoi.el.style.zIndex = "1";
    tren.el.style.opacity = duoi.el.style.opacity = "1";
  }

  private ve(t: Tam, cam: Cam) {
    t.cam = cam;
    const ctx = t.el.getContext("2d");
    if (!ctx) return;
    const { W, H, le, p, nen } = this;
    const k = W / cam.w; // px mỗi km
    const w = W + le.l + le.r;
    const h = H + le.t + le.b;
    const dpr = t.el.width / w;
    const x0 = cam.cx - (W / 2 + le.l) / k;
    const y0 = cam.cy - (H / 2 + le.t) / k;
    const px = 1 / k;
    const M = [k * dpr, 0, 0, k * dpr, -x0 * k * dpr, -y0 * k * dpr] as const;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, t.el.width, t.el.height);
    ctx.setTransform(...M);
    ctx.lineJoin = ctx.lineCap = "round";
    const stroke = (path: Path2D, color: string, width: number, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width * px;
      ctx.stroke(path);
    };
    const fill = (path: Path2D, color: string, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fill(path);
    };

    const hep = Math.min(1, Math.max(0.55, W / 560));
    // Ánh nước: vẽ ở một phần tư độ phân giải rồi phóng lên, vừa nhanh vừa mềm như màu loang.
    const thu = 0.25;
    const a = this.anh;
    a.width = Math.ceil(w * thu);
    a.height = Math.ceil(h * thu);
    const actx = a.getContext("2d");
    if (actx) {
      actx.setTransform(k * thu, 0, 0, k * thu, -x0 * k * thu, -y0 * k * thu);
      actx.lineJoin = actx.lineCap = "round";
      actx.strokeStyle = MAU.quang;
      actx.globalAlpha = 0.066;
      for (const width of ANH_NUOC) {
        actx.lineWidth = width * hep * px;
        actx.stroke(p.bo);
        actx.stroke(p.boXa);
      }
      ctx.globalAlpha = 1;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(a, x0, y0, a.width / thu / k, a.height / thu / k);
    }

    // Vùng xa (nét thô) chỉ vẽ ngoài vùng vẽ kỹ, để nền phủ kín trang khi nhìn cả nước.
    const [kx0, ky0, kx1, ky1] = nen.ky;
    const ngoai = x0 < kx0 || y0 < ky0 || x0 + w / k > kx1 || y0 + h / k > ky1;
    if (ngoai) {
      const cat = new Path2D();
      cat.rect(x0, y0, w / k, h / k);
      cat.rect(kx0, ky0, kx1 - kx0, ky1 - ky0);
      ctx.save();
      ctx.clip(cat, "evenodd");
      ctx.globalAlpha = 1;
      ctx.strokeStyle = MAU.datXa;
      ctx.lineWidth = 18; // km: lấp khe giữa các nước, vì mỗi hình giản lược riêng
      ctx.stroke(p.xa);
      fill(p.xa, MAU.datXa);
      stroke(p.boXa, MAU.bo, 0.8, 0.3);
      ctx.restore();
    }
    fill(p.ban, MAU.datBan);
    fill(p.vn, MAU.dat);
    [1.8, 1.25, 0.9].forEach((width, i) => stroke(p.song[i], MAU.song, width, i === 2 ? 0.8 : 1));

    // Núi: thân che ngọn phía sau, ánh vàng từ đỉnh tan xuống chân, mặt khuất tối, nét sống núi.
    const grad = (stops: [number, string][]) => {
      const g = ctx.createLinearGradient(0, -1, 0, 0);
      for (const [o, c] of stops) g.addColorStop(o, c);
      return g;
    };
    const muc = grad([[0, "rgba(201,164,92,.34)"], [0.5, "rgba(168,128,47,.1)"], [1, "rgba(168,128,47,0)"]]);
    const khuat = grad([[0, "rgba(15,10,7,.7)"], [0.55, "rgba(21,16,12,.32)"], [1, "rgba(21,16,12,0)"]]);
    const line = (ls: Pt[][], closed: boolean) => {
      ctx.beginPath();
      for (const l of ls) {
        l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (closed) ctx.closePath();
      }
    };
    const veNui = (data: number[], alpha: number) => {
      ctx.globalAlpha = alpha;
      for (let i = 0; i < data.length; i += 6) {
        const x = data[i];
        const y = data[i + 1];
        const sx = data[i + 2] / 2;
        const sy = (data[i + 2] * data[i + 3]) / 100;
        if (x + sx < x0 || x - sx > x0 + w / k || y < y0 || y - sy > y0 + h / k) continue;
        const g = p.nui[data[i + 4] % p.nui.length];
        ctx.setTransform(...M);
        ctx.transform(sx, 0, 0, sy, x, y);
        line(g.body, true);
        ctx.fillStyle = data[i + 5] ? MAU.dat : MAU.datBan;
        ctx.fill();
        ctx.fillStyle = muc;
        ctx.fill();
        line(g.shade, true);
        ctx.fillStyle = khuat;
        ctx.fill();
        // Đường đi đã ghi theo tỉ lệ ngọn núi; trả lại tỉ lệ bản đồ rồi mới kẻ để nét đều tay.
        line(g.cuts, false);
        ctx.setTransform(...M);
        ctx.strokeStyle = "rgba(201,164,92,.28)";
        ctx.lineWidth = 0.6 * px;
        ctx.stroke();
        ctx.transform(sx, 0, 0, sy, x, y);
        line(g.ridge, false);
        ctx.setTransform(...M);
        ctx.strokeStyle = "rgba(210,173,102,.62)";
        ctx.lineWidth = 0.9 * px;
        ctx.stroke();
      }
    };
    if (ngoai) veNui(nen.nuiNgoai, 0.5);
    veNui(cam.w < NUI_GAN_DUOI_KM ? nen.nuiGan : nen.nuiXa, 1);
    ctx.setTransform(...M);

    // Đất nước bạn: phủ sơn then cho chìm xuống; không ghi tên, không kẻ biên giới giữa các nước bạn.
    fill(p.ban, MAU.then, 0.45);
    stroke(p.boBan, MAU.bo, 0.8, 0.3);
    stroke(p.boVn, MAU.bo, 1.25);
    ctx.setLineDash([4 * px, 3.5 * px]);
    ctx.lineCap = "butt";
    stroke(p.bienGioi, MAU.bienGioi, 1.1, 0.8);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = MAU.dao;
    for (const [x, y, r] of [...nen.hoangSa, ...nen.truongSa]) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(r, 1.9 * px), 0, 7);
      ctx.fill();
    }

    // Rìa vùng dữ liệu tan dần, không lộ mép cắt thẳng khi khung nhìn rộng hơn vùng dữ liệu.
    const [bx0, by0, bx1, by1] = nen.bounds;
    ctx.globalCompositeOperation = "destination-in";
    for (const [ax, ay, bx, by, edge] of [[bx0, 0, bx1, 0, 430], [0, by0, 0, by1, 300]]) {
      const len = bx - ax + by - ay;
      const g = ctx.createLinearGradient(ax, ay, bx, by);
      g.addColorStop(70 / len, "rgba(0,0,0,0)");
      g.addColorStop((70 + edge) / len, "#000");
      g.addColorStop(1 - (70 + edge) / len, "#000");
      g.addColorStop(1 - 70 / len, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, w / k, h / k);
    }
  }
}
