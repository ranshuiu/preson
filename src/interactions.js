import { LaughAudio } from './audio.js';
import { PetBehaviour } from './behaviour.js';
import { normalizeSettings, readSettings, persistSettings } from './settings.js';

export function mountPet({ api, desktop }) {
  const $ = selector => document.querySelector(selector);
  const pet = $('#pet');
  const slot = $('#pet-slot');
  const stage = $('#stage');
  const sprite = pet.querySelector('.pet-sprite');
  const bubble = $('#pet-bubble');
  const pupil = $('#eye-pupil');
  const milk = $('#milk-bottle');
  const milkDock = $('#milk-dock');
  const ghost = $('#milk-ghost');
  const audio = new LaughAudio();
  let settings = readSettings();
  let pose = { atlas: 'base', frame: 0 };
  let pointer = null;
  let milkPointer = null;
  let offset = { x: 0, y: 0 };
  let previousCursor = null;
  let headStroke = 0;
  let lastStats = '';
  let disposed = false;
  let initialStats;
  try { initialStats = JSON.parse(localStorage.getItem('naigua.care') || '{}'); } catch { initialStats = {}; }
  if (!initialStats || typeof initialStats !== 'object') initialStats = {};

  const atlases = {
    base: { url: new URL('assets/naigua-atlas.png', document.baseURI).href, columns: 3, rows: 2 },
    play: { url: new URL('assets/naigua-play.png', document.baseURI).href, columns: 3, rows: 3 },
  };

  function frameRect(name, frame) {
    const atlas = atlases[name];
    if (!atlas.pixels) return null;
    const width = atlas.pixels.width / atlas.columns;
    const cellHeight = atlas.pixels.height / atlas.rows;
    if (name === 'play') {
      // Use the transparent gutters between rows, not a blind square crop:
      // feet in row one and heads in row three extend past the nominal grid.
      // Explicit bands prevent a neighbouring pose appearing below the pet.
      const row = Math.floor(frame / atlas.columns);
      const band = row === 0 ? [0, frame < 2 ? 438 : 418] : row === 1 ? [438, 366] : [804, 450];
      const scale = atlas.pixels.height / 1254;
      return { x: frame % atlas.columns * width, y: band[0] * scale, width, height: band[1] * scale };
    }
    return { x: frame % atlas.columns * width, y: Math.floor(frame / atlas.columns) * cellHeight, width, height: cellHeight };
  }

  function setPose(name, frame) {
    pose = { atlas: name, frame };
    const atlas = atlases[name];
    const rect = frameRect(name, frame);
    if (!rect) return;
    sprite.style.backgroundImage = `url("${atlas.url}")`;
    sprite.style.backgroundSize = `${atlas.pixels.width / rect.width * 100}% ${atlas.pixels.height / rect.height * 100}%`;
    sprite.style.backgroundPosition = `${rect.x / (atlas.pixels.width - rect.width) * 100}% ${rect.y / (atlas.pixels.height - rect.height) * 100}%`;
  }

  const moodLabels = {
    idle: '偷偷看你', surprise: '憋不住了', laugh: '笑到打鸣', 'sit-laugh': '笑到腿软', recover: '缓一缓',
    pat: '幸福眯眼', startled: '呱？！', pretend: '假装淡定', carry: '蹬腿求放', landing: '努力站稳',
    drink: '吨吨吨', burp: '嗝～', 'milk-happy': '奶乎乎', 'request-milk': '在线讨奶',
  };

  function render(snapshot) {
    const { state, atlas, frame, moustache, stats, combo } = snapshot;
    setPose(atlas, frame);
    Object.assign(pet.dataset, { state, atlas, frame: String(frame), combo: String(combo), laughCount: String(stats.laughs), milkCount: String(stats.milk), patCount: String(stats.pats) });
    Object.assign(slot.dataset, {
      state,
      gaze: String(atlas === 'base' && frame === 0),
      moustache: String(moustache && atlas === 'base' && frame <= 1),
    });
    bubble.textContent = snapshot.bubble;
    const canCare = controller.isFree();
    milk.disabled = !canCare;
    milk.setAttribute('aria-busy', String(state === 'drink'));
    const statsKey = JSON.stringify(stats);
    if (statsKey !== lastStats) {
      lastStats = statsKey;
      try { localStorage.setItem('naigua.care', statsKey); } catch { /* Optional persistence. */ }
    }
    if (desktop) return;
    $('#mood').textContent = moodLabels[state] || '陪着你';
    $('#mood').classList.toggle('laughing', ['laugh', 'sit-laugh', 'surprise'].includes(state));
    const button = $('#laugh-button');
    button.disabled = !canCare;
    button.querySelector('span').textContent = state === 'sit-laugh' ? '哈哈哈，真的站不住！' : ['drink', 'burp', 'milk-happy'].includes(state) ? '等我喝完这一口～' : !canCare ? '哈哈哈，停不下来！' : '戳一下，笑一个';
    $('#pat-button').disabled = !canCare;
    $('#feed-button').disabled = !canCare;
    $('#pat-count').textContent = stats.pats;
    $('#milk-count').textContent = stats.milk;
    for (const [i, dot] of [...$('#combo-guide').querySelectorAll('i')].entries()) dot.classList.toggle('filled', i < combo);
    $('#combo-guide').classList.toggle('unlocked', state === 'sit-laugh');
    $('#combo-guide > span').textContent = state === 'sit-laugh' ? '三连戳成功，笑到坐地啦！' : '肚子三连戳，解锁笑到坐地';
    $('#play-hint').textContent = state === 'pat' ? '喜欢这个力度，再摸一会儿嘛。' : state === 'carry' ? '拎起时两脚乱蹬，放下后努力站稳。' : state === 'request-milk' ? '瓶子空了，拖一瓶奶来给它续杯吧。' : moustache ? '喝饱了还嘴硬，奶胡子会留一小会儿。' : '眼睛偷偷跟着你，突然靠近会吓一跳。';
    if (stats.laughs > 0) $('#laugh-caption').textContent = `已经一起笑了 ${stats.laughs} 次，快乐 +${stats.laughs}`;
  }

  const controller = new PetBehaviour({ render, stats: initialStats, sound: kind => kind === 'stop' ? audio.stop() : void audio.play(kind) });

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
      for (const input of [$('#size'), $('#volume')]) input.style.setProperty('--range-fill', `${(Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100}%`);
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

  function overCharacter(x, y) {
    const rect = sprite.getBoundingClientRect();
    const source = frameRect(pose.atlas, pose.frame);
    const pixels = atlases[pose.atlas].pixels;
    if (!source || !pixels || x < rect.left || x >= rect.right || y < rect.top || y >= rect.bottom) return false;
    const px = Math.min(pixels.width - 1, Math.floor(source.x + (x - rect.left) / rect.width * source.width));
    const py = Math.min(pixels.height - 1, Math.floor(source.y + (y - rect.top) / rect.height * source.height));
    return pixels.data[(py * pixels.width + px) * 4 + 3] > 70;
  }

  function isHead(x, y) {
    const rect = sprite.getBoundingClientRect();
    return overCharacter(x, y) && (y - rect.top) / rect.height < 0.29;
  }

  function inRect(rect, x, y) {
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
  }

  function trackCursor(x, y) {
    const now = performance.now();
    const rect = sprite.getBoundingClientRect();
    const eyeX = rect.left + rect.width * 245.8 / 512;
    const eyeY = rect.top + rect.height * 65.9 / 512;
    const dx = x - eyeX;
    const dy = y - eyeY;
    const length = Math.hypot(dx, dy);
    const gaze = Math.max(90, length);
    const pretending = pet.dataset.state === 'pretend';
    pupil.setAttribute('transform', `translate(${pretending ? -4 : (dx / gaze * 5.3).toFixed(2)} ${pretending ? -2 : (dy / gaze * 4.4).toFixed(2)})`);
    const onHead = isHead(x, y);
    if (previousCursor && !pointer && !milkPointer) {
      const elapsed = now - previousCursor.at;
      const travel = Math.hypot(x - previousCursor.x, y - previousCursor.y);
      if (elapsed > 0 && elapsed < 400 && previousCursor.distance > rect.width * 0.58 && length < rect.width * 0.32 && travel / Math.max(elapsed, 8) > 0.9) controller.startle();
      if (onHead && previousCursor.onHead && elapsed < 600) {
        headStroke += travel;
        if (headStroke > Math.max(20, rect.width * 0.07)) { controller.pat(); headStroke = 0; }
      } else headStroke = 0;
    }
    previousCursor = { x, y, at: now, distance: length, onHead };
  }

  pet.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !overCharacter(event.clientX, event.clientY) || milkPointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, screenX: event.screenX, screenY: event.screenY, origin: { ...offset }, dragged: false, head: isHead(event.clientX, event.clientY) };
    pet.setPointerCapture(event.pointerId);
  });
  pet.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.dragged && Math.hypot(dx, dy) > 6) {
      pointer.dragged = true;
      slot.classList.add('dragging');
      controller.lift();
      if (desktop) api.beginDrag({ x: pointer.screenX, y: pointer.screenY });
    }
    if (pointer.dragged && !desktop) {
      offset = { x: pointer.origin.x + dx, y: pointer.origin.y + dy };
      clampOffset();
    }
  });

  function endPetPointer(event, cancelled = false) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const { dragged, head } = pointer;
    pointer = null;
    slot.classList.remove('dragging');
    if (dragged) controller.drop();
    if (desktop) api.endDrag();
    if (pet.hasPointerCapture(event.pointerId)) pet.releasePointerCapture(event.pointerId);
    if (!cancelled && !dragged) head ? controller.pat() : controller.poke();
  }

  pet.addEventListener('pointerup', event => endPetPointer(event));
  pet.addEventListener('pointercancel', event => endPetPointer(event, true));
  pet.addEventListener('lostpointercapture', event => endPetPointer(event, true));
  pet.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); controller.poke(); }
  });
  pet.addEventListener('click', event => { if (event.detail === 0) controller.poke(); });
  pet.addEventListener('contextmenu', event => {
    if (desktop) { event.preventDefault(); api.openMenu(); }
  });

  milk.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer || milk.disabled) return;
    milkPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    milk.setPointerCapture(event.pointerId);
  });
  milk.addEventListener('pointermove', event => {
    if (!milkPointer || event.pointerId !== milkPointer.id) return;
    if (Math.hypot(event.clientX - milkPointer.x, event.clientY - milkPointer.y) > 5) milkPointer.dragged = true;
    if (!milkPointer.dragged) return;
    ghost.hidden = false;
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    milkDock.classList.add('offering');
    slot.classList.toggle('milk-near', overCharacter(event.clientX, event.clientY) && controller.isFree());
  });

  function endMilkPointer(event, cancelled = false) {
    if (!milkPointer || event.pointerId !== milkPointer.id) return;
    const { dragged } = milkPointer;
    milkPointer = null;
    ghost.hidden = true;
    milkDock.classList.remove('offering');
    slot.classList.remove('milk-near');
    if (milk.hasPointerCapture(event.pointerId)) milk.releasePointerCapture(event.pointerId);
    if (!cancelled && (!dragged || overCharacter(event.clientX, event.clientY))) controller.feed();
  }
  milk.addEventListener('pointerup', event => endMilkPointer(event));
  milk.addEventListener('pointercancel', event => endMilkPointer(event, true));
  milk.addEventListener('lostpointercapture', event => endMilkPointer(event, true));
  milk.addEventListener('click', event => { if (event.detail === 0) controller.feed(); });
  document.addEventListener('pointermove', event => trackCursor(event.clientX, event.clientY));
  window.addEventListener('blur', () => {
    if (pointer) endPetPointer({ pointerId: pointer.id }, true);
    if (milkPointer) endMilkPointer({ pointerId: milkPointer.id }, true);
  });

  const unsubscribers = [];
  if (desktop) {
    api.getSettings().then(next => updateSettings(next, false));
    unsubscribers.push(api.onSettings(next => updateSettings(next, false)), api.onLaugh(() => controller.poke()));
    if (api.onAction) unsubscribers.push(api.onAction(action => {
      if (action === 'pat') controller.pat();
      else if (action === 'feed') controller.feed();
      else if (action === 'combo') { controller.poke(); controller.poke(); controller.poke(); }
    }));
    unsubscribers.push(api.onCursor(({ x, y }) => {
      trackCursor(x, y);
      api.setIgnoreMouse(!pointer && !milkPointer && !overCharacter(x, y) && !inRect(milk.getBoundingClientRect(), x, y));
    }));
  } else {
    $('#laugh-button').addEventListener('click', () => controller.poke());
    $('#pat-button').addEventListener('click', () => controller.pat());
    $('#feed-button').addEventListener('click', () => controller.feed());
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
    dialog.addEventListener('click', event => {
      if (event.target === dialog && !inRect(dialog.getBoundingClientRect(), event.clientX, event.clientY)) dialog.close();
    });
    new ResizeObserver(clampOffset).observe(stage);
  }

  async function loadAtlas(atlas) {
    const image = new Image();
    image.src = atlas.url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    atlas.pixels = { data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
  }

  updateSettings(settings, false);
  document.documentElement.dataset.assets = 'loading';
  Promise.all(Object.values(atlases).map(loadAtlas)).then(() => {
    if (disposed) return;
    controller.start();
    document.documentElement.dataset.assets = 'ready';
  }).catch(error => {
    document.documentElement.dataset.assets = 'error';
    bubble.textContent = '素材加载失败，请重新打开奶蛙';
    console.error('奶蛙素材加载失败', error);
  });
  window.addEventListener('beforeunload', () => {
    disposed = true;
    controller.dispose();
    for (const unsubscribe of unsubscribers) unsubscribe();
  });
}
