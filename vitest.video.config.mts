import { defineConfig } from "vitest/config";
import path from "node:path";

// Cấu hình riêng để chạy lệnh dựng chỉ mục video (gọi YouTube thật): npm run video:index
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/empty.ts"),
    },
  },
  test: {
    include: ["scripts/**/*.run.ts"],
    environment: "node",
    testTimeout: 60 * 60_000,
    reporters: ["default"],
    silent: false,
  },
});
