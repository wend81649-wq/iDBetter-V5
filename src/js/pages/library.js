/**
 * 资料库页面 - 卡片列表、搜索、排序、筛选
 */
const LibraryPage = {
  _sortBy: 'lastAccessTime',
  _sortOrder: 'desc',
  _searchQuery: '',
  _filterTags: [],
  _cardDisplayMode: 'detailed', // 'detailed' | 'compact'

  render() {
    let cards = Store.getCards();
    const allTags = Utils.getAllTags(cards);

    // Filter
    if (this._searchQuery) {
      const q = this._searchQuery.toLowerCase();
      cards = cards.filter(c => (c.title || '').toLowerCase().includes(q));
    }
    if (this._filterTags.length > 0) {
      cards = cards.filter(c =>
        c.tags && this._filterTags.some(t => c.tags.includes(t))
      );
    }

    // Sort
    cards.sort((a, b) => {
      let va, vb;
      switch (this._sortBy) {
        case 'createTime':
          va = new Date(a.createTime); vb = new Date(b.createTime); break;
        case 'lastAccessTime':
          va = new Date(a.lastAccessTime || a.createTime);
          vb = new Date(b.lastAccessTime || b.createTime); break;
        case 'progress':
          va = Store.getCardProgress(a); vb = Store.getCardProgress(b); break;
        case 'accuracy':
          va = this._getCardAccuracy(a); vb = this._getCardAccuracy(b); break;
        case 'errorRate':
          va = this._getCardErrorRate(a); vb = this._getCardErrorRate(b); break;
        default:
          va = new Date(a.createTime); vb = new Date(b.createTime);
      }
      return this._sortOrder === 'desc' ? vb - va : va - vb;
    });

    // Tag filter chips
    const tagChipsHtml = allTags.map(t => {
      const selected = this._filterTags.includes(t);
      return `<span class="tag" style="${selected ? 'background:var(--primary);color:white;' : ''}"
                  onclick="LibraryPage.toggleTagFilter('${Utils.escapeHtml(t)}')">${Utils.escapeHtml(t)}</span>`;
    }).join('');

    // Cards grid
    let cardsHtml = '';
    if (cards.length > 0) {
      cardsHtml = cards.map(card => this._renderCardHtml(card)).join('');
    } else {
      cardsHtml = `
        <div class="empty-state">
          <div class="empty-icon">📚</div>
          <div class="empty-text">${this._searchQuery || this._filterTags.length > 0 ? I18n.t('noMatchingCards') : I18n.t('noCardsYet')}</div>
          ${!this._searchQuery && this._filterTags.length === 0
            ? '<button class="btn btn-primary btn-round" onclick="LibraryPage.showNewCardModal()">' + I18n.t('createFirstCard') + '</button>'
            : ''}
        </div>
      `;
    }

    return `
      <!-- 工具栏 -->
      <div class="flex flex-between flex-wrap gap-sm mb-md" style="align-items:center;">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <div class="search-box">
            <span class="search-icon">🔍</span>
            <input type="text" class="input" placeholder="${I18n.t('searchPlaceholder')}"
                   value="${Utils.escapeHtml(this._searchQuery)}"
                   oninput="LibraryPage.onSearch(this.value)"
                   oncompositionstart="LibraryPage._isComposing=true"
                   oncompositionend="LibraryPage._isComposing=false;LibraryPage.onSearch(this.value)"
                   style="width:220px;">
          </div>
          <div class="select-wrapper">
            <select onchange="LibraryPage.onSortChange(this.value)">
              <option value="lastAccessTime-desc" ${this._sortBy === 'lastAccessTime' && this._sortOrder === 'desc' ? 'selected' : ''}>${I18n.t('sortRecent')}</option>
              <option value="createTime-desc" ${this._sortBy === 'createTime' && this._sortOrder === 'desc' ? 'selected' : ''}>${I18n.t('sortNewest')}</option>
              <option value="createTime-asc" ${this._sortBy === 'createTime' && this._sortOrder === 'asc' ? 'selected' : ''}>${I18n.t('sortOldest')}</option>
              <option value="progress-desc" ${this._sortBy === 'progress' && this._sortOrder === 'desc' ? 'selected' : ''}>${I18n.t('sortProgressDesc')}</option>
              <option value="progress-asc" ${this._sortBy === 'progress' && this._sortOrder === 'asc' ? 'selected' : ''}>${I18n.t('sortProgressAsc')}</option>
              <option value="accuracy-desc" ${this._sortBy === 'accuracy' && this._sortOrder === 'desc' ? 'selected' : ''}>${I18n.t('sortAccuracyDesc')}</option>
              <option value="accuracy-asc" ${this._sortBy === 'accuracy' && this._sortOrder === 'asc' ? 'selected' : ''}>${I18n.t('sortAccuracyAsc')}</option>
              <option value="errorRate-desc" ${this._sortBy === 'errorRate' && this._sortOrder === 'desc' ? 'selected' : ''}>${I18n.t('sortErrorRateDesc')}</option>
              <option value="errorRate-asc" ${this._sortBy === 'errorRate' && this._sortOrder === 'asc' ? 'selected' : ''}>${I18n.t('sortErrorRateAsc')}</option>
            </select>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="LibraryPage.importCard()" title="${I18n.t('importCard')}">📥 ${I18n.t('importCard')}</button>
          <button class="btn btn-secondary btn-sm" onclick="LibraryPage.batchImportCards()" title="${I18n.t('batchImport')}">📦 ${I18n.t('batchImport')}</button>
          <button class="btn btn-secondary btn-sm" id="btn-batch-export" onclick="LibraryPage.toggleBatchExport()" title="${I18n.t('batchExportBtn')}">📤 ${I18n.t('batchExportBtn')}</button>
          <button class="btn btn-sm" id="btn-select-all" onclick="LibraryPage.toggleSelectAll()" style="display:none;">☑ ${I18n.t('batchExportSelectAll')}</button>
          <button class="btn btn-primary btn-sm" id="btn-execute-export" onclick="LibraryPage.executeBatchExport()" style="display:none;" title="${I18n.t('batchExportSelected')}">📤 ${I18n.t('batchExportSelected')}</button>
          <button class="btn btn-sm" onclick="LibraryPage.toggleCardDisplay()" title="${I18n.t('toggleCardDisplay')}" style="background:var(--bg-hover);color:var(--text-secondary);border:1px solid var(--border);">${this._cardDisplayMode === 'compact' ? '📋 详细' : '📃 简略'}</button>
        </div>
        <button class="btn btn-primary" onclick="LibraryPage.showNewCardModal()">+ ${I18n.t('newCardTitle')}</button>
      </div>

      <!-- 标签筛选 -->
      ${allTags.length > 0 ? `
        <div class="flex gap-sm flex-wrap mb-md" style="align-items:center;">
          <span style="font-size:12px;color:var(--text-hint);">${I18n.t('filterByTag')}:</span>
          ${tagChipsHtml}
          ${this._filterTags.length > 0
            ? `<span class="tag" style="background:#FA5151;color:white;cursor:pointer;"
                     onclick="LibraryPage.clearTagFilter()">${I18n.t('clearFilter')}</span>`
            : ''}
        </div>
      ` : ''}

      <!-- 卡片网格 -->
      <div class="grid-auto" id="library-card-grid">
        ${cardsHtml}
      </div>

      <!-- 统计 -->
      <div style="margin-top:16px;font-size:12px;color:var(--text-hint);" id="library-stats">
        ${I18n.t('totalCards') + ' ' + Store.getTotalCards() + ' ' + I18n.t('totalCardsUnit')}
      </div>
    `;
  },

  init() {
    // Keep existing filters — only reset if explicitly navigating from another page
  },

  _getCardAccuracy(card) {
    let correct = 0, wrong = 0;
    for (const b of (card.blanks || [])) {
      correct += b.correctCount || 0;
      wrong += b.wrongCount || 0;
    }
    const total = correct + wrong;
    return total > 0 ? (correct / total) * 100 : 0;
  },

  _getCardErrorRate(card) {
    let correct = 0, wrong = 0;
    for (const b of (card.blanks || [])) {
      correct += b.correctCount || 0;
      wrong += b.wrongCount || 0;
    }
    const total = correct + wrong;
    return total > 0 ? (wrong / total) * 100 : 0;
  },

  _isComposing: false,

  onSearch(value) {
    if (this._isComposing) return; // Wait for compositionend
    this._searchQuery = value;
    this._updateCardGrid();
  },

  _updateCardGrid() {
    let cards = Store.getCards();
    // Apply search filter
    if (this._searchQuery) {
      const q = this._searchQuery.toLowerCase();
      cards = cards.filter(c => (c.title || '').toLowerCase().includes(q));
    }
    // Apply tag filter
    if (this._filterTags.length > 0) {
      cards = cards.filter(c =>
        c.tags && this._filterTags.some(t => c.tags.includes(t))
      );
    }
    // Apply sort
    cards.sort((a, b) => {
      let va, vb;
      switch (this._sortBy) {
        case 'createTime':
          va = new Date(a.createTime); vb = new Date(b.createTime); break;
        case 'lastAccessTime':
          va = new Date(a.lastAccessTime || a.createTime);
          vb = new Date(b.lastAccessTime || b.createTime); break;
        case 'progress':
          va = Store.getCardProgress(a); vb = Store.getCardProgress(b); break;
        case 'accuracy':
          va = this._getCardAccuracy(a); vb = this._getCardAccuracy(b); break;
        case 'errorRate':
          va = this._getCardErrorRate(a); vb = this._getCardErrorRate(b); break;
        default:
          va = new Date(a.createTime); vb = new Date(b.createTime);
      }
      return this._sortOrder === 'desc' ? vb - va : va - vb;
    });

    // Rebuild card grid HTML
    let cardsHtml = '';
    if (cards.length > 0) {
      cardsHtml = cards.map(card => this._renderCardHtml(card)).join('');
    } else {
      cardsHtml = `
        <div class="empty-state">
          <div class="empty-icon">📚</div>
          <div class="empty-text">${this._searchQuery || this._filterTags.length > 0 ? I18n.t('noMatchingCards') : I18n.t('noCardsYet')}</div>
          ${!this._searchQuery && this._filterTags.length === 0
            ? '<button class="btn btn-primary btn-round" onclick="LibraryPage.showNewCardModal()">' + I18n.t('createFirstCard') + '</button>'
            : ''}
        </div>
      `;
    }

    // Update grid in place (no innerHTML destruction of search input)
    const gridEl = document.getElementById('library-card-grid');
    if (gridEl) gridEl.innerHTML = cardsHtml;

    // Re-apply batch export mode if active
    if (this._batchExportMode) {
      const checks = gridEl.querySelectorAll('.batch-export-check');
      checks.forEach(cb => { cb.style.display = ''; });
      const selectAllBtn = document.getElementById('btn-select-all');
      const executeBtn = document.getElementById('btn-execute-export');
      if (selectAllBtn) selectAllBtn.style.display = '';
      if (executeBtn) executeBtn.style.display = '';
    }

    // Update stats
    const statsEl = document.getElementById('library-stats');
    if (statsEl) statsEl.textContent = I18n.t('totalCards') + ' ' + Store.getTotalCards() + ' ' + I18n.t('totalCardsUnit');
  },

  onSortChange(value) {
    const [sortBy, sortOrder] = value.split('-');
    this._sortBy = sortBy;
    this._sortOrder = sortOrder;
    App.refresh();
  },

  toggleTagFilter(tag) {
    const idx = this._filterTags.indexOf(tag);
    if (idx > -1) {
      this._filterTags.splice(idx, 1);
    } else {
      this._filterTags.push(tag);
    }
    App.refresh();
  },

  clearTagFilter() {
    this._filterTags = [];
    App.refresh();
  },

  showNewCardModal() {
    const allTags = Utils.getAllTags(Store.getCards());
    const existingTagsHtml = allTags.length > 0
      ? `<div class="flex gap-sm flex-wrap mb-md">
           ${allTags.map(t => `<span class="tag" onclick="document.getElementById('new-card-tags').value += '${Utils.escapeHtml(t)} '">${Utils.escapeHtml(t)}</span>`).join('')}
         </div>`
      : '';

    const modal = Utils.showModal(I18n.t('newCardTitle'), `
      <div class="flex flex-col gap-md">
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardTitle')} <span style="color:var(--text-hint);">${I18n.t('cardTitleAuto')}</span></label>
          <input type="text" class="input" id="new-card-title" placeholder="${I18n.t('cardTitlePlaceholder')}">
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardContent')} <span style="color:#FA5151;">${I18n.t('cardContentRequired')}</span></label>
          <textarea class="input" id="new-card-content" placeholder="${I18n.t('cardContentPlaceholder')}" style="height:250px;" maxlength="5000"></textarea>
          <div style="font-size:11px;color:var(--text-hint);text-align:right;margin-top:4px;">
            <span id="char-count">0</span>/5000
          </div>
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary" id="paste-import-btn" style="flex:1;">${I18n.t('pasteFromClipboard')}</button>
          <button class="btn btn-secondary" id="file-import-btn" style="flex:1;">${I18n.t('importFromFile')}</button>
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardTags')} <span style="color:var(--text-hint);">${I18n.t('cardTagsHint')}</span></label>
          <input type="text" class="input" id="new-card-tags" placeholder="${I18n.t('cardTagsPlaceholder')}">
          ${existingTagsHtml}
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;padding-top:4px;">
          <button class="btn btn-secondary" id="new-card-cancel-btn">${I18n.t('cancel')}</button>
          <button class="btn btn-primary" id="new-card-save-btn">${I18n.t('save')}</button>
        </div>
      </div>
    `, null, '');

    // Hide default footer + bind custom buttons + other events
    setTimeout(() => {
      const defaultFooter = modal.querySelector('.modal-footer');
      if (defaultFooter) defaultFooter.style.display = 'none';

      const closeModal = () => modal.remove();

      // Cancel button
      document.getElementById('new-card-cancel-btn')?.addEventListener('click', closeModal);

      // Save button
      document.getElementById('new-card-save-btn')?.addEventListener('click', () => {
        const title = document.getElementById('new-card-title')?.value.trim() || '';
        const content = document.getElementById('new-card-content')?.value.trim() || '';
        const tagsInput = document.getElementById('new-card-tags')?.value.trim() || '';

        if (!content) {
          Utils.showToast(I18n.t('cardContentEmpty'), I18n.t('error'));
          return;
        }

        const card = {
          id: Utils.generateId(),
          title: title || Utils.autoTitle(content),
          content: content,
          tags: Utils.parseTags(tagsInput),
          blanks: [],
          lastStudyDate: null,
          nextReviewDate: null,
          createTime: new Date().toISOString(),
          lastAccessTime: new Date().toISOString()
        };

        Store.addCard(card).then(() => {
          Utils.showToast(I18n.t('cardCreated'), I18n.t('success'));
          closeModal();
          App.refresh();
          setTimeout(() => EditorPage.openCard(card.id), 200);
        });
      });

      // Bind events for textarea, paste, file import
      const textarea = document.getElementById('new-card-content');
      const charCount = document.getElementById('char-count');
      if (textarea && charCount) {
        textarea.addEventListener('input', () => {
          charCount.textContent = textarea.value.length;
        });
      }

      const pasteBtn = document.getElementById('paste-import-btn');
      if (pasteBtn) {
        pasteBtn.addEventListener('click', async () => {
          try {
            const text = await navigator.clipboard.readText();
            if (text && textarea) {
              textarea.value = text;
              charCount.textContent = text.length;
              Utils.showToast(I18n.t('pastedClipboard'), I18n.t('success'));
            }
          } catch (e) {
            Utils.showToast(I18n.t('clipboardFailed'), I18n.t('error'));
          }
        });
      }

      const fileBtn = document.getElementById('file-import-btn');
      if (fileBtn) {
        fileBtn.addEventListener('click', async () => {
          const result = await window.electronAPI.openFileDialog([
            { name: I18n.t('fileFilterDocs'), extensions: ['pdf', 'docx', 'doc', 'txt'] }
          ]);
          if (!result) return;
          if (result.error) {
            Utils.showToast(result.error, I18n.t('error'));
            return;
          }
          Utils.showToast(I18n.t('parsingFile') + ' ' + result.fileName + '...', '');
          const parsed = await window.electronAPI.parseFile(result.filePath);
          if (parsed.success) {
            const textarea = document.getElementById('new-card-content');
            if (textarea && parsed.text) {
              textarea.value = parsed.text.substring(0, 5000);
              const charCount = document.getElementById('char-count');
              if (charCount) charCount.textContent = textarea.value.length;
              Utils.showToast(I18n.t('importedFile') + ' ' + result.fileName, I18n.t('success'));
            }
          } else {
            Utils.showToast(I18n.t('parseFailed') + ' ' + parsed.error, I18n.t('error'));
          }
        });
      }
    }, 50);
  },

  openCardDetail(cardId) {
    EditorPage.openCard(cardId);
  },

  openEdit(cardId) {
    EditorPage.openCard(cardId, 'edit');
  },

  openListen(cardId) {
    const card = Store.getCard(cardId);
    if (!card) return;
    ListenMode.open({ cardId: card.id, title: card.title, content: card.content });
  },

  // ---- Card Display Mode ----
  toggleCardDisplay() {
    this._cardDisplayMode = this._cardDisplayMode === 'compact' ? 'detailed' : 'compact';
    App.refresh();
  },

  _renderCardHtml(card) {
    const progress = Store.getCardProgress(card);
    const blankCount = card.blanks ? card.blanks.length : 0;
    const tags = (card.tags || []).map(t => `<span class="tag">${Utils.escapeHtml(t)}</span>`).join('');
    if (this._cardDisplayMode === 'compact') {
      return `
        <div class="card card-compact" data-card-id="${card.id}"
             oncontextmenu="LibraryPage.showCardMenu(event, '${card.id}')">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:0;">
              <input type="checkbox" class="batch-export-check" data-card-id="${card.id}" style="display:none;flex-shrink:0;accent-color:var(--primary);" onclick="event.stopPropagation();">
              <div class="card-title" onclick="LibraryPage.openCardDetail('${card.id}')" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${Utils.escapeHtml(card.title || I18n.t('noTitle'))}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
              <span style="font-size:11px;color:var(--text-hint);">${blankCount}${I18n.t('unitBlanksMarked') || I18n.t('unitBlanksCount')}</span>
              <div class="card-progress" style="width:60px;height:4px;margin:0;">
                <div class="card-progress-bar" style="width:${progress}%"></div>
              </div>
              <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();LibraryPage.resumeStudy('${card.id}')" style="padding:2px 8px;font-size:11px;">📖</button>
            </div>
          </div>
        </div>
      `;
    }
    // Detailed mode
    return `
      <div class="card" data-card-id="${card.id}"
           oncontextmenu="LibraryPage.showCardMenu(event, '${card.id}')">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" class="batch-export-check" data-card-id="${card.id}" style="display:none;flex-shrink:0;accent-color:var(--primary);" onclick="event.stopPropagation();">
            <div class="card-title" onclick="LibraryPage.openCardDetail('${card.id}')">${Utils.escapeHtml(card.title || I18n.t('noTitle'))}</div>
          </div>
          <button class="btn btn-icon btn-sm" onclick="event.stopPropagation();LibraryPage.exportCard('${card.id}')" title="${I18n.t('exportCard')}" style="flex-shrink:0;margin-left:8px;opacity:0.7;">📤</button>
        </div>
        <div class="card-meta">
          ${tags}
        </div>
        <div class="card-meta">
          <span>${I18n.t('blanksCount')}: ${blankCount}${I18n.t('unitBlanksCount')}</span>
          <span>${Utils.formatDate(card.lastAccessTime || card.createTime)}</span>
        </div>
        <div class="card-progress mb-sm">
          <div class="card-progress-bar" style="width:${progress}%"></div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();LibraryPage.openEdit('${card.id}')" title="${I18n.t('editBlanks')}" style="min-width:70px;">✏️ ${I18n.t('editBlanks')}</button>
          <button class="btn btn-sm" onclick="event.stopPropagation();LibraryPage.openListen('${card.id}')" title="听读" style="min-width:70px;background:var(--bg-hover);color:var(--text-secondary);border:1px solid var(--border);">🎧 听读</button>
          <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();LibraryPage.resumeStudy('${card.id}')" title="${I18n.t('resumeStudy')}" style="min-width:70px;">📖 ${I18n.t('resumeStudy')}</button>
          <button class="btn btn-sm" onclick="event.stopPropagation();LibraryPage.restartStudy('${card.id}')" title="${I18n.t('restartStudy')}" style="min-width:70px;background:var(--bg-hover);color:var(--text-secondary);border:1px solid var(--border);">🔄 ${I18n.t('restartStudy')}</button>
        </div>
      </div>
    `;
  },

  // ---- Batch Export ----
  _batchExportMode: false,

  toggleBatchExport() {
    this._batchExportMode = !this._batchExportMode;
    const checks = document.querySelectorAll('.batch-export-check');
    const selectAllBtn = document.getElementById('btn-select-all');
    const exportBtn = document.getElementById('btn-batch-export');
    const executeBtn = document.getElementById('btn-execute-export');
    checks.forEach(cb => { cb.style.display = this._batchExportMode ? '' : 'none'; cb.checked = false; });
    if (selectAllBtn) selectAllBtn.style.display = this._batchExportMode ? '' : 'none';
    if (executeBtn) executeBtn.style.display = this._batchExportMode ? '' : 'none';
    if (exportBtn) exportBtn.textContent = this._batchExportMode ? I18n.t('batchExportCancel') : ('📤 ' + I18n.t('batchExportBtn'));
  },

  toggleSelectAll() {
    const checks = document.querySelectorAll('.batch-export-check');
    const allChecked = Array.from(checks).every(cb => cb.checked);
    checks.forEach(cb => { cb.checked = !allChecked; });
    document.getElementById('btn-select-all').textContent = allChecked ? ('☑ ' + I18n.t('batchExportSelectAll')) : ('☐ ' + I18n.t('batchExportSelectAll'));
  },

  async executeBatchExport() {
    const checkedCards = [];
    document.querySelectorAll('.batch-export-check').forEach(cb => {
      if (cb.checked) checkedCards.push(cb.dataset.cardId);
    });
    if (checkedCards.length === 0) {
      Utils.showToast(I18n.t('batchExportNoSelection'), I18n.t('error'));
      return;
    }

    // Ask user for destination folder
    const folder = await window.electronAPI.selectFolder();
    if (!folder) return;

    let exported = 0;
    let failed = 0;
    let skipped = 0;
    const usedNames = new Set(); // Track used filenames to avoid collision

    for (const cardId of checkedCards) {
      const card = Store.getCard(cardId);
      if (!card) continue;
      const exportData = {
        version: '1.0',
        card: {
          title: card.title,
          content: card.content,
          tags: card.tags || [],
          blanks: (card.blanks || []).map(b => ({
            start: b.start, end: b.end,
            correctCount: 0, wrongCount: 0, lastCorrectDate: null
          }))
        }
      };
      // Generate unique filename: if title collides, append (2), (3), etc.
      const baseName = (card.title || card.id).replace(/[<>:"/\\|?*]/g, '_');
      let fileName = baseName + '.idbcard';
      let counter = 1;
      while (usedNames.has(fileName)) {
        counter++;
        fileName = baseName + '(' + counter + ').idbcard';
        if (counter > 100) { failed++; break; } // Safety limit
      }
      if (counter > 100) continue;
      usedNames.add(fileName);
      try {
        await window.electronAPI.writeFile({ filePath: folder + '/' + fileName, content: JSON.stringify(exportData, null, 2) });
        exported++;
      } catch (e) { failed++; console.error('Export failed:', card.title, e); }
    }
    // Save last export path
    localStorage.setItem('lastExportPath', folder);
    this._batchExportMode = false;
    Utils.showToast(
      failed > 0
        ? I18n.t('batchExportSuccessWithFailed', {count: exported, path: folder, failed: failed})
        : I18n.t('batchExportSuccess', {count: exported, path: folder}),
      exported > 0 ? I18n.t('success') : I18n.t('error')
    );
    App.refresh();
  },

  openStudy(cardId) {
    Utils.showModal(I18n.t('selectStudyMode'), `
      <div class="flex flex-col gap-md" style="text-align:center;">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('selectStudyModeHint')}</p>
        <div style="display:flex;gap:12px;justify-content:center;">
          <button class="btn btn-primary" id="mode-recite-btn" style="flex:1;max-width:180px;padding:16px;">
            <div style="font-size:28px;">👀</div>
            <div style="font-size:15px;font-weight:600;margin-top:4px;">${I18n.t('reciteMode')}</div>
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">${I18n.t('clickToReveal')}</div>
          </button>
          <button class="btn btn-primary" id="mode-dictation-btn" style="flex:1;max-width:180px;padding:16px;">
            <div style="font-size:28px;">✍️</div>
            <div style="font-size:15px;font-weight:600;margin-top:4px;">${I18n.t('dictationMode')}</div>
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">${I18n.t('typeToAnswer')}</div>
          </button>
        </div>
      </div>
    `, () => {}, '');
    setTimeout(() => {
      const overlay = document.querySelector('.modal-overlay');
      document.getElementById('mode-recite-btn')?.addEventListener('click', () => {
        overlay?.remove();
        StudyPage.openCard(cardId, -1, 'recite');
      });
      document.getElementById('mode-dictation-btn')?.addEventListener('click', () => {
        overlay?.remove();
        StudyPage.openCard(cardId, -1, 'dictation');
      });
      const footer = document.querySelector('.modal-footer');
      if (footer) footer.style.display = 'none';
    }, 50);
  },

  resumeStudy(cardId) {
    const archive = Store.loadArchive(cardId);
    if (!archive) {
      // No archive — start fresh with mode selection
      this.openStudy(cardId);
      return;
    }
    // Open directly with archived mode (no mode selection modal)
    StudyPage.openCardWithMode(cardId, archive.mode || 'dictation', true);
  },

  restartStudy(cardId) {
    Utils.showModal(I18n.t('confirmRestartTitle'), `
      <p>${I18n.t('confirmRestartMsg')}</p>
      <p style="font-size:13px;color:var(--text-hint);margin-top:8px;">${I18n.t('confirmRestartHint')}</p>
    `, () => {
      Store.clearArchive(cardId);
      // Show mode selection
      this.openStudy(cardId);
    }, I18n.t('confirmRestart'));
  },

  showCardMenu(event, cardId) {
    event.preventDefault();
    event.stopPropagation();
    Utils.showContextMenu([
      { label: I18n.t('menuEditCard'), onClick: () => LibraryPage.editCard(cardId) },
      { label: I18n.t('menuStartStudy'), onClick: () => LibraryPage.openStudy(cardId) },
      '-',
      { label: I18n.t('menuDeleteCard'), danger: true, onClick: () => LibraryPage.deleteCard(cardId) }
    ], event.clientX, event.clientY);
  },

  editCard(cardId) {
    const card = Store.getCard(cardId);
    if (!card) return;

    const allTags = Utils.getAllTags(Store.getCards());
    const existingTagsHtml = allTags.length > 0
      ? `<div class="flex gap-sm flex-wrap mb-md">
           ${allTags.map(t => `<span class="tag" onclick="document.getElementById('edit-card-tags').value += '${Utils.escapeHtml(t)} '">${Utils.escapeHtml(t)}</span>`).join('')}
         </div>`
      : '';

    Utils.showModal(I18n.t('editCardTitle'), `
      <div class="flex flex-col gap-md">
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardTitle')}</label>
          <input type="text" class="input" id="edit-card-title" value="${Utils.escapeHtml(card.title || '')}">
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardContent')}</label>
          <textarea class="input" id="edit-card-content" style="height:200px;" maxlength="5000">${Utils.escapeHtml(card.content)}</textarea>
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('cardTags')}</label>
          <input type="text" class="input" id="edit-card-tags" value="${Utils.escapeHtml((card.tags || []).join(', '))}">
          ${existingTagsHtml}
        </div>
      </div>
    `, (overlay) => {
      const title = overlay.querySelector('#edit-card-title').value.trim();
      const content = overlay.querySelector('#edit-card-content').value.trim();
      const tagsInput = overlay.querySelector('#edit-card-tags').value.trim();

      if (!content) {
        Utils.showToast(I18n.t('contentCannotBeEmpty'), I18n.t('error'));
        return false;
      }

      // If content changed, clear blanks (positions may be invalid)
      const needsBlankReset = content !== card.content;

      const updates = {
        title: title || Utils.autoTitle(content),
        content: content,
        tags: Utils.parseTags(tagsInput),
        lastAccessTime: new Date().toISOString()
      };

      if (needsBlankReset) {
        updates.blanks = [];
      }

      Store.updateCard(cardId, updates).then(() => {
        Utils.showToast(I18n.t('cardUpdated') + (needsBlankReset ? I18n.t('blanksClearedOnContentChange') : ''), I18n.t('success'));
        App.refresh();
      });
    }, I18n.t('save'));
  },

  async exportCard(cardId) {
    const card = Store.getCard(cardId);
    if (!card) return;

    const exportData = {
      version: 1,
      card: {
        title: card.title,
        content: card.content,
        tags: card.tags || [],
        blanks: (card.blanks || []).map(b => ({ start: b.start, end: b.end }))
      }
    };

    const defaultName = (card.title || I18n.t('noTitle')) + '.idbcard';
    const filePath = await window.electronAPI.saveFileDialog({
      defaultName,
      filters: [
        { name: I18n.t('fileFilterIdbCard'), extensions: ['idbcard'] },
        { name: I18n.t('fileFilterJson'), extensions: ['json'] }
      ]
    });
    if (!filePath) return;
    const result = await window.electronAPI.writeFile({
      filePath,
      content: JSON.stringify(exportData, null, 2)
    });
    if (result.success) {
      Utils.showToast(I18n.t('cardExported') + ' ' + defaultName, I18n.t('success'));
    } else {
      Utils.showToast(I18n.t('exportFailed') + ' ' + result.error, I18n.t('error'));
    }
  },

  async importCard() {
    const result = await window.electronAPI.openFileDialog([
      { name: I18n.t('fileFilterIdbCard'), extensions: ['idbcard', 'json'] }
    ]);
    if (!result) return;
    if (result.error) { Utils.showToast(result.error, I18n.t('error')); return; }

    const fileResult = await window.electronAPI.readFile(result.filePath);
    if (!fileResult.success) {
      Utils.showToast(I18n.t('readFileFailed') + ' ' + fileResult.error, I18n.t('error'));
      return;
    }

    let importData;
    try {
      importData = JSON.parse(fileResult.content);
    } catch (e) {
      Utils.showToast(I18n.t('invalidJsonFormat'), I18n.t('error'));
      return;
    }

    if (!importData.card || !importData.card.content) {
      Utils.showToast(I18n.t('invalidCardFormat'), I18n.t('error'));
      return;
    }

    const src = importData.card;
    // Use filename (without extension) as title; fallback to original title or auto-title
    const fileName = (result.fileName || '').replace(/\.(idbcard|json)$/i, '');
    const rawTitle = fileName || src.title || Utils.autoTitle(src.content);
    // Avoid duplicate titles
    const existingTitles = new Set(Store.getCards().map(c => c.title));
    let title = rawTitle;
    if (existingTitles.has(title)) {
      let n = 2;
      while (existingTitles.has(title + ' (' + n + ')')) n++;
      title = title + ' (' + n + ')';
    }
    const card = {
      id: Utils.generateId(),
      title: title,
      content: src.content,
      tags: src.tags || [],
      blanks: (src.blanks || []).map(b => ({
        start: b.start,
        end: b.end,
        correctCount: 0,
        wrongCount: 0,
        lastCorrectDate: null
      })),
      lastStudyDate: null,
      nextReviewDate: null,
      createTime: new Date().toISOString(),
      lastAccessTime: new Date().toISOString()
    };

    await Store.addCard(card);
    Utils.showToast(I18n.t('cardImported') + ' ' + card.title, I18n.t('success'));
    App.refresh();
  },

  async batchImportCards() {
    const files = await window.electronAPI.openFilesDialog([
      { name: I18n.t('fileFilterIdbCard'), extensions: ['idbcard', 'json'] }
    ]);
    if (!files || files.length === 0) return;

    let imported = 0;
    let failed = 0;
    const total = files.length;

    Utils.showToast(I18n.t('batchImportProgress') + ` 0/${total}...`, '');

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const fileResult = await window.electronAPI.readFile(file.filePath);
        if (!fileResult.success) { failed++; continue; }

        let importData;
        try {
          importData = JSON.parse(fileResult.content);
        } catch (e) { failed++; continue; }

        if (!importData.card || !importData.card.content) { failed++; continue; }

        const src = importData.card;
        // Use filename (without extension) as title; fallback to original title or auto-title
        const fileName = (file.fileName || '').replace(/\.(idbcard|json)$/i, '');
        const rawTitle = fileName || src.title || Utils.autoTitle(src.content);
        // Avoid duplicate titles
        const existingTitles = new Set(Store.getCards().map(c => c.title));
        let title = rawTitle;
        if (existingTitles.has(title)) {
          let n = 2;
          while (existingTitles.has(title + ' (' + n + ')')) n++;
          title = title + ' (' + n + ')';
        }
        const card = {
          id: Utils.generateId(),
          title: title,
          content: src.content,
          tags: src.tags || [],
          blanks: (src.blanks || []).map(b => ({
            start: b.start,
            end: b.end,
            correctCount: 0,
            wrongCount: 0,
            lastCorrectDate: null
          })),
          lastStudyDate: null,
          nextReviewDate: null,
          createTime: new Date().toISOString(),
          lastAccessTime: new Date().toISOString()
        };

        await Store.addCard(card);
        imported++;
      } catch (e) {
        failed++;
      }

      // Update progress toast every few files
      if ((i + 1) % 3 === 0 || i === files.length - 1) {
        Utils.showToast(I18n.t('batchImportProgress') + ` ${imported}/${total}` + (failed > 0 ? ` (${failed} ` + I18n.t('batchImportFailed') + `)` : '') + '...', '');
      }
    }

    Utils.showToast(I18n.t('batchImportComplete') + ' ' + imported + ' ' + I18n.t('batchImportFailCount') + ' ' + failed + ' ' + I18n.t('batchImportUnit'), imported > 0 ? I18n.t('success') : I18n.t('error'));
    App.refresh();
  },

  deleteCard(cardId) {
    const card = Store.getCard(cardId);
    if (!card) return;

    Utils.showModal(I18n.t('confirmDeleteTitle'), `
      <p>确定要删除卡片 "<b>${Utils.escapeHtml(card.title)}</b>" 吗？</p>
      <p style="color:#FA5151;font-size:13px;margin-top:8px;">${I18n.t('confirmDeleteMsg')}</p>
    `, () => {
      Store.deleteCard(cardId).then(() => {
        Utils.showToast(I18n.t('cardDeleted'), I18n.t('success'));
        App.refresh();
      });
    }, I18n.t('confirmDelete'));
  }
};
