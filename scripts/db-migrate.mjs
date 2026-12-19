// Tạo / cập nhật bảng dữ liệu tài khoản trên Postgres (Neon), Phase 12.
// Chạy: npm run db:migrate   (đọc DATABASE_URL trong .env; chạy lại nhiều lần không sao)

import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("Thiếu DATABASE_URL (chép chuỗi kết nối pooled của Neon vào .env).");
  process.exit(1);
}

const schema = readFileSync(path.resolve(import.meta.dirname, "..", "db", "schema.sql"), "utf8");
const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 20, onnotice: () => {} });
try {
  await sql.unsafe(schema);
  const tables = await sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
  console.log(`Xong. Các bảng: ${tables.map((t) => t.table_name).join(", ")}`);
} catch (e) {
  console.error(`Lỗi: ${e.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
