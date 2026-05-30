/**
 * Help page - rendered with I18n for bilingual support
 */
const HelpPage = {
  render() {
    const FAQ_ITEMS = [
      ['helpQ1', 'helpA1'],
      ['helpQ2', 'helpA2'],
      ['helpQ3', 'helpA3'],
      ['helpQ4', 'helpA4'],
      ['helpQ5', 'helpA5'],
      ['helpQ6', 'helpA6'],
      ['helpQ7', 'helpA7'],
      ['helpQ8', 'helpA8'],
      ['helpQ9', 'helpA9'],
      ['helpQ10', 'helpA10'],
      ['helpQ11', 'helpA11'],
      ['helpQ12', 'helpA12'],
      ['helpQ13', 'helpA13']
    ];

    const faqHtml = FAQ_ITEMS.map(([q, a]) => `
      <p style="margin-bottom:8px;"><strong>${I18n.t(q)}</strong></p>
      <p style="margin-bottom:16px;">${I18n.t(a)}</p>
    `).join('');

    return `
      <div style="max-width:750px;margin:0 auto;">

        <!-- Quick Start -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpQuickStart')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpStep1Title')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpStep1Text')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpStep2Title')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpStep2Text')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpStep3Title')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpStep3Text')}</p>

          </div>
        </div>

        <!-- Study Modes -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpStudyModes')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpReciteVsDictation')}</strong></p>
            <div style="display:flex;gap:16px;margin-bottom:16px;">
              <div style="flex:1;padding:12px;background:var(--bg-main);border-radius:8px;border:1px solid var(--border-light);">
                <p style="font-weight:600;margin-bottom:6px;color:var(--primary);">${I18n.t('helpReciteTitle')}</p>
                <p>${I18n.t('helpReciteText')}</p>
                <p style="font-size:12px;color:var(--text-hint);margin-top:4px;">${I18n.t('helpReciteHint')}</p>
              </div>
              <div style="flex:1;padding:12px;background:var(--bg-main);border-radius:8px;border:1px solid var(--border-light);">
                <p style="font-weight:600;margin-bottom:6px;color:#FA5151;">${I18n.t('helpDictationTitle')}</p>
                <p>${I18n.t('helpDictationText')}</p>
                <p style="font-size:12px;color:var(--text-hint);margin-top:4px;">${I18n.t('helpDictationHint')}</p>
              </div>
            </div>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpNavModeTitle')}</strong></p>
            <div style="display:flex;gap:16px;margin-bottom:16px;">
              <div style="flex:1;padding:12px;background:var(--bg-main);border-radius:8px;border:1px solid var(--border-light);">
                <p style="font-weight:600;margin-bottom:6px;">${I18n.t('helpSingleModeTitle')}</p>
                <p>${I18n.t('helpSingleModeText')}</p>
                <p style="font-size:12px;color:var(--text-hint);margin-top:4px;">${I18n.t('helpSingleModeHint')}</p>
              </div>
              <div style="flex:1;padding:12px;background:var(--bg-main);border-radius:8px;border:1px solid var(--border-light);">
                <p style="font-weight:600;margin-bottom:6px;">${I18n.t('helpAutoModeTitle')}</p>
                <p>${I18n.t('helpAutoModeText')}</p>
                <p style="font-size:12px;color:var(--text-hint);margin-top:4px;">${I18n.t('helpAutoModeHint')}</p>
              </div>
            </div>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpSubmitTitle')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpSubmitText')}</p>

          </div>
        </div>

        <!-- Resume & Restart -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpArchiveTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpArchiveMechanism')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpArchiveMechanismText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpResume')}</strong></p>
            <p style="margin-bottom:12px;">${I18n.t('helpResumeText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpRestart')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpRestartText')}</p>

          </div>
        </div>

        <!-- Tips & Tricks -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpTips')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpNavPrevNext')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpNavPrevNextText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpRevealAnswer')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpRevealAnswerText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpShowAll')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpShowAllText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpFullscreen')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpFullscreenText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpRetry')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpRetryText')}</p>

          </div>
        </div>

        <!-- Card Sharing & Import -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpExportImport')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpExport')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpExportText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpImport')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpImportText')}</p>

          </div>
        </div>

        <!-- Review Intervals -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpReviewInterval')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpReviewIntervalText')}</p>
          </div>
        </div>

        <!-- Dark Mode -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpDarkMode')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpDarkModeText')}</p>
          </div>
        </div>

        <!-- Study Statistics -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpDataStats')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpStudyTime')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpStudyTimeText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpChart')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpChartText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpWeakpointsFeature')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpWeakpointsFeatureText')}</p>

          </div>
        </div>

        <!-- Card Sorting & Batch Import -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpCardSort')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpCardSort')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpCardSortText')}</p>

            <p style="margin-bottom:12px;"><strong>${I18n.t('helpBatchImport')}</strong></p>
            <p style="margin-bottom:16px;">${I18n.t('helpBatchImportText')}</p>

          </div>
        </div>

        <!-- Language Switching -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpLanguage')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpLanguageText')}</p>
          </div>
        </div>

        <!-- Custom Avatar -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpAvatar')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpAvatarText')}</p>
          </div>
        </div>

        <!-- Smart Blank -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpSmartBlankTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpSmartBlankText')}</p>
          </div>
        </div>

        <!-- Auto Import -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpAutoImportTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpAutoImportText')}</p>
          </div>
        </div>

        <!-- Sidebar Collapse -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpSidebarCollapseTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpSidebarCollapseText')}</p>
          </div>
        </div>

        <!-- Password Recovery -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpPasswordRecoveryTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpPasswordRecoveryText')}</p>
          </div>
        </div>

        <!-- Listen Mode -->
        <div class="card mb-md">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpListenModeTitle')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            <p style="margin-bottom:12px;">${I18n.t('helpListenModeText')}</p>
          </div>
        </div>

        <!-- FAQ -->
        <div class="card">
          <h3 style="font-size:15px;font-weight:600;margin-bottom:16px;">${I18n.t('helpFAQ')}</h3>
          <div style="font-size:13px;color:var(--text-secondary);line-height:1.9;">
            ${faqHtml}
          </div>
        </div>

      </div>
    `;
  },

  init() {
    // Help page is static, no event listeners needed
  }
};
