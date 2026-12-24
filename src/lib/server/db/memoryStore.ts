import { randomUUID } from "node:crypto";
import { MAX_USER_MESSAGES_TOTAL, titleOf, type Conversation } from "@/lib/historyProtocol";
import type { NewFeedback, NewUser, Store, UserRecord } from "./types";

/** Kho trong bộ nhớ: cho test và chạy thử ở máy khi chưa có DATABASE_URL. Mất hết khi khởi động lại. */
export function createMemoryStore(): Store {
  const users = new Map<string, UserRecord>();
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();

  const conversations = new Map<string, Conversation & { userId: string }>();
  const deleted = new Set<string>();
  const feedback = new Map<string, NewFeedback>();
  const copy = ({ userId: _u, ...c }: Conversation & { userId: string }): Conversation => structuredClone(c);
  const ofUser = (userId: string) =>
    [...conversations.values()].filter((c) => c.userId === userId).sort((a, b) => b.updatedAt - a.updatedAt);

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
      for (const [k, c] of conversations) if (c.userId === id) conversations.delete(k);
      for (const [k, f] of feedback) if (f.userId === id) feedback.delete(k);
      for (const k of deleted) if (k.startsWith(`${id}:`)) deleted.delete(k);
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
    async listConversations(userId) {
      return ofUser(userId).map(({ id, characterId, title, updatedAt, messages }) => ({
        id,
        characterId,
        title,
        updatedAt,
        turns: messages.filter((m) => m.role === "user").length,
      }));
    },
    async getConversation(userId, id) {
      if (deleted.has(`${userId}:${id}`)) return "gone";
      const c = conversations.get(id);
      return c && c.userId === userId ? copy(c) : null;
    },
    async latestConversation(userId, characterId) {
      const c = ofUser(userId).find((x) => x.characterId === characterId);
      return c ? copy(c) : null;
    },
    async saveMessages(userId, id, input) {
      if (deleted.has(`${userId}:${id}`)) return "gone";
      const existing = conversations.get(id);
      if (existing && (existing.userId !== userId || existing.characterId !== input.characterId)) return "not-found";
      const fresh = input.messages.filter((m) => !existing?.messages.some((x) => x.id === m.id));
      const total = ofUser(userId).reduce((n, c) => n + c.messages.length, 0);
      if (fresh.length > 0 && total + fresh.length > MAX_USER_MESSAGES_TOTAL) return "full";
      const c = existing ?? { id, userId, characterId: input.characterId, title: titleOf(input.messages), updatedAt: input.at, messages: [] };
      for (const m of input.messages) {
        const i = c.messages.findIndex((x) => x.id === m.id);
        if (i < 0) c.messages.push(structuredClone(m));
        else if (c.messages[i].role === m.role) c.messages[i] = structuredClone(m);
      }
      if (fresh.length > 0) c.updatedAt = Math.max(c.updatedAt, input.at);
      conversations.set(id, c);
      return "ok";
    },
    async deleteConversation(userId, id) {
      const c = conversations.get(id);
      if (c && c.userId !== userId) return false;
      conversations.delete(id);
      deleted.add(`${userId}:${id}`);
      return true;
    },
    async addFeedback(f) {
      const id = randomUUID();
      feedback.set(id, { ...f });
      return id;
    },
    async markFeedbackMailed() {},
  };
}
