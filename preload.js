const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Account operations
  listAccounts: () => ipcRenderer.invoke('accounts:list'),
  register: (username, password, securityQuestion, securityAnswer) => ipcRenderer.invoke('accounts:register', { username, password, securityQuestion, securityAnswer }),
  login: (username, password) => ipcRenderer.invoke('accounts:login', { username, password }),
  deleteAccount: (username) => ipcRenderer.invoke('accounts:delete', { username }),
  changePassword: (username, oldPassword, newPassword) => ipcRenderer.invoke('accounts:changePassword', { username, oldPassword, newPassword }),
  getSecurityQuestion: (username) => ipcRenderer.invoke('accounts:getSecurityQuestion', username),
  verifySecurityAnswer: (username, answer) => ipcRenderer.invoke('accounts:verifySecurityAnswer', { username, answer }),
  resetPassword: (username, newPassword, answer) => ipcRenderer.invoke('accounts:resetPassword', { username, newPassword, answer }),
  updateSecurity: (username, question, answer, password) => ipcRenderer.invoke('accounts:updateSecurity', { username, question, answer, password }),

  // Data operations (account-scoped)
  loadData: (username) => ipcRenderer.invoke('data:load', username),
  saveData: (username, data) => ipcRenderer.invoke('data:save', username, data),

  // Settings operations
  loadSettings: (username) => ipcRenderer.invoke('settings:load', username),
  saveSettings: (username, settings) => ipcRenderer.invoke('settings:save', username, settings),

  // App config
  getAppConfig: () => ipcRenderer.invoke('app:getConfig'),
  saveAppConfig: (config) => ipcRenderer.invoke('app:saveConfig', config),

  // Data path
  getDataPath: () => ipcRenderer.invoke('app:getDataPath'),
  setDataPath: (newPath) => ipcRenderer.invoke('app:setDataPath', newPath),
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),

  // Window controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  unmaximizeWindow: () => ipcRenderer.invoke('window:unmaximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),

  // Window state
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  getWindowState: () => ipcRenderer.invoke('window:getState'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('window:toggleAlwaysOnTop'),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:getAlwaysOnTop'),

  // Window state change listener
  onWindowStateChanged: (callback) => {
    ipcRenderer.on('window-state-changed', (event, state) => callback(state));
  },
  removeWindowStateListener: () => {
    ipcRenderer.removeAllListeners('window-state-changed');
  },

  // Fullscreen study
  openStudy: (cardData) => ipcRenderer.invoke('study:open', cardData),
  closeStudy: () => ipcRenderer.invoke('study:close'),
  submitAnswer: (answerData) => ipcRenderer.invoke('study:answer', answerData),
  onStudyCardData: (callback) => {
    ipcRenderer.on('study:card-data', (event, data) => callback(data));
  },
  onStudyWindowClosed: (callback) => {
    ipcRenderer.on('study:window-closed', () => callback());
  },

  // File import
  parseFile: (filePath) => ipcRenderer.invoke('file:parse', filePath),
  openFileDialog: (filters) => ipcRenderer.invoke('dialog:openFile', filters),
  openFilesDialog: (filters) => ipcRenderer.invoke('dialog:openFiles', filters),

  // File export/import for cards
  saveFileDialog: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  writeFile: (data) => ipcRenderer.invoke('file:write', data),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),

  // Reminder
  saveReminder: (data) => ipcRenderer.invoke('reminder:save', data),
  loadReminder: () => ipcRenderer.invoke('reminder:load'),
  onReminderTriggered: (callback) => {
    ipcRenderer.on('reminder:trigger', (event, data) => callback(data));
  },
  onNavigate: (callback) => {
    ipcRenderer.on('navigate', (event, page) => callback(page));
  },

  // Auto-import toast listener
  onAutoImportToast: (callback) => {
    ipcRenderer.on('autoimport:toast', (event, data) => callback(data));
  },

  // DevTools & Feedback
  openDevTools: () => ipcRenderer.send('open-devtools'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url)
});
