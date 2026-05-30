/**
 * 工具函数
 */
const Utils = {
  generateId() {
    return 'card-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);
  },

  formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now - d;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return I18n.t('today') + ' ' + d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    if (days === 1) return I18n.t('yesterday');
    if (days < 7) return days + I18n.t('daysAgo');

    return d.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
  },

  formatDateShort(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('zh-CN', {
      month: '2-digit',
      day: '2-digit'
    });
  },

  truncateText(text, maxLen) {
    if (!text) return '';
    if (text.length <= maxLen) return text;
    return text.substring(0, maxLen) + '...';
  },

  autoTitle(text, maxLen = 20) {
    if (!text) return I18n.t('noTitle');
    const cleaned = text.replace(/\s+/g, ' ').trim();
    return this.truncateText(cleaned, maxLen);
  },

  normalizeAnswer(text) {
    return text
      .replace(/^[\s　]+|[\s　]+$/g, '')
      .replace(/\s+/g, '')
      .replace(/[，。！？、；：""''（）《》【】\.,!\?;:'"()\[\]{}<>]/g, '')
      .toLowerCase();
  },

  compareAnswer(input, expected) {
    const a = this.normalizeAnswer(input);
    const b = this.normalizeAnswer(expected);
    return a === b;
  },

  parseTags(input) {
    if (!input || !input.trim()) return [];
    return input
      .split(/[,，\s]+/)
      .map(t => t.trim())
      .filter(t => t.length > 0);
  },

  getAllTags(cards) {
    const tagSet = new Set();
    for (const card of cards) {
      if (card.tags) {
        card.tags.forEach(t => tagSet.add(t));
      }
    }
    return Array.from(tagSet).sort();
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  showToast(message, type = '') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, 2000);
  },

  showReminderToast(message, count) {
    // Play alert sound using Web Audio API
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      gainNode.gain.value = 0.3;
      oscillator.start();
      setTimeout(() => { oscillator.frequency.value = 1000; }, 150);
      setTimeout(() => { oscillator.stop(); audioCtx.close(); }, 400);
    } catch (e) { /* silent if audio not available */ }

    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast reminder-toast';
    toast.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <span style="flex:1;">🔔 ${Utils.escapeHtml(message)}</span>
        <button class="btn btn-primary btn-sm" id="reminder-go-study" style="white-space:nowrap;">${I18n.t('goStudy')}</button>
      </div>
    `;
    container.appendChild(toast);
    // Auto-dismiss after 10 seconds
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, 10000);
    // Click handler for "去学习" button
    toast.querySelector('#reminder-go-study')?.addEventListener('click', () => {
      toast.remove();
      App.navigateTo('home');
    });
  },

  showModal(title, contentHtml, onConfirm, confirmText) {
    const container = document.getElementById('modal-container');

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close">&times;</button>
        </div>
        <div class="modal-body">${contentHtml}</div>
        <div class="modal-footer">
          <button class="btn btn-secondary cancel-btn">${I18n.t('cancel')}</button>
          <button class="btn btn-primary confirm-btn">${confirmText || I18n.t('confirm')}</button>
        </div>
      </div>
    `;
    container.appendChild(overlay);

    const close = () => overlay.remove();

    overlay.querySelector('.modal-close').addEventListener('click', close);
    overlay.querySelector('.cancel-btn').addEventListener('click', close);
    overlay.querySelector('.confirm-btn').addEventListener('click', () => {
      if (onConfirm) {
        const result = onConfirm(overlay);
        if (result !== false) close();
      } else {
        close();
      }
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    return overlay;
  },

  showContextMenu(items, x, y) {
    this.hideContextMenu();
    const container = document.getElementById('context-menu-container');
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    items.forEach((item, idx) => {
      if (item === '-') {
        const divider = document.createElement('div');
        divider.className = 'context-menu-divider';
        menu.appendChild(divider);
        return;
      }
      const menuItem = document.createElement('div');
      menuItem.className = 'context-menu-item' + (item.danger ? ' danger' : '');
      menuItem.innerHTML = `<span>${item.label}</span>`;
      menuItem.addEventListener('click', () => {
        if (item.onClick) item.onClick();
        this.hideContextMenu();
      });
      menu.appendChild(menuItem);
    });

    container.appendChild(menu);

    // Adjust position if off-screen
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
      menu.style.left = (x - rect.width) + 'px';
    }
    if (rect.bottom > window.innerHeight) {
      menu.style.top = (y - rect.height) + 'px';
    }
  },

  hideContextMenu() {
    const container = document.getElementById('context-menu-container');
    container.innerHTML = '';
  },

  formatStudyTime(totalSeconds) {
    if (!totalSeconds || totalSeconds <= 0) return I18n.t('fmt0Minutes');
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.round((totalSeconds % 3600) / 60);
    if (hours > 0 && minutes > 0) return I18n.t('fmtHoursMinutes', {h: hours, m: minutes});
    if (hours > 0) return I18n.t('fmtHoursOnly', {h: hours});
    return I18n.t('fmtMinutesOnly', {m: Math.max(1, minutes)});
  },

  // Get unique array
  unique(arr) {
    return [...new Set(arr)];
  }
};

// Global click to hide context menu
document.addEventListener('click', () => {
  Utils.hideContextMenu();
});

// ---- Dynamic Mode Helpers ----
Utils.isDynamicMode = () => document.body.classList.contains('dynamic-mode');

Utils.getDailyGreeting = () => {
  const h = new Date().getHours();
  if (h < 6) return '🌙 夜深了，注意休息哦';
  if (h < 9) return '🌅 早安！新的一天，从学习开始';
  if (h < 12) return '☀️ 上午好！今天也要加油鸭！';
  if (h < 14) return '🌤 下午好！别忘了复习哦~';
  if (h < 18) return '🌻 下午好！坚持就是胜利';
  if (h < 22) return '🌆 晚上好！静心学习时间到';
  return '🌙 夜深了，注意休息哦';
};

Utils.getEncourageMsg = (type) => {
  const corrects = ['✓ 漂亮！', '✓ 记牢啦！', '✓ 太棒了！', '✓ 完美！', '✓ 答对啦！', '✓ 厉害！'];
  const wrongs = ['再试一次，会记住的～', '差一点点，加油！', '没关系，再来！'];
  const startStudys = ['今天也要加油鸭！', '学习使我快乐 📚', '每天进步一点点 ✨', '冲鸭！💪', '专注时刻到 🎯'];
  if (type === 'correct') return corrects[Math.floor(Math.random() * corrects.length)];
  if (type === 'wrong') return wrongs[Math.floor(Math.random() * wrongs.length)];
  if (type === 'startStudy') return startStudys[Math.floor(Math.random() * startStudys.length)];
  return '';
};

Utils.showConfetti = () => {
  const emojis = ['🎉', '✨', '🌟', '💫', '🎊', '⭐'];
  for (let i = 0; i < 6; i++) {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = 'confetti-particle';
      el.textContent = emojis[i];
      el.style.left = (20 + Math.random() * 60) + '%';
      el.style.bottom = '20px';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1500);
    }, i * 100);
  }
};

Utils.getSubmitEncouragement = (pct) => {
  if (pct >= 100) return '🎉 完美！全部挖空已攻破 🎉';
  if (pct >= 80) return '👍 很棒！再复习一下薄弱点就完美啦';
  return '🌱 进步空间很大，明天再战！';
};

// ---- Sound Effects (Web Audio API) ----
Utils._audioCtx = null;
Utils._getAudioCtx = () => {
  if (!Utils._audioCtx) { try { Utils._audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} }
  return Utils._audioCtx;
};

// Apple-style "Note" sound: crisp two-tone rising chime (F5→A5)
Utils.playCorrectSound = () => {
  if (!Utils.isDynamicMode() || localStorage.getItem('dynamicSound') === '0') return;
  try {
    const ctx = Utils._getAudioCtx(); if (!ctx) return;
    const now = ctx.currentTime;
    [698.46, 880.00].forEach((freq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.22, now + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      o.start(now + i * 0.07); o.stop(now + i * 0.07 + 0.25);
    });
  } catch(e){}
};

// Apple-style "Basso" sound: low gentle thud
Utils.playWrongSound = () => {
  if (!Utils.isDynamicMode() || localStorage.getItem('dynamicSound') === '0') return;
  try {
    const ctx = Utils._getAudioCtx(); if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.type = 'sine';
    o.frequency.setValueAtTime(200, now);
    o.frequency.linearRampToValueAtTime(140, now + 0.15);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.start(now); o.stop(now + 0.2);
  } catch(e){}
};

// Apple-style "Glass" sound: bright ascending 4-note chime
Utils.playCompleteSound = () => {
  if (!Utils.isDynamicMode() || localStorage.getItem('dynamicSound') === '0') return;
  try {
    const ctx = Utils._getAudioCtx(); if (!ctx) return;
    const now = ctx.currentTime;
    // C5 E5 G5 C6 — clear bell-like chord
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, now + i * 0.1);
      g.gain.setValueAtTime(0, now + i * 0.1);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.1 + 0.015);
      g.gain.setValueAtTime(0.18, now + i * 0.1 + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.45);
      o.start(now + i * 0.1); o.stop(now + i * 0.1 + 0.45);
    });
  } catch(e){}
};

// ---- Dynamic Mode Confetti & Streak ----
Utils._correctStreak = 0;
Utils.onCorrectAnswer = () => {
  if (!Utils.isDynamicMode()) return;
  Utils._correctStreak++;
  Utils.playCorrectSound();
  if (Utils._correctStreak >= 3) {
    Utils.showConfetti();
    setTimeout(() => Utils.showToast('太棒了！连续正确 ' + Utils._correctStreak + ' 次 🌟', ''), 200);
  }
};
Utils.onWrongAnswer = () => {
  if (!Utils.isDynamicMode()) return;
  Utils._correctStreak = 0;
  Utils.playWrongSound();
};
Utils.resetStreak = () => { Utils._correctStreak = 0; };

// Auto-activate audio context on first user interaction (to comply with autoplay policy)
let _audioActivated = false;
document.addEventListener('click', () => {
  if (!_audioActivated) { Utils._getAudioCtx(); _audioActivated = true; }
}, { once: true });
