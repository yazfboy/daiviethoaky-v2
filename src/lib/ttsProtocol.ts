import type { CharacterId } from "@/lib/characters";

// Giao thức chung giữa trình duyệt và server cho luồng giọng đọc (Phase 10).

/** Giới hạn độ dài một đoạn chữ gửi lên /api/tts (ký tự sau chuẩn hóa). */
export const TTS_MAX_CHARS = 500;

/** Tần số mẫu của luồng PCM 16-bit mono mà /api/tts trả về. */
export const TTS_SAMPLE_RATE = 24000;

/** Chỉnh nhẹ tốc độ phát cho từng nhân vật từ một giọng chung. */
export const TTS_CHARACTER_RATE: Record<CharacterId, number> = {
  "ngo-quyen": 1.0,
  "tran-hung-dao": 0.96,
  "nguyen-trai": 0.98,
  "quang-trung": 1.03,
};

/** Đường dẫn file lời chào mở đầu thu sẵn (phát tĩnh, không gọi /api/tts). */
export const TTS_GREETING_URLS: Record<CharacterId, string> = {
  "ngo-quyen": "/am-thanh/chao/ngo-quyen.mp3",
  "tran-hung-dao": "/am-thanh/chao/tran-hung-dao.mp3",
  "nguyen-trai": "/am-thanh/chao/nguyen-trai.mp3",
  "quang-trung": "/am-thanh/chao/quang-trung.mp3",
};

export interface TtsRequestBody {
  characterId: CharacterId;
  text: string;
}

export type TtsErrorCode = "INVALID_REQUEST" | "CONSENT_REQUIRED" | "AUTH_REQUIRED" | "RATE_LIMITED" | "TTS_UNAVAILABLE";
