import type { BaseMap, BattleData } from "@/lib/saBan/types";

// Tải dữ liệu sa bàn lúc cần vẽ (Phase 8). Mỗi trận và mỗi file nền là một chunk riêng (dynamic import), nên màn chat
// không phải tải bản đồ khi chưa có sa bàn nào. Nền dùng chung (vd bach-dang cho trận 938 và 1288) chỉ tải một lần.

export interface LoadedSaBan {
  battle: BattleData;
  base: BaseMap;
}

const BATTLE_LOADERS: Record<string, () => Promise<BattleData>> = {
  "bach-dang-938": () => import("@/lib/saBan/tran/bach-dang-938").then((m) => m.default),
  "bach-dang-1288": () => import("@/lib/saBan/tran/bach-dang-1288").then((m) => m.default),
  "chi-lang-xuong-giang-1427": () => import("@/lib/saBan/tran/chi-lang-xuong-giang-1427").then((m) => m.default),
  "ngoc-hoi-dong-da-1789": () => import("@/lib/saBan/tran/ngoc-hoi-dong-da-1789").then((m) => m.default),
};

const BASE_LOADERS: Record<string, () => Promise<BaseMap>> = {
  "bach-dang": () => import("@/lib/saBan/nen/bach-dang.json").then((m) => m.default as unknown as BaseMap),
  "chi-lang": () => import("@/lib/saBan/nen/chi-lang.json").then((m) => m.default as unknown as BaseMap),
  "bac-ha": () => import("@/lib/saBan/nen/bac-ha.json").then((m) => m.default as unknown as BaseMap),
};

const loaded = new Map<string, Promise<LoadedSaBan>>();
const ready = new Map<string, LoadedSaBan>();

/** Tải trận và nền của trận. Lỗi mạng thì bỏ khỏi bộ nhớ đệm để lần sau tải lại. */
export function loadSaBan(battleId: string): Promise<LoadedSaBan> {
  const hit = loaded.get(battleId);
  if (hit) return hit;
  const loadBattle = BATTLE_LOADERS[battleId];
  if (!loadBattle) return Promise.reject(new Error(`chưa có sa bàn ${battleId}`));
  const p = loadBattle().then(async (battle) => {
    const loadBase = BASE_LOADERS[battle.base];
    if (!loadBase) throw new Error(`chưa có nền ${battle.base}`);
    const out = { battle, base: await loadBase() };
    ready.set(battleId, out);
    return out;
  });
  p.catch(() => loaded.delete(battleId));
  loaded.set(battleId, p);
  return p;
}

/** Dữ liệu đã tải xong (để vẽ ngay, không qua một lượt chờ). */
export function loadedSaBan(battleId: string): LoadedSaBan | null {
  return ready.get(battleId) ?? null;
}

/** Trận đã có dữ liệu sa bàn (danh mục có thể khai báo trước trận chưa dựng xong). */
export function hasSaBanData(battleId: string): boolean {
  return battleId in BATTLE_LOADERS;
}
