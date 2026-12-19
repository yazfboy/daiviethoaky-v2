import { randomUUID } from "node:crypto";
import type { NewUser, Store, UserRecord } from "./types";

/** Kho trong bộ nhớ: cho test và chạy thử ở máy khi chưa có DATABASE_URL. Mất hết khi khởi động lại. */
export function createMemoryStore(): Store {
  const users = new Map<string, UserRecord>();
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();

  return {
    kind: "memory",
    async findUserByGoogleSub(sub) {
      for (const u of users.values()) if (u.googleSub === sub) return { ...u };
      return null;
    },
    async getUser(id) {
      const u = users.get(id);
      return u ? { ...u } : null;
    },
    async createUser(n: NewUser) {
      for (const u of users.values()) if (u.googleSub === n.googleSub) return { user: { ...u }, created: false };
      const now = new Date();
      const user: UserRecord = { id: randomUUID(), ...n, consentAt: now, createdAt: now, welcomeMailAt: null };
      users.set(user.id, user);
      return { user: { ...user }, created: true };
    },
    async updateProfile(id, p) {
      const u = users.get(id);
      if (u) Object.assign(u, p);
    },
    async markWelcomeMail(id) {
      const u = users.get(id);
      if (u) u.welcomeMailAt = new Date();
    },
    async deleteUser(id) {
      users.delete(id);
      for (const [k, s] of sessions) if (s.userId === id) sessions.delete(k);
    },
    async createSession(s) {
      sessions.set(s.idHash, { userId: s.userId, expiresAt: s.expiresAt });
    },
    async sessionAlive(idHash, userId) {
      const s = sessions.get(idHash);
      return !!s && s.userId === userId && s.expiresAt > new Date() && users.has(userId);
    },
    async deleteSession(idHash) {
      sessions.delete(idHash);
    },
  };
}
