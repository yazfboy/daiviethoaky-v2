import { CONSENT_COOKIE, CONSENT_MAX_AGE_SEC } from "@/lib/guardProtocol";

// Bước xác nhận 18+ và thông báo dữ liệu (Phase 7), phía trình duyệt.

/**
 * Chạy trong <head> trước khi trang vẽ: html[data-consent="1"] nếu đã xác nhận, để màn chat dựng sẵn (tĩnh) biết
 * có hiện tờ thiếp hay không ngay từ khung hình đầu, không chớp.
 */
export const CONSENT_SCRIPT = `(function(){try{document.documentElement.dataset.consent=/(?:^|;\\s*)${CONSENT_COOKIE}=1(?:;|$)/.test(document.cookie)?'1':'0'}catch(e){}})();`;

export function hasConsentCookie(): boolean {
  if (typeof document === "undefined") return false;
  return new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=1(?:;|$)`).test(document.cookie);
}

/**
 * Ghi nhận xác nhận: đặt cookie ngay ở trình duyệt (để vào chat được kể cả khi máy chủ đang dậy), rồi gọi
 * POST /api/consent để máy chủ cấp mã phiên dùng cho giới hạn tần suất.
 */
export async function acceptConsent(): Promise<void> {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=1; Path=/; Max-Age=${CONSENT_MAX_AGE_SEC}; SameSite=Lax${secure}`;
  document.documentElement.dataset.consent = "1";
  try {
    await fetch("/api/consent", { method: "POST", cache: "no-store" });
  } catch {
    // máy chủ chưa trả lời: lần gọi API sau vẫn có cookie xác nhận, chỉ thiếu mã phiên (đếm theo IP)
  }
}

/** Mất cookie xác nhận (vd người dùng xóa cookie): hỏi lại. */
export function forgetConsent(): void {
  document.cookie = `${CONSENT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.documentElement.dataset.consent = "0";
}

/**
 * Đặt `inert` cho mọi phần tử nằm ngoài `node` (đi từ node lên tới body, khóa các nhánh anh em ở từng tầng),
 * để bàn phím và trình đọc màn hình chỉ đi trong hộp thoại. Trả hàm hoàn tác.
 */
export function inertOthers(node: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  let cur: HTMLElement | null = node;
  while (cur && cur !== document.body && cur.parentElement) {
    for (const sib of Array.from(cur.parentElement.children)) {
      if (sib !== cur && sib instanceof HTMLElement && !sib.inert && sib.tagName !== "SCRIPT") {
        sib.inert = true;
        changed.push(sib);
      }
    }
    cur = cur.parentElement;
  }
  return () => {
    for (const el of changed) el.inert = false;
  };
}
