// Kho dữ liệu tài khoản (Phase 12): một giao diện, hai bản cài đặt.
// - pgStore: Postgres (Neon) qua postgres.js, dùng khi có DATABASE_URL.
// - memoryStore: trong bộ nhớ tiến trình, cho test và cho chạy thử ở máy khi chưa có DATABASE_URL. Không bao giờ dùng trên Render.

export interface UserRecord {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  consentVersion: number;
  consentAt: Date;
  createdAt: Date;
  welcomeMailAt: Date | null;
}

export interface NewUser {
  googleSub: string;
  email: string;
  name: string;
  picture: string | null;
  consentVersion: number;
}

export interface Store {
  readonly kind: "postgres" | "memory";
  findUserByGoogleSub(sub: string): Promise<UserRecord | null>;
  getUser(id: string): Promise<UserRecord | null>;
  /**
   * Tạo tài khoản sau khi người dùng đồng ý. Nếu tài khoản Google này đã có (vd bấm đồng ý ở hai thẻ cùng lúc)
   * thì trả tài khoản cũ với `created: false`, không tạo trùng.
   */
  createUser(u: NewUser): Promise<{ user: UserRecord; created: boolean }>;
  /** Cập nhật tên, email, ảnh theo Google mỗi lần đăng nhập. */
  updateProfile(id: string, p: { email: string; name: string; picture: string | null }): Promise<void>;
  markWelcomeMail(id: string): Promise<void>;
  /** Xóa tài khoản và mọi dữ liệu con (phiên, lịch sử, góp ý). */
  deleteUser(id: string): Promise<void>;

  createSession(s: { idHash: string; userId: string; expiresAt: Date }): Promise<void>;
  /** Phiên còn hợp lệ (chưa đăng xuất, chưa hết hạn, tài khoản còn). */
  sessionAlive(idHash: string, userId: string): Promise<boolean>;
  deleteSession(idHash: string): Promise<void>;
}
