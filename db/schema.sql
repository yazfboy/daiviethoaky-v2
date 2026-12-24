-- Bảng dữ liệu tài khoản (Phase 12). Chạy lại nhiều lần không sao: mọi lệnh đều "if not exists".
-- Tạo / cập nhật: npm run db:migrate (đọc DATABASE_URL trong .env).
-- Xóa tài khoản: xóa dòng users, các bảng con tự xóa theo (on delete cascade).

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  google_sub text not null unique,
  email text not null,
  name text not null,
  picture text,
  consent_version int not null,
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  welcome_mail_at timestamptz
);

create table if not exists sessions (
  id_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions (user_id);
create index if not exists sessions_expires_idx on sessions (expires_at);

-- Cuộc trò chuyện (bước 3). Mã do trình duyệt sinh (uuid) để lượt gửi lại không tạo trùng.
create table if not exists conversations (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  character_id text not null,
  title text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null
);
create index if not exists conversations_user_idx on conversations (user_id, updated_at desc);

-- pos: thứ tự lượt theo lúc máy chủ nhận; cập nhật minh họa về sau không đổi thứ tự.
create table if not exists messages (
  conversation_id uuid not null references conversations(id) on delete cascade,
  id text not null,
  pos bigint generated always as identity,
  role text not null check (role in ('user', 'model')),
  text text not null,
  media jsonb,
  primary key (conversation_id, id)
);
create index if not exists messages_pos_idx on messages (conversation_id, pos);

-- Mã các cuộc đã xóa (không giữ nội dung): máy khác đang mở cuộc đó gửi lượt mới lên thì không làm nó sống lại.
create table if not exists deleted_conversations (
  user_id uuid not null references users(id) on delete cascade,
  id uuid not null,
  primary key (user_id, id)
);

-- Góp ý chung ('chung') và báo sai sử ('sai-su'). user_id rỗng: người gửi chưa đăng nhập.
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  kind text not null check (kind in ('chung', 'sai-su')),
  body text not null,
  character_id text,
  question text,
  reply text,
  created_at timestamptz not null default now(),
  mailed_at timestamptz
);
create index if not exists feedback_user_idx on feedback (user_id);
