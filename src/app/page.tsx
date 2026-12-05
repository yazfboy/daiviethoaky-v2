import { AiNotice } from "@/components/AiNotice";
import { DataNoticeLink } from "@/components/DataNoticeLink";
import { Emblem } from "@/components/home/Emblem";
import { TransitionLink } from "@/components/motion/PageTransition";
import { CHARACTERS, type Character } from "@/lib/characters";
import { HOME_PANELS, HOME_TEXT } from "@/lib/ui/homeCopy";

export default function HomePage() {
  return (
    <main className="on-then flex min-h-dvh flex-col text-cream">
      <div className="mx-auto grid w-full max-w-[1560px] flex-1 content-start gap-7 px-5 pt-7 pb-6 sm:px-8 sm:pt-12 lg:px-12 lg:py-12 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] xl:content-center xl:gap-14 xl:py-10 2xl:grid-cols-[minmax(0,6fr)_minmax(0,8fr)] 2xl:px-20">
        <header className="xl:-mt-[10vh]">
          <h1 className="font-display text-[2.7rem] leading-[1.05] text-quy sm:text-6xl 2xl:text-[4.6rem]">
            {HOME_TEXT.title}
          </h1>
          <p className="mt-4 max-w-[34rem] text-[1.05rem] leading-relaxed text-cream sm:text-lg 2xl:text-xl">
            {HOME_TEXT.lead}
          </p>
          <p className="mt-3 hidden max-w-[34rem] text-[15px] leading-relaxed text-cream-muted sm:block">
            {HOME_TEXT.sub}
          </p>
        </header>

        <nav aria-label={HOME_TEXT.pick} className="screen-fold">
          <div className="grid gap-2.5 sm:grid-cols-4 sm:gap-1">
            {CHARACTERS.map((c, i) => (
              <Panel key={c.id} character={c} index={i} />
            ))}
          </div>
        </nav>
      </div>

      <footer className="mx-auto w-full max-w-[1560px] px-5 pb-6 sm:px-8 lg:px-12 2xl:px-20">
        <div className="flex max-w-3xl flex-wrap items-baseline gap-x-3">
          <AiNotice tone="then" className="max-w-2xl" />
          <DataNoticeLink />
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
        <p className="mt-2 hidden text-[15px] text-cream-muted sm:block">{p.event}</p>
      </div>

      <Emblem
        kind={p.emblem}
        className="mx-auto my-5 hidden w-[62%] max-w-36 text-dong opacity-90 sm:block lg:my-auto"
      />

      <div className="min-w-0 sm:mt-auto">
        <h2 className="font-display text-[1.4rem] leading-tight text-cream sm:text-2xl xl:text-[1.6rem] 2xl:text-[1.9rem]">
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

      <div className="flex items-center gap-3 self-center sm:mt-5 sm:justify-between">
        <span aria-hidden className={`panel-seal seal-${p.seal} ${sealSize(p.seal, c.seal)}`}>
          {c.seal}
        </span>
        <span aria-hidden className="panel-go hidden text-[15px] whitespace-nowrap text-cream sm:inline">
          {HOME_TEXT.go}
        </span>
      </div>
    </>
  );

  const cls = `panel panel-enter tone-${p.tone} grid grid-cols-[4.1rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3.5 sm:flex sm:min-h-[26rem] sm:flex-col sm:items-stretch sm:px-4 sm:py-6 xl:h-[min(70vh,40rem)] lg:px-5 2xl:px-6`;

  return (
    <article className={`${cls} ${c.available ? "cursor-pointer" : "opacity-60"}`} style={style}>
      {inner}
    </article>
  );
}

/** Cỡ ấn: ấn dọc hẹp và cao; chữ dài (vd "Nguyễn") thì nhỏ lại cho vừa lòng ấn. */
function sealSize(shape: string, text: string): string {
  const box = shape === "doc" ? "h-14 w-11" : shape === "tron" ? "h-[3.4rem] w-[3.4rem]" : "h-12 w-12";
  const font = text.length > 4 ? "text-[11.5px]" : text.length > 3 ? "text-[13px]" : "text-[15px]";
  return `${box} ${font}`;
}
