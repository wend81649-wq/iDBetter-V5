/**
 * Settings Page - Study UI customization + Review intervals
 */
const SettingsPage = {
  _reminderData: { enabled: false, hour: 9, minute: 0, message: '' },

  render() {
    const settings = Store.settings;
    const intervals = Store.getReviewIntervals();

    // Font family options
    const fontOptions = [
      '微软雅黑', '宋体', '黑体', '楷体', '仿宋',
      'Consolas', 'Courier New', 'Arial', 'Times New Roman'
    ].map(f => `<option value="${f}" ${settings.studyFontFamily === f ? 'selected' : ''}>${f}</option>`).join('');

    return `
      <div style="max-width:700px;margin:0 auto;">

        <!-- Study Appearance -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('studyAppearance')}</h3>
          <p style="font-size:12px;color:var(--text-hint);margin-bottom:16px;">
            ${I18n.t('appearanceNote')}
          </p>

          <div class="flex flex-col gap-md">
            <!-- Dark Mode Toggle -->
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border-light);margin-bottom:4px;">
              <div>
                <div style="font-size:14px;font-weight:500;color:var(--text-primary);">${I18n.t('darkMode')}</div>
                <div style="font-size:12px;color:var(--text-hint);">${I18n.t('darkModeDesc')}</div>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" id="setting-dark-mode" ${settings.darkMode ? 'checked' : ''} onchange="SettingsPage.toggleDarkMode(this.checked)">
                <span class="toggle-slider"></span>
              </label>
            </div>
            <!-- Language -->
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border-light);margin-bottom:4px;">
              <div>
                <div style="font-size:14px;font-weight:500;color:var(--text-primary);">${I18n.t('language')}</div>
                <div style="font-size:12px;color:var(--text-hint);">${I18n.t('languageDesc')}</div>
              </div>
              <div class="select-wrapper" style="width:140px;">
                <select id="setting-language" onchange="SettingsPage.changeLanguage(this.value)">
                  <option value="zh-CN" ${I18n._lang === 'zh-CN' ? 'selected' : ''}>${I18n.t('switchLangZh')}</option>
                  <option value="en-US" ${I18n._lang === 'en-US' ? 'selected' : ''}>${I18n.t('switchLangEn')}</option>
                </select>
              </div>
            </div>
            <!-- Font Size -->
            <div>
              <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">
                ${I18n.t('fontSize')}: <b id="font-size-val">${settings.studyFontSize}px</b>
              </label>
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="font-size:12px;color:var(--text-hint);">12px</span>
                <input type="range" class="flex-1" id="setting-font-size"
                       min="12" max="32" step="1" value="${settings.studyFontSize}"
                       oninput="SettingsPage.updateFontSize(this.value)">
                <span style="font-size:12px;color:var(--text-hint);">32px</span>
                <input type="number" class="input input-number" id="setting-font-size-num"
                       min="12" max="32" value="${settings.studyFontSize}"
                       onchange="SettingsPage.updateFontSizeNum(this.value)">
              </div>
            </div>

            <!-- Font Color -->
            <div>
              <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">
                ${I18n.t('fontColor')}: <span id="font-color-val" style="display:inline-block;width:16px;height:16px;background:${settings.studyFontColor};border:1px solid var(--border);border-radius:2px;vertical-align:middle;"></span>
              </label>
              <div style="display:flex;align-items:center;gap:12px;">
                <input type="color" id="setting-font-color" value="${settings.studyFontColor}"
                       onchange="SettingsPage.updateFontColor(this.value)">
                <input type="text" class="input" id="setting-font-color-text"
                       value="${settings.studyFontColor}" style="width:100px;"
                       onchange="SettingsPage.updateFontColorText(this.value)">
              </div>
            </div>

            <!-- Font Family -->
            <div>
              <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">${I18n.t('fontFamily')}</label>
              <div class="select-wrapper">
                <select id="setting-font-family" onchange="SettingsPage.updateFontFamily(this.value)">
                  ${fontOptions}
                </select>
              </div>
            </div>

            <!-- Paragraph Spacing -->
            <div>
              <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">
                ${I18n.t('paragraphSpacing')}: <b id="para-margin-val">${settings.studyParagraphMargin}px</b>
              </label>
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="font-size:12px;color:var(--text-hint);">0px</span>
                <input type="range" class="flex-1" id="setting-para-margin"
                       min="0" max="40" step="2" value="${settings.studyParagraphMargin}"
                       oninput="SettingsPage.updateParagraphMargin(this.value)">
                <span style="font-size:12px;color:var(--text-hint);">40px</span>
                <input type="number" class="input input-number" id="setting-para-margin-num"
                       min="0" max="40" value="${settings.studyParagraphMargin}"
                       onchange="SettingsPage.updateParagraphMarginNum(this.value)">
              </div>
            </div>

            <!-- Line Height -->
            <div>
              <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">
                ${I18n.t('lineHeight')}: <b id="line-height-val">${settings.studyLineHeight.toFixed(1)}</b>
              </label>
              <div style="display:flex;align-items:center;gap:12px;">
                <span style="font-size:12px;color:var(--text-hint);">1.0</span>
                <input type="range" class="flex-1" id="setting-line-height"
                       min="1.0" max="2.5" step="0.1" value="${settings.studyLineHeight}"
                       oninput="SettingsPage.updateLineHeight(this.value)">
                <span style="font-size:12px;color:var(--text-hint);">2.5</span>
                <input type="number" class="input input-number" id="setting-line-height-num"
                       min="1.0" max="2.5" step="0.1" value="${settings.studyLineHeight}"
                       onchange="SettingsPage.updateLineHeightNum(this.value)">
              </div>
            </div>
          </div>
        </div>

        <!-- Preview -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:12px;">${I18n.t('preview')}</h3>
          <div id="preview-area" style="padding:16px;background:var(--bg-main);border-radius:var(--radius-sm);
               font-size:${settings.studyFontSize}px;
               color:${settings.studyFontColor};
               font-family:${settings.studyFontFamily}, 'Microsoft YaHei', sans-serif;
               line-height:${settings.studyLineHeight};">
            <p style="margin-bottom:${settings.studyParagraphMargin}px;">
              ${I18n.t('previewText1')}
            </p>
            <p style="margin-bottom:${settings.studyParagraphMargin}px;">
              ${I18n.t('previewText2')}
            </p>
            <p>
              ${I18n.t('previewText3')} <span style="color:var(--primary);border-bottom:2px solid var(--primary);">______</span> ${I18n.t('previewText4')}
            </p>
          </div>
        </div>

        <!-- Review Intervals -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('reviewIntervals')}</h3>
          <p style="font-size:12px;color:var(--text-hint);margin-bottom:12px;">
            ${I18n.t('intervalDesc')}
          </p>

          <div id="intervals-list" class="flex flex-col gap-sm mb-md">
            ${intervals.map((interval, idx) => `
              <div class="flex gap-sm" style="align-items:center;" data-interval-idx="${idx}">
                <span style="font-size:13px;color:var(--text-secondary);min-width:50px;">${I18n.t('intervalTime')}${idx + 1}${I18n.t('intervalAfter')}</span>
                <input type="number" class="input input-number" value="${interval}" min="1" max="365"
                       onchange="SettingsPage.updateInterval(${idx}, this.value)" style="width:80px;">
                <span style="font-size:13px;color:var(--text-secondary);">${I18n.t('intervalAfter')}</span>
                <button class="btn btn-icon btn-sm" onclick="SettingsPage.removeInterval(${idx})"
                        style="color:#FA5151;" title="${I18n.t('removeInterval')}">✕</button>
                ${idx > 0 ? `<button class="btn btn-icon btn-sm" onclick="SettingsPage.moveInterval(${idx}, -1)"
                         title="${I18n.t('moveUp')}">↑</button>` : ''}
                ${idx < intervals.length - 1 ? `<button class="btn btn-icon btn-sm" onclick="SettingsPage.moveInterval(${idx}, 1)"
                         title="${I18n.t('moveDown')}">↓</button>` : ''}
              </div>
            `).join('')}
          </div>

          <button class="btn btn-secondary btn-sm" onclick="SettingsPage.addInterval()">${I18n.t('addInterval')}</button>

          <div style="margin-top:12px;font-size:11px;color:var(--text-hint);">
            ${I18n.t('defaultIntervalNote')}
          </div>
        </div>

        <!-- Learning Reminder -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('learningReminder')}</h3>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border-light);margin-bottom:4px;">
            <div>
              <div style="font-size:14px;font-weight:500;">${I18n.t('reminderEnabled')}</div>
              <div style="font-size:12px;color:var(--text-hint);">${I18n.t('reminderDesc')}</div>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="setting-reminder-enabled" onchange="SettingsPage.saveReminder()">
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div style="padding:12px 0;border-bottom:1px solid var(--border-light);">
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">${I18n.t('reminderTime')}</label>
            <div style="display:flex;gap:8px;align-items:center;">
              <input type="number" class="input input-number" id="setting-reminder-hour" min="0" max="23" value="9" style="width:60px;" onchange="SettingsPage.saveReminder()">
              <span>:</span>
              <input type="number" class="input input-number" id="setting-reminder-minute" min="0" max="59" value="0" style="width:60px;" onchange="SettingsPage.saveReminder()">
            </div>
          </div>
          <div style="padding:12px 0;">
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:6px;">${I18n.t('reminderMessage')}</label>
            <input type="text" class="input" id="setting-reminder-message" placeholder="${I18n.t('reminderPlaceholder')}" onchange="SettingsPage.saveReminder()" style="width:100%;">
            <div style="font-size:11px;color:var(--text-hint);margin-top:4px;">${I18n.t('reminderMessageHint')}</div>
          </div>
        </div>

        <!-- Dynamic Mode -->
        <div class="card mb-md">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;">
            <div>
              <div style="font-size:14px;font-weight:500;">✨ 开启灵动模式（动画与鼓励语）</div>
              <div style="font-size:12px;color:var(--text-hint);">可爱的图标、学习鼓励语、按钮动效、每日问候</div>
            </div>
            <label class="toggle-switch" style="flex-shrink:0;">
              <input type="checkbox" id="setting-dynamic-mode" onchange="SettingsPage.toggleDynamicMode(this.checked)" ${document.body.classList.contains('dynamic-mode')?'checked':''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div id="dynamic-sound-row" style="display:${document.body.classList.contains('dynamic-mode')?'':'none'};align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border-light);">
            <span style="font-size:13px;color:var(--text-secondary);">🔊 提示音效</span>
            <label class="toggle-switch" style="flex-shrink:0;">
              <input type="checkbox" id="setting-dynamic-sound" onchange="SettingsPage.toggleDynamicSound(this.checked)" ${localStorage.getItem('dynamicSound')!=='0'?'checked':''}>
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <!-- Listen Mode Theme -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">🎧 听读模式主题</h3>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">背景颜色</span>
            <input type="color" id="setting-listen-bg" value="#1a1a2e" onchange="SettingsPage.saveListenTheme()">
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">字体颜色</span>
            <input type="color" id="setting-listen-text" value="#e0e0e0" onchange="SettingsPage.saveListenTheme()">
          </div>
          <button class="btn btn-sm" id="btn-reset-listen-theme" style="margin-top:4px;">恢复默认</button>
        </div>

        <!-- UI Custom Colors -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">🎨 界面配色</h3>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">主色调</span>
            <input type="color" id="setting-ui-primary" value="#07C160" onchange="SettingsPage.saveUIColors()">
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">背景色</span>
            <input type="color" id="setting-ui-bg" value="#F5F5F5" onchange="SettingsPage.saveUIColors()">
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">卡片背景</span>
            <input type="color" id="setting-ui-card-bg" value="#FFFFFF" onchange="SettingsPage.saveUIColors()">
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;">
            <span style="font-size:13px;color:var(--text-secondary);">文字主色</span>
            <input type="color" id="setting-ui-text" value="#111111" onchange="SettingsPage.saveUIColors()">
          </div>
          <button class="btn btn-sm" id="btn-reset-ui-colors" style="margin-top:4px;">恢复默认</button>
        </div>

        <!-- Data Storage -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:12px;">${I18n.t('dataStorage')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">
            ${I18n.t('currentPath')}<br><span style="font-family:Consolas,monospace;font-size:12px;word-break:break-all;" id="storage-path-text">${Utils.escapeHtml(Store._dataPath)}</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="btn-change-path">${I18n.t('changePath')}</button>
          <p style="font-size:11px;color:var(--text-hint);margin-top:8px;">
            ${I18n.t('changePathNote')}
          </p>
        </div>

        <!-- Export Settings -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:12px;">📤 ${I18n.t('exportSettings')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">
            ${I18n.t('exportPath')}：<br><span style="font-family:Consolas,monospace;font-size:12px;word-break:break-all;" id="export-path-text">${Utils.escapeHtml(localStorage.getItem('lastExportPath') || I18n.t('exportPathNotSet'))}</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="btn-change-export-path">${I18n.t('changeExportPath')}</button>
          <p style="font-size:11px;color:var(--text-hint);margin-top:8px;">
            ${I18n.t('exportPathHint')}
          </p>
        </div>

        <!-- Account Management -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:12px;">${I18n.t('accountManagement')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">
            ${I18n.t('currentAccount')}<b>${Utils.escapeHtml(Store.username || '')}</b>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-secondary btn-sm" id="btn-change-avatar">${I18n.t('changeAvatar')}</button>
            <button class="btn btn-secondary btn-sm" id="btn-change-password">${I18n.t('changePassword')}</button>
            <button class="btn btn-secondary btn-sm" id="btn-change-security">修改密保</button>
            <button class="btn btn-sm" id="btn-delete-account" style="background:#FA5151;color:white;border:none;">${I18n.t('deleteAccount')}</button>
          </div>
          <p style="font-size:11px;color:var(--text-hint);margin-top:8px;">
            ${I18n.t('deleteAccountWarning')}
          </p>
        </div>

        <!-- Help -->
        <div class="card mb-md">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div>
              <h3 style="font-size:15px;font-weight:600;">${I18n.t('help')}</h3>
              <p style="font-size:12px;color:var(--text-hint);">查看使用说明和常见问题</p>
            </div>
            <button class="btn btn-primary" id="btn-open-help">${I18n.t('help')}</button>
          </div>
        </div>

        <!-- About -->
        <div class="card">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:12px;">${I18n.t('about')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.8;">
            <div><b>iDBetter</b> V5.0.0</div>
            <div>${I18n.t('developer')}</div>
            <div>${I18n.t('totalCardsLabel')}${Store.getTotalCards()} ${I18n.t('unitCards')}</div>
            <div>${I18n.t('currentAccountLabel')}<b>${Utils.escapeHtml(Store.username || '')}</b></div>
            <div>${I18n.t('userIdLabel')}<span style="font-family:Consolas,monospace;font-size:11px;">${Utils.escapeHtml(Store.data.userId || '')}</span></div>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn btn-secondary btn-sm" id="btn-devtools">${I18n.t('devtools')}</button>
            <button class="btn btn-secondary btn-sm" id="btn-feedback">${I18n.t('sendFeedback')}</button>
          </div>
        </div>
      </div>
    `;
  },

  init() {
    // Change avatar handler - use in-renderer file picker
    document.getElementById('btn-change-avatar')?.addEventListener('click', () => {
      App.uploadAvatar();
    });

    // Change password handler
    document.getElementById('btn-change-password')?.addEventListener('click', () => {
      Utils.showModal(I18n.t('changePasswordTitle'), `
        <div class="flex flex-col gap-md">
          <p style="font-size:13px;color:var(--text-secondary);">${I18n.t('currentAccount')}<b>${Utils.escapeHtml(Store.username)}</b></p>
          <div>
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('oldPassword')}</label>
            <input type="password" class="input" id="change-old-password" placeholder="${I18n.t('oldPasswordPlaceholder')}" autocomplete="off">
          </div>
          <div>
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('newPassword')}</label>
            <input type="password" class="input" id="change-new-password" placeholder="${I18n.t('newPasswordPlaceholder')}" autocomplete="off">
          </div>
          <div>
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">${I18n.t('confirmNewPassword')}</label>
            <input type="password" class="input" id="change-new-password-confirm" placeholder="${I18n.t('confirmNewPasswordPlaceholder')}" autocomplete="off">
          </div>
        </div>
      `, async (overlay) => {
        const oldPwd = overlay.querySelector('#change-old-password').value;
        const newPwd = overlay.querySelector('#change-new-password').value;
        const confirmPwd = overlay.querySelector('#change-new-password-confirm').value;
        if (!newPwd) {
          Utils.showToast(I18n.t('newPasswordRequired'), 'error');
          return false;
        }
        if (newPwd !== confirmPwd) {
          Utils.showToast(I18n.t('passwordMismatch'), 'error');
          return false;
        }
        const result = await window.electronAPI.changePassword(Store.username, oldPwd, newPwd);
        if (result.success) {
          Utils.showToast(I18n.t('passwordChanged'), 'success');
        } else {
          Utils.showToast(result.error || I18n.t('passwordChangeFailed'), 'error');
          return false;
        }
      }, I18n.t('confirmChange'));
    });

    // Modify security question handler
    document.getElementById('btn-change-security')?.addEventListener('click', async () => {
      // Get current security info and account list to check if password exists
      const info = await window.electronAPI.getSecurityQuestion(Store.username);
      const accounts = await window.electronAPI.listAccounts();
      const account = accounts.find(a => a.username === Store.username);
      const hasSecurity = info && info.success;
      const hasPassword = account && account.hasPassword;
      Utils.showModal('修改密保问题', `
        <div class="flex flex-col gap-md">
          ${hasSecurity ? `<p style="font-size:13px;color:var(--text-secondary);">当前密保问题：<b>${Utils.escapeHtml(info.question)}</b></p>` : '<p style="font-size:13px;color:var(--text-hint);">当前未设置密保问题</p>'}
          <div>
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">密保问题（自定义）</label>
            <input type="text" class="input" id="new-security-question" placeholder="输入你的密保问题，如：我的小学名称是？" value="${hasSecurity ? Utils.escapeHtml(info.question) : ''}" autocomplete="off" style="width:100%;">
            <div style="font-size:11px;color:var(--text-hint);margin-top:2px;">可手动输入任意问题</div>
          </div>
          <div>
            <label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">密保答案</label>
            <input type="text" class="input" id="new-security-answer" placeholder="输入答案" autocomplete="off">
          </div>
          ${hasPassword ? '<div><label style="font-size:13px;color:var(--text-secondary);display:block;margin-bottom:4px;">当前密码（验证身份）</label><input type="password" class="input" id="security-verify-password" placeholder="输入当前密码" autocomplete="off"></div>' : ''}
        </div>
      `, async (overlay) => {
        const question = overlay.querySelector('#new-security-question')?.value.trim() || '';
        const answer = overlay.querySelector('#new-security-answer')?.value.trim() || '';
        if (question && !answer) { Utils.showToast('请输入密保答案', 'error'); return false; }
        if (!question && answer) { Utils.showToast('请输入密保问题', 'error'); return false; }
        const password = overlay.querySelector('#security-verify-password')?.value || '';
        const result = await window.electronAPI.updateSecurity(Store.username, question, answer, password);
        if (result.success) {
          Utils.showToast(question ? '密保问题已更新' : '密保问题已清除', 'success');
        } else {
          Utils.showToast(result.error || '修改失败', 'error');
          return false;
        }
      }, '确认修改');
    });

    // Delete account handler
    document.getElementById('btn-delete-account')?.addEventListener('click', () => {
      Utils.showModal(I18n.t('deleteAccount'), `
        <p style="color:#FA5151;font-weight:500;margin-bottom:12px;">${I18n.t('deleteAccountDanger')}</p>
        <p>${I18n.t('deleteAccountConfirmMsg')}</p>
        <p style="margin-top:8px;">${I18n.t('currentAccount')}<b>${Utils.escapeHtml(Store.username)}</b></p>
      `, async () => {
        Utils.showToast(I18n.t('deletingAccount'), '');
        const result = await window.electronAPI.deleteAccount(Store.username);
        if (result.success) {
          Utils.showToast(I18n.t('accountDeleted'), 'success');
          App._currentUsername = null;
          App.showLoginModal(true);
        } else {
          Utils.showToast(I18n.t('deleteAccountFailed') + (result.error || I18n.t('unknownError')), 'error');
        }
      }, I18n.t('confirmDelete'));
    });

    document.getElementById('btn-change-export-path')?.addEventListener('click', async () => {
      const folder = await window.electronAPI.selectFolder();
      if (!folder) return;
      localStorage.setItem('lastExportPath', folder);
      const el = document.getElementById('export-path-text');
      if (el) el.textContent = folder;
      Utils.showToast(I18n.t('exportPathUpdated'), I18n.t('success'));
    });

    document.getElementById('btn-change-path')?.addEventListener('click', async () => {
      const folder = await window.electronAPI.selectFolder();
      if (!folder) return;
      Utils.showModal(I18n.t('changePath'), `
        <p>${I18n.t('confirmChangePath')}<br><b>${Utils.escapeHtml(folder)}</b></p>
        <p style="margin-top:8px;font-size:12px;color:var(--text-hint);">${I18n.t('confirmChangePathNote')}</p>
      `, async () => {
        const result = await window.electronAPI.setDataPath(folder);
        if (result.success) {
          Utils.showToast(I18n.t('pathChanged'), 'success');
          App.updateStoragePath();
          // Refresh display
          const el = document.getElementById('storage-path-text');
          if (el) el.textContent = folder;
        } else {
          Utils.showToast(I18n.t('pathChangeFailed') + result.error, 'error');
        }
      }, I18n.t('confirm'));
    });

    // DevTools button
    // Open help as modal
    document.getElementById('btn-open-help')?.addEventListener('click', () => {
      const helpHtml = HelpPage.render();
      Utils.showModal(I18n.t('help'), `<div style="max-height:70vh;overflow-y:auto;">${helpHtml}</div>`, () => {}, I18n.t('close'));
    });

    document.getElementById('btn-devtools')?.addEventListener('click', () => {
      window.electronAPI.openDevTools();
    });

    // Feedback button — opens native mail client
    document.getElementById('btn-feedback')?.addEventListener('click', () => {
      window.electronAPI.openExternal('mailto:wend81649@gmail.com?subject=' + encodeURIComponent(I18n.t('feedbackSubject')) + '&body=' + encodeURIComponent(I18n.t('feedbackBody')));
    });

    // Load and populate reminder settings
    this.loadReminderData().then(() => this._populateReminderFields());
    this._populateListenTheme();
    this._populateUIColors();
    // Listen theme handlers
    document.getElementById('btn-reset-listen-theme')?.addEventListener('click', () => {
      document.getElementById('setting-listen-bg').value = '#1a1a2e';
      document.getElementById('setting-listen-text').value = '#e0e0e0';
      this.saveListenTheme();
    });
    document.getElementById('btn-reset-ui-colors')?.addEventListener('click', () => {
      document.getElementById('setting-ui-primary').value = '#07C160';
      document.getElementById('setting-ui-bg').value = '#F5F5F5';
      document.getElementById('setting-ui-card-bg').value = '#FFFFFF';
      document.getElementById('setting-ui-text').value = '#111111';
      this.saveUIColors();
    });
  },

  async loadReminderData() {
    if (window.electronAPI && window.electronAPI.loadReminder) {
      try { this._reminderData = await window.electronAPI.loadReminder(); } catch (e) { /* keep defaults */ }
    }
  },

  _populateReminderFields() {
    const d = this._reminderData;
    const enabledEl = document.getElementById('setting-reminder-enabled');
    const hourEl = document.getElementById('setting-reminder-hour');
    const minuteEl = document.getElementById('setting-reminder-minute');
    const msgEl = document.getElementById('setting-reminder-message');
    if (enabledEl) enabledEl.checked = d.enabled;
    if (hourEl) hourEl.value = d.hour;
    if (minuteEl) minuteEl.value = d.minute;
    if (msgEl) msgEl.value = d.message || '';
  },

  async saveReminder() {
    const d = {
      enabled: document.getElementById('setting-reminder-enabled')?.checked || false,
      hour: parseInt(document.getElementById('setting-reminder-hour')?.value) || 9,
      minute: parseInt(document.getElementById('setting-reminder-minute')?.value) || 0,
      message: document.getElementById('setting-reminder-message')?.value || '',
      currentUser: Store.username
    };
    this._reminderData = d;
    if (window.electronAPI && window.electronAPI.saveReminder) {
      await window.electronAPI.saveReminder(d);
      Utils.showToast(I18n.t('reminderSaved'), 'success');
    }
  },

  updateFontSize(value) {
    const numVal = parseInt(value);
    document.getElementById('font-size-val').textContent = numVal + 'px';
    document.getElementById('setting-font-size-num').value = numVal;
    Store.settings.studyFontSize = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updateFontSizeNum(value) {
    const numVal = Math.max(12, Math.min(32, parseInt(value) || 16));
    document.getElementById('font-size-val').textContent = numVal + 'px';
    document.getElementById('setting-font-size').value = numVal;
    document.getElementById('setting-font-size-num').value = numVal;
    Store.settings.studyFontSize = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updateFontColor(value) {
    document.getElementById('font-color-val').style.background = value;
    document.getElementById('setting-font-color-text').value = value;
    Store.settings.studyFontColor = value;
    Store.saveSettings();
    this.updatePreview();
  },

  updateFontColorText(value) {
    if (/^#[0-9a-fA-F]{6}$/.test(value)) {
      document.getElementById('font-color-val').style.background = value;
      document.getElementById('setting-font-color').value = value;
      Store.settings.studyFontColor = value;
      Store.saveSettings();
      this.updatePreview();
    }
  },

  updateFontFamily(value) {
    Store.settings.studyFontFamily = value;
    Store.saveSettings();
    this.updatePreview();
  },

  updateParagraphMargin(value) {
    const numVal = parseInt(value);
    document.getElementById('para-margin-val').textContent = numVal + 'px';
    document.getElementById('setting-para-margin-num').value = numVal;
    Store.settings.studyParagraphMargin = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updateParagraphMarginNum(value) {
    const numVal = Math.max(0, Math.min(40, parseInt(value) || 12));
    document.getElementById('para-margin-val').textContent = numVal + 'px';
    document.getElementById('setting-para-margin').value = numVal;
    document.getElementById('setting-para-margin-num').value = numVal;
    Store.settings.studyParagraphMargin = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updateLineHeight(value) {
    const numVal = parseFloat(value);
    document.getElementById('line-height-val').textContent = numVal.toFixed(1);
    document.getElementById('setting-line-height-num').value = numVal;
    Store.settings.studyLineHeight = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updateLineHeightNum(value) {
    const numVal = Math.max(1.0, Math.min(2.5, parseFloat(value) || 1.6));
    document.getElementById('line-height-val').textContent = numVal.toFixed(1);
    document.getElementById('setting-line-height').value = numVal;
    document.getElementById('setting-line-height-num').value = numVal;
    Store.settings.studyLineHeight = numVal;
    Store.saveSettings();
    this.updatePreview();
  },

  updatePreview() {
    const preview = document.getElementById('preview-area');
    if (!preview) return;
    const s = Store.settings;
    preview.style.fontSize = s.studyFontSize + 'px';
    preview.style.color = s.studyFontColor;
    preview.style.fontFamily = s.studyFontFamily + ', Microsoft YaHei, sans-serif';
    preview.style.lineHeight = s.studyLineHeight;
    const paragraphs = preview.querySelectorAll('p');
    paragraphs.forEach(p => {
      p.style.marginBottom = s.studyParagraphMargin + 'px';
    });
  },

  async updateInterval(idx, value) {
    const intervals = Store.getReviewIntervals();
    const numVal = Math.max(1, Math.min(365, parseInt(value) || 1));
    intervals[idx] = numVal;
    await Store.setReviewIntervals(intervals);
  },

  async removeInterval(idx) {
    const intervals = Store.getReviewIntervals();
    if (intervals.length <= 1) {
      Utils.showToast(I18n.t('atLeastOneInterval'), 'error');
      return;
    }
    intervals.splice(idx, 1);
    await Store.setReviewIntervals(intervals);
    this._refreshPreserveScroll();
  },

  async addInterval() {
    const intervals = Store.getReviewIntervals();
    const lastInterval = intervals.length > 0 ? intervals[intervals.length - 1] : 7;
    intervals.push(lastInterval + 7);
    await Store.setReviewIntervals(intervals);
    this._refreshPreserveScroll();
  },

  async moveInterval(idx, direction) {
    const intervals = Store.getReviewIntervals();
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= intervals.length) return;
    [intervals[idx], intervals[newIdx]] = [intervals[newIdx], intervals[idx]];
    await Store.setReviewIntervals(intervals);
    this._refreshPreserveScroll();
  },

  changeLanguage(lang) {
    I18n.setLanguage(lang);
    App.refresh();
    const toastKey = lang === 'zh-CN' ? 'switchedToZh' : 'switchedToEn';
    Utils.showToast(I18n.t(toastKey), 'success');
  },

  toggleDarkMode(enabled) {
    if (enabled) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
    Store.settings.darkMode = enabled;
    Store.saveSettings();
  },

  _refreshPreserveScroll() {
    const scrollY = document.querySelector('.content-body')?.scrollTop || window.scrollY;
    App.refresh();
    requestAnimationFrame(() => {
      const body = document.querySelector('.content-body');
      if (body) body.scrollTop = scrollY;
      window.scrollTo(0, scrollY);
    });
  },

  // ---- Listen Theme ----
  _populateListenTheme() {
    try {
      const t = JSON.parse(localStorage.getItem('listenTheme') || '{}');
      if (t.bg) document.getElementById('setting-listen-bg').value = t.bg;
      if (t.textColor) document.getElementById('setting-listen-text').value = t.textColor;
    } catch(e){}
  },
  saveListenTheme() {
    const bg = document.getElementById('setting-listen-bg')?.value || '#1a1a2e';
    const textColor = document.getElementById('setting-listen-text')?.value || '#e0e0e0';
    localStorage.setItem('listenTheme', JSON.stringify({ bg, textColor }));
    Utils.showToast('听读主题已保存', 'success');
  },

  // ---- Dynamic Mode ----
  toggleDynamicMode(enabled) {
    if (enabled) {
      document.body.classList.add('dynamic-mode');
      localStorage.setItem('dynamicMode', '1');
    } else {
      document.body.classList.remove('dynamic-mode');
      localStorage.setItem('dynamicMode', '0');
    }
    // Show/hide sound row
    const soundRow = document.getElementById('dynamic-sound-row');
    if (soundRow) soundRow.style.display = enabled ? '' : 'none';
    I18n.updateSidebar();
    Utils.showToast(enabled ? '✨ 灵动模式已开启' : '灵动模式已关闭', 'success');
  },
  toggleDynamicSound(enabled) {
    localStorage.setItem('dynamicSound', enabled ? '1' : '0');
  },

  // ---- UI Custom Colors ----
  _populateUIColors() {
    try {
      const c = JSON.parse(localStorage.getItem('uiColors') || '{}');
      if (c.primary) document.getElementById('setting-ui-primary').value = c.primary;
      if (c.bg) document.getElementById('setting-ui-bg').value = c.bg;
      if (c.cardBg) document.getElementById('setting-ui-card-bg').value = c.cardBg;
      if (c.text) document.getElementById('setting-ui-text').value = c.text;
    } catch(e){}
    this._applyUIColors();
  },
  saveUIColors() {
    const p = document.getElementById('setting-ui-primary')?.value || '#07C160';
    const bg = document.getElementById('setting-ui-bg')?.value || '#F5F5F5';
    const cb = document.getElementById('setting-ui-card-bg')?.value || '#FFFFFF';
    const t = document.getElementById('setting-ui-text')?.value || '#111111';
    localStorage.setItem('uiColors', JSON.stringify({primary:p, bg, cardBg:cb, text:t}));
    this._applyUIColors();
    Utils.showToast('界面配色已更新', 'success');
  },
  _applyUIColors() {
    try {
      const c = JSON.parse(localStorage.getItem('uiColors') || '{}');
      const root = document.documentElement;
      if (c.primary) root.style.setProperty('--primary', c.primary);
      if (c.bg) root.style.setProperty('--bg-main', c.bg);
      if (c.cardBg) root.style.setProperty('--bg-card', c.cardBg);
      if (c.text) root.style.setProperty('--text-primary', c.text);
    } catch(e){}
  }
};
