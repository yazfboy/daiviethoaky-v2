import type { Metadata } from "next";
import { DataNotice } from "@/components/DataNotice";
import { Portrait } from "@/components/Portrait";
import { TransitionLink } from "@/components/motion/PageTransition";
import { CHARACTERS } from "@/lib/characters";
import { AUTHOR } from "@/lib/contact";
import { HOME_PANELS } from "@/lib/ui/homeCopy";

export const metadata: Metadata = {
  title: "Giới thiệu · Đại Việt Họa Ký",
  description: "Đại Việt Họa Ký là gì, AI trả lời và chọn minh họa thế nào, dữ liệu và quyền riêng tư, nguồn và giấy phép.",
};

// Trang Giới thiệu (Phase 12). Xem được khi chưa đăng nhập. Nội dung chờ chủ dự án duyệt.

const LINK = "text-cinnabar underline decoration-cinnabar/40 underline-offset-2 hover:decoration-cinnabar";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-20 border-t border-line pt-7">
      <h2 id={`${id}-h`} className="font-display text-[1.6rem] leading-tight text-cinnabar-deep sm:text-[1.9rem]">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[16px] leading-relaxed text-ink-soft">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <article className="frame-double rounded-lg bg-scroll px-5 py-8 text-ink sm:px-10 sm:py-10">
        <h1 className="font-display text-[2.2rem] leading-tight text-cinnabar-deep sm:text-[2.8rem]">Giới thiệu</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-ink">
          Đại Việt Họa Ký là trang web để bạn trò chuyện bằng chữ với bốn danh nhân Việt Nam. Nhân vật do AI nhập vai theo sử liệu. Trong lúc
          họ kể, một AI khác chọn hình minh họa cho đúng chuyện đang nói: sa bàn trận đánh, ảnh tư liệu, hoặc tranh vẽ khi không có tư liệu.
        </p>

        <div className="mt-8 space-y-8">
          <Section id="nhan-vat" title="Bốn nhân vật">
            <ul className="grid gap-3 sm:grid-cols-2">
              {CHARACTERS.map((c) => (
                <li key={c.id} className="flex items-start gap-3 rounded bg-paper-deep/50 p-3">
                  <Portrait character={c} face className="h-16 w-14 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-display text-[1.2rem] leading-tight text-ink">{c.name}</p>
                    <p className="text-[14px] text-ink-faint">
                      {HOME_PANELS[c.id].year} · {HOME_PANELS[c.id].event}
                    </p>
                    <p className="mt-1 text-[14.5px] leading-snug">{HOME_PANELS[c.id].line}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p>Mỗi người xưng hô và nói theo cách của thời mình, chỉ biết những chuyện xảy ra tới hết đời mình.</p>
          </Section>

          <Section id="ai" title="AI trả lời và chọn minh họa thế nào">
            <p>
              Lời của nhân vật do Gemini của Google viết, dựa trên hồ sơ nhân vật soạn từ sử liệu. Lời hiện dần như đang được kể, và đọc
              thành tiếng được bằng giọng do AI tạo (Gemini TTS) nếu bạn bật giọng đọc.
            </p>
            <p>Mỗi lượt đáp, một AI riêng (gọi là AI Đạo diễn) chọn minh họa theo thứ tự:</p>
            <ol className="list-decimal space-y-1.5 pl-6">
              <li>
                <strong className="font-semibold text-ink">Sa bàn</strong> khi nhân vật kể một trận có trong kho: Bạch Đằng 938, Bạch Đằng 1288,
                Chi Lăng – Xương Giang 1427, Ngọc Hồi – Đống Đa 1789. Dữ liệu từng giai đoạn được soạn sẵn và duyệt sử, AI chỉ chọn trận và
                giai đoạn.
              </li>
              <li>
                <strong className="font-semibold text-ink">Ảnh tư liệu</strong> từ kho đã duyệt, nhúng từ Wikimedia Commons, luôn ghi tác giả,
                giấy phép và link gốc.
              </li>
              <li>
                <strong className="font-semibold text-ink">Tranh do AI vẽ</strong> (FLUX-1-schnell trên Cloudflare Workers AI) khi không có tư
                liệu hợp. Tranh được AI khác kiểm trước khi hiện và luôn gắn nhãn “Tranh minh họa do AI vẽ — không phải tư liệu lịch sử”.
              </li>
              <li>Không minh họa, khi không có gì đủ đúng. Thà không có còn hơn sai.</li>
            </ol>
          </Section>

          <Section id="gioi-han" title="Giới hạn của AI">
            <p>
              AI có thể nhớ sai năm, nhầm tên người, hay kể thêm chi tiết không có trong sử. Nhân vật được dặn không bịa sự kiện và trích
              dẫn, nhưng không chặn được hết. Gặp chi tiết quan trọng, bạn nên tra lại sách sử. Thấy chỗ sai, bấm “Báo sai sử” ngay dưới lời đáp
              để mình sửa.
            </p>
            <p>
              Nhân vật không bàn chuyện chính trị ngày nay và không biết những gì xảy ra sau đời mình. Chân dung là tranh minh họa cách điệu, không
              ai biết chắc mặt thật của bốn người.
            </p>
          </Section>

          <Section id="du-lieu" title="Dữ liệu và quyền riêng tư">
            <DataNotice className="!text-[16px]" />
          </Section>

          <Section id="nguon" title="Nguồn và giấy phép">
            <ul className="list-disc space-y-1.5 pl-6">
              <li>
                Bản đồ nền sa bàn: sông, biển, hồ lấy từ{" "}
                <a className={LINK} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
                  © OpenStreetMap contributors
                </a>{" "}
                (giấy phép ODbL); núi đồi vẽ từ dữ liệu độ cao SRTM của NASA/USGS (công vực). Nền được vẽ lại, không dùng bản đồ dạng ô hay ảnh vệ
                tinh.
              </li>
              <li>
                Bản đồ 4.000 năm ở trang chủ: hình đất nước và sông từ{" "}
                <a className={LINK} href="https://www.naturalearthdata.com" target="_blank" rel="noopener noreferrer">
                  Natural Earth
                </a>{" "}
                (công vực), núi vẽ từ dữ liệu độ cao AWS Terrain Tiles.
              </li>
              <li>
                Ảnh tư liệu:{" "}
                <a className={LINK} href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">
                  Wikimedia Commons
                </a>
                , nhúng trực tiếp, không tải về hay lưu lại. Tác giả và giấy phép ghi ngay dưới từng ảnh.
              </li>
              <li>
                Tiếng rồng và tiếng lửa:{" "}
                <a className={LINK} href="https://freesound.org/people/JoelAudio/sounds/85568/" target="_blank" rel="noopener noreferrer">
                  JoelAudio
                </a>{" "}
                và{" "}
                <a className={LINK} href="https://freesound.org/people/hnhnh/sounds/244926/" target="_blank" rel="noopener noreferrer">
                  hnhnh
                </a>{" "}
                trên Freesound, giấy phép CC0.
              </li>
              <li>
                Font: Hina Mincho của Satsuyako và Literata của TypeTogether, cùng giấy phép SIL Open Font License 1.1.
              </li>
              <li>
                Chân dung: vẽ bằng mô hình AI FLUX.2 [klein] (giấy phép Apache 2.0), không lấy mẫu từ tượng, tranh hay
                người thật.
              </li>
              <li>Giọng đọc và lời nhân vật: Google Gemini. Tranh AI: Cloudflare Workers AI. Logo: của tác giả.</li>
            </ul>
          </Section>

          <Section id="tac-gia" title="Người thực hiện">
            <p>
              Đại Việt Họa Ký do <strong className="font-semibold text-ink">{AUTHOR.name}</strong> tự làm. Liên hệ:{" "}
              <a className={LINK} href={`mailto:${AUTHOR.email}`}>
                {AUTHOR.email}
              </a>
            </p>
            <p>
              Có góp ý hay thấy lỗi, bạn bấm <strong className="font-semibold text-ink">Góp ý</strong> trên thanh trên cùng.
            </p>
          </Section>
        </div>

        <p className="mt-10 border-t border-line pt-6 text-[15px]">
          <TransitionLink href="/" className={LINK}>
            Về trang chủ
          </TransitionLink>
        </p>
      </article>
    </main>
  );
}
