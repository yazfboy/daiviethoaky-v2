import type { Metadata } from "next";
import { TransitionLink } from "@/components/motion/PageTransition";

export const metadata: Metadata = { title: "Lịch sử · Đại Việt Họa Ký" };

// Trang Lịch sử (Phase 12). Cần đăng nhập (src/proxy.ts). Danh sách cuộc trò chuyện theo tài khoản làm ở bước 3.
export default function HistoryPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-8 sm:px-6 sm:py-12">
      <div className="frame-double rounded-lg bg-scroll px-5 py-8 text-ink sm:px-10">
        <h1 className="font-display text-[2.2rem] leading-tight text-cinnabar-deep sm:text-[2.6rem]">Lịch sử trò chuyện</h1>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          Danh sách các cuộc trò chuyện lưu theo tài khoản sẽ hiện ở đây từ bước 3 của Phase 12.
        </p>
        <p className="mt-6 text-[15px]">
          <TransitionLink href="/" className="text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar">
            Về trang chủ
          </TransitionLink>
        </p>
      </div>
    </main>
  );
}
