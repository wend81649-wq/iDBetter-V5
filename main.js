const { app, BrowserWindow, ipcMain, screen, dialog, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Password utilities (PBKDF2 with 100000 iterations)
const PBKDF2_ITERATIONS = 100000;
const PBKDF2_KEYLEN = 64;
const PBKDF2_DIGEST = 'sha512';

function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST).toString('hex');
}
function generateSalt() {
  return crypto.randomBytes(32).toString('hex');
}
function hashAnswer(answer, salt) {
  return crypto.pbkdf2Sync(answer, salt, PBKDF2_ITERATIONS, PBKDF2_KEYLEN, PBKDF2_DIGEST).toString('hex');
}
// Legacy hash for backward compatibility
function hashPasswordLegacy(password, salt) {
  return crypto.createHash('sha256').update(password + salt).digest('hex');
}

// Lazy-load heavy modules with fallback resolution for packaged app
let _mammoth = null;
let _pdfParse = null;
function getMammoth() {
  if (_mammoth) return _mammoth;
  try { _mammoth = require('mammoth'); } catch (e) {
    try { _mammoth = require(path.join(__dirname, 'node_modules', 'mammoth')); } catch (e2) {
      throw new Error('mammoth 模块未安装，请运行 npm install');
    }
  }
  return _mammoth;
}
function getPdfParse() {
  if (_pdfParse) return _pdfParse;
  try { _pdfParse = require('pdf-parse'); } catch (e) {
    try { _pdfParse = require(path.join(__dirname, 'node_modules', 'pdf-parse')); } catch (e2) {
      throw new Error('pdf-parse 模块未安装，请运行 npm install');
    }
  }
  return _pdfParse;
}

let mainWindow = null;
let fullscreenStudyWindow = null;
let reminderTimer = null;
let lastReminderMinute = -1;
let userDataPath = path.join(app.getPath('appData'), 'iDBetter');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getUserDir(username) {
  return path.join(userDataPath, 'users', username);
}

function getUserDataPath(username) {
  return path.join(getUserDir(username), 'data.json');
}

function getUserSettingsPath(username) {
  return path.join(getUserDir(username), 'settings.json');
}

function getAccountsFilePath() {
  return path.join(userDataPath, 'accounts.json');
}

function getAppConfigPath() {
  return path.join(userDataPath, 'app_config.json');
}

function loadJSON(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
  } catch (e) { console.error('Load error:', filePath, e.message); }
  return null;
}

function saveJSON(filePath, data) {
  ensureDir(path.dirname(filePath));
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) { console.error('Save error:', filePath, e.message); return false; }
}

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function getDefaultData(userId) {
  return {
    userId,
    reviewIntervals: [1, 3, 7, 15],
    cards: [],
    lastStudyCardId: null
  };
}

function getDefaultSettings() {
  return {
    studyFontSize: 16,
    studyFontColor: '#111111',
    studyFontFamily: '微软雅黑',
    studyParagraphMargin: 12,
    studyLineHeight: 1.6,
    darkMode: false
  };
}

function getDefaultAppConfig() {
  return {
    alwaysOnTop: false,
    dataPath: userDataPath
  };
}

// ===================== Auto-Import .idbcard =====================
function getAutoImportTrackPath() {
  return path.join(userDataPath, 'autoimport_track.json');
}

function loadAutoImportTrack() {
  try {
    const p = getAutoImportTrackPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch (e) { /* ignore */ }
  return { importedHashes: [], importedFiles: [] };
}

function saveAutoImportTrack(track) {
  ensureDir(userDataPath);
  fs.writeFileSync(getAutoImportTrackPath(), JSON.stringify(track, null, 2), 'utf-8');
}

function autoImportCards() {
  const execDir = path.dirname(process.execPath);
  const autoImportDir = path.join(execDir, 'AutoImport');
  if (!fs.existsSync(autoImportDir)) return 0;

  let files;
  try {
    files = fs.readdirSync(autoImportDir).filter(f => f.endsWith('.idbcard'));
  } catch (e) { return 0; }
  if (files.length === 0) return 0;

  const track = loadAutoImportTrack();
  const accounts = loadJSON(getAccountsFilePath()) || [];
  let imported = 0;

  for (const file of files) {
    const filePath = path.join(autoImportDir, file);
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const fileHash = crypto.createHash('sha256').update(content).digest('hex');

      // Skip if already imported
      if (track.importedHashes.includes(fileHash) || track.importedFiles.includes(file)) {
        continue;
      }

      const importData = JSON.parse(content);
      if (!importData.card || !importData.card.content) continue;

      const src = importData.card;
      const title = src.title || '';

      // Check for title duplicates across all accounts
      let titleExists = false;
      for (const acc of accounts) {
        const userData = loadJSON(getUserDataPath(acc.username));
        if (userData && userData.cards) {
          if (userData.cards.some(c => c.title === title && title !== '')) {
            titleExists = true;
            break;
          }
        }
      }

      if (titleExists && title) {
        if (mainWindow) {
          mainWindow.webContents.send('autoimport:toast', {
            message: `"${title}" 已存在，请修改文件名后重试`,
            type: 'error'
          });
        }
        continue;
      }

      // Import into each account
      if (accounts.length === 0) continue;
      for (let i = 0; i < accounts.length; i++) {
        const acc = accounts[i];
        const userData = loadJSON(getUserDataPath(acc.username));
        if (!userData) continue;
        if (!userData.cards) userData.cards = [];

        const newCard = {
          id: generateUUID(),
          title: title || src.content.substring(0, 20).trim(),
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

        userData.cards.push(newCard);
        saveJSON(getUserDataPath(acc.username), userData);
      }

      track.importedHashes.push(fileHash);
      track.importedFiles.push(file);
      imported++;
    } catch (e) {
      console.error('Auto-import error for', file, e.message);
    }
  }

  if (imported > 0) {
    saveAutoImportTrack(track);
  }
  return imported;
}

// ===================== Reminder Checker =====================
function getReminderPath() {
  return path.join(userDataPath, 'reminder.json');
}

function loadReminder() {
  try {
    const p = getReminderPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch (e) { /* ignore */ }
  return { enabled: false, hour: 9, minute: 0, message: '' };
}

function startReminderChecker() {
  if (reminderTimer) clearInterval(reminderTimer);
  reminderTimer = setInterval(() => {
    if (!mainWindow) return;
    try {
      const data = loadReminder();
      if (!data.enabled) return;
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const reminderMinutes = (data.hour || 9) * 60 + (data.minute || 0);
      if (currentMinutes === reminderMinutes && currentMinutes !== lastReminderMinute) {
        lastReminderMinute = currentMinutes;
        // Count cards due today
        let count = 0;
        const currentUser = data.currentUser;
        if (currentUser) {
          const userData = loadJSON(getUserDataPath(currentUser));
          if (userData && userData.cards) {
            const today = new Date().toISOString().split('T')[0];
            count = userData.cards.filter(c => c.nextReviewDate && c.nextReviewDate <= today).length;
          }
        }
        const body = (data.message || '该背诵了！今日待复习 {count} 张卡片').replace('{count}', count);
        // Desktop notification
        const notification = new Notification({
          title: 'iDBetter 学习提醒',
          body: body,
          icon: path.join(__dirname, 'build', 'iconbook.ico')
        });
        notification.on('click', () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
            mainWindow.webContents.send('navigate', 'home');
          }
        });
        notification.show();
        // Taskbar flash
        if (mainWindow) mainWindow.flashFrame(true);
        // Toast popup in renderer
        if (mainWindow) {
          mainWindow.webContents.send('reminder:trigger', { body, count });
        }
      }
      if (currentMinutes !== reminderMinutes) {
        lastReminderMinute = -1;
      }
    } catch (e) { /* silent */ }
  }, 30000); // check every 30 seconds
}

// ===================== Window Management =====================

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: 'iDBetter',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    show: false,
    backgroundColor: '#F5F5F5',
    frame: false,
    autoHideMenuBar: true
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    // Apply saved alwaysOnTop
    const cfg = loadJSON(getAppConfigPath()) || getDefaultAppConfig();
    if (cfg.alwaysOnTop) {
      mainWindow.setAlwaysOnTop(true);
    }
  });

  mainWindow.on('maximize', () => {
    mainWindow.webContents.send('window-state-changed', 'maximized');
  });

  mainWindow.on('unmaximize', () => {
    mainWindow.webContents.send('window-state-changed', 'normal');
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createFullscreenStudyWindow(cardData) {
  if (fullscreenStudyWindow) {
    fullscreenStudyWindow.focus();
    fullscreenStudyWindow.webContents.send('study:card-data', cardData);
    return;
  }

  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  fullscreenStudyWindow = new BrowserWindow({
    width, height,
    minWidth: 800,
    minHeight: 600,
    title: 'iDBetter - 背诵模式',
    frame: false,
    fullscreenable: true,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    show: false,
    parent: mainWindow
  });

  fullscreenStudyWindow.loadFile(path.join(__dirname, 'src', 'study-fullscreen.html'));

  fullscreenStudyWindow.once('ready-to-show', () => {
    fullscreenStudyWindow.show();
    fullscreenStudyWindow.webContents.send('study:card-data', cardData);
  });

  fullscreenStudyWindow.on('closed', () => {
    fullscreenStudyWindow = null;
    if (mainWindow) {
      mainWindow.webContents.send('study:window-closed');
    }
  });
}

// ===================== IPC Handlers =====================

function setupIPC() {
  // ---- Account Management ----
  ipcMain.handle('accounts:list', () => {
    const accounts = loadJSON(getAccountsFilePath()) || [];
    // Strip sensitive data, add hasPassword flag
    return accounts.map(a => ({
      username: a.username,
      userId: a.userId,
      createTime: a.createTime,
      hasPassword: !!(a.passwordHash && a.salt)
    }));
  });

  ipcMain.handle('accounts:register', (event, { username, password, securityQuestion, securityAnswer }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    if (accounts.find(a => a.username === username)) {
      return { success: false, error: '用户名已存在' };
    }
    const salt = generateSalt();
    const answerSalt = securityAnswer ? generateSalt() : '';
    const account = {
      username,
      userId: generateUUID(),
      passwordHash: password ? hashPassword(password, salt) : '',
      salt: password ? salt : '',
      securityQuestion: securityQuestion || '',
      securityAnswerHash: securityAnswer ? hashAnswer(securityAnswer, answerSalt) : '',
      securityAnswerSalt: securityAnswer ? answerSalt : '',
      createTime: new Date().toISOString()
    };
    accounts.push(account);
    saveJSON(getAccountsFilePath(), accounts);
    // Initialize user data
    saveJSON(getUserDataPath(username), getDefaultData(account.userId));
    saveJSON(getUserSettingsPath(username), getDefaultSettings());
    return { success: true, account };
  });

  ipcMain.handle('accounts:login', (event, { username, password }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    // If account has a password, verify it
    if (account.passwordHash && account.salt) {
      if (!password) {
        return { success: false, error: '请输入密码' };
      }
      // Try PBKDF2 first
      let computedHash = hashPassword(password, account.salt);
      if (computedHash !== account.passwordHash) {
        // Try legacy SHA-256 for backward compatibility
        const legacyHash = hashPasswordLegacy(password, account.salt);
        if (legacyHash === account.passwordHash) {
          // Auto-migrate to PBKDF2
          const newSalt = generateSalt();
          account.passwordHash = hashPassword(password, newSalt);
          account.salt = newSalt;
          saveJSON(getAccountsFilePath(), accounts);
        } else {
          return { success: false, error: '密码错误' };
        }
      }
    } else {
      // Legacy account (no password) — allow login with empty or any password
      // Upgrade: if a password is provided, set it for future logins
      if (password) {
        const salt = generateSalt();
        account.passwordHash = hashPassword(password, salt);
        account.salt = salt;
        saveJSON(getAccountsFilePath(), accounts);
      }
    }
    return { success: true, account };
  });

  ipcMain.handle('accounts:delete', (event, { username }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const idx = accounts.findIndex(a => a.username === username);
    if (idx === -1) {
      return { success: false, error: '账号不存在' };
    }
    accounts.splice(idx, 1);
    saveJSON(getAccountsFilePath(), accounts);
    const userDir = getUserDir(username);
    try {
      if (fs.existsSync(userDir)) {
        fs.rmSync(userDir, { recursive: true, force: true });
      }
    } catch (e) {
      console.error('Failed to delete user data:', e.message);
    }
    return { success: true };
  });

  // Change password
  ipcMain.handle('accounts:changePassword', (event, { username, oldPassword, newPassword }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    // Verify old password
    if (account.passwordHash && account.salt) {
      if (!oldPassword) {
        return { success: false, error: '请输入旧密码' };
      }
      let oldHash = hashPassword(oldPassword, account.salt);
      // Fall back to legacy SHA-256 if PBKDF2 doesn't match
      if (oldHash !== account.passwordHash) {
        oldHash = hashPasswordLegacy(oldPassword, account.salt);
      }
      if (oldHash !== account.passwordHash) {
        return { success: false, error: '旧密码错误' };
      }
    }
    // Set new password
    if (!newPassword) {
      return { success: false, error: '新密码不能为空' };
    }
    const salt = generateSalt();
    account.passwordHash = hashPassword(newPassword, salt);
    account.salt = salt;
    saveJSON(getAccountsFilePath(), accounts);
    return { success: true };
  });

  // Get security question for a username
  ipcMain.handle('accounts:getSecurityQuestion', (event, username) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    if (!account.securityQuestion) {
      return { success: false, error: '该账号未设置密保问题，无法找回密码' };
    }
    return { success: true, question: account.securityQuestion };
  });

  // Verify security answer
  ipcMain.handle('accounts:verifySecurityAnswer', (event, { username, answer }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    if (!account.securityAnswerHash || !account.securityAnswerSalt) {
      return { success: false, error: '未设置密保' };
    }
    const computedHash = hashAnswer(answer, account.securityAnswerSalt);
    if (computedHash !== account.securityAnswerHash) {
      return { success: false, error: '密保答案错误' };
    }
    return { success: true };
  });

  // Reset password after verifying security answer
  ipcMain.handle('accounts:resetPassword', (event, { username, newPassword, answer }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    // Re-verify answer
    if (account.securityAnswerHash && account.securityAnswerSalt) {
      const computedHash = hashAnswer(answer, account.securityAnswerSalt);
      if (computedHash !== account.securityAnswerHash) {
        return { success: false, error: '密保答案错误' };
      }
    } else {
      return { success: false, error: '未设置密保' };
    }
    // Set new password
    if (!newPassword) {
      return { success: false, error: '新密码不能为空' };
    }
    const salt = generateSalt();
    account.passwordHash = hashPassword(newPassword, salt);
    account.salt = salt;
    saveJSON(getAccountsFilePath(), accounts);
    return { success: true };
  });

  // Update security question/answer
  ipcMain.handle('accounts:updateSecurity', (event, { username, question, answer, password }) => {
    let accounts = loadJSON(getAccountsFilePath()) || [];
    const account = accounts.find(a => a.username === username);
    if (!account) {
      return { success: false, error: '账号不存在' };
    }
    // If account has password, verify it first
    if (account.passwordHash && account.salt) {
      if (!password) {
        return { success: false, error: '请输入当前密码验证身份' };
      }
      let computedHash = hashPassword(password, account.salt);
      // Fall back to legacy SHA-256
      if (computedHash !== account.passwordHash) {
        computedHash = hashPasswordLegacy(password, account.salt);
      }
      if (computedHash !== account.passwordHash) {
        return { success: false, error: '密码错误' };
      }
    }
    // Update security question
    if (question && answer) {
      const answerSalt = generateSalt();
      account.securityQuestion = question;
      account.securityAnswerHash = hashAnswer(answer, answerSalt);
      account.securityAnswerSalt = answerSalt;
    } else {
      // Clear security question
      account.securityQuestion = '';
      account.securityAnswerHash = '';
      account.securityAnswerSalt = '';
    }
    saveJSON(getAccountsFilePath(), accounts);
    return { success: true };
  });

  // ---- Data Operations (account-scoped) ----
  ipcMain.handle('data:load', (event, username) => {
    if (!username) return null;
    let data = loadJSON(getUserDataPath(username));
    if (!data) {
      const accounts = loadJSON(getAccountsFilePath()) || [];
      const account = accounts.find(a => a.username === username);
      data = getDefaultData(account ? account.userId : generateUUID());
      saveJSON(getUserDataPath(username), data);
    }
    if (!data.reviewIntervals) data.reviewIntervals = [1, 3, 7, 15];
    if (!data.cards) data.cards = [];
    if (!data.lastStudyCardId) data.lastStudyCardId = null;
    if (!data.dailyStats) data.dailyStats = [];
    return data;
  });

  ipcMain.handle('data:save', (event, username, data) => {
    if (!username) return false;
    return saveJSON(getUserDataPath(username), data);
  });

  // Settings (account-scoped)
  ipcMain.handle('settings:load', (event, username) => {
    if (!username) return getDefaultSettings();
    let settings = loadJSON(getUserSettingsPath(username));
    if (!settings) {
      settings = getDefaultSettings();
      saveJSON(getUserSettingsPath(username), settings);
    }
    return settings;
  });

  ipcMain.handle('settings:save', (event, username, settings) => {
    if (!username) return false;
    return saveJSON(getUserSettingsPath(username), settings);
  });

  // ---- App Config ----
  ipcMain.handle('app:getConfig', () => {
    return loadJSON(getAppConfigPath()) || getDefaultAppConfig();
  });

  ipcMain.handle('app:saveConfig', (event, config) => {
    return saveJSON(getAppConfigPath(), config);
  });

  ipcMain.handle('app:getDataPath', () => {
    const cfg = loadJSON(getAppConfigPath()) || getDefaultAppConfig();
    return cfg.dataPath || userDataPath;
  });

  ipcMain.handle('app:setDataPath', async (event, newPath) => {
    // Migrate all data to new path
    const oldPath = userDataPath;
    if (oldPath === newPath) return { success: true };

    try {
      ensureDir(newPath);
      // Copy all files recursively
      copyDirSync(oldPath, newPath);
      // Update config
      const cfg = loadJSON(getAppConfigPath()) || getDefaultAppConfig();
      cfg.dataPath = newPath;
      saveJSON(getAppConfigPath(), cfg);
      userDataPath = newPath;
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('dialog:selectFolder', async () => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      title: '选择数据存储文件夹'
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle('dialog:saveFile', async (event, { defaultName, filters }) => {
    if (!mainWindow) return null;
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultName,
      filters: filters || [{ name: 'iDBetter卡片', extensions: ['idbcard'] }]
    });
    return result.canceled ? null : result.filePath;
  });

  ipcMain.handle('file:write', async (event, { filePath, content }) => {
    try {
      fs.writeFileSync(filePath, content, 'utf-8');
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle('file:read', async (event, filePath) => {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return { success: true, content };
    } catch (e) {
      return { success: false, error: e.message };
    }
  });

  // ---- Window actions ----
  ipcMain.handle('window:minimize', () => {
    if (mainWindow) mainWindow.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    if (mainWindow) {
      if (mainWindow.isMaximized()) {
        mainWindow.unmaximize();
      } else {
        mainWindow.maximize();
      }
    }
  });

  ipcMain.handle('window:close', () => {
    if (mainWindow) mainWindow.close();
  });

  ipcMain.handle('window:unmaximize', () => {
    if (mainWindow) mainWindow.unmaximize();
  });

  ipcMain.handle('window:isMaximized', () => {
    return mainWindow ? mainWindow.isMaximized() : false;
  });

  ipcMain.handle('window:getState', () => {
    if (!mainWindow) return 'normal';
    return mainWindow.isMaximized() ? 'maximized' : 'normal';
  });

  ipcMain.handle('window:toggleAlwaysOnTop', () => {
    if (!mainWindow) return false;
    const newState = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(newState);
    const cfg = loadJSON(getAppConfigPath()) || getDefaultAppConfig();
    cfg.alwaysOnTop = newState;
    saveJSON(getAppConfigPath(), cfg);
    return newState;
  });

  ipcMain.handle('window:getAlwaysOnTop', () => {
    if (!mainWindow) return false;
    return mainWindow.isAlwaysOnTop();
  });

  // ---- Fullscreen Study ----
  ipcMain.handle('study:open', (event, cardData) => {
    createFullscreenStudyWindow(cardData);
    return true;
  });

  ipcMain.handle('study:close', () => {
    if (fullscreenStudyWindow) {
      fullscreenStudyWindow.close();
    }
    return true;
  });

  ipcMain.handle('study:answer', async (event, { cardId, blankIndex, isCorrect, username }) => {
    const data = loadJSON(getUserDataPath(username));
    if (!data) return null;

    const card = data.cards.find(c => c.id === cardId);
    if (!card || !card.blanks || !card.blanks[blankIndex]) return null;

    if (isCorrect) {
      card.blanks[blankIndex].correctCount++;
      card.blanks[blankIndex].lastCorrectDate = new Date().toISOString().split('T')[0];
    } else {
      card.blanks[blankIndex].wrongCount++;
    }

    // Check if all blanks completed
    const allCorrect = card.blanks.length > 0 && card.blanks.every(b => b.correctCount > 0);
    if (allCorrect) {
      card.lastStudyDate = new Date().toISOString().split('T')[0];
      const intervals = data.reviewIntervals || [1, 3, 7, 15];
      const nextInterval = intervals[Math.min(
        card.blanks.filter(b => b.lastCorrectDate).length - 1,
        intervals.length - 1
      )] || intervals[intervals.length - 1];
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + nextInterval);
      card.nextReviewDate = nextDate.toISOString().split('T')[0];
    }

    saveJSON(getUserDataPath(username), data);
    return card.blanks[blankIndex];
  });

  // ---- File Import (PDF/Word) ----
  ipcMain.handle('file:parse', async (event, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    try {
      if (ext === '.txt') {
        return { success: true, text: fs.readFileSync(filePath, 'utf-8') };
      } else if (ext === '.pdf') {
        const pdfParse = getPdfParse();
        const buffer = fs.readFileSync(filePath);
        const data = await pdfParse(buffer);
        return { success: true, text: data.text };
      } else if (ext === '.docx') {
        const mammoth = getMammoth();
        const result = await mammoth.extractRawText({ path: filePath });
        return { success: true, text: result.value };
      } else if (ext === '.doc') {
        return { success: false, error: '.doc 格式暂不支持，请转换为 .docx 后导入' };
      }
      return { success: false, error: '不支持的文件格式' };
    } catch (e) {
      let hint = '';
      if (e.message) {
        if (e.message.includes('mammoth') || e.message.includes('pdf-parse') || e.message.includes('Cannot find module')) {
          hint = '。请运行 npm install mammoth pdf-parse 安装所需依赖';
        }
      }
      return { success: false, error: e.message + hint };
    }
  });

  ipcMain.handle('dialog:openFiles', async (event, filters) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: filters || [
        { name: 'iDBetter卡片', extensions: ['idbcard', 'json'] }
      ]
    });
    if (result.canceled) return null;
    return result.filePaths.map(fp => ({ filePath: fp, fileName: path.basename(fp) }));
  });

  ipcMain.handle('dialog:openFile', async (event, filters) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: filters || [
        { name: '文档文件', extensions: ['pdf', 'docx', 'doc', 'txt'] }
      ]
    });
    if (result.canceled) return null;
    const filePath = result.filePaths[0];
    const stat = fs.statSync(filePath);
    if (stat.size > 50 * 1024 * 1024) {
      return { error: '文件大小超过50MB限制' };
    }
    return { filePath, fileName: path.basename(filePath), size: stat.size };
  });

  // ---- Reminder ----
  ipcMain.handle('reminder:load', () => {
    return loadReminder();
  });

  ipcMain.handle('reminder:save', (event, data) => {
    try {
      ensureDir(userDataPath);
      fs.writeFileSync(getReminderPath(), JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (e) { return false; }
  });


  // ---- DevTools ----
  ipcMain.on('open-devtools', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.webContents.openDevTools();
  });

  // ---- External links ----
  ipcMain.handle('open-external', (event, url) => {
    const { shell } = require('electron');
    return shell.openExternal(url);
  });
}

// Helper: recursive directory copy
function copyDirSync(src, dest) {
  ensureDir(dest);
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

app.whenReady().then(() => {
  setupIPC();
  const autoImportCount = autoImportCards();
  createWindow();
  startReminderChecker();

  // Notify about auto-import after window is ready
  if (autoImportCount > 0) {
    mainWindow.once('ready-to-show', () => {
      setTimeout(() => {
        mainWindow.webContents.send('autoimport:toast', {
          message: `已自动导入 ${autoImportCount} 张卡片`,
          type: 'success'
        });
      }, 1500);
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});
