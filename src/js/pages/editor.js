/**
 * 编辑器页面 - 编辑挖空 + 底部样式工具栏
 */
const EditorPage = {
  _cardId: null,
  _editSettings: null, // local edit settings
  _editMode: 'blanks', // 'blanks' = read-only blanks view, 'text' = contenteditable text editing
  _manualBlankMode: false, // true = manual blank marking mode (auto-mark on selection)
  _originalBlanks: null, // snapshot for cancellation

  openCard(cardId, mode = 'edit') {
    const card = Store.getCard(cardId);
    if (!card) { Utils.showToast(I18n.t('cardNotFound'), 'error'); return; }

    Store.updateCard(cardId, { lastAccessTime: new Date().toISOString() });
    Store.setLastStudyCardId(cardId);

    this._cardId = cardId;
    this._editSettings = { ...Store.settings };
    this._manualBlankMode = false;
    this._originalBlanks = JSON.parse(JSON.stringify(card.blanks || []));

    this.renderEditMode();
  },

  renderEditMode() {
    const card = Store.getCard(this._cardId);
    if (!card) return;

    // Save scroll position from the ACTUAL scrollable element (not .content-body)
    const oldScrollEl = document.getElementById('edit-scroll-container');
    const scrollTop = oldScrollEl ? oldScrollEl.scrollTop : 0;

    const es = this._editSettings || Store.settings;
    const content = card.content;
    const blanks = card.blanks || [];
    const sortedBlanks = [...blanks].sort((a, b) => a.start - b.start);

    // Build HTML with blank highlights
    let textHtml = '';
    let lastEnd = 0;
    for (const blank of sortedBlanks) {
      if (blank.start > lastEnd) {
        textHtml += Utils.escapeHtml(content.substring(lastEnd, blank.start));
      }
      textHtml += `<span class="blank-marked" data-blank-start="${blank.start}" data-blank-end="${blank.end}">${Utils.escapeHtml(content.substring(blank.start, blank.end))}</span>`;
      lastEnd = blank.end;
    }
    if (lastEnd < content.length) {
      textHtml += Utils.escapeHtml(content.substring(lastEnd));
    }

    const fontOptions = ['微软雅黑', '宋体', '黑体', '楷体', '仿宋', 'Consolas', 'Arial']
      .map(f => `<option value="${f}" ${es.studyFontFamily === f ? 'selected' : ''}>${f}</option>`).join('');

    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = `
      <div class="content-header">
        <div style="display:flex;align-items:center;gap:12px;">
          <button class="btn btn-icon" onclick="App.navigateTo('library')" title="${I18n.t('back')}">${I18n.t('back')}</button>
          <h2 style="font-size:16px;">${I18n.t('editBlanksTitle')} - ${Utils.escapeHtml(card.title || I18n.t('noTitle'))}</h2>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" id="btn-clear-blanks"
                  ${blanks.length === 0 ? 'disabled' : ''}>${I18n.t('clearAllBlanks')}</button>
        </div>
      </div>
      <div class="content-body" style="display:flex;flex-direction:column;height:calc(100% - 64px);padding-bottom:0;">
        <!-- Main text area -->
        <div style="flex:1;overflow-y:auto;padding-bottom:16px;" id="edit-scroll-container">
          <div style="max-width:850px;margin:0 auto;">
            <div style="font-size:12px;color:var(--text-hint);margin-bottom:8px;">
              ${this._editMode === 'blanks'
                ? '💡 ' + I18n.t('blanksModeHint')
                : '📝 ' + I18n.t('textModeHint')}
            </div>
            <div id="edit-text-container" ${this._editMode === 'text' ? 'contenteditable="true"' : ''} style="line-height:${es.studyLineHeight};font-size:${es.studyFontSize}px;color:${es.studyFontColor};font-family:${es.studyFontFamily},'Microsoft YaHei',sans-serif;white-space:pre-wrap;word-break:break-word;padding:20px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--bg-card);min-height:350px;${this._editMode === 'text' ? 'outline:2px solid var(--primary);' : ''}">${textHtml || '<span style="color:var(--text-hint);">' + I18n.t('emptyContent') + '</span>'}</div>
            ${sortedBlanks.length > 0 ? `<div style="margin-top:8px;font-size:12px;color:var(--text-hint);">${I18n.t('markedBlanksCount')} <b style="color:var(--primary);">${sortedBlanks.length}</b> ${I18n.t('unitBlanksMarked')}</div>` : ''}
            ${this._manualBlankMode ? `<div style="margin-top:8px;font-size:13px;color:var(--primary);font-weight:500;background:var(--primary-light);padding:8px 12px;border-radius:var(--radius-sm);">✂️ ${I18n.t('manualBlankModeOn')}</div>` : ''}
          </div>
        </div>
        <!-- 应用/取消按钮 (所有编辑模式均显示) -->
        <div style="flex-shrink:0;display:flex;justify-content:flex-end;gap:8px;padding:8px 16px;border-top:1px solid var(--border-light);background:var(--bg-main);" id="et-action-bar">
          <button class="btn btn-secondary btn-sm" id="et-cancel-btn">${I18n.t('cancel')}</button>
          <button class="btn btn-primary btn-sm" id="et-apply-btn">${I18n.t('apply')}</button>
        </div>
        <!-- Floating toolbar (hidden by default) -->
        <div id="float-toolbar" class="hidden" style="position:fixed;background:white;border:1px solid var(--border);border-radius:var(--radius-md);box-shadow:var(--shadow-md);padding:4px;z-index:500;display:flex;gap:4px;">
          <button class="btn btn-primary btn-sm" id="float-mark-blank">${I18n.t('markBlank')}</button>
          <button class="btn btn-secondary btn-sm" id="float-unmark-blank">${I18n.t('unmarkBlank')}</button>
        </div>
        <!-- Bottom style toolbar -->
        <div style="flex-shrink:0;border-top:1px solid var(--border-light);padding:10px 16px;background:var(--bg-main);display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <button class="btn btn-sm" id="et-text-mode"
                  style="${this._editMode === 'text' ? 'background:var(--primary);color:white;' : 'background:var(--bg-card);'}">📝 ${I18n.t('textEdit')}</button>
          <button class="btn btn-sm" id="et-manual-blank"
                  style="${this._manualBlankMode ? 'background:var(--primary);color:white;' : 'background:var(--bg-card);'}">✂️ ${I18n.t('manualBlank')}</button>
          <button class="btn btn-secondary btn-sm" id="btn-smart-blank">🤖 ${I18n.t('smartBlank')}</button>
          <span style="width:1px;height:20px;background:var(--border);"></span>
          <span style="font-size:12px;color:var(--text-hint);white-space:nowrap;">${I18n.t('font')}</span>
          <input type="range" id="et-font-size" min="12" max="32" value="${es.studyFontSize}" style="width:80px;" oninput="EditorPage.onEditFontSize(this.value)">
          <input type="number" id="et-font-size-num" class="input input-number" min="12" max="32" value="${es.studyFontSize}" onchange="EditorPage.onEditFontSize(this.value)">
          <input type="color" id="et-font-color" value="${es.studyFontColor}" onchange="EditorPage.onEditFontColor(this.value)" style="width:30px;height:24px;border:none;cursor:pointer;">
          <div class="select-wrapper">
            <select id="et-font-family" onchange="EditorPage.onEditFontFamily(this.value)" style="min-width:100px;font-size:12px;padding:4px 24px 4px 8px;">
              ${fontOptions}
            </select>
          </div>
          <span style="font-size:12px;color:var(--text-hint);white-space:nowrap;margin-left:8px;">${I18n.t('paraMargin')}</span>
          <input type="range" id="et-para-margin" min="0" max="40" value="${es.studyParagraphMargin}" style="width:60px;" oninput="EditorPage.onEditParaMargin(this.value)">
          <input type="number" id="et-para-margin-num" class="input input-number" min="0" max="40" value="${es.studyParagraphMargin}" onchange="EditorPage.onEditParaMargin(this.value)">
          <span style="font-size:12px;color:var(--text-hint);white-space:nowrap;">${I18n.t('lineHeight')}</span>
          <input type="range" id="et-line-height" min="1.0" max="2.5" step="0.1" value="${es.studyLineHeight}" style="width:60px;" oninput="EditorPage.onEditLineHeight(this.value)">
          <input type="number" id="et-line-height-num" class="input input-number" min="1.0" max="2.5" step="0.1" value="${es.studyLineHeight}" onchange="EditorPage.onEditLineHeight(this.value)">
        </div>
      </div>
    `;

    this.initEditEvents(card);

    // Restore scroll position on the actual scrollable element
    if (scrollTop > 0) {
      const restoreScroll = () => {
        const newScrollEl = document.getElementById('edit-scroll-container');
        if (newScrollEl) {
          newScrollEl.scrollTop = scrollTop;
        }
      };
      requestAnimationFrame(() => {
        restoreScroll();
        setTimeout(restoreScroll, 100);
      });
    }
  },

  // ---- Bottom toolbar handlers ----
  onEditFontSize(val) {
    const v = Math.max(12, Math.min(32, parseInt(val) || 16));
    this._editSettings.studyFontSize = v;
    Store.settings.studyFontSize = v;
    Store.saveSettings();
    this.applyEditStyle();
    // Sync number inputs
    const num = document.getElementById('et-font-size-num');
    const range = document.getElementById('et-font-size');
    if (num) num.value = v;
    if (range) range.value = v;
  },

  onEditFontColor(val) {
    this._editSettings.studyFontColor = val;
    Store.settings.studyFontColor = val;
    Store.saveSettings();
    this.applyEditStyle();
  },

  onEditFontFamily(val) {
    this._editSettings.studyFontFamily = val;
    Store.settings.studyFontFamily = val;
    Store.saveSettings();
    this.applyEditStyle();
  },

  onEditParaMargin(val) {
    const v = Math.max(0, Math.min(40, parseInt(val) || 12));
    this._editSettings.studyParagraphMargin = v;
    Store.settings.studyParagraphMargin = v;
    Store.saveSettings();
    const num = document.getElementById('et-para-margin-num');
    const range = document.getElementById('et-para-margin');
    if (num) num.value = v;
    if (range) range.value = v;
  },

  onEditLineHeight(val) {
    const v = Math.max(1.0, Math.min(2.5, parseFloat(val) || 1.6));
    this._editSettings.studyLineHeight = v;
    Store.settings.studyLineHeight = v;
    Store.saveSettings();
    const num = document.getElementById('et-line-height-num');
    const range = document.getElementById('et-line-height');
    if (num) num.value = v;
    if (range) range.value = v;
  },

  applyEditStyle() {
    const es = this._editSettings || Store.settings;
    const container = document.getElementById('edit-text-container');
    if (container) {
      container.style.fontSize = es.studyFontSize + 'px';
      container.style.color = es.studyFontColor;
      container.style.fontFamily = es.studyFontFamily + ",'Microsoft YaHei',sans-serif";
      container.style.lineHeight = es.studyLineHeight;
    }
  },

  // ---- Edit events ----
  initEditEvents(card) {
    const container = document.getElementById('edit-text-container');
    if (!container) return;

    // ---- Mode buttons ----
    const textModeBtn = document.getElementById('et-text-mode');
    const manualBlankBtn = document.getElementById('et-manual-blank');
    if (textModeBtn) {
      textModeBtn.addEventListener('click', () => {
        if (this._editMode === 'text') {
          // Exit text mode → return to blanks view
          this.toggleEditMode(card);
        } else {
          // Enter text mode
          this._manualBlankMode = false;
          this._editMode = 'text';
          this.renderEditMode();
        }
      });
    }
    if (manualBlankBtn) {
      manualBlankBtn.addEventListener('click', () => {
        if (this._manualBlankMode) {
          this._manualBlankMode = false;
          this.renderEditMode();
        } else {
          this._manualBlankMode = true;
          this._editMode = 'blanks'; // manual blank uses read-only container
          this.renderEditMode();
        }
      });
    }

    // ---- Smart blank button ----
    const smartBtn = document.getElementById('btn-smart-blank');
    if (smartBtn) {
      smartBtn.addEventListener('click', () => this.showSmartBlankModal(card));
    }

    // ---- Clear blanks button ----
    const clearBtn = document.getElementById('btn-clear-blanks');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!card.blanks || card.blanks.length === 0) return;
        const scrollEl = document.getElementById('edit-scroll-container');
        const scrollTop = scrollEl ? scrollEl.scrollTop : 0;
        Utils.showModal(I18n.t('confirmClearTitle'), `<p>${I18n.t('confirmClearBlanks')}</p>`, () => {
          Store.updateCard(this._cardId, { blanks: [] }).then(() => {
            Utils.showToast(I18n.t('blanksCleared'), 'success');
            this.renderEditMode();
            if (scrollTop > 0) {
              const restoreScroll = () => {
                const newScrollEl = document.getElementById('edit-scroll-container');
                if (newScrollEl) { newScrollEl.scrollTop = scrollTop; }
              };
              requestAnimationFrame(() => {
                restoreScroll();
                setTimeout(restoreScroll, 100);
              });
            }
          });
        }, I18n.t('confirmClear'));
      });
    }

    // ---- Apply / Cancel buttons (manual blank mode) ----
    const applyBtn = document.getElementById('et-apply-btn');
    const cancelBtn = document.getElementById('et-cancel-btn');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => this.applyAndStudy(card));
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => this.cancelAndRevert(card));
    }

    // ---- Text edit mode: contenteditable auto-save ----
    if (this._editMode === 'text' && !this._manualBlankMode) {
      if (container) {
        let saveTimeout = null;
        container.addEventListener('input', () => {
          clearTimeout(saveTimeout);
          saveTimeout = setTimeout(async () => {
            const newContent = container.innerText || '';
            if (newContent && newContent !== card.content) {
              await Store.updateCard(this._cardId, { content: newContent, blanks: [] });
            }
          }, 800);
        });
      }
      return;
    }

    // ---- Manual blank mode: contextmenu-based mark/unmark ----
    if (this._manualBlankMode) {
      container.style.userSelect = 'text';
      container.style.cursor = 'text';

      container.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) {
          Utils.showToast(I18n.t('selectTextFirst'), '');
          return;
        }
        const range = sel.getRangeAt(0);
        const isBlank = this.isSelectionInBlank(container, range);
        const items = isBlank
          ? [{ label: I18n.t('unmarkBlank'), onClick: () => { this.unmarkBlankByRange(card, range); sel.removeAllRanges(); } }]
          : [{ label: I18n.t('markBlank'), onClick: () => { this.markBlankByRange(card, range); sel.removeAllRanges(); } }];
        items.push({ label: I18n.t('cancel'), onClick: () => {} });
        Utils.showContextMenu(items, e.clientX, e.clientY);
      });

      // Mouse drag to select → floating toolbar
      const floatToolbar2 = document.getElementById('float-toolbar');
      container.addEventListener('mouseup', (e) => {
        setTimeout(() => {
          const sel = window.getSelection();
          if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) {
            floatToolbar2.classList.add('hidden');
            return;
          }
          const range = sel.getRangeAt(0);
          const isBlank = this.isSelectionInBlank(container, range);
          // Configure toolbar buttons
          const markBtn = document.getElementById('float-mark-blank');
          const unmarkBtn = document.getElementById('float-unmark-blank');
          if (markBtn) {
            const newMarkBtn = markBtn.cloneNode(true);
            markBtn.parentNode.replaceChild(newMarkBtn, markBtn);
            newMarkBtn.addEventListener('click', () => {
              this.markBlankByRange(card, range);
              floatToolbar2.classList.add('hidden');
              sel.removeAllRanges();
            });
          }
          if (unmarkBtn) {
            const newUnmarkBtn = unmarkBtn.cloneNode(true);
            unmarkBtn.parentNode.replaceChild(newUnmarkBtn, unmarkBtn);
            newUnmarkBtn.addEventListener('click', () => {
              if (isBlank) {
                this.unmarkBlankByRange(card, range);
              } else {
                this.markBlankByRange(card, range);
              }
              floatToolbar2.classList.add('hidden');
              sel.removeAllRanges();
            });
            newUnmarkBtn.textContent = isBlank ? I18n.t('unmarkBlank') : I18n.t('markBlank');
          }
          const rect = range.getBoundingClientRect();
          floatToolbar2.style.left = Math.min(rect.left + rect.width / 2 - 80, window.innerWidth - 200) + 'px';
          floatToolbar2.style.top = (rect.bottom + 8) + 'px';
          floatToolbar2.classList.remove('hidden');
          floatToolbar2.style.display = 'flex';
        }, 30);
      });

      // Hide toolbar when clicking outside
      document.addEventListener('mousedown', (e) => {
        const ft = document.getElementById('float-toolbar');
        if (ft && !container.contains(e.target) && !ft.contains(e.target)) {
          ft.classList.add('hidden');
        }
      });

      // Keyboard shortcut for quick marking
      document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'b' && !e.shiftKey) {
          e.preventDefault();
          const sel = window.getSelection();
          if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) return;
          const range = sel.getRangeAt(0);
          if (this.isSelectionInBlank(container, range)) {
            this.unmarkBlankByRange(card, range);
          } else {
            this.markBlankByRange(card, range);
          }
          sel.removeAllRanges();
        }
      });

      return;
    }

    // ---- Normal blanks mode: floating toolbar ----
    const floatToolbar = document.getElementById('float-toolbar');
    let currentSelection = null;

    container.addEventListener('mouseup', (e) => {
      setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) {
          floatToolbar.classList.add('hidden');
          return;
        }
        currentSelection = {
          text: sel.toString().trim(),
          range: sel.getRangeAt(0).cloneRange()
        };
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        floatToolbar.style.left = Math.min(rect.left + rect.width / 2 - 80, window.innerWidth - 200) + 'px';
        floatToolbar.style.top = (rect.bottom + 8) + 'px';
        floatToolbar.classList.remove('hidden');
        floatToolbar.style.display = 'flex';
      }, 50);
    });

    document.addEventListener('mousedown', (e) => {
      if (!container.contains(e.target) && !floatToolbar.contains(e.target)) {
        floatToolbar.classList.add('hidden');
      }
    });

    const markBtn = document.getElementById('float-mark-blank');
    const unmarkBtn = document.getElementById('float-unmark-blank');
    if (markBtn) {
      markBtn.addEventListener('click', () => {
        if (currentSelection) { this.markBlank(card, currentSelection); floatToolbar.classList.add('hidden'); }
      });
    }
    if (unmarkBtn) {
      unmarkBtn.addEventListener('click', () => {
        if (currentSelection) { this.unmarkBlank(card, currentSelection); floatToolbar.classList.add('hidden'); }
      });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 'b' && !e.shiftKey) {
        e.preventDefault();
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) return;
        this.markBlank(card, { text: sel.toString().trim(), range: sel.getRangeAt(0).cloneRange() });
      }
      if (e.ctrlKey && e.shiftKey && e.key === 'B') {
        e.preventDefault();
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) return;
        this.unmarkBlank(card, { text: sel.toString().trim(), range: sel.getRangeAt(0).cloneRange() });
      }
    });
  },

  // Get text offset from range using TreeWalker for accurate DOM→content mapping
  getOffsetFromRange(container, range) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null, false);
    let offset = 0;
    let start = -1, end = -1;
    let node;
    while ((node = walker.nextNode())) {
      const len = node.textContent.length;
      if (node === range.startContainer) {
        start = offset + range.startOffset;
      }
      if (node === range.endContainer) {
        end = offset + range.endOffset;
        break;
      }
      offset += len;
    }
    if (start === -1 || end === -1) return { start: 0, end: 0 };
    if (start > end) { const t = start; start = end; end = t; }
    return { start, end };
  },

  async markBlank(card, selection) {
    const container = document.getElementById('edit-text-container');
    if (!container) return;
    const { start, end } = this.getOffsetFromRange(container, selection.range);
    if (start === end) return;

    const blanks = [...(card.blanks || [])];
    // Check overlap
    const overlap = blanks.some(b => start < b.end && end > b.start);
    if (overlap) {
      // Check exact match
      const exact = blanks.find(b => b.start === start && b.end === end);
      if (exact) {
        Utils.showToast(I18n.t('alreadyBlank'), '');
        return;
      }
      Utils.showToast(I18n.t('blankOverlap'), 'error');
      return;
    }

    blanks.push({ start, end, correctCount: 0, wrongCount: 0, lastCorrectDate: null });
    await Store.updateCard(this._cardId, { blanks });
    Utils.showToast(I18n.t('markedBlank'), 'success');
    this.renderEditMode();
  },

  async unmarkBlank(card, selection) {
    const container = document.getElementById('edit-text-container');
    if (!container) return;
    const { start, end } = this.getOffsetFromRange(container, selection.range);

    const blanks = (card.blanks || []);
    const exact = blanks.find(b => b.start === start && b.end === end);
    if (exact) {
      const newBlanks = blanks.filter(b => !(b.start === start && b.end === end));
      await Store.updateCard(this._cardId, { blanks: newBlanks });
      Utils.showToast(I18n.t('unmarkedBlank'), 'success');
      this.renderEditMode();
    } else {
      Utils.showToast(I18n.t('noMatchBlank'), '');
    }
  },

  async toggleEditMode(card) {
    if (this._editMode === 'blanks') {
      // Switch to text edit mode
      this._manualBlankMode = false;
      this._editMode = 'text';
      this.renderEditMode();
    } else {
      // From text edit mode back to blanks mode
      const container = document.getElementById('edit-text-container');
      if (container) {
        const newContent = (container.innerText || container.textContent || '').trim();
        if (newContent && newContent !== card.content) {
          await Store.updateCard(this._cardId, { content: newContent, blanks: [] });
          Utils.showToast(I18n.t('textSaved'), 'success');
        }
      }
      this._editMode = 'blanks';
      this.renderEditMode();
    }
  },

  // Check if selection is within a blank-marked span
  isSelectionInBlank(container, range) {
    let node = range.startContainer;
    while (node && node !== container) {
      if (node.classList && node.classList.contains('blank-marked')) return true;
      node = node.parentNode;
    }
    return false;
  },

  // Auto-mark blank from selection range (manual mode)
  async markBlankByRange(card, range) {
    const container = document.getElementById('edit-text-container');
    if (!container) return;
    const scrollEl = document.getElementById('edit-scroll-container');
    const scrollTop = scrollEl ? scrollEl.scrollTop : 0;
    const { start, end } = this.getOffsetFromRange(container, range);
    if (start === end) return;

    const blanks = [...(card.blanks || [])];
    const overlap = blanks.some(b => start < b.end && end > b.start);
    if (overlap) {
      const exact = blanks.find(b => b.start === start && b.end === end);
      if (exact) { Utils.showToast(I18n.t('alreadyBlank'), ''); return; }
      Utils.showToast(I18n.t('blankOverlap'), 'error');
      return;
    }

    blanks.push({ start, end, correctCount: 0, wrongCount: 0, lastCorrectDate: null });
    await Store.updateCard(this._cardId, { blanks });
    Utils.showToast(I18n.t('markedBlank'), 'success');
    this.renderEditMode();
    if (scrollTop > 0) {
      const restoreScroll = () => {
        const newScrollEl = document.getElementById('edit-scroll-container');
        if (newScrollEl) { newScrollEl.scrollTop = scrollTop; }
      };
      requestAnimationFrame(() => {
        restoreScroll();
        setTimeout(restoreScroll, 100);
      });
    }
  },

  // Auto-unmark blank from selection range (manual mode)
  async unmarkBlankByRange(card, range) {
    const container = document.getElementById('edit-text-container');
    if (!container) return;
    const scrollEl = document.getElementById('edit-scroll-container');
    const scrollTop = scrollEl ? scrollEl.scrollTop : 0;
    const { start, end } = this.getOffsetFromRange(container, range);

    const blanks = (card.blanks || []);
    const restoreScroll = () => {
      const newScrollEl = document.getElementById('edit-scroll-container');
      if (newScrollEl) { newScrollEl.scrollTop = scrollTop; }
    };
    // Try exact match first
    const exact = blanks.find(b => b.start === start && b.end === end);
    if (exact) {
      const newBlanks = blanks.filter(b => !(b.start === start && b.end === end));
      await Store.updateCard(this._cardId, { blanks: newBlanks });
      Utils.showToast(I18n.t('unmarkedBlank'), 'success');
      this.renderEditMode();
      if (scrollTop > 0) {
        requestAnimationFrame(() => {
          restoreScroll();
          setTimeout(restoreScroll, 100);
        });
      }
      return;
    }
    // Try finding nearest containing blank
    const containing = blanks.find(b => b.start <= start && b.end >= end);
    if (containing) {
      const newBlanks = blanks.filter(b => !(b.start === containing.start && b.end === containing.end));
      await Store.updateCard(this._cardId, { blanks: newBlanks });
      Utils.showToast(I18n.t('unmarkedBlank'), 'success');
      this.renderEditMode();
      if (scrollTop > 0) {
        requestAnimationFrame(() => {
          restoreScroll();
          setTimeout(restoreScroll, 100);
        });
      }
      return;
    }
    Utils.showToast(I18n.t('noMatchBlank'), '');
  },

  // Apply current edit state and proceed to study mode
  async applyAndStudy(card) {
    this._manualBlankMode = false;

    // If in text edit mode, save content first (clears blanks)
    if (this._editMode === 'text') {
      const container = document.getElementById('edit-text-container');
      if (container) {
        const newContent = (container.innerText || container.textContent || '').trim();
        if (newContent && newContent !== card.content) {
          await Store.updateCard(this._cardId, { content: newContent, blanks: [] });
        }
      }
      this._editMode = 'blanks';
    }

    // Re-read the card after potential save
    const currentCard = Store.getCard(this._cardId);
    if (!currentCard || !currentCard.blanks || currentCard.blanks.length === 0) {
      Utils.showToast(I18n.t('markAtLeastOneBlank'), 'error');
      return;
    }

    Utils.showModal(I18n.t('selectStudyMode'), `
      <div class="flex flex-col gap-md" style="text-align:center;">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('blanksSaved')}</p>
        <div style="display:flex;gap:12px;justify-content:center;">
          <button class="btn btn-primary" id="mode-recite-btn" style="flex:1;max-width:180px;padding:16px;">
            <div style="font-size:28px;">👀</div>
            <div style="font-size:15px;font-weight:600;margin-top:4px;">${I18n.t('startRecite')}</div>
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">${I18n.t('clickToReveal')}</div>
          </button>
          <button class="btn btn-primary" id="mode-dictation-btn" style="flex:1;max-width:180px;padding:16px;">
            <div style="font-size:28px;">✍️</div>
            <div style="font-size:15px;font-weight:600;margin-top:4px;">${I18n.t('startDictation')}</div>
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">${I18n.t('typeToAnswer')}</div>
          </button>
        </div>
      </div>
    `, () => {}, '');
    setTimeout(() => {
      const overlay = document.querySelector('.modal-overlay');
      document.getElementById('mode-recite-btn')?.addEventListener('click', () => {
        overlay?.remove();
        StudyPage.openCard(this._cardId, -1, 'recite');
      });
      document.getElementById('mode-dictation-btn')?.addEventListener('click', () => {
        overlay?.remove();
        StudyPage.openCard(this._cardId, -1, 'dictation');
      });
      // Hide default footer
      const footer = document.querySelector('.modal-footer');
      if (footer) footer.style.display = 'none';
    }, 50);
  },

  // Cancel editing and restore original state
  async cancelAndRevert(card) {
    const original = this._originalBlanks || [];
    await Store.updateCard(this._cardId, { blanks: original });
    this._manualBlankMode = false;
    this._editMode = 'blanks';
    Utils.showToast(I18n.t('revertCancelled'), 'success');
    this.renderEditMode();
  },

  showSmartBlankModal(card) {
    const totalChars = card.content.replace(/\s/g, '').length;
    const suggestedCount = Math.max(3, Math.floor(totalChars * 0.15));
    const suggestedPct = Math.round(totalChars > 0 ? (suggestedCount / totalChars) * 100 : 15);
    Utils.showModal(I18n.t('smartBlankTitle'), `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('smartBlankDesc')}</p>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">
            ${I18n.t('blankDensity')} <b id="density-val">${suggestedPct}%</b>
          </label>
          <input type="range" id="smart-density" min="5" max="60" value="${suggestedPct}" step="5"
                 oninput="document.getElementById('density-val').textContent=this.value+'%'">
          <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-hint);">
            <span>${I18n.t('densityLow')}</span><span>${I18n.t('densityMid')}</span><span>${I18n.t('densityHigh')}</span>
          </div>
        </div>
        <p style="font-size:11px;color:var(--text-hint);">${I18n.t('totalChars')} ${totalChars} ${I18n.t('charsUnit')}，${I18n.t('estimatedBlanks')} <b id="est-count">${suggestedCount}</b> ${I18n.t('unitBlanksEstimate')}</p>
      </div>
    `, (overlay) => {
      const pctSlider = overlay.querySelector('#smart-density');
      const percentage = parseInt(pctSlider.value) || suggestedPct;
      this.doSmartBlank(card, percentage);
    }, I18n.t('generateBlanks'));

    // Live update estimated count
    setTimeout(() => {
      const slider = document.getElementById('smart-density');
      const estEl = document.getElementById('est-count');
      if (slider && estEl) {
        slider.addEventListener('input', () => {
          const pct = parseInt(slider.value);
          estEl.textContent = Math.max(3, Math.floor(totalChars * pct / 100));
        });
      }
    }, 50);
  },

  async doSmartBlank(card, percentage) {
    const content = card.content;
    if (!content.trim()) {
      Utils.showToast(I18n.t('emptyContent'), 'error');
      return;
    }
    const scrollEl = document.getElementById('edit-scroll-container');
    const scrollTop = scrollEl ? scrollEl.scrollTop : 0;

    // Chinese stopwords (filtered out from blank candidates)
    const stopwords = new Set([
      '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个',
      '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好',
      '自己', '这', '他', '她', '它', '们', '那', '些', '所', '以', '之', '与', '而',
      '且', '但', '或', '若', '被', '把', '从', '让', '对', '向', '跟', '给', '为',
      '吗', '吧', '呢', '啊', '嘛', '哦', '嗯', '哈', '呵'
    ]);

    const isContentChar = (ch) => {
      return !/[\s，。！？、；：""''（）《》【】\.,!\?;:'"()\[\]{}<>\n\r\t\d]/.test(ch)
             && !stopwords.has(ch);
    };

    // Find candidate phrase spans (2-4 consecutive valid chars)
    const candidatePhrases = [];
    let i = 0;
    while (i < content.length) {
      if (isContentChar(content[i])) {
        // Build phrase of 2-4 chars
        let phraseLen = 0;
        let j = i;
        while (j < content.length && isContentChar(content[j]) && phraseLen < 4) {
          phraseLen++;
          j++;
        }
        if (phraseLen >= 2) {
          // Add all possible sub-phrases of length 2-4 from this run
          for (let start = i; start < Math.min(j, i + phraseLen); start++) {
            for (let len = 2; len <= Math.min(4, j - start); len++) {
              const end = start + len;
              // Skip if phrase ends with stopword
              if (end <= content.length) {
                candidatePhrases.push({ start, end });
              }
            }
          }
        }
        i = j;
      } else {
        i++;
      }
    }

    if (candidatePhrases.length === 0) {
      Utils.showToast(I18n.t('noSuitablePhrases'), '');
      return;
    }

    // Select based on percentage
    const totalChars = content.replace(/\s/g, '').length;
    const targetCharCount = Math.floor(totalChars * percentage / 100);
    const ratio = percentage / 100;

    // Shuffle and pick
    const shuffled = [...candidatePhrases].sort(() => Math.random() - 0.5);
    const blanks = [];
    let coveredChars = 0;
    const targetBlanks = Math.max(3, Math.floor(candidatePhrases.length * ratio));

    for (let i = 0; i < Math.min(shuffled.length, targetBlanks * 1.5); i++) {
      const phrase = shuffled[i];
      // Check overlap with existing selections
      const overlaps = blanks.some(b => phrase.start < b.end && phrase.end > b.start);
      if (overlaps) continue;

      blanks.push({ start: phrase.start, end: phrase.end, correctCount: 0, wrongCount: 0, lastCorrectDate: null });
      coveredChars += phrase.end - phrase.start;

      if (coveredChars >= targetCharCount || blanks.length >= targetBlanks) break;
    }

    if (blanks.length === 0) {
      Utils.showToast(I18n.t('noSuitablePhrases'), '');
      return;
    }

    // Merge with existing blanks
    const existing = card.blanks || [];
    const merged = [...existing];
    for (const b of blanks) {
      if (!merged.some(e => b.start < e.end && e.start < b.end)) {
        merged.push(b);
      }
    }

    await Store.updateCard(this._cardId, { blanks: merged });
    Utils.showToast(I18n.t('smartBlanksGenerated', { count: blanks.length }), 'success');
    this.renderEditMode();
    if (scrollTop > 0) {
      const restoreScroll = () => {
        const newScrollEl = document.getElementById('edit-scroll-container');
        if (newScrollEl) { newScrollEl.scrollTop = scrollTop; }
      };
      requestAnimationFrame(() => {
        restoreScroll();
        setTimeout(restoreScroll, 100);
      });
    }
  }
};
