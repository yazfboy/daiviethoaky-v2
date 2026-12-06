"use client";

import { useEffect, useState } from "react";
import { loadedSaBan, loadSaBan, type LoadedSaBan } from "@/lib/saBan/load";

/**
 * Dữ liệu một trận và nền bản đồ của trận. Đã tải (AI Đạo diễn tải trước khi gắn sa bàn) thì có ngay, không qua
 * một lượt chờ; chưa có (mở lại lịch sử) thì tải chunk riêng. retry: thử tải lại sau lỗi mạng.
 */
export function useSaBanData(battleId: string): { data: LoadedSaBan | null; failed: boolean; retry: () => void } {
  const [, setTick] = useState(0);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const data = loadedSaBan(battleId);

  useEffect(() => {
    if (data) return;
    let live = true;
    loadSaBan(battleId).then(
      () => live && setTick((t) => t + 1),
      () => live && setFailedId(battleId),
    );
    return () => {
      live = false;
    };
  }, [battleId, data, attempt]);

  return {
    data,
    failed: !data && failedId === battleId,
    retry: () => {
      setFailedId(null);
      setAttempt((a) => a + 1);
    },
  };
}
