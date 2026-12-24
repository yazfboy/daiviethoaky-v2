import postgres from "postgres";
import type { CharacterId } from "@/lib/characters";
import { MAX_USER_MESSAGES_TOTAL, titleOf, type Conversation, type HistoryMessage } from "@/lib/historyProtocol";
import type { MediaRef } from "@/lib/media/types";
import type { NewUser, SaveResult, Store, UserRecord } from "./types";

// Kho Postgres (Neon) qua postgres.js.
// - prepare: false vì chuỗi kết nối "pooled" của Neon đi qua PgBouncer chế độ transaction.
// - connect_timeout 10 s: Neon ngủ sau 5 phút, lần nối đầu có thể mất vài trăm ms tới vài giây.
// - idle_timeout: đóng kết nối rảnh để Neon được ngủ; lần sau postgres.js tự nối lại.

interface UserRow {
  id: string;
  google_sub: string;
  email: string;
  name: string;
  picture: string | null;
  consent_version: number;
  consent_at: Date;
  created_at: Date;
  welcome_mail_at: Date | null;
}

interface ConversationRow {
  id: string;
  character_id: CharacterId;
  title: string;
  updated_at: Date;
}

const toUser = (r: UserRow): UserRecord => ({
  id: r.id,
  googleSub: r.google_sub,
  email: r.email,
  name: r.name,
  picture: r.picture,
  consentVersion: r.consent_version,
  consentAt: r.consent_at,
  createdAt: r.created_at,
  welcomeMailAt: r.welcome_mail_at,
});

export function createPgStore(url: string): Store {
  const sql = postgres(url, {
    max: 5,
    prepare: false,
    connect_timeout: 10,
    idle_timeout: 60,
    max_lifetime: 30 * 60,
    onnotice: () => {},
  });

  const withMessages = async (c: ConversationRow): Promise<Conversation> => {
    const rows = await sql<{ id: string; role: "user" | "model"; text: string; media: MediaRef[] | null }[]>`
      select id, role, text, media from messages where conversation_id = ${c.id} order by pos`;
    const messages: HistoryMessage[] = rows.map((m) =>
      m.media ? { id: m.id, role: m.role, text: m.text, media: m.media } : { id: m.id, role: m.role, text: m.text },
    );
    return { id: c.id, characterId: c.character_id, title: c.title, updatedAt: c.updated_at.getTime(), messages };
  };

  return {
    kind: "postgres",
    async findUserByGoogleSub(sub) {
      const rows = await sql<UserRow[]>`select * from users where google_sub = ${sub}`;
      return rows[0] ? toUser(rows[0]) : null;
    },
    async getUser(id) {
      const rows = await sql<UserRow[]>`select * from users where id = ${id}`;
      return rows[0] ? toUser(rows[0]) : null;
    },
    async createUser(n: NewUser) {
      // "do nothing" rồi đọc lại: hai lần đồng ý cùng lúc chỉ tạo một tài khoản, và chỉ lần tạo thật mới gửi mail.
      const inserted = await sql<UserRow[]>`
        insert into users (google_sub, email, name, picture, consent_version)
        values (${n.googleSub}, ${n.email}, ${n.name}, ${n.picture}, ${n.consentVersion})
        on conflict (google_sub) do nothing
        returning *`;
      if (inserted[0]) return { user: toUser(inserted[0]), created: true };
      const existing = await sql<UserRow[]>`select * from users where google_sub = ${n.googleSub}`;
      if (!existing[0]) throw new Error("Không tạo được tài khoản");
      return { user: toUser(existing[0]), created: false };
    },
    async updateProfile(id, p) {
      await sql`update users set email = ${p.email}, name = ${p.name}, picture = ${p.picture} where id = ${id}`;
    },
    async markWelcomeMail(id) {
      await sql`update users set welcome_mail_at = now() where id = ${id}`;
    },
    async deleteUser(id) {
      await sql`delete from users where id = ${id}`;
    },
    async createSession(s) {
      await sql`insert into sessions (id_hash, user_id, expires_at) values (${s.idHash}, ${s.userId}, ${s.expiresAt})`;
      // Dọn phiên hết hạn (rẻ, có chỉ mục).
      await sql`delete from sessions where expires_at < now()`;
    },
    async sessionAlive(idHash, userId) {
      const rows = await sql`select 1 from sessions where id_hash = ${idHash} and user_id = ${userId} and expires_at > now()`;
      return rows.length > 0;
    },
    async deleteSession(idHash) {
      await sql`delete from sessions where id_hash = ${idHash}`;
    },
    async listConversations(userId) {
      const rows = await sql<(ConversationRow & { turns: number })[]>`
        select c.id, c.character_id, c.title, c.updated_at,
          (select count(*)::int from messages m where m.conversation_id = c.id and m.role = 'user') as turns
        from conversations c where c.user_id = ${userId} order by c.updated_at desc`;
      return rows.map((c) => ({ id: c.id, characterId: c.character_id, title: c.title, updatedAt: c.updated_at.getTime(), turns: c.turns }));
    },
    async getConversation(userId, id) {
      const rows = await sql<ConversationRow[]>`
        select id, character_id, title, updated_at from conversations where id = ${id} and user_id = ${userId}`;
      if (rows[0]) return withMessages(rows[0]);
      const gone = await sql`select 1 from deleted_conversations where user_id = ${userId} and id = ${id}`;
      return gone.length > 0 ? "gone" : null;
    },
    async latestConversation(userId, characterId) {
      const rows = await sql<ConversationRow[]>`
        select id, character_id, title, updated_at from conversations
        where user_id = ${userId} and character_id = ${characterId} order by updated_at desc limit 1`;
      return rows[0] ? withMessages(rows[0]) : null;
    },
    async saveMessages(userId, id, input) {
      const at = new Date(input.at);
      return sql.begin(async (tx): Promise<SaveResult> => {
        // Khóa dòng tài khoản: các lần lưu và xóa của cùng một người chạy lần lượt, không vượt trần, không lọt qua lúc xóa.
        const owner = await tx`select 1 from users where id = ${userId} for update`;
        if (owner.length === 0) return "not-found";
        const gone = await tx`select 1 from deleted_conversations where user_id = ${userId} and id = ${id}`;
        if (gone.length > 0) return "gone";
        const [conv] = await tx<{ user_id: string; character_id: string }[]>`select user_id, character_id from conversations where id = ${id}`;
        if (conv && (conv.user_id !== userId || conv.character_id !== input.characterId)) return "not-found";
        const ids = input.messages.map((m) => m.id);
        const known = await tx`select id from messages where conversation_id = ${id} and id in ${tx(ids)}`;
        const fresh = ids.length - known.length;
        if (fresh > 0) {
          const [{ n }] = await tx<{ n: number }[]>`
            select count(*)::int as n from messages m join conversations c on c.id = m.conversation_id where c.user_id = ${userId}`;
          if (n + fresh > MAX_USER_MESSAGES_TOTAL) return "full";
        }
        if (!conv) {
          const made = await tx`
            insert into conversations (id, user_id, character_id, title, created_at, updated_at)
            values (${id}, ${userId}, ${input.characterId}, ${titleOf(input.messages)}, ${at}, ${at})
            on conflict (id) do nothing returning id`;
          // Người khác vừa dùng đúng mã này (gần như không thể xảy ra): coi như không có.
          if (made.length === 0) return "not-found";
        }
        // Một câu lệnh cho cả lô: ít vòng đi về, thứ tự trong mảng là thứ tự pos.
        const rows = tx.json(input.messages as unknown as Parameters<typeof tx.json>[0]);
        await tx`
          insert into messages (conversation_id, id, role, text, media)
          select ${id}, x.id, x.role, x.text, x.media
          from jsonb_to_recordset(${rows}::jsonb) as x(id text, role text, text text, media jsonb)
          on conflict (conversation_id, id) do update set text = excluded.text, media = excluded.media
          where messages.role = excluded.role`;
        if (fresh > 0) await tx`update conversations set updated_at = greatest(updated_at, ${at}) where id = ${id}`;
        return "ok";
      });
    },
    async deleteConversation(userId, id) {
      return sql.begin(async (tx) => {
        await tx`select 1 from users where id = ${userId} for update`;
        const other = await tx`select 1 from conversations where id = ${id} and user_id <> ${userId}`;
        if (other.length > 0) return false;
        await tx`delete from conversations where id = ${id} and user_id = ${userId}`;
        await tx`insert into deleted_conversations (user_id, id) values (${userId}, ${id}) on conflict do nothing`;
        return true;
      });
    },
    async addFeedback(f) {
      const [row] = await sql<{ id: string }[]>`
        insert into feedback (user_id, kind, body, character_id, question, reply)
        values (${f.userId}, ${f.kind}, ${f.body}, ${f.characterId}, ${f.question}, ${f.reply}) returning id`;
      return row.id;
    },
    async markFeedbackMailed(id) {
      await sql`update feedback set mailed_at = now() where id = ${id}`;
    },
  };
}
