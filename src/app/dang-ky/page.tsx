import type { Metadata } from "next";
import { SignupConsent } from "./SignupConsent";

export const metadata: Metadata = { title: "Tạo tài khoản · Đại Việt Họa Ký" };

// Bước đồng ý lần đầu đăng nhập (Phase 12): xác nhận 18+ gộp với thông báo dữ liệu. Không đồng ý thì không tạo tài khoản.
export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-4 py-8 sm:px-6">
      <SignupConsent />
    </main>
  );
}
