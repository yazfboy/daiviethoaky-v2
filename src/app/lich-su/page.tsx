import type { Metadata } from "next";
import { HistoryList } from "./HistoryList";

export const metadata: Metadata = { title: "Lịch sử · Đại Việt Họa Ký" };

// Trang Lịch sử (Phase 12): các cuộc trò chuyện của tài khoản, mới nhất trên cùng. Cần đăng nhập (src/proxy.ts).
export default function HistoryPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-12">
      <div className="frame-double rounded-lg bg-scroll px-4 py-7 text-ink sm:px-10 sm:py-9">
        <h1 className="font-display text-[2.2rem] leading-tight text-cinnabar-deep sm:text-[2.6rem]">Lịch sử trò chuyện</h1>
        <HistoryList />
      </div>
    </main>
  );
}
