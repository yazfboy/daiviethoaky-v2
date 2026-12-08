import { IntroDragon } from "./IntroDragon";

/**
 * Màn mở đầu (tối đa 5 s): logo hiện bằng CSS, sau đó IntroDragon cho rồng trong logo bay ra và đốt màn mở đầu để lộ trang.
 * Script INTRO_SCRIPT chạy trong <head> trước khi trang vẽ, đặt html[data-intro]:
 * - "play": logo đang hiện, chờ bộ máy rồng nạp xong;
 * - "fly" rồi "burn": rồng đang bay (IntroDragon đặt);
 * - "out": rồng không nạp kịp (mạng chậm, máy không có GPU) thì mờ dần từ 2,6 s;
 * - "skip-out": bấm chuột, chạm, cuộn hay nhấn phím bất kỳ, mờ đi 0,15 s;
 * - "done": xong, hoặc đã xem trong phiên này, hoặc người dùng bật giảm chuyển động.
 * Trang thật vẫn được vẽ bên dưới từ khung hình đầu, nên intro không làm chậm LCP.
 * Lớp intro không nhận chuột (pointer-events: none); riêng nút loa (data-intro-audio) nhận bấm để bật tiếng mà không
 * bỏ qua intro. Cú bấm bỏ qua intro ở chỗ khác bị chặn lại, không lọt xuống trang.
 */
export const INTRO_SCRIPT = `(function(){var d=document.documentElement;try{
if(matchMedia('(prefers-reduced-motion: reduce)').matches||sessionStorage.getItem('dvhk-intro')){d.dataset.intro='done';return}
sessionStorage.setItem('dvhk-intro','1')}catch(e){d.dataset.intro='done';return}
d.dataset.intro='play';window.__introT0=performance.now();var eat=false;
function on(){return /^(play|fly|burn)$/.test(d.dataset.intro)}
function fin(s,ms){if(!on())return;d.dataset.intro=s;['pointerdown','keydown','wheel','touchstart'].forEach(function(t){removeEventListener(t,skip,true)});setTimeout(function(){d.dataset.intro='done';dispatchEvent(new Event('dvhk-intro-done'))},ms)}
function skip(e){if(!on())return;var tg=e.target;if(tg&&tg.closest&&tg.closest('[data-intro-audio]'))return;if(e.type==='pointerdown'){eat=true;setTimeout(function(){eat=false},800)}fin('skip-out',160)}
['pointerdown','keydown','wheel','touchstart'].forEach(function(t){addEventListener(t,skip,{capture:true,passive:true})});
addEventListener('click',function(e){if(eat){eat=false;e.preventDefault();e.stopPropagation()}},true);
setTimeout(function(){if(d.dataset.intro==='play')fin('out',620)},2600);setTimeout(function(){fin('skip-out',100)},4750)})();`;

export function Intro() {
  return (
    <>
      <div className="intro" aria-hidden>
        <img className="intro-logo" src="/nhan-dien/logo.webp" alt="" width={1000} height={1000} decoding="async" />
      </div>
      <IntroDragon />
    </>
  );
}
