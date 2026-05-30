/**
 * 全屏背诵模式
 */
const FullscreenStudy = {
  _cardId: null,
  _title: '',
  _content: '',
  _blanks: [],
  _settings: null,
  _username: '',
  _showAll: false,
  _sessionRevealed: new Set(),
  _currentIdx: -1,

  async init() {
    window.electronAPI.onStudyCardData((data) => {
      this._cardId = data.cardId;
      this._title = data.title;
      this._content = data.content;
      this._blanks = data.blanks || [];
      this._settings = data.settings || {};
      this._username = data.username || '';
      this._showAll = false;
      this._sessionRevealed = new Set();
      this._currentIdx = this._blanks.length > 0 ? 0 : -1;

      document.getElementById('title-text').textContent = this._title || '背诵模式';
      this.render();
      this.bindEvents();
    });
  },

  render() {
    const container = document.getElementById('study-text');
    const blanks = this._blanks;
    const content = this._content;
    const s = this._settings;

    // Sort blanks by start
    const sorted = [...blanks].sort((a, b) => a.start - b.start);

    let html = '';
    let lastEnd = 0;
    for (const blank of sorted) {
      const origIdx = blanks.indexOf(blank);
      if (blank.start > lastEnd) {
        html += this.escape(content.substring(lastEnd, blank.start));
      }
      const isRevealed = this._showAll || this._sessionRevealed.has(origIdx);
      const answer = content.substring(blank.start, blank.end);
      if (isRevealed) {
        html += `<span class="blank-revealed" data-idx="${origIdx}">${this.escape(answer)}</span>`;
      } else {
        const cls = origIdx === this._currentIdx ? 'blank-placeholder current' : 'blank-placeholder';
        html += `<span class="${cls}" data-idx="${origIdx}">______</span>`;
      }
      lastEnd = blank.end;
    }
    if (lastEnd < content.length) {
      html += this.escape(content.substring(lastEnd));
    }

    container.style.fontSize = (s.studyFontSize || 16) + 'px';
    container.style.color = '#e0e0e0'; // keep contrast on dark bg
    container.style.fontFamily = (s.studyFontFamily || '微软雅黑') + ",'Microsoft YaHei',sans-serif";
    container.style.lineHeight = (s.studyLineHeight || 1.8);
    container.innerHTML = html || '<span style="color:#666;">（空内容）</span>';

    // Progress
    document.getElementById('progress-text').textContent =
      blanks.length > 0 ? `${this._currentIdx + 1} / ${blanks.length}` : '-/-';

    // Update toggle button text
    const toggleBtn = document.getElementById('btn-toggle-all');
    if (toggleBtn) toggleBtn.textContent = this._showAll ? '📄 隐藏答案' : '📄 全部显示';
  },

  escape(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  normalizeAnswer(text) {
    return text.replace(/^[\s　]+|[\s　]+$/g, '').replace(/\s+/g, '').replace(/[，。！？、；：""''（）《》【】\.,!\?;:'"()\[\]{}<>]/g, '').toLowerCase();
  },

  bindEvents() {
    // Exit buttons
    document.getElementById('btn-exit')?.addEventListener('click', () => window.electronAPI.closeStudy());
    document.getElementById('btn-exit2')?.addEventListener('click', () => window.electronAPI.closeStudy());

    // Navigation
    document.getElementById('btn-prev')?.addEventListener('click', () => this.navigate(-1));
    document.getElementById('btn-next')?.addEventListener('click', () => this.navigate(1));
    document.getElementById('btn-reveal')?.addEventListener('click', () => this.revealCurrent());
    document.getElementById('btn-toggle-all')?.addEventListener('click', () => {
      this._showAll = !this._showAll;
      this._sessionRevealed = new Set();
      this.render();
    });

    // Click on blank -> answer modal
    document.getElementById('study-text')?.addEventListener('click', (e) => {
      const ph = e.target.closest('.blank-placeholder');
      if (!ph) return;
      const idx = parseInt(ph.dataset.idx);
      if (isNaN(idx)) return;
      this.showAnswerModal(idx);
    });

    // Long press -> reveal
    let lpTimer = null;
    document.getElementById('study-text')?.addEventListener('mousedown', (e) => {
      const ph = e.target.closest('.blank-placeholder');
      if (!ph) return;
      const idx = parseInt(ph.dataset.idx);
      if (isNaN(idx)) return;
      lpTimer = setTimeout(() => {
        this._sessionRevealed.add(idx);
        this._currentIdx = idx;
        this.render();
      }, 500);
    });
    document.addEventListener('mouseup', () => clearTimeout(lpTimer));

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        window.electronAPI.closeStudy();
      } else if (e.key === 'ArrowLeft') {
        this.navigate(-1);
      } else if (e.key === 'ArrowRight') {
        this.navigate(1);
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        this.revealCurrent();
      }
    });

    // Answer modal
    document.getElementById('answer-cancel')?.addEventListener('click', () => {
      document.getElementById('answer-modal').style.display = 'none';
    });
    document.getElementById('answer-submit')?.addEventListener('click', () => this.submitAnswer());
    document.getElementById('answer-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.submitAnswer();
    });
  },

  navigate(dir) {
    if (this._blanks.length === 0) return;
    const newIdx = this._currentIdx + dir;
    if (newIdx < 0 || newIdx >= this._blanks.length) return;
    this._currentIdx = newIdx;
    this._sessionRevealed.add(newIdx);
    this._showAll = false;
    this.render();
    this.scrollToBlank(newIdx);
  },

  revealCurrent() {
    if (this._blanks.length === 0) return;
    if (this._currentIdx < 0) this._currentIdx = 0;
    this._sessionRevealed.add(this._currentIdx);
    this.render();
    this.scrollToBlank(this._currentIdx);
  },

  scrollToBlank(idx) {
    setTimeout(() => {
      const el = document.querySelector(`[data-idx="${idx}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('blink');
        setTimeout(() => el.classList.remove('blink'), 600);
      }
    }, 150);
  },

  _answeringIdx: -1,

  showAnswerModal(idx) {
    this._answeringIdx = idx;
    const blank = this._blanks[idx];
    if (!blank) return;
    // Show context
    const ctx = this._content.substring(Math.max(0, blank.start - 10), blank.start) +
      '______' +
      this._content.substring(blank.end, Math.min(this._content.length, blank.end + 10));
    document.getElementById('answer-context').textContent = '...' + ctx + '...';
    document.getElementById('answer-input').value = '';
    document.getElementById('answer-modal').style.display = 'flex';
    setTimeout(() => document.getElementById('answer-input').focus(), 100);
  },

  async submitAnswer() {
    const idx = this._answeringIdx;
    const blank = this._blanks[idx];
    if (!blank) return;

    const input = document.getElementById('answer-input');
    const userAnswer = input.value.trim();
    if (!userAnswer) return;

    const expected = this._content.substring(blank.start, blank.end);
    const isCorrect = this.normalizeAnswer(userAnswer) === this.normalizeAnswer(expected);

    // Submit to main process
    await window.electronAPI.submitAnswer({
      cardId: this._cardId,
      blankIndex: idx,
      isCorrect,
      username: this._username
    });

    document.getElementById('answer-modal').style.display = 'none';

    // Show flash result
    this._sessionRevealed.add(idx);
    this._currentIdx = idx;
    this.render();
    this.scrollToBlank(idx);
  }
};

document.addEventListener('DOMContentLoaded', () => FullscreenStudy.init());
