/**
 * 数据存储层 - 账号隔离
 */
const Store = {
  _data: null,
  _settings: null,
  _dataPath: '',
  _username: null,

  async init(username) {
    this._username = username;
    this._data = await window.electronAPI.loadData(username);
    this._settings = await window.electronAPI.loadSettings(username);
    this._dataPath = await window.electronAPI.getDataPath();
  },

  get username() { return this._username; },

  get data() { return this._data; },
  get settings() { return this._settings; },

  async saveData() {
    return await window.electronAPI.saveData(this._username, this._data);
  },

  async saveSettings() {
    return await window.electronAPI.saveSettings(this._username, this._settings);
  },

  async getDataPath() {
    this._dataPath = await window.electronAPI.getDataPath();
    return this._dataPath;
  },

  // ========== Card CRUD ==========
  getCards() { return this._data.cards || []; },

  getCard(id) { return (this._data.cards || []).find(c => c.id === id); },

  async addCard(card) {
    if (!this._data.cards) this._data.cards = [];
    this._data.cards.push(card);
    return this.saveData();
  },

  async updateCard(id, updates) {
    const idx = (this._data.cards || []).findIndex(c => c.id === id);
    if (idx === -1) return false;
    Object.assign(this._data.cards[idx], updates);
    return this.saveData();
  },

  async deleteCard(id) {
    this._data.cards = (this._data.cards || []).filter(c => c.id !== id);
    if (this._data.lastStudyCardId === id) {
      this._data.lastStudyCardId = null;
    }
    return this.saveData();
  },

  getCardProgress(card) {
    if (!card.blanks || card.blanks.length === 0) return 0;
    const completed = card.blanks.filter(b => b.correctCount > 0).length;
    return Math.round((completed / card.blanks.length) * 100);
  },

  getOverallProgress() {
    const cards = this.getCards();
    let totalCorrect = 0;
    let totalAttempts = 0;
    for (const card of cards) {
      for (const blank of (card.blanks || [])) {
        totalCorrect += blank.correctCount || 0;
        totalAttempts += (blank.correctCount || 0) + (blank.wrongCount || 0);
      }
    }
    return totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  },

  isCardCompletedToday(card) {
    if (!card.blanks || card.blanks.length === 0) return false;
    const today = new Date().toISOString().split('T')[0];
    return card.blanks.every(b => b.lastCorrectDate === today);
  },

  getTodayCompletedCount() {
    const cards = this.getCards();
    return cards.filter(c => this.isCardCompletedToday(c)).length;
  },

  getTotalCards() { return this.getCards().length; },

  getCardsForReview() {
    const today = new Date().toISOString().split('T')[0];
    return this.getCards().filter(c => c.nextReviewDate && c.nextReviewDate <= today);
  },

  getReviewCount() { return this.getCardsForReview().length; },

  getReviewIntervals() { return this._data.reviewIntervals || [1, 3, 7, 15]; },

  async setReviewIntervals(intervals) {
    this._data.reviewIntervals = intervals;
    return this.saveData();
  },

  getLastStudyCardId() { return this._data.lastStudyCardId; },

  setLastStudyCardId(id) {
    this._data.lastStudyCardId = id;
    return this.saveData();
  },

  saveStudyProgress(cardId, blankIndex) {
    this._data.studyProgress = this._data.studyProgress || {};
    this._data.studyProgress[cardId] = blankIndex;
    this.saveData();
  },

  getStudyProgress(cardId) {
    const progress = (this._data.studyProgress || {})[cardId];
    return progress !== undefined ? progress : -1;
  },

  getWeakPoints() {
    const weakPoints = [];
    const cards = this.getCards();
    for (const card of cards) {
      if (!card.blanks) continue;
      for (let i = 0; i < card.blanks.length; i++) {
        const blank = card.blanks[i];
        const total = blank.correctCount + blank.wrongCount;
        if (total === 0) continue;
        const errorRate = blank.wrongCount / total;
        if (errorRate > 0.3) {
          weakPoints.push({
            cardId: card.id,
            cardTitle: card.title,
            blankIndex: i,
            text: card.content.substring(blank.start, blank.end),
            correctCount: blank.correctCount,
            wrongCount: blank.wrongCount,
            errorRate: Math.round(errorRate * 100),
            lastCorrectDate: blank.lastCorrectDate
          });
        }
      }
    }
    weakPoints.sort((a, b) => b.errorRate - a.errorRate);
    return weakPoints;
  },

  // Daily study stats
  getDailyStats() {
    return this._data.dailyStats || [];
  },

  recordDailyStat(studySeconds, totalAnswers, correctAnswers) {
    const today = new Date().toISOString().split('T')[0];
    if (!this._data.dailyStats) this._data.dailyStats = [];
    const existing = this._data.dailyStats.find(s => s.date === today);
    if (existing) {
      existing.studySeconds += studySeconds;
      existing.totalAnswers += totalAnswers;
      existing.correctAnswers += correctAnswers;
    } else {
      this._data.dailyStats.push({
        date: today,
        studySeconds,
        totalAnswers,
        correctAnswers
      });
    }
    // Keep only last 90 days
    if (this._data.dailyStats.length > 90) {
      this._data.dailyStats = this._data.dailyStats.slice(-90);
    }
    return this.saveData();
  },

  getTodayStudySeconds() {
    const today = new Date().toISOString().split('T')[0];
    const stats = this.getDailyStats();
    const todayStats = stats.find(s => s.date === today);
    return todayStats ? todayStats.studySeconds : 0;
  },

  getTotalStudySeconds() {
    const stats = this.getDailyStats();
    return stats.reduce((sum, s) => sum + (s.studySeconds || 0), 0);
  },

  async updateCardReviewSchedule(cardId) {
    const card = this.getCard(cardId);
    if (!card) return;
    const intervals = this.getReviewIntervals();
    if (!intervals || intervals.length === 0) return;
    const today = new Date().toISOString().split('T')[0];
    card.lastStudyDate = today;
    const nextInterval = intervals[0];
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + nextInterval);
    card.nextReviewDate = nextDate.toISOString().split('T')[0];
    return this.saveData();
  },

  // ========== Study Archives ==========
  saveArchive(cardId, archive) {
    if (!this._data.studyArchives) this._data.studyArchives = {};
    this._data.studyArchives[cardId] = archive;
    return this.saveData();
  },

  loadArchive(cardId) {
    return (this._data.studyArchives || {})[cardId] || null;
  },

  clearArchive(cardId) {
    if (this._data.studyArchives) {
      delete this._data.studyArchives[cardId];
      return this.saveData();
    }
  },

  hasArchive(cardId) {
    return !!((this._data.studyArchives || {})[cardId]);
  },

  // ========== Avatar stored in user data ==========
  async updateUserMeta(updates) {
    if (!this._data) return;
    Object.assign(this._data, updates);
    return this.saveData();
  }
};
