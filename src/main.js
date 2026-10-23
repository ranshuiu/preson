import './style.css';
import './play.css';
import { mountPet } from './interactions.js';

const icons = {
  sound: '<path d="m11 5-6 4H2v6h3l6 4z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m11 5-6 4H2v6h3l6 4z"/><path d="m17 9 5 6m0-6-5 6"/>',
  move: '<path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 8h.01M16 8h.01"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  pin: '<path d="m16 3 5 5-4 2-3 5-5-5 5-3zM9 15l-6 6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
};
const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const api = window.petAPI;
const desktop = Boolean(api);
document.documentElement.classList.toggle('desktop', desktop);
const bottleSvg = `<svg viewBox="0 0 64 92" fill="none" aria-hidden="true"><defs><linearGradient id="bottle-glass" x1="12" y1="50" x2="52" y2="50" gradientUnits="userSpaceOnUse"><stop stop-color="#e1e9d8"/><stop offset=".35" stop-color="#fffef2"/><stop offset="1" stop-color="#d3dfcc"/></linearGradient></defs><path d="M25 13V9a7 7 0 0 1 14 0v4l4 6H21z" fill="#e8d9bb" stroke="#b9af94" stroke-width="1.5"/><rect x="17" y="19" width="30" height="12" rx="5" fill="#98ad8b" stroke="#7f9670" stroke-width="1.5"/><path d="M19 31h26l5 11v38a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8V42z" fill="url(#bottle-glass)" stroke="#a7b59b" stroke-width="1.7"/><path d="M18 51q14 4 28 0v28a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5z" fill="#fff9df"/><path d="M22 39v34" stroke="white" stroke-width="4" stroke-linecap="round" opacity=".8"/><path d="M38 44h6m-6 9h6m-6 9h6m-6 9h6" stroke="#b8c4a9" stroke-width="1.5"/><path d="M27 67q5-5 10 0-5 9-10 0" fill="#b2be91" opacity=".7"/></svg>`;

const petMarkup = `
  <div class="pet-slot" id="pet-slot">
    <div class="pet-bubble" id="pet-bubble" aria-live="polite">摸摸头，或者戳戳我的肚子 ☺</div>
    <button class="pet" id="pet" aria-label="奶蛙，点头部摸头，连戳肚子三次笑到坐地，按住拖动" data-frame="0" data-atlas="base" data-state="idle" draggable="false">
      <span class="pet-visual" aria-hidden="true">
        <span class="pet-sprite"></span>
        <svg class="tracking-eyes" viewBox="0 0 512 512"><defs><radialGradient id="eye-iris"><stop stop-color="#b8d18b"/><stop offset=".75" stop-color="#92b56e"/><stop offset="1" stop-color="#77a05e"/></radialGradient><clipPath id="eye-clip"><ellipse cx="245.8" cy="65.9" rx="18.4" ry="17.6"/></clipPath></defs><g clip-path="url(#eye-clip)"><ellipse cx="245.8" cy="65.9" rx="18.4" ry="17.6" fill="url(#eye-iris)"/><g id="eye-pupil"><ellipse cx="249" cy="67" rx="11.6" ry="12" fill="#27392c"/><ellipse cx="245.4" cy="62" rx="2.2" ry="1.5" fill="#e3f0cc" opacity=".4"/></g></g></svg>
        <svg class="milk-moustache" viewBox="0 0 512 512"><path d="M211 97c-5-5-10-3-11 1-5-3-9 0-8 4 6 4 13 2 19 0 5 3 12 3 18 0 0-5-5-7-9-4-2-3-5-4-9-1z" fill="#fffcdf" stroke="#e7ddbe" stroke-width=".7"/><path d="M219 101q4 12 6 0" fill="#fffcdf"/></svg>
      </span>
    </button>
    <div class="pat-hearts" aria-hidden="true"><span>♡</span><span>♡</span><span>♡</span></div>
    <div class="laugh-letters" aria-hidden="true"><span>哈</span><span>哈</span><span>哈!</span></div>
    <div class="pet-shadow"></div>
  </div>
  <div class="milk-dock" id="milk-dock"><button id="milk-bottle" class="milk-bottle" aria-label="奶瓶，拖到奶蛙身上或单击喂奶" draggable="false">${bottleSvg}</button><span class="milk-dock-label">拖给我喝</span></div>
  <div class="milk-ghost" id="milk-ghost" hidden>${bottleSvg.replaceAll('bottle-glass', 'ghost-glass')}</div>`;

document.querySelector('#app').innerHTML = desktop ? `<main class="desktop-stage" id="stage">${petMarkup}</main>` : `
  <div class="site-shell">
    <header class="header">
      <a class="brand" href="./" aria-label="奶蛙首页"><img src="./favicon.svg" alt=""/><span>奶蛙<small>NAIGUA</small></span></a>
      <span class="header-caption">一只很会笑的桌面伙伴</span>
      <div class="header-end"><span class="version">VOL. 02</span><span class="online-dot"></span><span>陪伴中</span></div>
    </header>
    <main>
      <section class="intro">
        <div><div class="eyebrow"><span></span> A LITTLE JOY ON YOUR DESKTOP</div><h1>桌面的一点<span class="title-underline">奶黄色快乐<svg viewBox="0 0 270 14" aria-hidden="true"><path d="M3 10Q125-2 266 7"/></svg></span><span class="title-dot">。</span></h1><p>不赶进度，不讲道理。只是陪着你，偶尔笑到肚子疼。</p></div>
        <div class="intro-note"><span class="note-star">✳</span><span>今日快乐配方<br/><b>戳一下奶蛙</b></span><svg viewBox="0 0 70 40" aria-hidden="true"><path d="M4 6q45-8 53 24m-12-3 15 8 5-15"/></svg></div>
      </section>
      <section class="workspace" aria-label="奶蛙互动与设置">
        <div class="playground">
          <div class="stage-top"><span class="stage-label"><span class="online-dot"></span> 奶蛙的小天地</span><span class="scene-tag">午后 · 晴</span></div>
          <div class="stage" id="stage">
            <div class="sun-orbit" aria-hidden="true"></div><span class="spark spark-one" aria-hidden="true">✳</span><span class="spark spark-two" aria-hidden="true">✦</span>
            <span class="stage-whisper" aria-hidden="true">慢一点，<br/>也没关系。</span>
            ${petMarkup}
            <div class="ground-line" aria-hidden="true"></div>
          </div>
          <div class="stage-footer"><span>${icon('move')} 摸头 · 连戳肚子 · 拎起蹬腿</span><button class="icon-button" id="reset-position" title="重置位置" aria-label="重置奶蛙位置">${icon('reset')}</button></div>
        </div>
        <aside class="sidebar">
          <section class="identity-card">
            <div class="identity-top"><span class="eyebrow">MEET YOUR LITTLE FRIEND</span><span class="pet-number">#001</span></div>
            <div class="pet-name"><h2>奶蛙</h2><span>NAIGUA</span><span class="mood" id="mood">发呆中</span></div>
            <p>看起来很淡定，<br/>其实笑点低得有点离谱。</p>
            <div class="personality-tags"><span>奶乎乎</span><span>情绪稳定</span><span>一戳就笑</span></div>
            <button class="laugh-button" id="laugh-button">${icon('smile')}<span>戳一下，笑一个</span>${icon('arrow')}</button>
            <div class="laugh-caption" id="laugh-caption" aria-live="polite">今天的快乐，从这一戳开始</div>
          </section>
          <section class="care-card" aria-label="奶蛙互动"><div class="settings-title"><h3>今天也要奶乎乎</h3><span>PLAY TOGETHER</span></div><div class="care-actions"><button id="pat-button">${icon('heart')} 摸摸头</button><button id="feed-button">${icon('smile')} 喂瓶奶</button></div><div class="care-stats"><span>摸头 <b id="pat-count">0</b> 次</span><span>喝奶 <b id="milk-count">0</b> 瓶</span></div><p id="play-hint">眼睛偷偷跟着你，突然靠近会吓一跳。</p><div class="combo-guide" id="combo-guide"><span>肚子三连戳，解锁笑到坐地</span><span class="combo-dots"><i></i><i></i><i></i></span></div></section>
          <section class="settings-card" aria-label="陪伴设置">
            <div class="settings-title"><h3>陪伴，刚刚好</h3><span>MAKE IT YOURS</span></div>
            <label class="range-label" for="size"><span>奶蛙大小</span><output id="size-output">360 px</output></label>
            <div class="range-row"><span class="size-small">小</span><input id="size" type="range" min="220" max="440" step="10" value="360"/><span class="size-big">大</span></div>
            <div class="setting-row"><label for="sound-toggle">${icon('sound')} 大笑音效</label><button class="toggle" id="sound-toggle" role="switch" aria-checked="true" aria-label="大笑音效"><span></span></button></div>
            <div class="volume-row"><label for="volume">音量</label><input id="volume" type="range" min="0" max="100" step="1" value="45"/><output id="volume-output">45%</output></div>
            <div class="setting-row pin-row"><label for="pin-toggle">${icon('pin')} 始终在最前面</label><button class="toggle" id="pin-toggle" role="switch" aria-checked="true" aria-label="始终在最前面"><span></span></button></div>
            <p class="settings-note">置顶效果在桌面版中生效</p>
          </section>
          <button class="desktop-card" id="desktop-help">${icon('monitor')}<span><strong>让奶蛙住进桌面</strong><small>透明悬浮 · 随时陪伴</small></span>${icon('chevron')}</button>
        </aside>
      </section>
      <section class="little-notes"><div><span class="note-index">01</span><span><b>摸摸头</b><small>眯起眼睛，享受一下</small></span></div><div><span class="note-index">02</span><span><b>喂瓶奶</b><small>咕嘟咕嘟，留下奶胡子</small></span></div><div><span class="note-index">03</span><span><b>连戳肚子</b><small>三连戳，笑到坐地不起</small></span></div><span class="handwritten">快乐，是件小事。<span>✧</span></span></section>
    </main>
    <footer class="footer"><span>NAIGUA CLUB <span>© 2026</span></span><span>小小一只，陪你把日子过得软一点 ${icon('heart')}</span></footer>
  </div>
  <dialog id="desktop-dialog"><button class="dialog-close icon-button" id="dialog-close" aria-label="关闭">${icon('close')}</button><img src="./favicon.svg" alt=""/><div class="eyebrow">A HOME ON YOUR DESKTOP</div><h2>把奶蛙带回桌面</h2><p>Windows 版解压后，双击 <strong>Naigua.exe</strong> 即可陪伴。<br/>角色周围透明，按住拖动，右键打开设置。</p><div class="dialog-note">当前页面是互动预览，浏览器设置会自动保存。<br/>桌面版可在右键或托盘菜单中调整大小、声音与置顶。</div><details><summary>从源码启动</summary><pre>npm ci\nnpm start</pre><p>需要 Node.js 22.12+，首次启动会构建页面。</p></details><button id="dialog-done" class="laugh-button">知道啦 ${icon('heart')}</button></dialog>
  <div class="toast" id="toast" role="status"></div>`;

mountPet({ api, desktop });
