import type { CharacterId } from "@/lib/characters";

/** [kinh độ, vĩ độ] */
export type LonLat = [number, number];
/** [tây, nam, đông, bắc] (độ) hoặc khung cả nước. */
export type Khung = [number, number, number, number] | "toan-quoc";

export type LoaiDiem = "kinh-do" | "tran" | "dia-danh" | "su-kien";

export interface DiemBanDo {
  id: string;
  loai: LoaiDiem;
  /** Tên thời ấy. */
  ten: string;
  tenNay: string;
  nam: string;
  toaDo: LonLat;
  ganDung: boolean;
  nhanVat?: CharacterId;
  moTa: string;
  nguon: string;
}

export interface ThoiKy {
  id: string;
  ten: string;
  /** Tên trên dải mốc thời gian. */
  tenNgan: string;
  khoang: string;
  tomTat: string;
  khung: Khung;
  /** Thẻ nhân vật sáng lên khi bản đồ ở thời kỳ này. */
  nhanVat?: CharacterId;
  diem: DiemBanDo[];
}

/** Nền bản đồ (src/lib/banDo/nen.json), đơn vị km quanh tâm proj. */
export interface NenBanDo {
  proj: { lon0: number; lat0: number; kx: number; ky: number };
  bounds: [number, number, number, number];
  /** Vùng vẽ kỹ [x0, y0, x1, y1]; ngoài nó là vùng xa, nét thô, chỉ để phủ kín nền. */
  ky: [number, number, number, number];
  xa: string;
  boXa: string;
  nuiNgoai: number[];
  vn: string;
  ban: string;
  bienGioi: string;
  /** Bờ biển (không gồm biên giới trên bộ) của Việt Nam và của nước bạn. */
  boVn: string;
  boBan: string;
  hoangSa: [number, number, number][];
  truongSa: [number, number, number][];
  /** Sông theo độ lớn: [lớn, vừa, nhỏ]. */
  song: [string, string, string];
  /** Đỉnh núi, mỗi đỉnh 6 số: x, y, bề ngang, cao (% bề ngang), mã hình, 1 nếu trên đất Việt Nam. */
  nuiXa: number[];
  nuiGan: number[];
  nui: { body: string; shade: string; ridge: string; cuts: string }[];
}
