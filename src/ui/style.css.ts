export const CSS = `
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;overflow:hidden;background:#2a1540;overscroll-behavior:none;font-family:"Avenir Next","Nunito","Quicksand","Segoe UI",system-ui,sans-serif;color:#fff7ec;user-select:none;-webkit-user-select:none;touch-action:none}
canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block}
.touch{position:fixed;inset:0;pointer-events:none;display:none}
.is-touch .touch{display:block}
.stick{position:absolute;left:0;top:0;width:0;height:0;opacity:0;transition:opacity .2s}
.stick.on{opacity:1}
.stick:before{content:"";position:absolute;width:116px;height:116px;left:-58px;top:-58px;border-radius:50%;border:2px solid #fff8;background:#fff1}
.stick i{position:absolute;width:52px;height:52px;left:-26px;top:-26px;border-radius:50%;background:#fff9}
.btn{position:absolute;pointer-events:auto;width:78px;height:78px;border-radius:50%;border:2px solid #fff9;background:#2a154055;color:#fff;touch-action:none;display:grid;place-content:center;justify-items:center;padding:0;transition:transform .12s,background .15s}
.btn svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.btn span{font-size:10px;line-height:1.1;letter-spacing:.02em;opacity:.9}
.btn.on{transform:scale(.9);background:#fff5}
.btn.near{background:#ffd66b;color:#4a2350;border-color:#fff}
.b-jump{width:98px;height:98px;right:calc(22px + env(safe-area-inset-right));bottom:20px}
.b-jump svg{width:44px;height:44px}
.b-dive{right:calc(134px + env(safe-area-inset-right));bottom:14px}
.b-curl{right:calc(118px + env(safe-area-inset-right));bottom:106px}
.b-tail{right:calc(24px + env(safe-area-inset-right));bottom:132px}
.hud{position:fixed;top:12px;right:calc(14px + env(safe-area-inset-right));display:flex;gap:8px}
.hud button,.panel button{font:inherit;color:inherit;background:#2a154066;border:1.5px solid #fff7;border-radius:22px;min-height:44px;min-width:44px;padding:0 14px;cursor:pointer}
button:focus-visible{outline:3px solid #ffd66b;outline-offset:2px}
.panel button[aria-pressed=true]{background:#fff;color:#3a1d52}
`;
export const CSS_MENU = `
.title{position:fixed;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;text-align:center;background:radial-gradient(120% 110% at 50% 100%,#ff9d7a 0,#c2528f 38%,#4b2374 72%,#24103f 100%);transition:opacity .9s;z-index:5;padding:20px}
.title.gone{opacity:0;pointer-events:none}
.title h1{font-family:"Baloo 2","Fredoka","Nunito","Avenir Next Rounded",system-ui,sans-serif;font-weight:800;font-size:clamp(44px,11vh + 2vw,104px);line-height:.95;letter-spacing:-.02em;color:#fff3dc}
.title h1 span{display:inline-block;animation:bob 3.4s ease-in-out infinite}
.title p{font-size:16px;max-width:34em;line-height:1.45;color:#ffe3d2}
.title button{font:inherit;font-weight:700;font-size:20px;color:#4b2374;background:#ffd98a;border:0;border-radius:40px;min-height:60px;padding:0 38px;cursor:pointer}
.title button[disabled]{background:#fff3;color:#fff}
@keyframes bob{50%{transform:translateY(-.09em) rotate(-1.5deg)}}
@media (prefers-reduced-motion:reduce){.title h1 span{animation:none}}
.panel{position:fixed;z-index:4;background:#2a1540e6;border-radius:20px;padding:16px;display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start;max-height:calc(100% - 24px);overflow:auto;touch-action:pan-y}
.panel[hidden]{display:none}
.menu{right:calc(12px + env(safe-area-inset-right));top:12px;width:min(476px,calc(100% - 24px))}
.menu h2{font-size:18px;flex:1}.menu .head{position:sticky;top:-16px;margin:-16px 0 0;padding:12px 0 6px;background:#2a1540;z-index:1}.menu .row{display:flex;gap:8px;align-items:center;width:100%;flex-wrap:wrap}.menu .row b{font-weight:600;min-width:70px;font-size:14px}
.menu p{font-size:13px;line-height:1.5;width:100%;color:#f3dff0}
.room{left:calc(10px + env(safe-area-inset-left));top:10px;bottom:10px;width:196px;padding:10px;background:#2a1540b8;gap:6px}
.room button{width:100%;font-size:14px;text-align:left;border-radius:14px}
.in-room .touch .stick{margin-left:0}
.name{position:fixed;left:0;right:0;top:20%;text-align:center;pointer-events:none;opacity:0;z-index:2;font-family:"Baloo 2","Fredoka","Nunito","Avenir Next Rounded",system-ui,sans-serif;font-weight:800;font-size:clamp(28px,4vh + 2vw,52px);color:#fff;text-shadow:0 2px 14px #2a1540aa}
.name.on{animation:drift 4.2s ease-in-out .5s both}
@keyframes drift{0%{opacity:0;transform:translateY(10px)}18%,65%{opacity:.95;transform:none}100%{opacity:0;transform:translateY(-12px)}}
.turn{display:none}
@media (orientation:portrait) and (pointer:coarse){body:not(.in-room) .turn{display:block;position:fixed;left:12px;top:16px;pointer-events:none;background:#2a1540cc;padding:8px 16px;border-radius:20px;font-size:14px;z-index:3;white-space:nowrap}}
`;
