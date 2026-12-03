import "server-only";

import type { CharacterId } from "@/lib/characters";

// Hồ sơ mỹ thuật cổ phong Đại Việt theo từng triều đại (Phase 5).
// Lưu ý thực nghiệm trên FLUX.1 [schnell]: FLUX không hiểu câu phủ định ("NO text", "NO seal", "NO Chinese characters") —
// nhắc tới những từ đó trong prompt lại khiến FLUX vẽ thêm chữ và ấn triện giả. Vì vậy toàn bộ prompt vẽ chỉ dùng
// mô tả thị giác tích cực, thuần cảnh vật / kiến trúc / tĩnh vật / đoàn người nhìn từ xa.

const STYLE_BASE =
  "Full-bleed borderless historical watercolor and gouache book illustration on warm aged paper texture, soft natural washes of warm ochre, earth brown, moss green, faded indigo, and misty dawn light, delicate atmospheric brushwork, pure scenic visual composition filling the entire frame edge to edge.";

export interface EraProfile {
  /** Tên thời kỳ bằng tiếng Việt (dùng cho bước kiểm định Gemini Vision). */
  eraNameVi: string;
  /** Năm mốc tối đa của nhân vật. */
  maxYear: number;
  /** Mô tả mỹ thuật đúng triều đại (tiếng Anh, thuần tích cực) ghép vào prompt vẽ. */
  visualCues: string;
  /** Gợi ý kiểm định thời kỳ cho giám khảo Vision (tiếng Việt). */
  verifyHintsVi: string;
}

export const ERA_PROFILES: Record<CharacterId, EraProfile> = {
  "ngo-quyen": {
    eraNameVi: "thế kỷ X, thời Ngô Quyền (khoảng năm 938–944)",
    maxYear: 944,
    visualCues:
      "10th-century rural northern Vietnam setting, misty wide river, wooden oared river boats, sharpened timber stakes along muddy tidal riverbanks, humble timber and thatched or simple clay-tile Vietnamese village halls shaded by banyan trees and bamboo, distant small figures in plain earth-brown cloth tunics and woven conical hats carrying wooden spears and round rattan shields, wide scenic landscape.",
    verifyHintsVi:
      "Thế kỷ X Đại Việt: thuyền gỗ chèo tay, cọc gỗ sông nước, kiến trúc gỗ mộc mái tranh/ngói cổ Việt Nam, áo nâu/chàm thô mộc, giáo mác, khiên mây/gỗ. Không súng đại bác, không tàu sắt, không giáp phục thời sau hay giáp Nhật/Âu/Mãn Thanh.",
  },
  "tran-hung-dao": {
    eraNameVi: "thế kỷ XIII, thời nhà Trần (khoảng năm 1258–1300)",
    maxYear: 1300,
    visualCues:
      "13th-century northern Vietnam Tran dynasty rural riverine setting, rustic open-sided dark ironwood Vietnamese village pavilion with simple weathered clay-tile roof shaded by sprawling banyan trees and tropical bamboo, wooden oared Dai Viet river war-boats along a misty northern Vietnam river, small distant Vietnamese figures in plain brown and faded indigo cloth tunics and woven conical hats, wide scenic view.",
    verifyHintsVi:
      "Thế kỷ XIII nhà Trần Đại Việt: chiến thuyền gỗ mông đồng, đình/điện gỗ mộc mái ngói cổ Việt Nam, cây đa, bến sông Bắc Bộ, áo nâu/chàm giản dị, nón lá/mũ cổ, cung nỏ, giáo dài. Không súng hiện đại, không trang phục Mãn Thanh/Nhật/phương Tây.",
  },
  "nguyen-trai": {
    eraNameVi: "thế kỷ XV, thời khởi nghĩa Lam Sơn và Lê sơ (khoảng năm 1418–1442)",
    maxYear: 1442,
    visualCues:
      "15th-century northern Vietnam Lam Son setting, dramatic misty limestone karst mountains, lush tropical bamboo groves, pine trees, winding red-earth mountain trails, humble Vietnamese timber houses and weathered brick courtyards, tiny distant Vietnamese figures in simple brown and indigo cloth tunics and woven conical hats carrying wooden spears or bows, wide scenic landscape.",
    verifyHintsVi:
      "Thế kỷ XV Lam Sơn / Lê sơ Đại Việt: núi rừng đá vôi Bắc Bộ, trúc/thông Côn Sơn, nghĩa quân áo vải nâu/chàm, voi chiến nhìn từ xa, bàn án gỗ mộc. Không súng hiện đại, không trang phục Mãn Thanh/Nhật/phương Tây.",
  },
  "quang-trung": {
    eraNameVi: "cuối thế kỷ XVIII, thời Tây Sơn – Quang Trung (khoảng năm 1771–1792)",
    maxYear: 1792,
    visualCues:
      "Late 18th-century Tay Son Vietnam setting, sweeping misty northern and central Vietnam riverbanks, earth ramparts, lush tropical trees and red-earth roads, wooden river junks, distant war elephants and small distant Vietnamese troops dressed in dark crimson and faded indigo short cloth tunics with cloth head-wraps marching afar in morning mist, wide scenic landscape.",
    verifyHintsVi:
      "Cuối thế kỷ XVIII Tây Sơn Đại Việt: quân Tây Sơn áo vải ngắn đỏ sẫm/chàm, khăn vấn đầu, voi chiến, chiến thuyền gỗ, đồn lũy đất, pháo đồng cổ thế kỷ XVIII nhìn từ xa. Không súng trường hiện đại/xe cơ giới, không cho quân Tây Sơn mặc mũ/áo Mãn Thanh hay giáp Nhật/Âu.",
  },
};

/** Loại bỏ các cụm từ phủ định hoặc từ dễ kích hoạt chữ/con dấu/kiến trúc ngoại lai trên FLUX khỏi phần mô tả cảnh. */
const FLUX_UNSAFE_PHRASES = [
  /\b(?:no|without|avoid|zero|never)\s+(?:any\s+)?(?:text|words?|letters?|writing|calligraphy|chinese\s+characters?|kanji|hanzi|seals?|stamps?|signatures?|watermarks?|captions?|modern\s+\w+|blood|gore|violence|close-?up\s+\w+|faces?|portraits?)\b[,;.]?/gi,
  /\b(?:calligraphy|inscriptions?|chinese\s+characters?|hanzi|kanji|red\s+seal|chop\s+stamp|signature|watermark|bloody|gore|corpses?|decapitated|forbidden\s+city|chinese\s+imperial|mandarin\s+robe|pagoda\s+signboard|hanging\s+scroll)\b/gi,
];

export function sanitizeSceneForFlux(scene: string): string {
  let clean = scene.replace(/\s+/g, " ").trim();
  for (const re of FLUX_UNSAFE_PHRASES) clean = clean.replace(re, "");
  return clean.replace(/\s{2,}/g, " ").replace(/^[,;.\s]+|[,;\s]+$/g, "").trim();
}

export function buildPaintingPrompt(characterId: CharacterId, scene: string): string {
  const era = ERA_PROFILES[characterId];
  const cleanScene = sanitizeSceneForFlux(scene);
  return `${STYLE_BASE} ${era.visualCues} Scene: ${cleanScene}. Distant panoramic perspective, tranquil natural morning light, pure uninterrupted watercolor landscape.`;
}
