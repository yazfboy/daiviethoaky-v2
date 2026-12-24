"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { startSync } from "@/lib/client/historyStore";
import { legacyDeclined, legacyItems, type LegacyItem } from "@/lib/client/legacyHistory";
import { LegacyImportDialog } from "./LegacyImportDialog";

/** Khi đã đăng nhập: bật tự lưu bù lịch sử, và nếu máy còn lịch sử cũ (trước Phase 12) thì hỏi một lần có đưa lên không. */
export function LegacyPrompt() {
  const pathname = usePathname();
  const [items, setItems] = useState<LegacyItem[]>([]);

  useEffect(() => {
    startSync();
    if (pathname === "/dang-ky" || pathname === "/dang-nhap" || legacyDeclined()) return;
    const found = legacyItems();
    if (found.length === 0) return;
    // Chờ intro và rồng chuyển cảnh xong mới hỏi.
    const t = setInterval(() => {
      const html = document.documentElement;
      if (html.dataset.rong || (html.dataset.intro && html.dataset.intro !== "done")) return;
      clearInterval(t);
      setItems(found);
    }, 600);
    return () => clearInterval(t);
  }, [pathname]);

  return items.length > 0 ? <LegacyImportDialog items={items} onClose={() => setItems([])} /> : null;
}
