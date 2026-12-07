// Kiểu dữ liệu sa bàn trận đánh (Phase 8), dùng chung trình duyệt, server và test.
// Tọa độ ghi [kinh độ, vĩ độ]; khung ghi [tây, nam, đông, bắc]. Cách làm đã duyệt: docs/sa-ban/README.md.

export type LonLat = readonly [number, number];
export type Box = readonly [number, number, number, number];

/** Màu của một bên: son là Đại Việt, chàm là đối phương, giấy là bên thứ ba (nền giấy viền chàm). */
export type SideTone = "son" | "cham" | "giay";

export interface Side {
  id: string;
  name: string;
  tone: SideTone;
}

/** Binh chủng: thủy quân, bộ binh, kỵ binh, tượng binh, chủ tướng. */
export type UnitKind = "thuy" | "bo" | "ky" | "tuong" | "chu-tuong";

export interface Unit {
  /** Giữ nguyên mã qua các giai đoạn để đạo quân trượt từ chỗ cũ sang chỗ mới. */
  id: string;
  side: string;
  kind: UnitKind;
  label: string;
  at: LonLat;
  /** an: đang chờ, đang ẩn (tô nhạt). tan: đã vỡ (gạch chéo). */
  state?: "an" | "tan";
  /** Vị trí ước đoán: vẽ viền nét đứt. */
  approx: boolean;
}

export interface Move {
  id: string;
  side: string;
  /** tien: tiến đánh (mũi tên đặc). rut: rút, lui (mũi tên rỗng). */
  kind: "tien" | "rut";
  /** Đường đi từ gốc tới mũi, ít nhất 2 điểm. */
  path: readonly LonLat[];
  /** Hướng ước đoán: vẽ nét đứt. */
  approx: boolean;
  /**
   * Đạo quân đi theo mũi tên này (mã quân của cùng giai đoạn). Người đầu tới mũi tên, người sau theo sau và dừng ở
   * vị trí của mình. Ghi quân thì điểm cuối của đường đi phải trùng vị trí của người đầu.
   */
  units?: readonly string[];
}

export interface Mark {
  id: string;
  /** coc: bãi cọc (một vùng). thanh, don: thành lũy, đồn (một điểm, hoặc một vòng lũy). cau: cầu phao. */
  kind: "coc" | "thanh" | "don" | "cau";
  area?: readonly LonLat[];
  at?: LonLat;
  /** Hai đầu cầu phao. */
  line?: readonly [LonLat, LonLat];
  /** Tên ghi cạnh dấu trên bản đồ; không ghi thì chỉ có ký hiệu. */
  label?: string;
  approx: boolean;
  /** chim: chìm dưới nước triều, vẽ nhạt. gay: cầu phao đứt ở giữa. */
  state?: "chim" | "gay";
}

export interface Source {
  /** Tên sách hoặc tài liệu. */
  work: string;
  /** Quyển, mục, trang. */
  at: string;
}

/** Phần nặng của một giai đoạn (tải theo trận, lúc cần vẽ). Tên và gợi ý chọn nằm ở catalog. */
export interface StageData {
  id: string;
  /** Thời điểm, vd "Lúc nước triều lên". */
  time: string;
  /** Một hai câu kể diễn biến. */
  summary: string;
  camera: Box;
  units: Unit[];
  moves: Move[];
  marks: Mark[];
  sources: Source[];
}

/** Trận vừa có khung nhìn cả vùng vừa có khung cận cảnh: chữ chỉ hiện khi khung nhìn cao trong khoảng này (km). */
export interface ViewRange {
  minKm?: number;
  maxKm?: number;
}

export interface Place extends ViewRange {
  id: string;
  name: string;
  at: LonLat;
  /** song, bien: chữ nghiêng màu nước. Còn lại chữ đứng màu mực. */
  kind: "song" | "bien" | "nui" | "vung" | "thanh";
}

/** Một chỗ địa lý thời ấy khác ngày nay: vẽ nền nước, mép nét đứt, luôn có nguồn. minKm, maxKm chỉ áp cho chữ. */
export interface OldGeo extends ViewRange {
  id: string;
  /** dam-lay: đầm lầy, đồng lầy; quân bộ đứng được nên test không tính là mặt nước. */
  kind: "bai-trieu" | "mat-nuoc" | "dam-lay";
  label: string;
  /** Tên hình có sẵn trong file nền (shapes), hoặc tự ghi vòng tọa độ. */
  shape?: string;
  ring?: readonly LonLat[];
  /** Chỗ đặt chữ; không ghi thì lấy tâm của vòng tọa độ. */
  labelAt?: LonLat;
  /** Ở đâu ra điều chỉnh này. */
  source: string;
}

export interface BattleData {
  id: string;
  /** Tên file nền: src/lib/saBan/nen/<base>.json. Nhiều trận dùng chung một nền. */
  base: string;
  sides: Side[];
  places: Place[];
  oldGeo: OldGeo[];
  /** Ghi chú ngắn về địa lý thời ấy, hiện dưới chú giải. */
  geoNote: string;
  stages: StageData[];
}

/** File nền do scripts/sa-ban/dung-nen.mjs sinh ra; đơn vị 100 m, gốc ở góc tây bắc của bbox. */
export interface BaseMap {
  id: string;
  note: string;
  bbox: Box;
  unitM: number;
  size: [number, number];
  credit: string;
  water: string;
  flats: string;
  rivers: string;
  relief: { h: number; d: string }[];
  peaks: [number, number, number][];
  /** Nửa bề rộng nét núi (đơn vị nền); không ghi là 4,5. Nền rộng cần nét núi to hơn. */
  peakU?: number;
  shapes?: Record<string, string>;
}

/** Sa bàn lưu trong lịch sử trò chuyện: chỉ mã trận và mã giai đoạn. */
export interface SaBanRef {
  kind: "sa-ban";
  battle: string;
  stage: string;
}
