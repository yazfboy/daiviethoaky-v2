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
