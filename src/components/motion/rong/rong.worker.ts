import { taoMayRong, type KichThuoc, type MayRong } from "./mayRong";

export type Lenh =
  | { k: "init"; canvas: OffscreenCanvas; size: KichThuoc }
  | { k: "size"; size: KichThuoc }
  | { k: "intro"; t0: number; rate: number }
  | { k: "enter" | "open" | "stop" };

const ctx = self as unknown as { postMessage(m: string): void; onmessage: ((e: MessageEvent<Lenh>) => void) | null };
let may: MayRong | null = null;

ctx.onmessage = async ({ data }) => {
  if (data.k === "init") {
    try {
      may = await taoMayRong(data.canvas, (s) => ctx.postMessage(s));
      may.size(data.size);
      ctx.postMessage("ready");
    } catch {
      ctx.postMessage("fail");
    }
  } else if (data.k === "size") may?.size(data.size);
  else if (data.k === "intro") may?.intro(data.t0, data.rate);
  else may?.[data.k]();
};
