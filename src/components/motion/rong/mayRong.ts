/**
 * Bộ máy vẽ rồng lửa (Phase 9), WebGL2 thuần, không thêm thư viện. Chạy được cả trong Worker lẫn luồng chính.
 * Rồng ghép từ chính logo DVHK (scripts/rong): dải thân lặp liền + đầu, chân, đuôi, xếp dọc theo "xương" của con rồng
 * trong logo nên khung đầu trùng khít logo, sau đó cả thân trườn ra theo đường bay.
 * Mọi tọa độ vẽ tính bằng px ảo (VW x VH): nhờ vậy lửa và rồng giữ tỉ lệ ở mọi cỡ màn.
 */
import AT from "./xuong.json";

export interface KichThuoc {
  w: number;
  h: number;
  dpr: number;
  /** Tâm và cạnh của logo tĩnh trên màn hình (px CSS), để khung vẽ đầu tiên trùng với ảnh logo. */
  logo: { x: number; y: number; s: number };
}
export type SuKien = "first" | "burn" | "covered" | "end";
export interface MayRong {
  size(k: KichThuoc): void;
  intro(t0: number, rate: number): void;
  /** Vào trò chuyện: lửa kín màn thì báo "covered", chờ open() rồi mới cháy lộ trang mới. */
  enter(): void;
  open(): void;
  stop(): void;
}

type P2 = number[];
interface Khung {
  q: P2;
  nx: number;
  ny: number;
}
interface Prog {
  P: WebGLProgram;
  u: (n: string) => WebGLUniformLocation | null;
}
interface Bay {
  path: P2[];
  amp: number;
  om: number;
  map: (x: number, y: number) => P2;
  trail?: number;
  len?: number;
  dur?: number;
  logo?: boolean;
}

const HINH = {
  than: "/rong/than.webp",
  boPhan: "/rong/bo-phan.webp",
  logo: "/nhan-dien/logo.webp",
  trong: "/rong/trong.webp",
  chu: "/rong/chu.webp",
};
type TenHinh = keyof typeof HINH;
const TEN = Object.keys(HINH) as TenHinh[];

const VS =
  "in vec4 a;out vec2 v,q;uniform vec2 V;void main(){v=a.zw;q=a.xy;gl_Position=vec4(a.x/V.x*2.-1.,1.-a.y/V.y*2.,0,1);}";
const RAMP =
  "vec3 ramp(float h){return mix(mix(vec3(.42,.03,.0),vec3(.96,.30,.03),smoothstep(.08,.45,h)),mix(vec3(1.,.66,.16),vec3(1.,.95,.72),smoothstep(.78,1.,h)),smoothstep(.42,.8,h));}";
// Tuổi cháy của điểm ảnh = T - lúc bắt lửa: âm là chưa cháy, quá 0,1 là đã thủng.
const AGE =
  "uniform sampler2D B,n;uniform float T;uniform vec2 V;in vec2 q;out vec4 o;float age(vec2 p){float g=texture(n,p/900.).r,f=texture(n,mat2(.8,.6,-.6,.8)*p/370.+.3).r,z=texture(n,mat2(.6,-.8,.8,.6)*p/170.+.6).r;return T-texture(B,p/V).r-(g-.5)*.36-(f-.5)*.17-(z-.5)*.06;}";
const FS_HINH = "in vec2 v;out vec4 o;uniform sampler2D t;uniform vec4 m;void main(){o=texture(t,v)*m;}";
// Lửa đuôi theo sau đầu rồng: v.x là khoảng cách sau đầu, v.y từ -1 tới 1.
const FS_DUOI =
  "in vec2 v;out vec4 o;uniform sampler2D n;uniform float T,L;" +
  RAMP +
  `void main(){float u=v.x/L;float w=texture(n,vec2(v.x/1500.-T*.75,v.y*.16+T*.05)).r;float f=texture(n,vec2(v.x/820.-T*1.35,v.y*.34+w*.3)).r;float g=texture(n,vec2(v.x/300.-T*2.3,v.y*.8-w*.3)).r;float y=abs(v.y+(w-.5)*.6*smoothstep(0.,.4,u));
float tip=.5+.5*sqrt(clamp(u*5.,0.,1.));float body=(1.-smoothstep(.0,tip,y))*smoothstep(-.01,.05,u)*(1.-smoothstep(.3,1.,u));float h=body*1.55+.25*body*f-(1.-f)*(.5+.5*u)-(1.-g)*.28;float a=smoothstep(.0,.42,h);o=vec4(ramp(clamp(h*1.05,0.,1.))*a,a*.9);}`;
const FS_THUNG =
  AGE +
  "uniform float inv;void main(){float k=1.-smoothstep(.085,.1,age(q));if(inv>.5)o=vec4(vec3(.082,.063,.047)*(1.-k),1.-k);else o=vec4(k);}";
const FS_LUA =
  AGE +
  RAMP +
  `uniform float G;void main(){float a=age(q);float w=texture(n,q/vec2(520.,640.)+vec2(T*.1,T*.75)).r;float nz=texture(n,q/vec2(310.,620.)+vec2(w*.12,T*1.25)).r;float lick=18.+95.*nz*nz;vec2 s=vec2(q.x+(w-.5)*70.,q.y+lick);float b=age(s);
float edge=smoothstep(.03,.085,a)*(1.-smoothstep(.092,.12,a));float tongue=smoothstep(.045,.1,b)*(1.-smoothstep(.11,.21,b));float h=max(edge*.98,tongue*(.45+.6*nz));float al=smoothstep(.05,.5,h);
float ch=smoothstep(-.1,.03,a)*(1.-smoothstep(.09,.1,a));float gr=texture(n,mat2(.8,.6,-.6,.8)*q/120.).r;float heat=exp(-max(-a,0.)/.1)*(1.-step(.1,a))*(.25+.75*gr)*.42*G;vec3 col=ramp(clamp(h,0.,1.))*al+vec3(.75,.24,.04)*heat*(1.-al)*(1.-ch*.5);
float gl2=exp(-max(a-.1,0.)/.06)*smoothstep(.09,.11,a)*.4*(1.-al);col+=vec3(.95,.35,.05)*gl2;o=vec4(col,max(al,max(ch*.55*(1.-al),gl2)));}`;
const FS_TAN =
  "in vec2 v;out vec4 o;void main(){float d=length(vec2(fract(v.x)*2.-1.,v.y));float k=floor(v.x)/100.;float a=(exp(-d*d*9.)+.35*exp(-d*d*2.5))*(1.-smoothstep(.8,1.,d))*k;o=vec4(mix(vec3(1.,.42,.06),vec3(1.,.9,.6),exp(-d*d*14.))*a,a*.8);}";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sm = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const quad = (p: P2[], u: P2[]) => [0, 1, 2, 2, 1, 3].flatMap((i) => [p[i][0], p[i][1], u[i][0], u[i][1]]);
const spline = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Hướng đi (vector đơn vị) từ điểm b tới điểm a. */
const huong = (a: P2, b: P2): P2 => {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

// ---------------------------------------------------------------- xương rồng trong logo
const DOAN = AT.spine.secs as unknown as Record<string, { off: number; len: number; pts: P2[] }>;
const xuong: P2[] = [];
for (const s of Object.values(DOAN)) {
  for (let i = 0; i < s.len; i++) {
    const f = Math.min(i / 10, s.pts.length - 1);
    const j = Math.min(Math.floor(f), s.pts.length - 2);
    const a = s.pts[j];
    const b = s.pts[j + 1];
    xuong.push([a[0] + (b[0] - a[0]) * (f - j), a[1] + (b[1] - a[1]) * (f - j)]);
  }
}
/** Đoạn nối thêm ở hai đầu mỗi khúc thân, luồn ra sau mặt trống để không hở. */
const NOI: Record<string, [P2[] | null, P2[] | null]> = {
  A: [null, [[352, 285], [338, 318], [350, 350]]],
  B: [[[372, 318], [400, 320], [430, 330]], [[375, 712], [405, 735], [425, 755]]],
  C: [[[1040, 505], [1010, 535], [970, 550]], [[770, 232], [735, 258], [710, 290]]],
  D: [[[250, 785], [275, 750], [305, 725]], [[982, 865], [955, 830], [925, 800]]],
  E: [[[452, 1005], [445, 975], [450, 940]], null],
};
/** Phần của mỗi khúc nằm đè lên mặt trống (còn lại nằm sau). */
const DE: Record<string, [number, number]> = {
  A: [0, 200],
  B: [40, 9999],
  C: [9999, 9999],
  D: [38, 965],
  E: [9999, 9999],
};
const khuc = Object.entries(DOAN).map(([k, v]) => {
  const m = xuong.slice(v.off, v.off + v.len);
  const keo = (from: P2, pts: P2[] | null) => {
    const o: P2[] = [];
    let c = from;
    for (const n of pts ?? []) {
      const l = Math.hypot(n[0] - c[0], n[1] - c[1]);
      for (let i = 1; i <= l; i++) o.push([c[0] + ((n[0] - c[0]) * i) / l, c[1] + ((n[1] - c[1]) * i) / l]);
      c = n;
    }
    return o;
  };
  const a = keo(m[0], NOI[k][0]).reverse();
  const b = keo(m[m.length - 1], NOI[k][1]);
  let z = [...a, ...m, ...b];
  for (let t = 0; t < 3; t++) {
    const c = z;
    z = c.map((p, i) => {
      const noi = i < a.length + 4 || i >= a.length + m.length - 4;
      if (!noi || i < 5 || i > c.length - 6) return p;
      let x = 0;
      let y = 0;
      for (let j = i - 5; j <= i + 5; j++) {
        x += c[j][0];
        y += c[j][1];
      }
      return [x / 11, y / 11];
    });
  }
  return { k, z, s0: v.off - a.length, in0: v.off };
});

/** Đường bay [tau, x, y, tỉ lệ]: chia đều 8 px rồi làm trơn để hướng đổi liên tục. */
function duongBay(N: P2[], truoc: P2 = N[0]): P2[] {
  const n = [truoc, ...N, N[N.length - 1]];
  const r: P2[] = [];
  for (let i = 1; i < n.length - 2; i++)
    for (let j = 0; j < 200; j++)
      r.push([0, 1, 2].map((z) => spline(n[i - 1][z], n[i][z], n[i + 1][z], n[i + 2][z], j / 200)));
  let e = [r[0]];
  let ac = 0;
  for (let i = 1; i < r.length; i++) {
    ac += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
    if (ac >= 8) {
      e.push(r[i]);
      ac = 0;
    }
  }
  for (let k = 0; k < 4; k++) {
    const c = e;
    e = c.map((_, i) => {
      const w = Math.min(12, i, c.length - 1 - i);
      const s = [0, 0, 0];
      for (let j = i - w; j <= i + w; j++) for (let z = 0; z < 3; z++) s[z] += c[j][z];
      return s.map((x) => x / (2 * w + 1));
    });
  }
  let tau = 0;
  return e.map((p, i) => {
    if (i) tau += Math.hypot(p[0] - e[i - 1][0], p[1] - e[i - 1][1]) / p[2];
    return [tau, ...p];
  });
}

/** Vị trí và pháp tuyến dọc đường bay, có sóng uốn chạy dọc thân. tau <= 0: còn nằm trong logo. */
function giaRong(o: Bay, t: number) {
  const raw = (tau: number): P2 => {
    if (tau <= 0) {
      const i = Math.min(-tau, xuong.length - 1.001);
      const j = Math.floor(i);
      const a = xuong[j];
      const b = xuong[j + 1];
      return [a[0] + (b[0] - a[0]) * (i - j), a[1] + (b[1] - a[1]) * (i - j), 1];
    }
    const f = o.path;
    let lo = 0;
    let hi = f.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (f[m][0] < tau) lo = m;
      else hi = m;
    }
    const a = f[lo];
    const b = f[hi];
    const g = Math.min(1, (tau - a[0]) / (b[0] - a[0] || 1));
    return [1, 2, 3].map((z) => a[z] + (b[z] - a[z]) * g);
  };
  const pos = (tau: number): P2 => {
    const q = raw(tau);
    if (tau <= 0) return q;
    const [x, y] = huong(raw(tau + 10), raw(tau - 10));
    const w = o.amp * q[2] * sm(tau / 500) * Math.sin(tau / 185 - t * o.om);
    return [q[0] - y * w, q[1] + x * w, q[2]];
  };
  const fr = (tau: number, e = 14) => {
    const [x, y] = huong(pos(tau + e), pos(tau - e));
    return { q: pos(tau), nx: -y, ny: x, goc: Math.atan2(y, x) };
  };
  return { pos, fr };
}

const RA = duongBay(
  [
    [585, 185, 1],
    [720, 178, 1],
    [920, 235, 1.05],
    [1170, 330, 1.15],
    [1450, 300, 1.3],
    [1800, 170, 1.45],
    [2300, 150, 1.55],
    [3000, 250, 1.6],
    [4500, 300, 1.6],
    [12000, 300, 1.6],
  ],
  [530, 185, 1],
);
const QUET = duongBay(
  [
    [-2300, 1750],
    [-1300, 1420],
    [-450, 980],
    [250, 600],
    [850, 520],
    [1400, 640],
    [2000, 500],
    [2800, 150],
    [3800, -150],
    [6000, -300],
    [16000, -300],
  ].map((p) => [...p, 2.35]),
);

// ---------------------------------------------------------------- mốc thời gian (giây)
const INTRO_HET = 4.6;
const INTRO_CHAY = 2.6;
/** Vào trò chuyện: hai lớp lửa chạy nhanh hơn intro R1, R2 lần; kín màn lúc KIN, sau open() cháy lộ trang mới trong MO giây. */
const R1 = 2.9;
const R2 = 3.6;
const KIN = 0.4;
const MO = 0.4;

export async function taoMayRong(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  bao: (s: SuKien) => void,
): Promise<MayRong> {
  // failIfMajorPerformanceCaveat: máy chỉ vẽ được bằng phần mềm thì không chạy rồng, trang dùng mờ dần như cũ.
  const gl = canvas.getContext("webgl2", {
    premultipliedAlpha: true,
    antialias: true,
    depth: false,
    failIfMajorPerformanceCaveat: true,
  }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error("khong co WebGL2");

  const anh = Object.fromEntries(
    await Promise.all(
      TEN.map(async (n) => {
        const r = await fetch(HINH[n]);
        if (!r.ok) throw new Error(`khong tai duoc ${HINH[n]}`);
        return [n, await createImageBitmap(await r.blob(), { premultiplyAlpha: "premultiply" })] as const;
      }),
    ),
  ) as Record<TenHinh, ImageBitmap>;

  const prog = (f: string): Prog => {
    const P = gl.createProgram()!;
    for (const [t, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, "#version 300 es\nprecision highp float;" + s);
      gl.compileShader(o);
      gl.attachShader(P, o);
    }
    gl.bindAttribLocation(P, 0, "a");
    gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P) ?? "shader");
    const u: Record<string, WebGLUniformLocation | null> = {};
    return { P, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(P, n))) };
  };
  const pHinh = prog(FS_HINH);
  const pDuoi = prog(FS_DUOI);
  const pThung = prog(FS_THUNG);
  const pLua = prog(FS_LUA);
  const pTan = prog(FS_TAN);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  const tronDe = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  tronDe();

  const T2 = gl.TEXTURE_2D;
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const taoTex = (up: () => void, lapX: boolean, lapY: boolean, mip: boolean) => {
    const t = gl.createTexture()!;
    gl.bindTexture(T2, t);
    up();
    gl.texParameteri(T2, gl.TEXTURE_WRAP_S, lapX ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_T, lapY ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (mip) gl.generateMipmap(T2);
    if (mip && aniso) gl.texParameteri(T2, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  };
  const S = Object.fromEntries(
    TEN.map((n) => {
      const up = () => gl.texImage2D(T2, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, anh[n]);
      const t = taoTex(up, n === "than", false, true);
      anh[n].close();
      return [n, t];
    }),
  ) as Record<TenHinh, WebGLTexture>;

  // Nhiễu fbm lặp liền 256 x 256, tính một lần.
  const nhieu = (() => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const N = 256;
    const o = new Float32Array(N * N);
    let amp = 1;
    for (let g = 4; g <= 64; g *= 2) {
      const l = Array.from({ length: g * g }, rnd);
      const at = (a: number, b: number) => l[(b % g) * g + (a % g)];
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const i = Math.floor((x * g) / N);
          const j = Math.floor((y * g) / N);
          const f = sm((x * g) / N - i);
          const h = sm((y * g) / N - j);
          const tren = at(i, j) * (1 - f) + at(i + 1, j) * f;
          const duoi = at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f;
          o[y * N + x] += amp * (tren * (1 - h) + duoi * h);
        }
      amp *= 0.55;
    }
    let lo = 9;
    let hi = 0;
    for (const z of o) {
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
    }
    const b = new Uint8Array(N * N * 4);
    o.forEach((z, i) => {
      b[i * 4] = ((z - lo) / (hi - lo)) * 255;
      b[i * 4 + 3] = 255;
    });
    return taoTex(() => gl.texImage2D(T2, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, b), true, true, true);
  })();

  // -------------------------------------------------------------- khung nhìn
  let VW = 1400;
  let VH = 800;
  let FULL: number[] = [];
  let mLogo: Bay["map"] = (x, y) => [x, y];
  let mQuet: Bay["map"] = mLogo;

  const dung = (p: Prog) => {
    gl.useProgram(p.P);
    gl.uniform2f(p.u("V"), VW, VH);
  };
  const buf = (a: number[]) => {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, a.length / 4);
  };
  const draw = (t: WebGLTexture, a: number[], op = 1, sang = 1) => {
    if (!a.length || op <= 0) return;
    dung(pHinh);
    gl.bindTexture(T2, t);
    gl.uniform4f(pHinh.u("m"), op * sang, op * sang, op * sang, op);
    buf(a);
  };
  const lua = (p: Prog, B: WebGLTexture, T: number, k: "inv" | "G", v: number) => {
    dung(p);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(T2, nhieu);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(T2, B);
    gl.uniform1i(p.u("B"), 0);
    gl.uniform1i(p.u("n"), 1);
    gl.uniform1f(p.u("T"), T);
    gl.uniform1f(p.u(k), v);
    buf(FULL);
  };
  const thung = (B: WebGLTexture, T: number) => {
    gl.blendFunc(gl.ZERO, gl.SRC_ALPHA);
    lua(pThung, B, T, "inv", 0);
    tronDe();
  };
  const xoa = (a: number) => {
    gl.clearColor(0.082 * a, 0.063 * a, 0.047 * a, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  const oLogo = () =>
    quad(
      [mLogo(0, 0), mLogo(0, 1254), mLogo(1254, 0), mLogo(1254, 1254)],
      [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ],
    );

  // -------------------------------------------------------------- rồng
  const rong = (d: number, t: number, o: Bay) => {
    const { fr } = giaRong(o, t);
    const N = o.len ?? 2146;
    const TL = 379;
    const st = 7;
    const wid = (s: number) => (0.84 + 0.2 * sm(s / 420)) * (1 - 0.58 * sm((s - N * 0.4) / (N * 0.6)));
    const at = (f: Khung, y: number) => o.map(f.q[0] + f.nx * y * f.q[2], f.q[1] + f.ny * y * f.q[2]);
    const [tx, ty, tw, th] = AT.at.tail;
    const [pw, ph] = AT.parts;
    // Pha vân vảy dọc thân: thân thon dần thì vảy cũng nhỏ dần.
    const phs: number[] = [];
    for (let s = 0, a = 0; s <= N + st; s += st) {
      phs.push(a);
      a += st / wid(s) / AT.P;
    }
    const pha = (s: number) => {
      const i = Math.min(phs.length - 2, Math.max(0, Math.floor(s / st)));
      return phs[i] + (phs[i + 1] - phs[i]) * (s / st - i);
    };
    const seg = (B: number[], E: number[], s: number, s1: number, A: Khung, C: Khung) => {
      let s0 = s;
      if (s1 > 0 && s0 < N) {
        s0 = Math.max(0, s0);
        const r = (f: Khung, z: number, q: number) => at(f, (q - AT.axis) * AT.th * wid(z));
        const u0 = pha(s0);
        const u1 = pha(s1);
        B.push(
          ...quad(
            [r(A, s0, 0), r(A, s0, 1), r(C, s1, 0), r(C, s1, 1)],
            [
              [u0, 0],
              [u0, 1],
              [u1, 0],
              [u1, 1],
            ],
          ),
        );
      }
      const e0 = s0 - N + 46;
      const e1 = s1 - N + 46;
      if (e1 > 0 && e0 < TL) {
        const u = (e: number) => (tx + clamp01(e / TL) * tw) / pw;
        E.push(
          ...quad(
            [at(A, -92), at(A, 92), at(C, -92), at(C, 92)],
            [
              [u(e0), ty / ph],
              [u(e0), (ty + th) / ph],
              [u(e1), ty / ph],
              [u(e1), (ty + th) / ph],
            ],
          ),
        );
      }
    };

    const than: number[] = [];
    const duoi: number[] = [];
    const n = Math.ceil(Math.min(N + TL - 46, d + (o.logo ? 1 : -30)) / st);
    if (n > 0) {
      let truoc: Khung = fr(d - n * st);
      for (let i = n - 1; i >= 0; i--) {
        const f = fr(d - i * st);
        seg(than, duoi, i * st, (i + 1) * st, f, truoc);
        truoc = f;
      }
    }
    const thanSau: number[] = [];
    const duoiSau: number[] = [];
    const thanDe: number[] = [];
    const duoiDe: number[] = [];
    if (o.logo)
      for (const { k, z, s0, in0 } of khuc) {
        const f = (j: number): Khung => {
          const i = Math.max(0, Math.min(z.length - 1, j));
          const [x, y] = huong(z[Math.max(0, i - 9)], z[Math.min(z.length - 1, i + 9)]);
          return { q: [...z[i], 1], nx: -y, ny: x };
        };
        for (let i = z.length - 1 - ((z.length - 1) % 6) - 6; i >= 0; i -= 6) {
          const s = s0 + i + d;
          const r = s0 + i - in0;
          const tren = r >= DE[k][0] && r < DE[k][1];
          seg(tren ? thanDe : thanSau, tren ? duoiDe : duoiSau, s, s + 6, f(i), f(i + 6));
        }
      }

    /** Đầu và chân: hình cứng, gắn vào thân tại điểm s của logo, xoay theo hướng thân. */
    const manh = (ten: "head" | "leg", s: number, to: number, lac = 0, dx = 0) => {
      const dau = ten === "head";
      if (d - to < (o.logo ? 0 : 30) && !(o.logo && dau)) return [];
      const [hx, hy] = huong(xuong[Math.max(0, s - 14)], xuong[s + 14]);
      const f0 = xuong[s];
      const f = fr(d - to + dx, dau ? 34 : 24);
      const g = dau ? f.q[2] : f.q[2] * wid(to);
      const r = f.goc - Math.atan2(hy, hx) + lac;
      const co = Math.cos(r) * g;
      const si = Math.sin(r) * g;
      const [x, y, w, h] = AT.src[ten];
      const [u, v, uw, uh] = AT.at[ten];
      const m = (X: number, Y: number) =>
        o.map(f.q[0] + (X - f0[0]) * co - (Y - f0[1]) * si, f.q[1] + (X - f0[0]) * si + (Y - f0[1]) * co);
      return quad(
        [m(x, y), m(x, y + h), m(x + w, y), m(x + w, y + h)],
        [
          [u / pw, v / ph],
          [u / pw, (v + uh) / ph],
          [(u + uw) / pw, v / ph],
          [(u + uw) / pw, (v + uh) / ph],
        ],
      );
    };
    const sau = Math.round(N * 0.6);
    const lac = (k: number) => 0.16 * Math.sin(t * 7 + k);
    const chan = o.logo ? sm((d - 150) / 200) : 1;

    if (o.logo) {
      draw(S.than, thanSau);
      draw(S.boPhan, duoiSau);
      draw(S.trong, oLogo());
    }
    if (o.trail) {
      dung(pDuoi);
      gl.bindTexture(T2, nhieu);
      gl.uniform1i(pDuoi.u("n"), 0);
      gl.uniform1f(pDuoi.u("T"), t);
      gl.uniform1f(pDuoi.u("L"), o.trail);
      const a: number[] = [];
      const w = (s: number) => 150 + 95 * sm(s / 420);
      let f = fr(d + 60, 30);
      for (let s = -60; s < Math.min(o.trail, d - 40); s += 24) {
        const g = fr(d - s - 24, 30);
        a.push(
          ...quad(
            [at(f, -w(s)), at(f, w(s)), at(g, -w(s + 24)), at(g, w(s + 24))],
            [
              [s + 60, -1],
              [s + 60, 1],
              [s + 84, -1],
              [s + 84, 1],
            ],
          ),
        );
        f = g;
      }
      if (a.length) buf(a);
    }
    draw(S.boPhan, manh("leg", 125, sau, lac(2.6) + 0.1, 22), chan, 0.5);
    draw(S.boPhan, manh("leg", 125, 165, lac(1.2) + 0.12, 26), chan, 0.5);
    draw(S.than, [...thanDe, ...than]);
    draw(S.boPhan, [...duoiDe, ...duoi]);
    draw(S.boPhan, manh("leg", 125, sau, lac(0)), chan);
    draw(S.boPhan, manh("leg", 125, 170, lac(4)), chan);
    if (o.logo) draw(S.chu, oLogo());
    draw(S.boPhan, manh("head", 14, 14, 0.035 * Math.sin(t * 5) * (o.logo ? sm(d / 400) : 1)));
  };

  /** Bản đồ "lúc bắt lửa": chỗ nào đầu rồng bay qua sớm thì cháy sớm, rồi lan ra. tran: muộn nhất được phép (giây). */
  const banDoChay = (o: Bay, dOf: (t: number) => number, dur: number, v: number, nhan: number, tran: number) => {
    const w = 128;
    const h = 96;
    const s: P2[] = [];
    for (let i = 0; i <= 44; i++) {
      const t = (dur * i) / 44;
      const q = giaRong(o, t).pos(dOf(t) - 40);
      s.push([...o.map(q[0], q[1]), t]);
    }
    const m = new Float32Array(w * h);
    let mx = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let b = 99;
        for (const q of s)
          b = Math.min(b, q[2] + Math.hypot(((x + 0.5) / w) * VW - q[0], ((y + 0.5) / h) * VH - q[1]) / v);
        m[y * w + x] = b * nhan;
        mx = Math.max(mx, b * nhan);
      }
    const k = Math.min(1, tran / mx);
    for (let i = 0; i < m.length; i++) m[i] *= k;
    return taoTex(() => gl.texImage2D(T2, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, m), false, false, false);
  };
  const tanLua = (o: Bay, dOf: (t: number) => number, t: number, n: number, life: number) => {
    const a: number[] = [];
    for (let i = 0; i < n; i++) {
      const r = (k: number) => {
        const x = Math.sin(i * 12.99 + k * 78.2) * 43758.5;
        return x - Math.floor(x);
      };
      const b = r(1) * (o.dur ?? 1);
      const g = (t - b) / (life * (0.5 + r(2)));
      if (g < 0 || g > 1) continue;
      const q = giaRong(o, b).pos(dOf(b) - 60 - r(3) * 260);
      const [x, y] = o.map(q[0], q[1]);
      const X = x + (r(4) - 0.5) * 150 + (r(5) - 0.35) * 260 * g;
      const Y = y + (r(6) - 0.5) * 110 - g * 170 * (r(7) + 0.3) + g * g * 60;
      const z = (3 + r(8) * 6) * (1 - g * 0.6);
      const k = Math.floor((1 - g) * 99);
      a.push(
        ...quad(
          [
            [X - z, Y - z],
            [X - z, Y + z],
            [X + z, Y - z],
            [X + z, Y + z],
          ],
          [
            [k + 0.001, -1],
            [k + 0.001, 1],
            [k + 0.999, -1],
            [k + 0.999, 1],
          ],
        ),
      );
    }
    if (!a.length) return;
    dung(pTan);
    buf(a);
  };

  // -------------------------------------------------------------- hai cảnh
  const oRa: Bay = { path: RA, amp: 16, om: 6, logo: true, map: (x, y) => mLogo(x, y) };
  const oIntro: Bay = { path: QUET, amp: 20, om: 6, trail: 1000, dur: 1.5, map: (x, y) => mQuet(x, y) };
  const oVao: Bay = { path: QUET, amp: 14, om: 7, trail: 750, len: 900, dur: 0.6, map: (x, y) => mQuet(x, y) };
  const dIntro = (t: number) => 330 + 2350 * t;
  const dVao = (t: number) => 560 + 2550 * t;
  let chayIntro: WebGLTexture | null = null;
  let chayVao: WebGLTexture | null = null;
  /** Rồng rời logo: vào êm rồi đều tốc độ. */
  const em = (x: number) => (x < 0.35 ? (x * x) / 0.7 / 0.825 : (x - 0.175) / 0.825);

  const veIntro = (t: number) => {
    xoa(1);
    if (t < 2.75) {
      const x = sm((t - 0.9) / 0.28);
      if (x > 0) rong(4300 * em(clamp01((t - 0.95) / 1.75)), t, oRa);
      draw(S.logo, oLogo(), 1 - x);
    } else {
      draw(S.trong, oLogo());
      draw(S.chu, oLogo());
    }
    const T = t - INTRO_CHAY;
    if (T <= 0 || !chayIntro) return;
    thung(chayIntro, T);
    lua(pLua, chayIntro, T, "G", 1);
    rong(dIntro(T), T, oIntro);
    tanLua(oIntro, dIntro, T, 90, 0.7);
  };
  // Hai lớp lửa: lớp đầu đốt màn chính thành màn then, lớp sau đốt màn then để lộ màn chat.
  const veVao = (t: number, luc: number) => {
    if (!chayVao) return;
    if (t < luc) {
      xoa(t < KIN ? 0 : 1);
      if (t < KIN) {
        lua(pThung, chayVao, (t + 0.1) * R1, "inv", 1);
        lua(pLua, chayVao, (t + 0.1) * R1, "G", 0.5);
      }
    } else {
      xoa(1);
      thung(chayVao, (t - luc) * R2);
      lua(pLua, chayVao, (t - luc) * R2, "G", 1);
    }
    rong(dVao(t), t, oVao);
    tanLua(oVao, dVao, t, 60, 0.35);
  };

  let luot = 0;
  let mo = Infinity;
  const chay = (khung: (t: number) => boolean) => {
    const id = ++luot;
    let t0 = 0;
    const g = (now: number) => {
      if (id !== luot) return;
      const dau = !t0;
      t0 ||= now;
      const het = khung((now - t0) / 1000);
      if (dau) bao("first");
      if (het) {
        xoa(0);
        luot++;
        bao("end");
      } else requestAnimationFrame(g);
    };
    requestAnimationFrame(g);
  };

  let cu = "";
  return {
    size(k) {
      if (cu === JSON.stringify(k)) return;
      cu = JSON.stringify(k);
      const { w, h, dpr, logo } = k;
      // Trần 2,3 triệu điểm ảnh: màn 4K vẫn mượt; điện thoại vẽ ở độ nét 2x.
      const dp = Math.min(dpr, 2, Math.sqrt(2.3e6 / (w * h)));
      canvas.width = Math.round(w * dp);
      canvas.height = Math.round(h * dp);
      gl.viewport(0, 0, canvas.width, canvas.height);
      // Màn dọc: rồng bay chéo từ góc dưới trái lên góc trên phải.
      const doc = h > w;
      const u = doc ? (h / 1400) * 1.05 : Math.max(w / 1400, (h / 800) * 0.85);
      VW = w / u;
      VH = h / u;
      FULL = quad(
        [
          [0, 0],
          [0, VH],
          [VW, 0],
          [VW, VH],
        ],
        [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ],
      );
      const kL = logo.s / u / 1254;
      mLogo = (x, y) => [logo.x / u + (x - 627) * kL, logo.y / u + (y - 627) * kL];
      const g = doc ? -0.85 * Math.atan2(VH, VW) : 0;
      const co = Math.cos(g) * (688 / 1254);
      const si = Math.sin(g) * (688 / 1254);
      mQuet = (x, y) => [VW / 2 + (x - 627) * co - (y - 627) * si, VH / 2 + (x - 627) * si + (y - 627) * co];
      for (const t of [chayIntro, chayVao]) gl.deleteTexture(t);
      chayIntro = banDoChay(oIntro, dIntro, 1.5, 780, 1, 1.5);
      chayVao = banDoChay(oVao, (x) => dVao(x * 1.25), 0.45, 4200, R1, 1.05);
    },
    intro(tu, rate) {
      let daChay = false;
      chay((s) => {
        const t = tu + s * rate;
        veIntro(t);
        if (t >= INTRO_CHAY - 0.1 && !daChay) {
          daChay = true;
          bao("burn");
        }
        return t >= INTRO_HET;
      });
    },
    enter() {
      mo = Infinity;
      let kin = false;
      chay((t) => {
        if (mo === -1) mo = t;
        veVao(t, mo);
        if (t >= KIN && !kin) {
          kin = true;
          bao("covered");
        }
        return t >= mo + MO;
      });
    },
    open() {
      if (mo === Infinity) mo = -1;
    },
    stop() {
      luot++;
      xoa(0);
    },
  };
}
