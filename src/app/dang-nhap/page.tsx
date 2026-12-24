import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext, SESSION_COOKIE } from "@/lib/authProtocol";
import { getCharacter } from "@/lib/characters";
import { authSecret, decodeSession } from "@/lib/server/sessionToken";
import { AccountForm } from "./AccountForm";

export const metadata: Metadata = { title: "Đăng nhập · Đại Việt Họa Ký" };

// Trang tạo tài khoản và đăng nhập (Phase 12). Đến đây khi khách bấm thẻ nhân vật, mục Trò chuyện, Lịch sử, hoặc mở thẳng
// link màn chat (kể cả từ cổng github.io). ?tiep=<nơi định tới>.
export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { tiep } = await searchParams;
  const next = safeNext(tiep);
  // Đã đăng nhập thì đi thẳng tới nơi định tới.
  if (decodeSession((await cookies()).get(SESSION_COOKIE)?.value, authSecret())) redirect(next);
  const who = /^\/tro-chuyen\/([a-z-]+)/.exec(next)?.[1];
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 py-8 sm:px-6">
      <AccountForm next={next} character={who ? (getCharacter(who)?.name ?? null) : null} />
    </main>
  );
}
