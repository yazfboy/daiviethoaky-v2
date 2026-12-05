"use client";

import { useEffect, useState } from "react";
import { afterLoad } from "./afterLoad";
import { usePageTransition } from "./PageTransition";

/**
 * Nền mặt trống đồng tự vẽ (public/trong-dong.svg, cùng nguồn, không tải ảnh ngoài).
 * Dùng <use> trỏ tới symbol nên trống không phải ứng viên LCP. Xoay bằng CSS transform trên lớp riêng
 * (chỉ compositor làm việc). Hai lớp: trống lớn ánh đồng cho trang chủ, bản dập mực mờ cho màn chat;
 * đổi cảnh bằng mờ chéo 0,45 s. File trống (58 KB) chỉ được nạp sau khi trang tải xong, để chữ hiện trước.
 */
export function DrumBackdrop() {
  const { scene } = usePageTransition();
  const [ready, setReady] = useState(false);
  useEffect(() => afterLoad(() => setReady(true)), []);
  return (
    <div className="drum-stage" data-scene={scene} data-ready={ready ? "" : undefined} aria-hidden>
      <div className="drum-layer drum-hero">
        <svg viewBox="0 0 1000 1000" focusable="false">
          {ready && <use href="/trong-dong.svg#mat-trong" />}
        </svg>
      </div>
      <div className="drum-layer drum-chat">
        <svg viewBox="0 0 1000 1000" focusable="false">
          {ready && <use href="/trong-dong.svg#mat-trong" />}
        </svg>
      </div>
    </div>
  );
}
