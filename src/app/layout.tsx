import type { Metadata, Viewport } from "next";
import { Literata } from "next/font/google";
import { Intro, INTRO_SCRIPT } from "@/components/motion/Intro";
import { PageTransitionProvider } from "@/components/motion/PageTransition";
import { TopBar } from "@/components/topbar/TopBar";
import { AUTH_SCRIPT } from "@/lib/authProtocol";
import { TEXT_SIZE_SCRIPT } from "@/lib/textSize";
import { BANDO_SCRIPT } from "@/lib/banDo/phien";
import "./globals.css";

// Font được next/font tải về lúc build và phục vụ từ chính server (không gọi Google Fonts lúc chạy).
// Literata (serif đọc màn hình, có bộ chữ tiếng Việt) cho chữ thường. Font tiêu đề Hina Mincho tự host trong
// public/fonts, khai báo ở globals.css.
// Chỉ nạp kiểu đứng và trục độ đậm (bỏ bản nghiêng và trục cỡ quang học) để bớt dung lượng font tải trước.
const body = Literata({
  subsets: ["vietnamese", "latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Đại Việt Họa Ký",
  description: "Hỏi chuyện Ngô Quyền, Trần Hưng Đạo, Nguyễn Trãi và Quang Trung, do AI nhập vai.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15100c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-intro, data-auth, data-co-chu, data-bando do script bên dưới đặt trước khi React chạy, nên bỏ qua cảnh báo lệch thuộc tính khi hydrate.
    <html lang="vi" className={body.variable} suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/hina-mincho-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/hina-mincho-vietnamese.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: AUTH_SCRIPT + TEXT_SIZE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: BANDO_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        <Intro />
        <PageTransitionProvider chrome={<TopBar />}>{children}</PageTransitionProvider>
      </body>
    </html>
  );
}
