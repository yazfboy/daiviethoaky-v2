import { cleanModelText } from "@/lib/text";
import { TTS_MAX_CHARS } from "@/lib/ttsProtocol";

// Chuẩn hóa văn bản tiếng Việt trước khi gửi tới dịch vụ giọng đọc (Phase 10):
// - Bỏ ký hiệu không đọc (Markdown, emoji, dấu trang trí, URL).
// - Đổi năm, khoảng năm, số La Mã (thế kỷ), ngày tháng và chữ số thành chữ tiếng Việt chuẩn
//   để giọng đọc không bao giờ đọc sai năm (vd "1288" thành "một hai tám tám").
// - Tách đoạn theo ranh giới câu để đọc ngay sau câu đầu và gom các câu sau tiết kiệm hạn mức.

const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

function readTwoDigits(n: number): string {
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  if (tens === 1) {
    if (ones === 0) return "mười";
    if (ones === 5) return "mười lăm";
    return `mười ${DIGITS[ones]}`;
  }
  if (ones === 0) return `${DIGITS[tens]} mươi`;
  if (ones === 1) return `${DIGITS[tens]} mươi mốt`;
  if (ones === 5) return `${DIGITS[tens]} mươi lăm`;
  return `${DIGITS[tens]} mươi ${DIGITS[ones]}`;
}

function readThreeDigits(n: number, fullHundred: boolean): string {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (h === 0 && !fullHundred) return readTwoDigits(rem);
  if (rem === 0) return `${DIGITS[h]} trăm`;
  if (rem < 10) return `${DIGITS[h]} trăm linh ${DIGITS[rem]}`;
  return `${DIGITS[h]} trăm ${readTwoDigits(rem)}`;
}

/** Đọc một số nguyên không âm (0 đến 999.999.999) sang chữ tiếng Việt Bắc Bộ chuẩn. */
export function numberToVietnamese(n: number): string {
  if (!Number.isFinite(n) || n < 0) return String(n);
  const int = Math.floor(n);
  if (int === 0) return "không";
  if (int < 1000) return readThreeDigits(int, false);

  const millions = Math.floor(int / 1_000_000);
  const thousands = Math.floor((int % 1_000_000) / 1000);
  const units = int % 1000;

  const parts: string[] = [];
  if (millions > 0) {
    parts.push(`${readThreeDigits(millions, false)} triệu`);
  }
  if (thousands > 0) {
    parts.push(`${readThreeDigits(thousands, millions > 0)} nghìn`);
  } else if (millions > 0 && units > 0) {
    parts.push("không nghìn");
  }
  if (units > 0) {
    parts.push(readThreeDigits(units, true));
  }
  return parts.join(" ");
}

const ROMAN_MAP: Record<string, number> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10,
  XI: 11, XII: 12, XIII: 13, XIV: 14, XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19, XX: 20, XXI: 21,
};

const ROMAN_RE = new RegExp(
  `(?<![\\p{L}\\p{M}])(thế kỷ|thế kỉ)(\\s+thứ)?\\s+(${Object.keys(ROMAN_MAP)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?![\\p{L}\\p{M}])`,
  "giu",
);

/** Bảng hiệu chỉnh phát âm (chỉ áp dụng cho văn bản gửi TTS, không sửa chữ hiện trên màn hình). */
const PRONUNCIATION_OVERRIDES: [RegExp, string][] = [
  // Hiện giọng Charon đọc chuẩn các tên nhân vật và từ Hán Việt; có thể bổ sung ngay nếu bộ kiểm AC5 phát hiện lệch.
];

/** Chuyển khoảng năm dạng "1287–1288" hoặc "898 - 944" thành chữ tiếng Việt. */
const YEAR_RANGE_RE = /(?<!\d)(\d{3,4})\s*[–—-]\s*(\d{3,4})(?!\d)/g;

/** Ngày/tháng/năm dạng "5/1/1789" hoặc ngày/tháng dạng "5/1", "29/12". */
const FULL_DATE_RE = /(?<!\d)(\d{1,2})\/(\d{1,2})\/(\d{3,4})(?!\d)/g;
const SHORT_DATE_RE = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g;

/** Số có dấu chấm phân tách hàng nghìn (vd "100.000", "300.000"). */
const GROUPED_INT_RE = /(?<!\d)(\d{1,3}(?:\.\d{3})+)(?!\d)/g;

/** Số nguyên độc lập 1–6 chữ số (năm 938, 1288, 1427, 1789, số lượng quân, ngày mồng 5...). */
const PLAIN_INT_RE = /(?<!\d)(\d{1,6})(?!\d)/g;

/** Ký hiệu trang trí / Markdown / emoji không được đọc thành tiếng. */
const STRIP_SYMBOLS_RE = /[*_`#~^|<>{}\[\]\\•·▪◆★☆→←↑↓⇒⇐§¶†‡©®™]+/gu;
const EMOJI_RE = /\p{Extended_Pictographic}+/gu;
const URL_RE = /https?:\/\/\S+/gi;

/**
 * Chuẩn hóa một đoạn lời thoại sang dạng sạch, đọc tự nhiên cho dịch vụ giọng đọc.
 */
export function normalizeForTts(raw: string, characterId?: string): string {
  let s = cleanModelText(raw, characterId);
  s = s.replace(URL_RE, "");
  s = s.replace(EMOJI_RE, "");

  // Dấu gạch ngang trang trí giữa câu → dấu phẩy nghỉ nhẹ (trừ khi nằm giữa hai số đã xử lý ở dưới).
  s = s.replace(/\s+[—–]\s+/g, ", ");

  // Thế kỷ La Mã: "thế kỷ XIII" → "thế kỷ thứ mười ba".
  s = s.replace(ROMAN_RE, (_m, tk: string, thu: string | undefined, rom: string) => {
    const val = ROMAN_MAP[rom.toUpperCase()];
    if (!val) return _m;
    const label = thu ? `${tk}${thu}` : `${tk} thứ`;
    return `${label} ${numberToVietnamese(val)}`;
  });

  // Ngày/tháng/năm và ngày/tháng.
  s = s.replace(FULL_DATE_RE, (_m, d: string, mo: string, y: string) => {
    const day = Number(d);
    const month = Number(mo);
    const year = Number(y);
    if (day < 1 || day > 31 || month < 1 || month > 12) return _m;
    return `${numberToVietnamese(day)} tháng ${numberToVietnamese(month)} năm ${numberToVietnamese(year)}`;
  });
  s = s.replace(SHORT_DATE_RE, (_m, d: string, mo: string) => {
    const day = Number(d);
    const month = Number(mo);
    if (day < 1 || day > 31 || month < 1 || month > 12) return _m;
    return `${numberToVietnamese(day)} tháng ${numberToVietnamese(month)}`;
  });

  // Khoảng năm: "1287–1288" → "một nghìn hai trăm tám mươi bảy đến một nghìn hai trăm tám mươi tám".
  s = s.replace(YEAR_RANGE_RE, (_m, a: string, b: string) => {
    return `${numberToVietnamese(Number(a))} đến ${numberToVietnamese(Number(b))}`;
  });

  // Năm đặt trong ngoặc đơn: "(1288)" → ", một nghìn hai trăm tám mươi tám,".
  s = s.replace(/\(\s*(\d{3,4})\s*\)/g, (_m, y: string) => `, ${numberToVietnamese(Number(y))},`);

  // Số có dấu chấm phân tách hàng nghìn: "100.000" → "một trăm nghìn".
  s = s.replace(GROUPED_INT_RE, (_m, num: string) => {
    const val = Number(num.replace(/\./g, ""));
    return val <= 999_999_999 ? numberToVietnamese(val) : num;
  });

  // Các số nguyên còn lại (năm 938, 1288, 30 vạn, mồng 5, 500 chiến thuyền...).
  s = s.replace(PLAIN_INT_RE, (_m, num: string) => numberToVietnamese(Number(num)));

  // Ngoặc đơn còn lại (chú thích ngắn) chuyển thành dấu phẩy nghỉ nhẹ.
  s = s.replace(/[()]/g, ", ");

  // Bỏ ký hiệu không đọc & dấu ngoặc kép thừa.
  s = s.replace(STRIP_SYMBOLS_RE, " ");
  s = s.replace(/[“”"‘’']/g, "");
  s = s.replace(/\s*—\s*|\s*–\s*/g, ", ");

  // Bảng hiệu chỉnh phát âm (nếu có).
  for (const [re, to] of PRONUNCIATION_OVERRIDES) {
    s = s.replace(re, to);
  }

  // Dọn dấu câu trùng và khoảng trắng.
  s = s
    .replace(/\n+/g, ". ")
    .replace(/([,.;:!?])\s*[,;]+/g, "$1")
    .replace(/,\s*([.!?])/g, "$1")
    .replace(/\.\s*\./g, ".")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?…])/g, "$1")
    .replace(/^[\s,.;:]+/, "")
    .trim();

  return s;
}

/**
 * Tách phần văn bản chưa đọc thành các đoạn hợp lý để gửi /api/tts:
 * - Đoạn đầu (sentOffset === 0): cắt ngay khi xong câu đầu tiên (>= 22 ký tự) để bắt đầu đọc nhanh (AC4 ≤ 3 s).
 * - Các đoạn sau: gom theo câu đến ~180–240 ký tự để giảm số lần gọi API, tiết kiệm hạn mức.
 * - Khi `final === true`: đẩy hết phần còn lại (chia nhỏ nếu vượt giới hạn ký tự).
 */
export function extractSpeakChunks(
  fullText: string,
  sentOffset: number,
  final: boolean,
  maxChars = TTS_MAX_CHARS - 40,
): { chunks: string[]; nextOffset: number } {
  const rest = fullText.slice(sentOffset);
  if (!rest.trim()) return { chunks: [], nextOffset: sentOffset };

  const chunks: string[] = [];
  let cursor = sentOffset;
  let isFirst = sentOffset === 0;

  while (cursor < fullText.length) {
    const slice = fullText.slice(cursor);
    if (!slice.trim()) {
      if (final) cursor = fullText.length;
      break;
    }

    const minLen = isFirst ? 22 : 260;
    const targetMax = Math.min(maxChars, isFirst ? 200 : 420);

    // Tìm ranh giới câu (. ! ? … hoặc xuống dòng) phù hợp.
    let cut = -1;
    const sentenceEnd = /[.!?…]+(?:\s+|$)|\n+/g;
    let m: RegExpExecArray | null;
    while ((m = sentenceEnd.exec(slice)) !== null) {
      const endPos = m.index + m[0].length;
      if (endPos < minLen) continue;
      if (endPos <= targetMax) {
        cut = endPos;
        if (isFirst) break; // Câu đầu tiên: phát ngay, không chờ gom thêm.
      } else {
        if (cut === -1) cut = endPos <= maxChars ? endPos : -1;
        break;
      }
    }

    // Câu quá dài chưa có dấu chấm: cắt tại dấu phẩy / chấm phẩy / hai chấm.
    if (cut === -1 && (slice.length >= (isFirst ? 140 : targetMax) || (final && slice.length > maxChars))) {
      const windowStr = slice.slice(0, maxChars);
      const clauseRe = /[,;:]\s+/g;
      let lastClause = -1;
      let cm: RegExpExecArray | null;
      while ((cm = clauseRe.exec(windowStr)) !== null) {
        if (cm.index + cm[0].length >= 40) lastClause = cm.index + cm[0].length;
      }
      if (lastClause > 0) {
        cut = lastClause;
      } else if (slice.length > maxChars) {
        const sp = windowStr.lastIndexOf(" ");
        cut = sp > 40 ? sp + 1 : maxChars;
      }
    }

    if (cut === -1) {
      if (final) {
        cut = Math.min(slice.length, maxChars);
        if (cut < slice.length) {
          const sp = slice.slice(0, cut).lastIndexOf(" ");
          if (sp > 40) cut = sp + 1;
        }
      } else {
        break; // Chờ thêm chữ từ stream chat
      }
    }

    const piece = slice.slice(0, cut).trim();
    cursor += cut;
    if (piece) {
      chunks.push(piece);
      isFirst = false;
    }
  }

  return { chunks, nextOffset: cursor };
}
