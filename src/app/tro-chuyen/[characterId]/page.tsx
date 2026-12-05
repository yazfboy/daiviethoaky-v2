import { notFound } from "next/navigation";
import { ChatScreen } from "@/components/ChatScreen";
import { TransitionLink } from "@/components/motion/PageTransition";
import { CHARACTERS, getCharacter } from "@/lib/characters";

// Dựng sẵn trang của 4 nhân vật lúc build để chuyển trang không phải chờ server dựng.
export function generateStaticParams() {
  return CHARACTERS.map((c) => ({ characterId: c.id }));
}

export default async function ChatPage({ params }: { params: Promise<{ characterId: string }> }) {
  const { characterId } = await params;
  const character = getCharacter(characterId);
  if (!character) notFound();

  if (!character.available) {
    // Vào thẳng bằng URL của nhân vật chưa mở: không cho chat.
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-4 text-center">
        <span className="seal seal-vuong h-16 w-16 text-2xl opacity-70" aria-hidden>
          {character.seal}
        </span>
        <h1 className="font-display mt-4 text-3xl">{character.name}</h1>
        <p className="mt-2 text-lg text-ink-soft">Phần trò chuyện với {character.name} chưa làm xong.</p>
        <TransitionLink href="/" className="mt-6 inline-flex min-h-11 items-center text-cinnabar underline underline-offset-4">
          Chọn người khác
        </TransitionLink>
      </main>
    );
  }

  // key: đổi nhân vật thì dựng lại màn chat từ đầu, không để lịch sử nhân vật này lọt sang nhân vật kia.
  return <ChatScreen key={character.id} character={character} />;
}
