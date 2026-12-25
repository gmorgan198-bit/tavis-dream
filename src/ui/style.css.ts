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
