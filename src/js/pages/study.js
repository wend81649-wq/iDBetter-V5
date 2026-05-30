/**
 * 学习模式 (主窗口内嵌版)
 *   _mode = 'recite'  → 背诵 (单击直接显示答案，无需输入)
 *   _mode = 'dictation' → 默写 (需打字输入答案)
 */
const StudyPage = {
  _cardId: null,
  _mode: 'dictation', // 'recite' | 'dictation'
  _showAll: false,
  _sessionRevealed: new Set(),
  _currentBlankIndex: -1, // sorted position
  _weakHighlight: false,
  _weakHighlightIndex: -1,
  _navMode: 'auto', // 'single' | 'auto' — dictation navigation mode
  _sessionStartTime: null,
  _sessionAnswerCount: 0,
  _sessionCorrectCount: 0,

  _getSortedBlanks() {
    const card = Store.getCard(this._cardId);
    return card ? [...(card.blanks || [])].sort((a, b) => a.start - b.start) : [];
  },

  _unsortedToSorted(unsortedIdx) {
    const blanks = Store.getCard(this._cardId)?.blanks || [];
    const sorted = this._getSortedBlanks();
    const target = blanks[unsortedIdx];
    if (!target) return -1;
    return sorted.findIndex(b => b.start === target.start && b.end === target.end);
  },

  _toCircledNum(n) {
    const circled = ['①','②','③','④','⑤','⑥','⑦','⑧','⑨','⑩',
                     '⑪','⑫','⑬','⑭','⑮','⑯','⑰','⑱','⑲','⑳'];
    return n <= 20 ? circled[n - 1] : '(' + n + ')';
  },

  _saveLegacyProgress() {
    if (!this._cardId) return;
    const state = {
      cardId: this._cardId,
      mode: this._mode,
      currentBlankIndex: this._currentBlankIndex,
      revealedBlanks: [...this._sessionRevealed]
    };
    try {
      const key = 'study_progress_' + Store.username;
      const data = Store.data;
      data[key] = state;
      Store.saveData();
    } catch(e) { /* silent */ }
  },

  _saveLastStudiedBlankIndex() {
    if (!this._cardId || this._currentBlankIndex < 0) return;
    try {
      Store.saveStudyProgress(this._cardId, this._currentBlankIndex);
    } catch(e) { /* silent */ }
  },

  _loadLegacyProgress() {
    try {
      const key = 'study_progress_' + Store.username;
      return Store.data[key] || null;
    } catch(e) { return null; }
  },

  _clearLegacyProgress() {
    try {
      const key = 'study_progress_' + Store.username;
      delete Store.data[key];
      Store.saveData();
    } catch(e) { /* silent */ }
  },

  openCard(cardId, highlightIndex = -1, mode = 'dictation', weakHighlight = false) {
    const archive = Store.loadArchive(cardId);
    const saved = this._loadLegacyProgress();
    const resume = !!(archive || (saved && saved.cardId === cardId));
    this.openCardWithMode(cardId, mode, resume, highlightIndex, weakHighlight);
  },

  openCardWithMode(cardId, mode, resume, highlightIndex = -1, weakHighlight = false) {
    const card = Store.getCard(cardId);
    if (!card) { Utils.showToast(I18n.t('cardNotFound'), 'error'); return; }

    // Record previous session stats before starting a new one
    this._recordSessionStats();

    // Start new session timer
    this._sessionStartTime = Date.now();
    this._sessionAnswerCount = 0;
    this._sessionCorrectCount = 0;

    Store.updateCard(cardId, { lastAccessTime: new Date().toISOString() });
    Store.setLastStudyCardId(cardId);

    this._cardId = cardId;
    this._mode = mode;
    this._showAll = false;
    this._weakHighlight = weakHighlight;
    this._weakHighlightIndex = weakHighlight ? this._unsortedToSorted(highlightIndex) : -1;
    this._navMode = 'auto';

    if (resume) {
      // Load from per-card archive first, fall back to legacy progress
      const archive = Store.loadArchive(cardId);
      if (archive) {
        this._sessionRevealed = new Set(archive.revealedBlanks || []);
        this._currentBlankIndex = archive.currentBlankIndex >= 0 ? archive.currentBlankIndex : -1;
        this._navMode = archive.navMode || 'auto';
      } else {
        const saved = this._loadLegacyProgress();
        if (saved && saved.cardId === cardId) {
          this._sessionRevealed = new Set(saved.revealedBlanks || []);
          this._currentBlankIndex = saved.currentBlankIndex >= 0 ? saved.currentBlankIndex : -1;
        } else {
          this._sessionRevealed = new Set();
          this._currentBlankIndex = -1;
        }
      }
      // Clear legacy progress after loading to prevent stale data on next fresh start
      this._clearLegacyProgress();
    } else {
      // Fresh start — clear any existing archive and legacy progress
      Store.clearArchive(cardId);
      this._clearLegacyProgress();
      this._sessionRevealed = new Set();
      this._currentBlankIndex = highlightIndex >= 0 ? this._unsortedToSorted(highlightIndex) : -1;
    }
    this.render();

    if (this._currentBlankIndex >= 0) {
      setTimeout(() => this.scrollToBlank(this._currentBlankIndex), 400);
    }
  },

  async _saveArchive() {
    if (!this._cardId) return;
    await Store.saveArchive(this._cardId, {
      cardId: this._cardId,
      mode: this._mode,
      currentBlankIndex: this._currentBlankIndex,
      revealedBlanks: [...this._sessionRevealed],
      navMode: this._navMode
    });
  },

  render() {
    const card = Store.getCard(this._cardId);
    if (!card) return;

    const content = card.content;
    const sortedBlanks = this._getSortedBlanks();
    const settings = Store.settings;
    const es = (typeof EditorPage !== 'undefined' && EditorPage._editSettings) ? EditorPage._editSettings : settings;

    let html = '';
    let lastEnd = 0;
    for (let i = 0; i < sortedBlanks.length; i++) {
      const blank = sortedBlanks[i];
      if (blank.start > lastEnd) {
        html += Utils.escapeHtml(content.substring(lastEnd, blank.start));
      }
      const isRevealed = this._showAll || this._sessionRevealed.has(i);
      const answerText = content.substring(blank.start, blank.end);
      const seqLabel = this._toCircledNum(i + 1);
      const isActive = i === this._currentBlankIndex;
      const isWeak = this._weakHighlight && i === this._weakHighlightIndex;

      let wrapperClass = 'blank-wrapper';
      if (isActive) wrapperClass += ' active';
      if (isWeak) wrapperClass += ' weak-highlight';

      if (isRevealed) {
        html += `<span class="${wrapperClass}" data-blank-idx="${i}">
          <span class="blank-index">${seqLabel}</span>
          <span class="blank-content blank-revealed">${Utils.escapeHtml(answerText)}</span>
        </span>`;
      } else {
        html += `<span class="${wrapperClass} blank-placeholder" data-blank-idx="${i}">
          <span class="blank-index">${seqLabel}</span>
          <span class="blank-content">______</span>
        </span>`;
      }
      lastEnd = blank.end;
    }
    if (lastEnd < content.length) {
      html += Utils.escapeHtml(content.substring(lastEnd));
    }

    const styleStr = `font-size:${es.studyFontSize}px;color:${es.studyFontColor};font-family:${es.studyFontFamily},'Microsoft YaHei',sans-serif;line-height:${es.studyLineHeight};`;
    const modeLabel = this._mode === 'recite' ? I18n.t('reciteMode') : I18n.t('dictationMode');

    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = `
      <div class="content-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <button class="btn btn-icon" onclick="StudyPage.exitToLibrary()">←</button>
          <h2 style="font-size:16px;">${modeLabel} - ${Utils.escapeHtml(card.title || I18n.t('noTitle'))}</h2>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" id="btn-fullscreen-study">📺 ${I18n.t('fullscreen')}${modeLabel}</button>
          <button class="btn btn-accent btn-sm" id="btn-listen-mode" style="background:#FFC107;color:#333;border:none;font-weight:600;">🎧 ${I18n.t('listenMode')}</button>
          <button class="btn btn-secondary btn-sm" id="btn-toggle-all">${this._showAll ? I18n.t('hideAnswer') : I18n.t('showAnswer')}</button>
          <button class="btn btn-secondary btn-sm" id="btn-reset">${I18n.t('restart')}</button>
        </div>
      </div>
      <div class="content-body" style="display:flex;flex-direction:column;height:calc(100% - 64px);">
        <div style="flex:1;overflow-y:auto;padding-bottom:16px;" id="study-scroll-container">
          <div style="max-width:800px;margin:0 auto;">
            <div id="study-text-container" style="white-space:pre-wrap;word-break:break-word;padding:24px;${styleStr}">${html || '<span style="color:var(--text-hint);">' + I18n.t('emptyContent') + '</span>'}</div>
          </div>
        </div>
        <div style="flex-shrink:0;border-top:1px solid var(--border-light);padding:10px 16px;background:var(--bg-main);display:flex;align-items:center;justify-content:center;gap:12px;">
          <button class="btn btn-secondary btn-sm" id="btn-prev-blank" ${sortedBlanks.length === 0 || this._currentBlankIndex <= 0 ? 'disabled' : ''}>◀ ${I18n.t('prevBlank')}</button>
          <span style="font-size:13px;color:var(--text-secondary);" id="blank-progress">${sortedBlanks.length > 0 ? (this._currentBlankIndex >= 0 ? `${this._currentBlankIndex + 1} / ${sortedBlanks.length}` : `${I18n.t('totalBlanksInfo')} ${sortedBlanks.length} ${I18n.t('unitBlanks')}`) : I18n.t('noBlanks')}</span>
          <input type="number" id="blank-jump-input" min="1" max="${sortedBlanks.length}" placeholder="#"
                 style="width:44px;font-size:12px;text-align:center;padding:3px 4px;"
                 class="input input-number" title="${I18n.t('jumpInputHint')}">
          <button class="btn btn-secondary btn-sm" id="btn-next-blank" ${sortedBlanks.length === 0 || this._currentBlankIndex >= sortedBlanks.length - 1 ? 'disabled' : ''}>${I18n.t('nextBlank')} ▶</button>
          <button class="btn btn-primary btn-sm" id="btn-reveal-current">🔍 ${I18n.t('toggleAnswer')}</button>
          ${this._mode === 'dictation' ? `<button class="btn btn-sm" id="btn-toggle-navmode" style="background:var(--bg-hover);color:var(--text-secondary);border:1px solid var(--border);" title="${this._navMode === 'single' ? I18n.t('singleModeDesc') : I18n.t('autoModeDesc')}">${this._navMode === 'single' ? '↺ ' + I18n.t('navModeSingle') : '⏩ ' + I18n.t('navModeAuto')}</button>` : ''}
          <button class="btn btn-sm" id="btn-submit-session" style="background:#07C160;color:white;border:none;">✅ ${I18n.t('completeSubmit')}</button>
        </div>
      </div>
    `;

    this.initEvents(card);
    this._saveArchive();
  },

  initEvents(card) {
    const container = document.getElementById('study-text-container');
    if (!container) return;

    const sortedBlanks = this._getSortedBlanks();

    const updateProgress = () => {
      const progressEl = document.getElementById('blank-progress');
      if (progressEl && sortedBlanks.length > 0) {
        progressEl.textContent = this._currentBlankIndex >= 0
          ? `${this._currentBlankIndex + 1} / ${sortedBlanks.length}`
          : `${I18n.t('totalBlanksInfo')} ${sortedBlanks.length} ${I18n.t('unitBlanks')}`;
      }
    };

    // Click on blank-wrapper
    container.addEventListener('click', (e) => {
      const wrapper = e.target.closest('.blank-wrapper');
      if (!wrapper) return;
      const sortedIdx = parseInt(wrapper.dataset.blankIdx);
      if (isNaN(sortedIdx)) return;
      if (wrapper.querySelector('input')) return;

      this._currentBlankIndex = sortedIdx;
      this._saveLastStudiedBlankIndex();

      if (this._mode === 'recite') {
        // Toggle: click to reveal, click again to hide — DOM-only, no re-render
        if (this._sessionRevealed.has(sortedIdx)) {
          this._sessionRevealed.delete(sortedIdx);
          this._revertBlankToPlaceholder(sortedIdx);
        } else {
          this._sessionRevealed.add(sortedIdx);
          this._revealBlankInline(sortedIdx);
        }
      } else {
        // Dictation mode: show inline text input
        updateProgress();
        const contentEl = wrapper.querySelector('.blank-content');
        if (contentEl) {
          this.showInlineInput(container, card, sortedIdx, contentEl);
        }
      }
      this._saveArchive();
    });

    // Long press (500ms) -> always reveal answer in both modes
    let longPressTimer = null;
    const revealBlank = (sortedIdx) => {
      const scrollContainer = document.getElementById('study-scroll-container');
      const savedScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
      this._sessionRevealed.add(sortedIdx);
      this._currentBlankIndex = sortedIdx;
      this.render();
      if (savedScrollTop > 0) {
        requestAnimationFrame(() => {
          const newScrollContainer = document.getElementById('study-scroll-container');
          if (newScrollContainer) newScrollContainer.scrollTop = savedScrollTop;
        });
      }
    };
    container.addEventListener('mousedown', (e) => {
      const wrapper = e.target.closest('.blank-wrapper');
      if (!wrapper) return;
      const sortedIdx = parseInt(wrapper.dataset.blankIdx);
      if (isNaN(sortedIdx)) return;
      longPressTimer = setTimeout(() => revealBlank(sortedIdx), 500);
    });
    container.addEventListener('mouseup', () => clearTimeout(longPressTimer));
    container.addEventListener('mouseleave', () => clearTimeout(longPressTimer));
    container.addEventListener('touchstart', (e) => {
      const wrapper = e.target.closest('.blank-wrapper');
      if (!wrapper) return;
      const sortedIdx = parseInt(wrapper.dataset.blankIdx);
      if (isNaN(sortedIdx)) return;
      longPressTimer = setTimeout(() => revealBlank(sortedIdx), 500);
    }, { passive: true });
    container.addEventListener('touchend', () => clearTimeout(longPressTimer));
    container.addEventListener('touchmove', () => clearTimeout(longPressTimer));

    // Toggle show/hide all answers
    document.getElementById('btn-toggle-all')?.addEventListener('click', () => {
      const scrollContainer = document.getElementById('study-scroll-container');
      const savedScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
      this._showAll = !this._showAll;
      this._sessionRevealed = new Set();
      this.render();
      if (savedScrollTop > 0) {
        requestAnimationFrame(() => {
          const newScrollContainer = document.getElementById('study-scroll-container');
          if (newScrollContainer) newScrollContainer.scrollTop = savedScrollTop;
        });
      }
    });

    // Reset study session
    document.getElementById('btn-reset')?.addEventListener('click', () => {
      const scrollContainer = document.getElementById('study-scroll-container');
      const savedScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
      this._showAll = false;
      this._sessionRevealed = new Set();
      this._currentBlankIndex = -1;
      this._clearLegacyProgress();
      this.render();
      if (savedScrollTop > 0) {
        requestAnimationFrame(() => {
          const newScrollContainer = document.getElementById('study-scroll-container');
          if (newScrollContainer) newScrollContainer.scrollTop = savedScrollTop;
        });
      }
    });

    // Fullscreen maximize
    document.getElementById('btn-fullscreen-study')?.addEventListener('click', () => {
      this.enterStudyMaximize(card);
    });

    // Listen mode - open embedded overlay
    document.getElementById('btn-listen-mode')?.addEventListener('click', () => {
      ListenMode.open({ cardId: card.id, title: card.title, content: card.content });
    });

    // Nav mode toggle (dictation only: single vs auto advance)
    document.getElementById('btn-toggle-navmode')?.addEventListener('click', () => {
      this._navMode = this._navMode === 'single' ? 'auto' : 'single';
      const btn = document.getElementById('btn-toggle-navmode');
      if (btn) {
        btn.textContent = this._navMode === 'single' ? '↺ ' + I18n.t('navModeSingle') : '⏩ ' + I18n.t('navModeAuto');
        btn.title = this._navMode === 'single' ? I18n.t('singleModeDesc') : I18n.t('autoModeDesc');
      }
      Utils.showToast(this._navMode === 'single' ? I18n.t('switchedSingle') : I18n.t('switchedAuto'), 'success');
      this._saveArchive();
    });

    // Submit session button
    document.getElementById('btn-submit-session')?.addEventListener('click', () => {
      this.submitSession();
    });

    // Blank jump input
    document.getElementById('blank-jump-input')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = parseInt(e.target.value);
        if (isNaN(val) || val < 1 || val > sortedBlanks.length) {
          Utils.showToast(I18n.t('jumpInputError', {min: 1, max: sortedBlanks.length}), 'error');
          return;
        }
        const newIdx = val - 1;
        if (this._mode === 'recite') {
          this._sessionRevealed.add(newIdx);
        }
        this.updateActiveBlank(newIdx);
        e.target.value = '';
        e.target.blur();
      }
    });

    // Prev/Next navigation
    document.getElementById('btn-prev-blank')?.addEventListener('click', () => {
      if (this._currentBlankIndex <= 0) return;
      const newIdx = this._currentBlankIndex - 1;
      if (this._mode === 'recite') {
        this._sessionRevealed.add(newIdx);
      }
      this.updateActiveBlank(newIdx);
    });
    document.getElementById('btn-next-blank')?.addEventListener('click', () => {
      if (this._currentBlankIndex >= sortedBlanks.length - 1) return;
      const newIdx = this._currentBlankIndex + 1;
      if (this._mode === 'recite') {
        this._sessionRevealed.add(newIdx);
      }
      this.updateActiveBlank(newIdx);
    });

    // Toggle answer visibility for current blank (local DOM update)
    document.getElementById('btn-reveal-current')?.addEventListener('click', () => {
      if (sortedBlanks.length === 0) return;
      let targetIdx = this._currentBlankIndex;
      if (targetIdx < 0 || targetIdx >= sortedBlanks.length) {
        targetIdx = 0;
        this._currentBlankIndex = 0;
      }
      if (this._sessionRevealed.has(targetIdx)) {
        this._sessionRevealed.delete(targetIdx);
        this._revertBlankToPlaceholder(targetIdx);
      } else {
        this._sessionRevealed.add(targetIdx);
        this._revealBlankInline(targetIdx);
      }
      this._saveArchive();
    });
  },

  _revertBlankToPlaceholder(sortedIdx) {
    const wrapper = document.querySelector(`.blank-wrapper[data-blank-idx="${sortedIdx}"]`);
    if (!wrapper) return;
    if (wrapper.querySelector('input')) return;
    const contentEl = wrapper.querySelector('.blank-content');
    if (!contentEl) return;
    if (wrapper.classList.contains('blank-placeholder')) return;
    contentEl.textContent = '______';
    contentEl.className = 'blank-content';
    contentEl.style.cssText = '';
    wrapper.classList.add('blank-placeholder');
    wrapper.classList.remove('active');
  },

  _revealBlankInline(sortedIdx) {
    const wrapper = document.querySelector(`.blank-wrapper[data-blank-idx="${sortedIdx}"]`);
    if (!wrapper) return;
    if (wrapper.querySelector('input')) return;
    if (!wrapper.classList.contains('blank-placeholder')) return;
    const card = Store.getCard(this._cardId);
    if (!card) return;
    const sortedBlanks = this._getSortedBlanks();
    const blank = sortedBlanks[sortedIdx];
    if (!blank) return;
    const contentEl = wrapper.querySelector('.blank-content');
    if (!contentEl) return;
    const answerText = card.content.substring(blank.start, blank.end);
    contentEl.textContent = answerText;
    contentEl.classList.add('blank-revealed');
    contentEl.style.cssText = '';
    wrapper.classList.remove('blank-placeholder');
  },

  _recordSessionStats() {
    if (this._sessionStartTime && this._sessionAnswerCount > 0) {
      const elapsed = Math.round((Date.now() - this._sessionStartTime) / 1000);
      if (elapsed > 0) {
        Store.recordDailyStat(elapsed, this._sessionAnswerCount, this._sessionCorrectCount);
      }
      this._sessionStartTime = null;
      this._sessionAnswerCount = 0;
      this._sessionCorrectCount = 0;
    }
  },

  getCurrentUnrevealedCount() {
    // Count blanks currently showing placeholder ______ in the DOM
    const placeholders = document.querySelectorAll('.blank-wrapper.blank-placeholder');
    return placeholders.length;
  },

  async submitSession(onExit) {
    const uncompleted = this.getCurrentUnrevealedCount();
    const doExit = async () => {
      this._recordSessionStats();
      await this._saveArchive();
      App.navigateTo('library');
    };

    if (uncompleted > 0) {
      const sortedBlanks = this._getSortedBlanks();
      const totalBlanks = sortedBlanks.length;
      Utils.showModal(I18n.t('submitConfirm'), `
        <div class="flex flex-col gap-md">
          <p style="font-size:14px;color:var(--text-primary);">${I18n.t('unrevealedCount')} <b style="color:#FA5151;">${uncompleted}</b> ${I18n.t('blanksUnrevealed')}（${I18n.t('totalBlanksInfo')} ${totalBlanks} ${I18n.t('unitBlanks')}），${I18n.t('confirmSubmitMsg')}</p>
          <p style="font-size:12px;color:var(--text-hint);">${I18n.t('submitWillSave')}</p>
        </div>
      `, () => { doExit(); }, I18n.t('confirmSubmit'));
    } else {
      doExit();
    }
  },

  async exitToLibrary() {
    const uncompleted = this.getCurrentUnrevealedCount();
    if (uncompleted > 0) {
      this.submitSession();
    } else {
      this._recordSessionStats();
      await this._saveArchive();
      App.navigateTo('library');
    }
  },

  updateActiveBlank(newIdx) {
    const sortedBlanks = this._getSortedBlanks();
    if (sortedBlanks.length === 0) return;
    const targetIdx = Math.max(0, Math.min(sortedBlanks.length - 1, newIdx));

    const card = Store.getCard(this._cardId);
    if (!card) return;

    this._currentBlankIndex = targetIdx;
    this._showAll = false;

    // Update bottom counter
    const progressEl = document.getElementById('blank-progress');
    if (progressEl) {
      progressEl.textContent = `${targetIdx + 1} / ${sortedBlanks.length}`;
    }

    // Update active class
    const allWrappers = document.querySelectorAll('.blank-wrapper');
    allWrappers.forEach(w => w.classList.remove('active'));

    const newWrapper = document.querySelector(`.blank-wrapper[data-blank-idx="${targetIdx}"]`);
    if (newWrapper) {
      newWrapper.classList.add('active');
      // In recite mode, auto-reveal inline
      if (this._mode === 'recite' && this._sessionRevealed.has(targetIdx)) {
        this._revealBlankInline(targetIdx);
      }
    }

    // Update button states
    const prevBtn = document.getElementById('btn-prev-blank');
    const nextBtn = document.getElementById('btn-next-blank');
    if (prevBtn) prevBtn.disabled = targetIdx <= 0;
    if (nextBtn) nextBtn.disabled = targetIdx >= sortedBlanks.length - 1;

    // Scroll to the new blank
    this.scrollToBlank(targetIdx);

    this._saveLastStudiedBlankIndex();
    this._saveArchive();
  },

  navigateToBlank(index) {
    this.updateActiveBlank(index);
  },

  _activateInputForBlank(sortedIdx) {
    const card = Store.getCard(this._cardId);
    if (!card) return;
    if (this._sessionRevealed.has(sortedIdx)) return;
    const wrapper = document.querySelector(`.blank-wrapper[data-blank-idx="${sortedIdx}"]`);
    if (!wrapper) return;
    if (wrapper.querySelector('input')) return;
    const contentEl = wrapper.querySelector('.blank-content');
    if (!contentEl) return;
    const container = document.getElementById('study-text-container');
    if (!container) return;
    this.showInlineInput(container, card, sortedIdx, contentEl);
  },

  scrollToBlank(index, retry = 0) {
    const el = document.querySelector(`.blank-wrapper[data-blank-idx="${index}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('blink-highlight');
      setTimeout(() => el.classList.remove('blink-highlight'), 600);
    } else if (retry < 5) {
      setTimeout(() => this.scrollToBlank(index, retry + 1), 100);
    }
  },

  showInlineInput(container, card, sortedIdx, contentEl) {
    const sortedBlanks = this._getSortedBlanks();
    const blank = sortedBlanks[sortedIdx];
    if (!blank) return;

    const answerText = card.content.substring(blank.start, blank.end);
    const settings = Store.settings;
    // Keep input font at most 14px
    const inputFontSize = Math.min(settings.studyFontSize || 16, 14);

    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'study-inline-input';
    inputEl.placeholder = I18n.t('inputAnswer');
    inputEl.autocomplete = 'off';
    inputEl.style.cssText = `
      width:${Math.max(80, answerText.length * inputFontSize * 0.85)}px;
      min-width:80px;font-size:${inputFontSize}px;
      color:${settings.studyFontColor};font-family:${settings.studyFontFamily},'Microsoft YaHei',sans-serif;
      border:2px solid var(--primary);border-radius:4px;padding:2px 8px;text-align:center;
      vertical-align:baseline;display:inline-block;
    `;

    contentEl.replaceWith(inputEl);
    inputEl.focus();
    inputEl.select();

    const unsortedIdx = (card.blanks || []).findIndex(b => b.start === blank.start && b.end === blank.end);

    const handleSubmit = async () => {
      const userAnswer = inputEl.value.trim();
      if (!userAnswer) return;

      const isCorrect = Utils.compareAnswer(userAnswer, answerText);
      await window.electronAPI.submitAnswer({
        cardId: this._cardId,
        blankIndex: unsortedIdx,
        isCorrect,
        username: Store.username
      });

      // Update local Store data immediately for real-time sync
      const localCard = Store.getCard(this._cardId);
      if (localCard && localCard.blanks && localCard.blanks[unsortedIdx]) {
        const localBlank = localCard.blanks[unsortedIdx];
        if (isCorrect) {
          localBlank.correctCount = (localBlank.correctCount || 0) + 1;
          localBlank.lastCorrectDate = new Date().toISOString().split('T')[0];
        } else {
          localBlank.wrongCount = (localBlank.wrongCount || 0) + 1;
        }
        Store.saveData();
      }

      // Track session stats
      StudyPage._sessionAnswerCount++;
      if (isCorrect) StudyPage._sessionCorrectCount++;

      inputEl.removeEventListener('blur', handleSubmit);
      inputEl.removeEventListener('keydown', onKeyDown);

      // Remove blank-placeholder from wrapper since answer was submitted
      const wrapper = inputEl.closest('.blank-wrapper');
      if (wrapper) wrapper.classList.remove('blank-placeholder');

      const resultSpan = document.createElement('span');
      resultSpan.className = 'blank-content';

      if (isCorrect) {
        Utils.onCorrectAnswer();
        this._sessionRevealed.add(sortedIdx);
        resultSpan.style.cssText = 'font-weight:normal;padding:0 4px;border-radius:3px;';
        resultSpan.style.color = '#07C160';
        resultSpan.style.background = 'rgba(7,193,96,0.1)';
        resultSpan.innerHTML = `✓ ${Utils.escapeHtml(answerText)}`;
        inputEl.replaceWith(resultSpan);

        const progressEl = document.getElementById('blank-progress');
        if (progressEl && sortedBlanks.length > 0) {
          progressEl.textContent = `${sortedIdx + 1} / ${sortedBlanks.length}`;
        }

        // Auto-advance to next blank after correct submission (100ms delay)
        if (sortedIdx < sortedBlanks.length - 1) {
          setTimeout(() => {
            this.navigateToBlank(sortedIdx + 1);
            this._activateInputForBlank(sortedIdx + 1);
          }, 100);
        }
      } else {
        Utils.onWrongAnswer();
        // Wrong answer: show struck-through user answer + bold correct answer, with retry
        resultSpan.style.cssText = 'padding:2px 6px;border-radius:4px;cursor:pointer;';
        resultSpan.style.color = '#FA5151';
        resultSpan.style.background = 'rgba(250,81,81,0.1)';
        resultSpan.innerHTML = `✗ <span style="text-decoration:line-through;color:#999;">${Utils.escapeHtml(userAnswer)}</span> <strong>${Utils.escapeHtml(answerText)}</strong>`;

        resultSpan.addEventListener('click', function retryHandler(e) {
          e.stopPropagation();
          const wrapperEl = resultSpan.closest('.blank-wrapper');
          if (!wrapperEl) return;
          const contentEl = wrapperEl.querySelector('.blank-content');
          if (contentEl && contentEl === resultSpan) {
            // Place a new placeholder in the wrapper and restore blank-placeholder class
            wrapperEl.classList.add('blank-placeholder');
            const newPlaceholder = document.createElement('span');
            newPlaceholder.className = 'blank-content';
            newPlaceholder.textContent = '______';
            newPlaceholder.style.cssText = 'cursor:pointer;color:var(--primary);border-bottom:2px solid var(--primary);padding:0 8px;min-width:40px;text-align:center;display:inline-block;';
            resultSpan.replaceWith(newPlaceholder);
            StudyPage.showInlineInput(container, card, sortedIdx, newPlaceholder);
          }
        });

        inputEl.replaceWith(resultSpan);

        const progressEl = document.getElementById('blank-progress');
        if (progressEl && sortedBlanks.length > 0) {
          progressEl.textContent = `${sortedIdx + 1} / ${sortedBlanks.length}`;
        }

        // Auto-advance based on nav mode (200ms delay for wrong answer)
        if (StudyPage._navMode === 'auto') {
          const nextIdx = sortedIdx < sortedBlanks.length - 1 ? sortedIdx + 1 : 0;
          setTimeout(() => {
            this.navigateToBlank(nextIdx);
            this._activateInputForBlank(nextIdx);
          }, 200);
        }
        // In single mode, stay on current blank for retry
      }
    };

    const onKeyDown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key === 'Escape') {
        inputEl.removeEventListener('blur', handleSubmit);
        inputEl.removeEventListener('keydown', onKeyDown);
        inputEl.replaceWith(contentEl);
      }
    };

    inputEl.addEventListener('blur', handleSubmit);
    inputEl.addEventListener('keydown', onKeyDown);
  },

  async enterStudyMaximize(card) {
    await window.electronAPI.maximizeWindow();
    document.body.classList.add('study-maximized');
    document.body.style.background = '#1a1a2e';

    // Make entire content area dark
    const contentArea = document.getElementById('content-area');
    if (contentArea) contentArea.style.background = '#1a1a2e';
    const contentBody = document.querySelector('.content-body');
    if (contentBody) {
      contentBody.style.background = '#1a1a2e';
      contentBody.style.margin = '0';
      contentBody.style.padding = '0';
    }
    const scrollContainer = document.getElementById('study-scroll-container');
    if (scrollContainer) scrollContainer.style.background = '#1a1a2e';

    const container = document.getElementById('study-text-container');
    if (container) {
      container.style.background = '#1a1a2e';
      container.style.color = '#e0e0e0';
      container.style.maxWidth = '900px';
      container.style.margin = '0 auto';
      container.style.padding = '40px';
      container.style.minHeight = '80vh';
    }
    const sidebar = document.getElementById('sidebar');
    const contentHeader = document.querySelector('.content-header');
    if (sidebar) sidebar.style.display = 'none';
    if (contentHeader) contentHeader.style.display = 'none';

    // Show ESC hint (auto-hide after 5 seconds)
    if (this._escHintTimeout) { clearTimeout(this._escHintTimeout); this._escHintTimeout = null; }
    let hint = document.getElementById('study-esc-hint');
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'study-esc-hint';
      hint.className = 'study-esc-hint';
      hint.textContent = I18n.t('fullscreenEscHint');
      document.body.appendChild(hint);
    }
    hint.style.opacity = '1';
    this._escHintTimeout = setTimeout(() => {
      const h = document.getElementById('study-esc-hint');
      if (h) h.style.opacity = '0';
    }, 5000);
  },

  _onStudyMaximizeRestore() {
    document.body.style.background = '';
    document.body.classList.remove('study-maximized');

    const contentArea = document.getElementById('content-area');
    if (contentArea) contentArea.style.background = '';
    const contentBody = document.querySelector('.content-body');
    if (contentBody) {
      contentBody.style.background = '';
      contentBody.style.margin = '';
      contentBody.style.padding = '';
    }
    const scrollContainer = document.getElementById('study-scroll-container');
    if (scrollContainer) scrollContainer.style.background = '';

    const container = document.getElementById('study-text-container');
    if (container) {
      container.style.background = '';
      container.style.color = '';
      container.style.maxWidth = '';
      container.style.margin = '';
      container.style.padding = '';
      container.style.minHeight = '';
    }
    const sidebar = document.getElementById('sidebar');
    const contentHeader = document.querySelector('.content-header');
    if (sidebar) sidebar.style.display = '';
    if (contentHeader) contentHeader.style.display = '';

    // Remove ESC hint and clear timeout
    if (this._escHintTimeout) { clearTimeout(this._escHintTimeout); this._escHintTimeout = null; }
    const hint = document.getElementById('study-esc-hint');
    if (hint) hint.remove();

    this.render();
  },

  _setupStudyMaximizeListeners() {
    const escHandler = (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('study-maximized')) {
        window.electronAPI.unmaximizeWindow();
      }
    };
    document.addEventListener('keydown', escHandler);

    window.electronAPI.onWindowStateChanged((state) => {
      if (state === 'normal' && document.body.classList.contains('study-maximized')) {
        this._onStudyMaximizeRestore();
      }
    });
  }
};

window.addEventListener('DOMContentLoaded', () => {
  if (typeof StudyPage !== 'undefined') {
    StudyPage._setupStudyMaximizeListeners();
  }
});
