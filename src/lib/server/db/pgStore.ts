import postgres from "postgres";
import type { NewUser, Store, UserRecord } from "./types";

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
  };
}
