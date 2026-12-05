import type { Metadata } from "next";
import { DrumStar } from "@/components/motion/DrumStar";
import { TransitionLink } from "@/components/motion/PageTransition";

export const metadata: Metadata = {
  title: "Không có trang này",
};

/**
 * Trang 404 chung (đường dẫn nhân vật sai, địa chỉ gõ nhầm). Nằm trên nền giấy dó của màn chat
 * (mọi đường dẫn khác "/" dùng cảnh chat), có lối quay về trang chọn nhân vật.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 text-center">
      <DrumStar className="h-16 w-16 text-ink-faint/60" />
      <h1 className="font-display mt-5 text-3xl text-ink sm:text-4xl">Không có trang này</h1>
      <p className="mt-3 text-lg leading-relaxed text-ink-soft">
        Đường dẫn này không dẫn tới cuộc trò chuyện nào. Có thể địa chỉ bị gõ sai.
      </p>
      <TransitionLink
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-md bg-cinnabar px-5 text-base font-medium text-scroll transition hover:bg-cinnabar-deep active:scale-[0.97]"
      >
        Về trang chọn nhân vật
      </TransitionLink>
    </main>
  );
}
