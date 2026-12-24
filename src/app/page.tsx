import { AiNotice } from "@/components/AiNotice";
import { BanDoTrangChu } from "@/components/banDo/BanDoTrangChu";
import { HomeSfxToggle } from "@/components/AudioControls";
import { DataNoticeLink } from "@/components/DataNoticeLink";
import { Emblem } from "@/components/home/Emblem";
import { Portrait } from "@/components/Portrait";
import { TransitionLink } from "@/components/motion/PageTransition";
import { CHARACTERS, type Character } from "@/lib/characters";
import { HOME_PANELS, HOME_TEXT } from "@/lib/ui/homeCopy";

export default function HomePage() {
  return (
    <main className="on-then relative flex overflow-clip min-h-dvh flex-col text-cream">
      <div className="relative mx-auto grid w-full max-w-[1560px] flex-1 content-start gap-7 px-5 pt-7 pb-6 sm:px-8 sm:pt-12 lg:px-12 lg:py-12 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] xl:content-center xl:gap-14 xl:py-10 2xl:grid-cols-[minmax(0,6fr)_minmax(0,8fr)] 2xl:px-20">
        <header className="home-text xl:-mt-[4vh]">
          <div className="flex items-center gap-3 sm:gap-5 xl:flex-col xl:items-start xl:gap-4">
            {/* Tên app đã có trong h1 bên cạnh nên logo để alt trống. */}
            <img
              src="/nhan-dien/logo-nho.webp"
              alt=""
              width={224}
              height={224}
              className="h-auto w-[4.6rem] shrink-0 sm:w-28 xl:-ml-2 xl:w-36"
            />
            <h1 className="font-display text-[2.05rem] leading-[1.05] text-quy sm:text-6xl 2xl:text-[4.6rem]">
              {HOME_TEXT.title}
            </h1>
          </div>
          <p className="mt-4 max-w-[34rem] text-[1.05rem] leading-relaxed text-cream sm:text-lg 2xl:text-xl">
            {HOME_TEXT.lead}
          </p>
          <p className="mt-3 hidden max-w-[34rem] text-[15px] leading-relaxed text-cream-muted sm:block">
            {HOME_TEXT.sub}
          </p>
        </header>

        <nav aria-label={HOME_TEXT.pick} className="screen-fold relative z-[1]">
          <div className="grid gap-2.5 sm:grid-cols-4 sm:gap-1">
            {CHARACTERS.map((c, i) => (
              <Panel key={c.id} character={c} index={i} />
            ))}
          </div>
        </nav>

        {/* Bản đồ 4.000 năm (Phase 11) là nền của trang. Màn ≥ 1280 px: nền trải hết trang, nằm dưới các thẻ; tên thời kỳ,
            điểm và nút nằm ở ô của phần chữ giới thiệu (chữ mờ đi, bản đồ hiện lên). Màn hẹp hơn: ở dưới các thẻ nhân vật.
            Chỗ của bản đồ cố định ngay từ đầu nên không xô lệch bố cục. */}
        <BanDoTrangChu className="h-[44rem] sm:h-[50rem] xl:absolute xl:inset-x-0 xl:-inset-y-[5vh] xl:col-[1/2] xl:row-[1/2] xl:h-auto" />
      </div>

      <footer className="relative z-[1] mx-auto w-full max-w-[1560px] px-5 pb-6 sm:px-8 lg:px-12 2xl:px-20">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex max-w-3xl flex-wrap items-baseline gap-x-3">
            <AiNotice tone="then" className="max-w-2xl" />
            <DataNoticeLink />
          </div>
          <HomeSfxToggle />
        </div>
      </footer>
    </main>
  );
}

function Panel({ character: c, index }: { character: Character; index: number }) {
  const p = HOME_PANELS[c.id];
  const style = { ["--d" as string]: `${0.15 + index * 0.09}s` };

  const inner = (
    <>
      <div className="self-start">
        <p className="font-display text-[2rem] leading-none text-quy sm:text-[2.4rem] lg:text-5xl xl:text-[2.8rem] 2xl:text-[3.6rem]">
          {p.year}
        </p>
        <p className="mt-2 hidden text-sm whitespace-nowrap text-cream-muted sm:block 2xl:text-[15px]">{p.event}</p>
      </div>

      {/* Màn rộng: chân dung ở giữa tấm bình, hình trận đánh nhỏ ở góc dưới. Điện thoại: chân dung ở cuối hàng. */}
      <Portrait
        character={c}
        faceOnPhone
        className="order-last h-[4.6rem] w-[3.7rem] self-center sm:order-none sm:my-4 sm:h-[clamp(11rem,26vh,17rem)] sm:shrink-0 xl:h-[clamp(7rem,calc(62vh-20.5rem),14rem)] sm:w-full sm:self-stretch"
      />

      <div className="min-w-0">
        <h2 className="font-display text-[1.4rem] leading-tight text-cream sm:text-2xl xl:text-[1.6rem] 2xl:text-[1.7rem]">
          {c.available ? (
            // Link "kéo giãn": lớp ::after phủ cả tấm bình nên bấm chỗ nào cũng vào, còn tên link chỉ là tên người.
            <TransitionLink
              href={`/tro-chuyen/${c.id}`}
              className="panel-link after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none"
            >
              <span className="sr-only">{HOME_TEXT.go} với </span>
              {c.name}
            </TransitionLink>
          ) : (
            c.name
          )}
        </h2>
        <p className="text-sm text-cream-muted sm:hidden">{p.event}</p>
        <p className="mt-1.5 text-[13.5px] leading-snug text-cream sm:mt-2 sm:text-sm sm:leading-relaxed">
          {p.line}
        </p>
      </div>

      <div className="hidden items-center justify-between gap-2 pt-4 sm:mt-auto sm:flex">
        <Emblem kind={p.emblem} className="h-11 w-11 shrink-0 text-dong opacity-90" />
        <span aria-hidden className="panel-go text-[15px] whitespace-nowrap text-cream">
          {HOME_TEXT.go}
        </span>
      </div>
    </>
  );

  const cls = `panel panel-enter tone-${p.tone} grid grid-cols-[4.1rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3.5 sm:flex sm:min-h-[26rem] sm:flex-col sm:items-stretch sm:px-4 sm:py-6 xl:min-h-[min(70vh,40rem)] 2xl:px-5`;

  return (
    <article data-nv={c.id} className={`${cls} ${c.available ? "cursor-pointer" : "opacity-60"}`} style={style}>
      {inner}
    </article>
  );
}
