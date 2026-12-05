import { DrumStar } from "./DrumStar";

/**
 * Màn mở đầu "Đại Việt Họa Ký" (≤ 3,2 s), chỉ dùng CSS. Script INTRO_SCRIPT chạy trong <head> trước khi trang vẽ:
 * - lần đầu vào trong phiên: html[data-intro="play"], hết giờ thì "out" rồi "done";
 * - bấm chuột, chạm, cuộn hay nhấn phím bất kỳ: "skip-out" (mờ đi 0,15 s) rồi "done";
 * - đã xem trong phiên này hoặc người dùng bật giảm chuyển động: "done" ngay, không hiện gì.
 * Trang thật vẫn được vẽ bên dưới từ khung hình đầu, nên intro không làm chậm LCP.
 * Lớp intro không nhận chuột (pointer-events: none); cú bấm dùng để bỏ qua intro bị chặn lại, không lọt xuống trang.
 */
export const INTRO_SCRIPT = `(function(){var d=document.documentElement;try{
if(matchMedia('(prefers-reduced-motion: reduce)').matches||sessionStorage.getItem('dvhk-intro')){d.dataset.intro='done';return}
sessionStorage.setItem('dvhk-intro','1')}catch(e){d.dataset.intro='done';return}
d.dataset.intro='play';var eat=false;
function fin(s,ms){if(d.dataset.intro!=='play')return;d.dataset.intro=s;setTimeout(function(){d.dataset.intro='done'},ms)}
function skip(e){if(d.dataset.intro==='play'&&e.type==='pointerdown'){eat=true;setTimeout(function(){eat=false},800)}fin('skip-out',160)}
['pointerdown','keydown','wheel','touchstart'].forEach(function(t){addEventListener(t,skip,{capture:true,passive:true,once:true})});
addEventListener('click',function(e){if(eat){eat=false;e.preventDefault();e.stopPropagation()}},true);
setTimeout(function(){fin('out',620)},2600)})();`;

export function Intro() {
  return (
    <div className="intro" aria-hidden>
      <div className="intro-core">
        <span className="intro-ring" />
        <span className="intro-ring" style={{ ["--d" as string]: "0.5s" }} />
        <span className="intro-ring" style={{ ["--d" as string]: "0.7s" }} />
        <DrumStar className="intro-star" />
        <div className="intro-line">
          <p className="intro-title">Đại Việt Họa Ký</p>
          {/* Chữ trên ấn vẽ bằng SVG như nét khắc: ấn là hình trang trí (cả intro aria-hidden), lúc đang đóng xuống
              thì mờ dần nên không để trình kiểm tra tương phản đọc nó như chữ thường. */}
          <span className="intro-seal">
            <svg viewBox="0 0 40 40" width="100%" height="100%" focusable="false">
              <text x="20" y="18" textAnchor="middle" fill="currentColor" fontSize="14">
                Họa
              </text>
              <text x="20" y="33" textAnchor="middle" fill="currentColor" fontSize="14">
                Ký
              </text>
            </svg>
          </span>
        </div>
      </div>
    </div>
  );
}
