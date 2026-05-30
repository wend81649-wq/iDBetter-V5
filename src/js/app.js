/**
 * 主应用控制器
 */
const App = {
  currentPage: 'home',
  sidebarCollapsed: false,
  isMaximized: false,
  _currentUsername: null,

  async init() {
    this.initSidebar();
    // Default collapsed sidebar
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
      this.sidebarCollapsed = true;
      sidebar.classList.add('collapsed');
    }
    this.initResizer();
    this.initWindowState();
    // Listen for reminder toast from main process
    window.electronAPI.onReminderTriggered?.((data) => {
      Utils.showReminderToast(data.body, data.count);
    });
    window.electronAPI.onNavigate?.((page) => {
      this.navigateTo(page);
    });
    // Listen for auto-import toast
    window.electronAPI.onAutoImportToast?.((data) => {
      Utils.showToast(data.message, data.type || 'success');
    });
    // Apply saved UI custom colors
    try {
      const c = JSON.parse(localStorage.getItem('uiColors') || '{}');
      const root = document.documentElement;
      if (c.primary) root.style.setProperty('--primary', c.primary);
      if (c.bg) root.style.setProperty('--bg-main', c.bg);
      if (c.cardBg) root.style.setProperty('--bg-card', c.cardBg);
      if (c.text) root.style.setProperty('--text-primary', c.text);
    } catch(e){}
    // Restore dynamic mode
    if (localStorage.getItem('dynamicMode') === '1') {
      document.body.classList.add('dynamic-mode');
    }
    await this.checkLogin();
  },

  async checkLogin() {
    const accounts = await window.electronAPI.listAccounts();
    if (accounts.length === 0) {
      this.showLoginModal(true);
    } else {
      this.showAccountSelectModal();
    }
  },

  showLoginModal(isFirstTime) {
    const msg = isFirstTime
      ? I18n.t('welcomeFirst')
      : I18n.t('welcomeLogin');

    const modal = Utils.showModal(I18n.t('loginTitle'), `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">${msg}</p>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('username')}</label>
          <input type="text" class="input" id="login-username" placeholder="${I18n.t('inputUsername')}" autocomplete="off">
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('password')}</label>
          <input type="password" class="input" id="login-password" placeholder="${I18n.t('inputPassword')}" autocomplete="off">
        </div>
        ${isFirstTime ? `
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('confirmPassword')}</label>
          <input type="password" class="input" id="login-password-confirm" placeholder="${I18n.t('inputPasswordAgain')}" autocomplete="off">
        </div>
        <div>
          <label class="toggle-label" style="display:flex;align-items:center;gap:6px;cursor:pointer;margin-bottom:8px;">
            <input type="checkbox" id="login-enable-security" onchange="document.getElementById('security-fields').style.display=this.checked?'':'none'">
            <span style="font-size:13px;color:var(--text-secondary);">设置密保问题（用于找回密码）</span>
          </label>
          <div id="security-fields" style="display:none;">
            <input type="text" class="input" id="login-security-question" placeholder="输入密保问题，如：我的小学名称是？" autocomplete="off" style="width:100%;margin-bottom:6px;">
            <input type="text" class="input" id="login-security-answer" placeholder="密保答案" autocomplete="off">
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">可自定义输入任意密保问题和答案</div>
          </div>
        </div>
        ` : ''}
      </div>
    `, async (overlay) => {
      const username = overlay.querySelector('#login-username').value.trim();
      const password = overlay.querySelector('#login-password').value;
      if (!username) {
        Utils.showToast(I18n.t('usernameRequired'), 'error');
        return false;
      }
      if (isFirstTime) {
        if (!password) {
          Utils.showToast(I18n.t('passwordRequired'), 'error');
          return false;
        }
        const confirmPwd = overlay.querySelector('#login-password-confirm').value;
        if (password !== confirmPwd) {
          Utils.showToast(I18n.t('passwordMismatch'), 'error');
          return false;
        }
        const securityQuestion = overlay.querySelector('#login-security-question')?.value || '';
        const securityAnswer = overlay.querySelector('#login-security-answer')?.value.trim() || '';
        const result = await window.electronAPI.register(username, password, securityQuestion, securityAnswer);
        if (result.success) {
          await this.loginAs(result.account.username);
        } else {
          Utils.showToast(result.error || I18n.t('registerFailed'), 'error');
          return false;
        }
      } else {
        const accounts = await window.electronAPI.listAccounts();
        const existing = accounts.find(a => a.username === username);
        if (existing) {
          const result = await window.electronAPI.login(username, password);
          if (result.success) {
            await this.loginAs(result.account.username);
          } else {
            Utils.showToast(result.error || I18n.t('loginFailed'), 'error');
            return false;
          }
        } else {
          if (!password) {
            Utils.showToast(I18n.t('passwordRequired'), 'error');
            return false;
          }
          const result = await window.electronAPI.register(username, password);
          if (result.success) {
            await this.loginAs(result.account.username);
          } else {
            Utils.showToast(result.error || I18n.t('registerFailed'), 'error');
            return false;
          }
        }
      }
    }, isFirstTime ? I18n.t('register') : I18n.t('enter'));

    setTimeout(() => {
      const input = document.getElementById('login-username');
      if (input) {
        input.focus();
        const pwdInput = document.getElementById('login-password');
        const confirmInput = document.getElementById('login-password-confirm');
        const submitOnEnter = (e) => {
          if (e.key === 'Enter') {
            const confirmBtn = document.querySelector('#modal-container .confirm-btn');
            if (confirmBtn) confirmBtn.click();
          }
        };
        input.addEventListener('keydown', submitOnEnter);
        if (pwdInput) pwdInput.addEventListener('keydown', submitOnEnter);
        if (confirmInput) confirmInput.addEventListener('keydown', submitOnEnter);
      }
    }, 100);
  },

  async showAccountSelectModal() {
    const accounts = await window.electronAPI.listAccounts();

    if (accounts.length === 1 && !accounts[0].hasPassword) {
      const result = await window.electronAPI.login(accounts[0].username, '');
      if (result.success) {
        await this.loginAs(result.account.username);
        return;
      }
    }

    const accountsHtml = accounts.map(a => `
      <div class="card" style="margin-bottom:8px;cursor:pointer;"
           onclick="App.selectAccount('${Utils.escapeHtml(a.username)}', ${a.hasPassword})">
        <div style="font-weight:500;">${Utils.escapeHtml(a.username)}</div>
        <div style="font-size:12px;color:var(--text-hint);">${I18n.t('createdOn')} ${Utils.formatDate(a.createTime)}${a.hasPassword ? ' · ' + I18n.t('passwordProtected') : ''}</div>
      </div>
    `).join('');

    Utils.showModal(I18n.t('selectAccount'), `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('selectAccountHint')}</p>
        <div>${accountsHtml}</div>
        <button class="btn btn-secondary" style="width:100%;" id="new-account-btn">${I18n.t('newAccount')}</button>
      </div>
    `, () => {}, I18n.t('close'));

    const overlay = document.querySelector('#modal-container .modal-overlay');
    if (overlay) {
      const cancelBtn = overlay.querySelector('.cancel-btn');
      if (cancelBtn) {
        cancelBtn.textContent = I18n.t('otherAccount');
        cancelBtn.addEventListener('click', () => {
          overlay.remove();
          this.showLoginModal(false);
        });
      }
      const newAccountBtn = overlay.querySelector('#new-account-btn');
      if (newAccountBtn) {
        newAccountBtn.addEventListener('click', () => {
          overlay.remove();
          this.showLoginModal(false);
        });
      }
    }
  },

  async selectAccount(username, hasPassword) {
    const overlay = document.querySelector('#modal-container .modal-overlay');
    if (overlay) overlay.remove();

    if (hasPassword) {
      this._showPasswordPrompt(username);
    } else {
      const result = await window.electronAPI.login(username, '');
      if (result.success) {
        await this.loginAs(result.account.username);
      } else {
        Utils.showToast(result.error || I18n.t('loginFailed'), 'error');
      }
    }
  },

  _showPasswordPrompt(username) {
    const modal = Utils.showModal(I18n.t('enterPassword'), `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('passwordVerify')} <b>${Utils.escapeHtml(username)}</b></p>
        <div>
          <input type="password" class="input" id="account-password-input" placeholder="${I18n.t('inputPassword')}" autocomplete="off">
        </div>
        <p style="text-align:right;margin-top:4px;">
          <span style="font-size:11px;color:var(--primary);cursor:pointer;text-decoration:underline;"
                id="forgot-password-link">忘记密码？</span>
        </p>
      </div>
    `, async (overlay) => {
      const password = overlay.querySelector('#account-password-input').value;
      const result = await window.electronAPI.login(username, password);
      if (result.success) {
        await this.loginAs(result.account.username);
      } else {
        Utils.showToast(result.error || I18n.t('passwordWrong'), 'error');
        return false;
      }
    }, I18n.t('enter'));

    setTimeout(() => {
      const input = document.getElementById('account-password-input');
      if (input) {
        input.focus();
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            const confirmBtn = document.querySelector('#modal-container .confirm-btn');
            if (confirmBtn) confirmBtn.click();
          }
        });
      }
      // Forgot password link handler
      const forgotLink = document.getElementById('forgot-password-link');
      if (forgotLink) {
        forgotLink.addEventListener('click', () => {
          // Close current modal
          const currentOverlay = document.querySelector('#modal-container .modal-overlay');
          if (currentOverlay) currentOverlay.remove();
          // Show password reset flow
          this._showPasswordReset(username);
        });
      }
    }, 100);
  },

  async _showPasswordReset(username) {
    // Step 1: Get security question
    const qResult = await window.electronAPI.getSecurityQuestion(username);
    if (!qResult.success) {
      Utils.showToast(qResult.error || '无法获取密保问题', 'error');
      return;
    }

    Utils.showModal('忘记密码', `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">
          账号：<b>${Utils.escapeHtml(username)}</b>
        </p>
        <p style="font-size:13px;color:var(--text-secondary);">
          密保问题：<b>${Utils.escapeHtml(qResult.question)}</b>
        </p>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">密保答案</label>
          <input type="text" class="input" id="reset-answer" placeholder="输入你的回答" autocomplete="off">
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">新密码</label>
          <input type="password" class="input" id="reset-new-password" placeholder="输入新密码" autocomplete="off">
        </div>
        <div>
          <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">确认新密码</label>
          <input type="password" class="input" id="reset-confirm-password" placeholder="再次输入新密码" autocomplete="off">
        </div>
      </div>
    `, async (overlay) => {
      const answer = overlay.querySelector('#reset-answer').value.trim();
      const newPwd = overlay.querySelector('#reset-new-password').value;
      const confirmPwd = overlay.querySelector('#reset-confirm-password').value;
      if (!answer) { Utils.showToast('请输入密保答案', 'error'); return false; }
      if (!newPwd) { Utils.showToast('新密码不能为空', 'error'); return false; }
      if (newPwd !== confirmPwd) { Utils.showToast('两次密码不一致', 'error'); return false; }
      const result = await window.electronAPI.resetPassword(username, newPwd, answer);
      if (result.success) {
        Utils.showToast('密码重置成功，请登录', 'success');
      } else {
        Utils.showToast(result.error || '重置失败', 'error');
        return false;
      }
    }, '确认重置');
  },

  async loginAs(username, password = '') {
    if (password) {
      const result = await window.electronAPI.login(username, password);
      if (!result.success) {
        Utils.showToast(result.error || I18n.t('loginFailed'), 'error');
        return;
      }
    }
    this._currentUsername = username;
    await Store.init(username);
    I18n.init();
    await this.updateAvatarDisplay();
    if (Store.settings.darkMode) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
    this.navigateTo('home');
    this.updateStoragePath();
    this.updateWeakpointsBadge();
    this.updateAlwaysOnTopBtn();
  },

  async switchAccount() {
    const accounts = await window.electronAPI.listAccounts();
    const accountsHtml = accounts
      .filter(a => a.username !== this._currentUsername)
      .map(a => `
        <div class="card" style="margin-bottom:8px;cursor:pointer;"
             onclick="App.selectAccount('${Utils.escapeHtml(a.username)}', ${a.hasPassword})">
          <div style="font-weight:500;">${Utils.escapeHtml(a.username)}</div>
          <div style="font-size:12px;color:var(--text-hint);">${a.hasPassword ? I18n.t('passwordProtected') : I18n.t('noPassword')}</div>
        </div>
      `).join('');

    Utils.showModal(I18n.t('switchAccount'), `
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('currentAccount')}<b>${Utils.escapeHtml(this._currentUsername)}</b></p>
        ${accountsHtml || '<p style="color:var(--text-hint);">' + I18n.t('noCardsYet') + '</p>'}
        <button class="btn btn-secondary" style="width:100%;" id="new-account-btn2">${I18n.t('newAccount')}</button>
      </div>
    `, (overlay) => {}, I18n.t('close'));

    setTimeout(() => {
      const btn = document.getElementById('new-account-btn2');
      if (btn) {
        btn.addEventListener('click', () => {
          const overlay = document.querySelector('#modal-container .modal-overlay');
          if (overlay) overlay.remove();
          this.showLoginModal(false);
        });
      }
    }, 100);
  },

  initSidebar() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        const page = item.dataset.page;
        if (page) this.navigateTo(page);
      });
    });

    const sidebar = document.getElementById('sidebar');
    sidebar.addEventListener('mouseenter', () => {
      if (this.sidebarCollapsed) sidebar.classList.remove('collapsed');
    });
    sidebar.addEventListener('mouseleave', () => {
      if (this.sidebarCollapsed) sidebar.classList.add('collapsed');
    });

    // Double-click sidebar to pin/unpin
    sidebar.addEventListener('dblclick', (e) => {
      if (e.target === sidebar || e.target.closest('.sidebar-header') || e.target.closest('.sidebar-nav')) {
        this.sidebarCollapsed = !this.sidebarCollapsed;
        if (this.sidebarCollapsed) {
          sidebar.classList.add('collapsed');
        } else {
          sidebar.classList.remove('collapsed');
        }
      }
    });

    // Avatar click to upload
    document.getElementById('sidebar-avatar')?.addEventListener('click', () => {
      if (this._currentUsername) this.uploadAvatar();
    });

    this.checkSidebarState();
    window.addEventListener('resize', () => this.checkSidebarState());
  },

  checkSidebarState() {
    const sidebar = document.getElementById('sidebar');
    // Only force-collapse on very small screens
    if (window.innerWidth < 400) {
      if (!this.sidebarCollapsed) {
        this.sidebarCollapsed = true;
        sidebar.classList.add('collapsed');
      }
      return;
    }
    // Maintain user preference (default: collapsed)
    if (this.sidebarCollapsed && !sidebar.classList.contains('collapsed')) {
      sidebar.classList.add('collapsed');
    } else if (!this.sidebarCollapsed && sidebar.classList.contains('collapsed')) {
      sidebar.classList.remove('collapsed');
    }
  },

  initResizer() {
    const sidebar = document.getElementById('sidebar');
    const resizer = document.getElementById('sidebar-resizer');
    let isResizing = false, startX, startWidth;

    resizer.addEventListener('mousedown', (e) => {
      // Auto-expand sidebar when dragging starts
      if (App.sidebarCollapsed) {
        App.sidebarCollapsed = false;
        sidebar.classList.remove('collapsed');
      }
      isResizing = true;
      startX = e.clientX;
      startWidth = sidebar.offsetWidth;
      resizer.classList.add('active');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return;
      let newWidth = startWidth + e.clientX - startX;
      newWidth = Math.max(160, Math.min(300, newWidth));
      sidebar.style.width = newWidth + 'px';
      sidebar.style.minWidth = newWidth + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (isResizing) {
        isResizing = false;
        resizer.classList.remove('active');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    });
  },

  initWindowState() {
    window.electronAPI.getWindowState().then(state => {
      this.isMaximized = state === 'maximized';
      this.updateMaxBtn();
    });
    window.electronAPI.onWindowStateChanged((state) => {
      this.isMaximized = state === 'maximized';
      this.updateMaxBtn();
    });
    window.electronAPI.onStudyWindowClosed(() => {
      this.refresh();
    });
  },

  updateMaxBtn() {
    const btn = document.getElementById('titlebar-max-btn');
    if (btn) {
      btn.textContent = this.isMaximized ? '❐' : '□';
      btn.title = this.isMaximized ? I18n.t('restore') : I18n.t('maximize');
    }
  },

  async navigateTo(page) {
    if (!this._currentUsername) return;
    if (typeof StudyPage !== 'undefined' && StudyPage._sessionStartTime) {
      StudyPage._recordSessionStats();
    }
    this.currentPage = page;

    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    const contentArea = document.getElementById('content-area');
    let headerHtml = '', bodyHtml = '';

    switch (page) {
      case 'home':
        headerHtml = '<h2>' + I18n.t('home') + '</h2>';
        bodyHtml = HomePage.render();
        break;
      case 'library':
        headerHtml = '<h2>' + I18n.t('library') + '</h2>';
        bodyHtml = LibraryPage.render();
        break;
      case 'weakpoints':
        headerHtml = '<h2>' + I18n.t('weakpoints') + '</h2>';
        bodyHtml = WeakpointsPage.render();
        break;
      case 'settings':
        headerHtml = '<h2>' + I18n.t('settings') + '</h2>';
        bodyHtml = SettingsPage.render();
        break;
    }

    contentArea.innerHTML = `
      <div class="content-header">
        ${headerHtml}
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:12px;color:var(--text-secondary);">${Utils.escapeHtml(this._currentUsername)}</span>
        </div>
      </div>
      <div class="content-body">${bodyHtml}</div>
    `;

    setTimeout(() => {
      switch (page) {
        case 'home': HomePage.init(); break;
        case 'library': LibraryPage.init(); break;
        case 'weakpoints': WeakpointsPage.init(); break;
        case 'settings': SettingsPage.init(); break;
      }
    }, 0);
  },

  async updateStoragePath() {
    const el = document.getElementById('storage-path-display');
    if (el) {
      const dp = await Store.getDataPath();
      el.textContent = I18n.t('storageLabel') + dp;
    }
  },

  updateWeakpointsBadge() {
    const badge = document.getElementById('weakpoints-badge');
    if (!badge) return;
    const count = Store.getWeakPoints().length;
    if (count > 0) {
      badge.textContent = count;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  },

  async updateAlwaysOnTopBtn() {
    const btn = document.getElementById('titlebar-pin-btn');
    if (btn) {
      const state = await window.electronAPI.getAlwaysOnTop();
      btn.textContent = state ? '📌' : '📍';
      btn.title = state ? I18n.t('windowUnpinned') : I18n.t('windowPinned');
    }
  },

  async toggleAlwaysOnTop() {
    const newState = await window.electronAPI.toggleAlwaysOnTop();
    const btn = document.getElementById('titlebar-pin-btn');
    if (btn) {
      btn.textContent = newState ? '📌' : '📍';
      btn.title = newState ? I18n.t('windowUnpinned') : I18n.t('windowPinned');
    }
    Utils.showToast(newState ? I18n.t('windowPinned') : I18n.t('windowUnpinned'), 'success');
  },

  async updateAvatarDisplay() {
    const username = this._currentUsername;
    if (!username) return;
    const userData = Store.data;
    let avatarData = userData ? userData.avatar : null;
    // Ensure base64 has data:image prefix
    if (avatarData && !avatarData.startsWith('data:')) {
      avatarData = 'data:image/jpeg;base64,' + avatarData;
    }
    const imgEl = document.getElementById('sidebar-avatar-img');
    const placeholderEl = document.getElementById('sidebar-avatar-placeholder');
    const usernameEl = document.getElementById('sidebar-username-display');
    if (usernameEl) usernameEl.textContent = username;
    if (imgEl) {
      if (avatarData) {
        imgEl.src = avatarData;
        imgEl.style.display = '';
        imgEl.style.opacity = '1';
        if (placeholderEl) placeholderEl.style.display = 'none';
        imgEl.onerror = () => {
          imgEl.src = '';
          imgEl.style.display = 'none';
          if (placeholderEl) placeholderEl.style.display = '';
          if (Store.data && Store.data.avatar) { Store.data.avatar = null; Store.saveData(); }
        };
      } else {
        imgEl.src = '';
        imgEl.style.display = 'none';
        if (placeholderEl) placeholderEl.style.display = '';
        imgEl.onerror = null;
      }
    }
  },

  uploadAvatar() {
    if (!this._currentUsername) {
      Utils.showToast(I18n.t('pleaseLoginFirst'), 'error');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/jpg';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      // Show loading state immediately
      const imgEl = document.getElementById('sidebar-avatar-img');
      const placeholderEl = document.getElementById('sidebar-avatar-placeholder');
      if (imgEl && placeholderEl) {
        placeholderEl.style.display = 'none';
        imgEl.style.display = '';
        imgEl.style.opacity = '0.5';
      }

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const maxSize = 200;
          let w = img.width, h = img.height;
          if (w > h) {
            if (w > maxSize) { h *= maxSize / w; w = maxSize; }
          } else {
            if (h > maxSize) { w *= maxSize / h; h = maxSize; }
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const base64 = canvas.toDataURL('image/jpeg', 0.8);
          await Store.updateUserMeta({ avatar: base64 });
          await this.updateAvatarDisplay();
          Utils.showToast(I18n.t('avatarUpdated'), 'success');
        };
        img.onerror = () => {
          if (imgEl) imgEl.style.opacity = '1';
          Utils.showToast(I18n.t('avatarLoadFailed'), 'error');
        };
        img.src = ev.target.result;
      };
      reader.onerror = () => {
        if (imgEl) imgEl.style.opacity = '1';
        Utils.showToast(I18n.t('imageReadError'), 'error');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  },

  refresh() {
    if (this._currentUsername) {
      this.navigateTo(this.currentPage);
      this.updateWeakpointsBadge();
      I18n.updateSidebar();
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
