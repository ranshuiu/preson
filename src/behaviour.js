const BASE = 'base';
const PLAY = 'play';
const idlePose = { atlas: BASE, frame: 0 };

// One action owns the pet at a time. Dragging can interrupt an action; a third
// belly poke upgrades the current laugh instead of layering animations/audio.
export class PetBehaviour {
  constructor({ render, sound, stats = {} }) {
    this.render = render;
    this.sound = sound;
    this.stats = {
      laughs: this.validCount(stats.laughs),
      pats: this.validCount(stats.pats),
      milk: this.validCount(stats.milk),
    };
    this.action = null;
    this.pokes = [];
    this.milkUntil = 0;
    this.blinkUntil = 0;
    this.blinkAt = performance.now() + 4500;
    this.requestAt = performance.now() + 90000;
    this.startleReadyAt = 0;
    this.lastSnapshot = '';
  }

  validCount(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  start() {
    if (this.timer) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), 40);
  }

  begin(type) {
    if (['feed', 'request'].includes(this.action?.type) && !['feed', 'request'].includes(type)) {
      this.requestAt = performance.now() + 105000;
    }
    this.action = { type, at: performance.now(), awarded: false };
    this.blinkUntil = 0;
    this.tick();
  }

  isFree() {
    return !this.action || ['pat', 'startle', 'request'].includes(this.action.type);
  }

  poke() {
    const now = performance.now();
    if (!this.isFree() && !['laugh', 'sit'].includes(this.action?.type)) return false;
    if (this.action?.type === 'sit') return true;
    this.pokes = [...this.pokes.filter(at => now - at < 1400), now];
    if (this.pokes.length >= 3) {
      if (this.action?.type !== 'laugh') this.stats.laughs++;
      this.begin('sit');
      this.sound('laugh');
    } else if (this.action?.type !== 'laugh') {
      this.stats.laughs++;
      this.begin('laugh');
      this.sound('laugh');
    } else this.tick();
    return true;
  }

  pat() {
    if (!this.isFree() || this.action?.type === 'pat') return false;
    this.pokes = [];
    this.stats.pats++;
    this.begin('pat');
    return true;
  }

  startle() {
    const now = performance.now();
    if (this.action || now < this.startleReadyAt) return false;
    this.startleReadyAt = now + 8000;
    this.begin('startle');
    return true;
  }

  feed() {
    if (!this.isFree()) return false;
    this.pokes = [];
    this.requestAt = Infinity;
    this.begin('feed');
    this.sound('gulp');
    return true;
  }

  lift() {
    if (this.action?.type === 'carry') return;
    this.sound('stop');
    this.pokes = [];
    this.begin('carry');
  }

  drop() {
    if (this.action?.type === 'carry') this.begin('landing');
  }

  finish() {
    if (this.action?.type === 'feed' || this.action?.type === 'request') {
      this.requestAt = performance.now() + 105000 + Math.random() * 30000;
    }
    if (this.action?.type === 'laugh' || this.action?.type === 'sit') this.sound('stop');
    this.action = null;
    this.pokes = [];
    this.blinkAt = performance.now() + 3500 + Math.random() * 3500;
  }

  tick() {
    const now = performance.now();
    let state = 'idle';
    let pose = idlePose;
    let bubble = '摸摸头，或者戳戳我的肚子 ☺';
    if (!this.action && now >= this.requestAt) {
      this.action = { type: 'request', at: now };
      this.requestAt = Infinity;
    }
    if (this.action) {
      const { type, at } = this.action;
      const elapsed = now - at;
      if (type === 'laugh') {
        if (elapsed < 220) {
          state = 'surprise'; pose = { atlas: BASE, frame: 2 }; bubble = '你、你先别戳……';
        } else if (elapsed < 2850) {
          state = 'laugh'; pose = { atlas: BASE, frame: Math.floor(elapsed / 145) % 2 ? 3 : 4 }; bubble = '哈哈哈哈！再戳两下我就坐地上了！';
        } else if (elapsed < 3550) {
          state = 'recover'; pose = { atlas: BASE, frame: 5 }; bubble = '呼……肚子都笑疼了';
        } else this.finish();
      } else if (type === 'sit') {
        if (elapsed < 2900) {
          state = 'sit-laugh'; pose = { atlas: PLAY, frame: Math.floor(elapsed / 175) % 2 ? 4 : 5 }; bubble = '不行了不行了！我站不住了哈哈哈！';
        } else if (elapsed < 3500) {
          state = 'recover'; pose = { atlas: BASE, frame: 5 }; bubble = '让我缓缓……真的笑到腿软';
        } else this.finish();
      } else if (type === 'pat') {
        if (elapsed < 1700) {
          state = 'pat'; pose = { atlas: PLAY, frame: 0 }; bubble = '嗯～再摸一会儿嘛 ♡';
        } else this.finish();
      } else if (type === 'startle') {
        if (elapsed < 450) {
          state = 'startled'; pose = { atlas: PLAY, frame: 1 }; bubble = '呱？！';
        } else if (elapsed < 1750) {
          state = 'pretend'; bubble = '我才没有被吓到。';
        } else this.finish();
      } else if (type === 'carry') {
        state = 'carry'; pose = { atlas: PLAY, frame: Math.floor(elapsed / 155) % 2 ? 2 : 3 }; bubble = '放、放我下来！腿够不到地啦！';
      } else if (type === 'landing') {
        if (elapsed < 460) { state = 'landing'; bubble = '站稳了！刚才那不叫慌。'; }
        else this.finish();
      } else if (type === 'feed') {
        if (elapsed >= 2100 && !this.action.awarded) {
          this.action.awarded = true;
          this.stats.milk++;
          this.milkUntil = now + 45000;
          this.sound('burp');
        }
        if (elapsed < 2100) {
          state = 'drink'; pose = { atlas: PLAY, frame: 6 }; bubble = '咕嘟、咕嘟……吨吨吨';
        } else if (elapsed < 2700) {
          state = 'burp'; pose = { atlas: PLAY, frame: 7 }; bubble = '嗝～奶乎乎的快乐！';
        } else if (elapsed < 3750) {
          state = 'milk-happy'; pose = { atlas: PLAY, frame: 7 }; bubble = '嘴边？什么奶胡子？我不知道呀。';
        } else this.finish();
      } else if (type === 'request') {
        if (elapsed < 5500) {
          state = 'request-milk'; pose = { atlas: PLAY, frame: 8 }; bubble = '瓶子里只剩空气了……可以续杯吗？';
        } else this.finish();
      }
    }
    if (!this.action) {
      state = 'idle'; pose = idlePose;
      if (now >= this.blinkAt) {
        this.blinkUntil = now + 160;
        this.blinkAt = now + 3500 + Math.random() * 3500;
      }
      if (now < this.blinkUntil) pose = { atlas: BASE, frame: 1 };
    }
    const snapshot = {
      state, ...pose, bubble, moustache: now < this.milkUntil,
      combo: this.action?.type === 'sit' ? 3 : Math.min(3, this.pokes.filter(at => now - at < 1400).length),
      stats: { ...this.stats },
    };
    const key = JSON.stringify(snapshot);
    if (key !== this.lastSnapshot) {
      this.lastSnapshot = key;
      this.render(snapshot);
    }
  }

  dispose() {
    clearInterval(this.timer);
    this.sound('stop');
  }
}
