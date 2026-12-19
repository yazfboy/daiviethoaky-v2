import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { GoogleMark } from "@/components/topbar/icons";
import { TransitionLink } from "@/components/motion/PageTransition";
import { safeNext, SESSION_COOKIE } from "@/lib/authProtocol";
import { getCharacter } from "@/lib/characters";
import { authSecret, decodeSession } from "@/lib/server/sessionToken";

export const metadata: Metadata = { title: "Đăng nhập · Đại Việt Họa Ký" };

// Trang mời đăng nhập (Phase 12). Đến đây khi khách bấm thẻ nhân vật, mục Trò chuyện, Lịch sử, hoặc mở thẳng link
// màn chat (kể cả từ cổng github.io). ?tiep=<nơi định tới>, ?huy=1 (đã hủy ở trang Google), ?loi=<mã>.

const ERRORS: Record<string, string> = {
  nhieu: "Bạn đăng nhập hơi nhiều lần liền. Đợi vài phút rồi thử lại nhé.",
  "cau-hinh": "Máy chủ chưa được cấu hình đăng nhập Google. Nhóm sẽ sớm sửa.",
  "het-han": "Lượt đăng nhập vừa rồi để quá lâu nên đã hết hạn. Bấm nút dưới đây để thử lại.",
  google: "Google chưa xác nhận được lượt đăng nhập này. Thử lại sau ít phút.",
  csdl: "Máy chủ dữ liệu đang khởi động hoặc đang bận. Đợi chừng một phút rồi thử lại.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.tiep === "string" ? sp.tiep : undefined);
  // Đã đăng nhập thì đi thẳng tới nơi định tới.
  const jar = await cookies();
  if (decodeSession(jar.get(SESSION_COOKIE)?.value, authSecret())) redirect(next);

  const cancelled = sp.huy === "1";
  const error = typeof sp.loi === "string" ? ERRORS[sp.loi] : undefined;
  const who = /^\/tro-chuyen\/([a-z-]+)/.exec(next)?.[1];
  const character = who ? getCharacter(who) : undefined;
  const start = `/api/auth/google${next === "/" ? "" : `?tiep=${encodeURIComponent(next)}`}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center px-4 py-10 sm:px-6">
      <div className="frame-double rounded-lg bg-scroll px-5 py-7 text-ink sm:px-9 sm:py-9">
        <h1 className="font-display text-[1.9rem] leading-tight text-cinnabar-deep sm:text-[2.3rem]">
          {character ? `Đăng nhập để trò chuyện với ${character.name}` : "Đăng nhập để trò chuyện"}
        </h1>
        <p className="mt-4 text-[16px] leading-relaxed text-ink-soft">
          Trò chuyện với các nhân vật cần một tài khoản, để lịch sử của bạn đi theo bạn sang máy khác. App chỉ nhận đăng nhập bằng
          Google và chỉ đọc tên, email, ảnh đại diện.
        </p>

        {cancelled && (
          <p role="status" className="status-line mt-5 rounded bg-paper-deep/70 px-3 py-2 text-[15px] text-ink-soft">
            Bạn đã dừng ở trang Google, chưa có gì được lưu. Khi nào sẵn sàng thì bấm lại nút dưới đây.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-5 rounded border border-cinnabar/50 bg-paper px-3 py-2 text-[15px] text-cinnabar-deep">
            {error}
          </p>
        )}

        <a
          href={start}
          className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-md border border-[#747775] bg-white px-4 text-[15px] font-medium text-[#1f1f1f] shadow-sm transition hover:bg-[#f2f2f2] active:scale-[0.98]"
        >
          <GoogleMark />
          Đăng nhập bằng Google
        </a>

        <p className="mt-5 text-[14px] leading-relaxed text-ink-faint">
          Lần đầu đăng nhập, bạn sẽ đọc thông báo dữ liệu và xác nhận đủ 18 tuổi trước khi tài khoản được tạo.
        </p>
        <p className="mt-4 border-t border-line pt-4 text-[15px] leading-relaxed text-ink-soft">
          Chưa muốn đăng nhập? Bạn vẫn xem được{" "}
          <TransitionLink href="/" className="text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar">
            trang chủ và bản đồ
          </TransitionLink>{" "}
          cùng trang{" "}
          <TransitionLink href="/gioi-thieu" className="text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar">
            Giới thiệu
          </TransitionLink>
          .
        </p>
      </div>
    </main>
  );
}
