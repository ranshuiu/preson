import './style.css';
import { LaughAudio } from './audio.js';
import { normalizeSettings, readSettings, persistSettings } from './settings.js';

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
let settings = readSettings();
let state = 'idle';
let frame = 0;
let laughCount = 0;
let lastLaugh = 0;
let animationTimer;
let blinkTimer;
let pointer = null;
let offset = { x: 0, y: 0 };
const audio = new LaughAudio();

const petMarkup = `
  <div class="pet-slot" id="pet-slot">
    <div class="pet-bubble" id="pet-bubble" aria-live="polite">戳我一下，笑给你看 <span>☺</span></div>
    <button class="pet" id="pet" aria-label="奶蛙，点击捧腹大笑，按住拖动" data-frame="0" data-state="idle" draggable="false">
      <span class="pet-sprite" aria-hidden="true"></span>
    </button>
    <div class="laugh-letters" aria-hidden="true"><span>哈</span><span>哈</span><span>哈!</span></div>
    <div class="pet-shadow"></div>
  </div>`;

document.querySelector('#app').innerHTML = desktop ? `<main class="desktop-stage" id="stage">${petMarkup}</main>` : `
  <div class="site-shell">
    <header class="header">
      <a class="brand" href="./" aria-label="奶蛙首页"><img src="./favicon.svg" alt=""/><span>奶蛙<small>NAIGUA</small></span></a>
      <span class="header-caption">一只很会笑的桌面伙伴</span>
      <div class="header-end"><span class="version">VOL. 01</span><span class="online-dot"></span><span>陪伴中</span></div>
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
          <div class="stage-footer"><span>${icon('move')} 按住拖动，带我换个地方</span><button class="icon-button" id="reset-position" title="重置位置" aria-label="重置奶蛙位置">${icon('reset')}</button></div>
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
      <section class="little-notes"><div><span class="note-index">01</span><span><b>点一点</b><small>收获一场捧腹大笑</small></span></div><div><span class="note-index">02</span><span><b>拖一拖</b><small>哪里顺眼，就待哪里</small></span></div><div><span class="note-index">03</span><span><b>歇一歇</b><small>发会儿呆，也算正经事</small></span></div><span class="handwritten">快乐，是件小事。<span>✧</span></span></section>
    </main>
    <footer class="footer"><span>NAIGUA CLUB <span>© 2026</span></span><span>小小一只，陪你把日子过得软一点 ${icon('heart')}</span></footer>
  </div>
  <dialog id="desktop-dialog"><button class="dialog-close icon-button" id="dialog-close" aria-label="关闭">${icon('close')}</button><img src="./favicon.svg" alt=""/><div class="eyebrow">A HOME ON YOUR DESKTOP</div><h2>把奶蛙带回桌面</h2><p>Windows 版解压后，双击 <strong>Naigua.exe</strong> 即可陪伴。<br/>角色周围透明，按住拖动，右键打开设置。</p><div class="dialog-note">当前页面是互动预览，浏览器设置会自动保存。<br/>桌面版可在右键或托盘菜单中调整大小、声音与置顶。</div><details><summary>从源码启动</summary><pre>npm ci\nnpm start</pre><p>需要 Node.js 22.12+，首次启动会构建页面。</p></details><button id="dialog-done" class="laugh-button">知道啦 ${icon('heart')}</button></dialog>
  <div class="toast" id="toast" role="status"></div>`;

const $ = selector => document.querySelector(selector);
const pet = $('#pet');
const slot = $('#pet-slot');
const stage = $('#stage');
const sprite = pet.querySelector('.pet-sprite');
const bubble = $('#pet-bubble');

function setFrame(next) {
  frame = next;
  pet.dataset.frame = String(next);
  sprite.style.backgroundPosition = `${next % 3 * 50}% ${next >= 3 ? 100 : 0}%`;
}

function setState(next) {
  state = next;
  pet.dataset.state = next;
  slot.dataset.state = next;
  const laughing = ['surprise', 'laugh', 'recover'].includes(next);
  const mood = $('#mood');
  if (mood) {
    mood.textContent = next === 'drag' ? '搬家中' : laughing ? '笑到打鸣' : '发呆中';
    mood.classList.toggle('laughing', laughing);
  }
  const button = $('#laugh-button');
  if (button) {
    button.disabled = laughing;
    button.querySelector('span').textContent = laughing ? '哈哈哈，停不下来！' : '戳一下，笑一个';
  }
  bubble.innerHTML = next === 'drag' ? '搬家咯～ <span>↗</span>' : next === 'surprise' ? '你、你先别戳……' : next === 'laugh' ? '哈哈哈哈哈！救命！' : next === 'recover' ? '呼……肚子都笑疼了' : '戳我一下，笑给你看 <span>☺</span>';
}

function scheduleBlink() {
  clearTimeout(blinkTimer);
  blinkTimer = setTimeout(() => {
    if (state === 'idle') {
      setFrame(1);
      setTimeout(() => { if (state === 'idle' && frame === 1) setFrame(0); }, 160);
    }
    scheduleBlink();
  }, 3500 + Math.random() * 3500);
}

function laugh() {
  if (!['idle', 'drag'].includes(state) || pointer?.dragged) return;
  clearInterval(animationTimer);
  clearTimeout(blinkTimer);
  laughCount++;
  lastLaugh = performance.now();
  setState('surprise');
  setFrame(2);
  void audio.play();
  animationTimer = setInterval(() => {
    const elapsed = performance.now() - lastLaugh;
    if (elapsed < 220) return;
    if (elapsed < 2850) {
      if (state !== 'laugh') setState('laugh');
      setFrame(Math.floor(elapsed / 145) % 2 ? 3 : 4);
    } else if (elapsed < 3550) {
      if (state !== 'recover') { setState('recover'); setFrame(5); }
    } else {
      clearInterval(animationTimer);
      audio.stop();
      setState('idle');
      setFrame(0);
      scheduleBlink();
      if ($('#laugh-caption')) $('#laugh-caption').textContent = `已经一起笑了 ${laughCount} 次，快乐 +${laughCount}`;
    }
  }, 40);
}

function updateSettings(patch, notify = true) {
  settings = normalizeSettings({ ...settings, ...patch });
  persistSettings(settings);
  audio.configure(settings);
  document.documentElement.style.setProperty('--pet-size', `${settings.size}px`);
  if (!desktop) {
    $('#size').value = settings.size;
    $('#size-output').value = `${settings.size} px`;
    $('#volume').value = Math.round(settings.volume * 100);
    $('#volume-output').value = `${Math.round(settings.volume * 100)}%`;
    $('#sound-toggle').setAttribute('aria-checked', String(!settings.muted));
    $('#pin-toggle').setAttribute('aria-checked', String(settings.alwaysOnTop));
    $('#volume').disabled = settings.muted;
    for (const input of [$('input#size'), $('input#volume')]) {
      const progress = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100;
      input.style.setProperty('--range-fill', `${progress}%`);
    }
    clampOffset();
  }
  if (api && notify) api.updateSettings(settings);
}

function clampOffset() {
  const rect = stage.getBoundingClientRect();
  const size = pet.getBoundingClientRect().width;
  const limitX = Math.max(0, (rect.width - size * 0.65) / 2);
  const limitY = Math.max(0, (rect.height - size * 0.9) / 2 - 10);
  offset.x = Math.min(limitX, Math.max(-limitX, offset.x));
  offset.y = Math.min(limitY, Math.max(-limitY, offset.y));
  slot.style.setProperty('--offset-x', `${offset.x}px`);
  slot.style.setProperty('--offset-y', `${offset.y}px`);
}

// Alpha-aware hit testing prevents a transparent rectangular window from blocking the desktop.
const atlas = new Image();
atlas.src = new URL('assets/naigua-atlas.png', document.baseURI).href;
let pixels;
atlas.onload = () => {
  const canvas = document.createElement('canvas');
  canvas.width = atlas.naturalWidth;
  canvas.height = atlas.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(atlas, 0, 0);
  pixels = { data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
  document.documentElement.dataset.assets = 'ready';
};
atlas.onerror = () => {
  document.documentElement.dataset.assets = 'error';
  bubble.textContent = '素材加载失败，请重新打开奶蛙';
};

function overCharacter(x, y) {
  const rect = sprite.getBoundingClientRect();
  if (x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return false;
  if (!pixels) return true;
  const cellW = pixels.width / 3;
  const cellH = pixels.height / 2;
  const px = Math.min(pixels.width - 1, Math.floor((x - rect.left) / rect.width * cellW + frame % 3 * cellW));
  const py = Math.min(pixels.height - 1, Math.floor((y - rect.top) / rect.height * cellH + Math.floor(frame / 3) * cellH));
  return pixels.data[(py * pixels.width + px) * 4 + 3] > 70;
}

pet.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !overCharacter(event.clientX, event.clientY)) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, screenX: event.screenX, screenY: event.screenY, origin: { ...offset }, dragged: false, previousState: state };
  pet.setPointerCapture(event.pointerId);
});
pet.addEventListener('pointermove', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!pointer.dragged && Math.hypot(dx, dy) > 6) {
    pointer.dragged = true;
    slot.classList.add('dragging');
    if (state === 'idle') setState('drag');
    if (desktop) api.beginDrag({ x: pointer.screenX, y: pointer.screenY });
  }
  if (pointer.dragged && !desktop) {
    offset = { x: pointer.origin.x + dx, y: pointer.origin.y + dy };
    clampOffset();
  }
});

function endPointer(event, cancelled = false) {
  if (!pointer || event.pointerId !== pointer.id) return;
  const dragged = pointer.dragged;
  pointer = null;
  slot.classList.remove('dragging');
  if (state === 'drag') setState('idle');
  if (desktop) api.endDrag();
  if (pet.hasPointerCapture(event.pointerId)) pet.releasePointerCapture(event.pointerId);
  if (!cancelled && !dragged) laugh();
}
pet.addEventListener('pointerup', event => endPointer(event));
pet.addEventListener('pointercancel', event => endPointer(event, true));
pet.addEventListener('lostpointercapture', event => endPointer(event, true));
pet.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); laugh(); }
});
pet.addEventListener('contextmenu', event => {
  if (!desktop) return;
  event.preventDefault();
  api.openMenu();
});
window.addEventListener('blur', () => {
  if (pointer) endPointer({ pointerId: pointer.id }, true);
});

if (desktop) {
  api.getSettings().then(next => updateSettings(next, false));
  api.onSettings(next => updateSettings(next, false));
  api.onLaugh(laugh);
  api.onCursor(({ x, y }) => api.setIgnoreMouse(!pointer && !overCharacter(x, y)));
} else {
  $('#laugh-button').addEventListener('click', laugh);
  $('#size').addEventListener('input', event => updateSettings({ size: Number(event.target.value) }));
  $('#volume').addEventListener('input', event => updateSettings({ volume: Number(event.target.value) / 100 }));
  $('#sound-toggle').addEventListener('click', () => updateSettings({ muted: !settings.muted }));
  $('#pin-toggle').addEventListener('click', () => updateSettings({ alwaysOnTop: !settings.alwaysOnTop }));
  $('#reset-position').addEventListener('click', () => {
    offset = { x: 0, y: 0 }; clampOffset();
    const toast = $('#toast'); toast.textContent = '奶蛙回到原位啦'; toast.classList.add('visible');
    setTimeout(() => toast.classList.remove('visible'), 2200);
  });
  const dialog = $('#desktop-dialog');
  $('#desktop-help').addEventListener('click', () => dialog.showModal());
  $('#dialog-close').addEventListener('click', () => dialog.close());
  $('#dialog-done').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
  new ResizeObserver(clampOffset).observe(stage);
}

updateSettings(settings, false);
scheduleBlink();
window.addEventListener('beforeunload', () => { audio.stop(); clearInterval(animationTimer); clearTimeout(blinkTimer); });
