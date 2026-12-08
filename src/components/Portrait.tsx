import type { Character } from "@/lib/characters";

/** Chân dung sơn mài tĩnh trong public/chan-dung (nguồn và cách làm: docs/chan-dung.md). face, faceOnPhone: cắt sát mặt cho cỡ nhỏ. */
export function Portrait({
  character,
  className = "",
  face,
  faceOnPhone,
}: {
  character: Character;
  className?: string;
  face?: boolean;
  faceOnPhone?: boolean;
}) {
  return (
    <span className={`portrait ${face ? "portrait-face" : faceOnPhone ? "max-sm:portrait-face" : ""} ${className}`}>
      <img
        src={`/chan-dung/${character.id}.webp`}
        width={400}
        height={500}
        decoding="async"
        alt={`${character.name}. Chân dung là tranh minh họa, không phải chân dung thật.`}
      />
    </span>
  );
}
