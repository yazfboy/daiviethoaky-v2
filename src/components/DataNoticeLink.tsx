"use client";

import { useState } from "react";
import { ConsentDialog } from "@/components/ConsentDialog";

/** Link "Về dữ liệu trò chuyện" ở chân trang chủ: mở lại tờ thiếp thông báo ở chế độ xem (Phase 7). */
export function DataNoticeLink({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`min-h-11 text-[13px] text-quy underline decoration-quy/40 underline-offset-2 hover:decoration-quy ${className}`}
      >
        Về dữ liệu trò chuyện
      </button>
      {open && <ConsentDialog mode="read" onClose={() => setOpen(false)} />}
    </>
  );
}
