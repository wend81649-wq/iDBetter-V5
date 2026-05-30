/**
 * 首页模块
 */
const HomePage = {
  render() {
    const totalCards = Store.getTotalCards();
    const todayCompleted = Store.getTodayCompletedCount();
    const reviewCount = Store.getReviewCount();
    const overallProgress = Store.getOverallProgress();
    const lastStudyInfo = this._getLastStudyInfo();
    const todayStudySeconds = Store.getTodayStudySeconds();
    const totalStudySeconds = Store.getTotalStudySeconds();
    const recentCards = Store.getCards()
      .sort((a, b) => new Date(b.lastAccessTime || b.createTime) - new Date(a.lastAccessTime || a.createTime))
      .slice(0, 6);

    const progressPercent = totalCards > 0 ? Math.round((todayCompleted / totalCards) * 100) : 0;

    let recentCardsHtml = '';
    if (recentCards.length > 0) {
      recentCardsHtml = recentCards.map(card => {
        const progress = Store.getCardProgress(card);
        const tags = (card.tags || []).map(t => `<span class="tag">${Utils.escapeHtml(t)}</span>`).join('');
        return `
          <div class="card" data-card-id="${card.id}" onclick="HomePage.openCard('${card.id}')">
            <div class="card-title">${Utils.escapeHtml(card.title || I18n.t('noTitle'))}</div>
            <div class="card-meta">
              ${tags}
              <span>${Utils.formatDate(card.lastAccessTime || card.createTime)}</span>
            </div>
            <div class="card-progress">
              <div class="card-progress-bar" style="width:${progress}%"></div>
            </div>
          </div>
        `;
      }).join('');
    } else {
      recentCardsHtml = `
        <div class="empty-state">
          <div class="empty-icon">📝</div>
          <div class="empty-text">${I18n.t('noCards')}</div>
          <button class="btn btn-primary btn-round" onclick="HomePage.createCard()">+ ${I18n.t('newCard')}</button>
        </div>
      `;
    }

    return `
      <!-- 欢迎卡片 -->
      <div class="card" style="background: linear-gradient(135deg, #E8F7EF 0%, #D4F5E3 100%); border: none; margin-bottom: 24px;">
        <div style="display: flex; align-items: center; gap: 24px;">
          <div class="progress-ring" style="width:80px;height:80px;">
            <svg width="80" height="80" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="34" fill="none" stroke="#D5D5D5" stroke-width="6"/>
              <circle cx="40" cy="40" r="34" fill="none" stroke="#07C160" stroke-width="6"
                stroke-dasharray="${progressPercent * 2.136} 213.6" stroke-linecap="round"/>
            </svg>
            <div class="progress-ring-text" style="font-size:16px;">${progressPercent}%</div>
          </div>
          <div style="flex:1;">
            <div style="font-size:16px;font-weight:600;margin-bottom:4px;">${I18n.t('todayProgress')}</div>
            <div style="color:var(--text-secondary);font-size:13px;">
              ${I18n.t('completed')} <b style="color:var(--primary);">${todayCompleted}</b> / ${totalCards} ${I18n.t('unitCards')}
            </div>
            <div style="color:var(--text-secondary);font-size:13px;margin-top:4px;">
              ${reviewCount > 0
                ? `${I18n.t('reviewPending')} <b style="color:#FA5151;">${reviewCount}</b> ${I18n.t('cardsPendingReview')}`
                : I18n.t('noReviewNeeded')}
            </div>
          </div>
          <button class="btn btn-primary btn-round btn-lg" onclick="HomePage.continueStudy()">
            ${I18n.t('continueStudy')}
          </button>
        </div>
        <div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(0,0,0,0.08);display:flex;flex-wrap:wrap;gap:16px;font-size:12px;color:var(--text-secondary);">
          <div>
            ${I18n.t('overallMastery')}: <b style="color:var(--primary);">${overallProgress}%</b>
            <span style="font-size:10px;color:var(--text-hint);">（${I18n.t('allBlanksAccuracy')}）</span>
          </div>
          ${lastStudyInfo ? `
            <div style="cursor:pointer;text-decoration:underline;" onclick="HomePage.resumeLastStudy()">
              📍 ${I18n.t('lastStudiedDetail', { title: Utils.escapeHtml(lastStudyInfo.cardTitle), num: lastStudyInfo.blankNum })}
            </div>
          ` : ''}
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(0,0,0,0.08);display:flex;flex-wrap:wrap;gap:16px;font-size:12px;color:var(--text-secondary);">
          <div>⏱ ${I18n.t('todayStudy')}: <b style="color:var(--primary);">${Utils.formatStudyTime(todayStudySeconds)}</b></div>
          <div>📊 ${I18n.t('totalStudy')}: <b style="color:var(--primary);">${Utils.formatStudyTime(totalStudySeconds)}</b></div>
        </div>
      </div>

      <!-- 快捷入口 -->
      <div style="display:flex;gap:16px;margin-bottom:24px;">
        <div class="card" style="flex:1;text-align:center;padding:20px;max-width:160px;"
             onclick="HomePage.createCard()">
          <div style="font-size:32px;margin-bottom:8px;">➕</div>
          <div style="font-size:14px;font-weight:500;">${I18n.t('newCard')}</div>
        </div>
        <div class="card" style="flex:1;text-align:center;padding:20px;max-width:160px;"
             onclick="App.navigateTo('library')">
          <div style="font-size:32px;margin-bottom:8px;">📁</div>
          <div style="font-size:14px;font-weight:500;">${I18n.t('myLibrary')}</div>
        </div>
      </div>

      <!-- 最近学习 -->
      <div style="margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:8px;">
          <h3 style="font-size:15px;font-weight:600;">${I18n.t('recentStudy')}</h3>
          <button class="btn btn-icon btn-sm" onclick="HomePage.refreshData()" title="${I18n.t('refresh')}" style="font-size:14px;padding:2px 6px;">🔄</button>
        </div>
        <button class="btn btn-text btn-sm" onclick="App.navigateTo('library')">${I18n.t('viewAll')}</button>
      </div>
      <div class="grid-auto">
        ${recentCardsHtml}
      </div>
    `;
  },

  init() {
    // Home page has no special init logic beyond rendering
  },

  refreshData() {
    App.refresh();
    Utils.showToast(I18n.t('homeDataRefreshed'), 'success');
  },

  createCard() {
    // Navigate to library and trigger new card
    App.navigateTo('library');
    setTimeout(() => {
      if (typeof LibraryPage !== 'undefined' && LibraryPage.showNewCardModal) {
        LibraryPage.showNewCardModal();
      }
    }, 100);
  },

  openCard(cardId) {
    // Navigate to card detail (editor/study)
    if (typeof EditorPage !== 'undefined') {
      EditorPage.openCard(cardId);
    }
  },

  continueStudy() {
    const lastId = Store.getLastStudyCardId();
    // Check for saved study progress first
    const saved = StudyPage._loadLegacyProgress();
    if (saved && saved.cardId) {
      const card = Store.getCard(saved.cardId);
      if (card) {
        StudyPage.openCard(saved.cardId, -1, saved.mode || 'dictation');
        return;
      }
    }
    if (lastId) {
      const card = Store.getCard(lastId);
      if (card) {
        StudyPage.openCard(lastId, -1, 'dictation');
        return;
      }
    }
    // Fallback: open first card
    const cards = Store.getCards();
    if (cards.length > 0) {
      StudyPage.openCard(cards[0].id, -1, 'dictation');
    } else {
      Utils.showToast(I18n.t('noCards'), '');
    }
  },

  _getLastStudyInfo() {
    const progress = StudyPage._loadLegacyProgress();
    if (!progress || !progress.cardId) return null;
    const card = Store.getCard(progress.cardId);
    if (!card) return null;
    const sortedIdx = progress.currentBlankIndex;
    return {
      cardId: progress.cardId,
      cardTitle: card.title || I18n.t('noTitle'),
      blankNum: sortedIdx >= 0 ? sortedIdx + 1 : 1,
      mode: progress.mode || 'dictation'
    };
  },

  resumeLastStudy() {
    const info = this._getLastStudyInfo();
    if (info) {
      StudyPage.openCard(info.cardId, -1, info.mode);
    } else {
      this.continueStudy();
    }
  }
};
