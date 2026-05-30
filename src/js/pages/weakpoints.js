/**
 * 薄弱点分析页面
 */
const WeakpointsPage = {
  render() {
    const weakPoints = Store.getWeakPoints();
    const cards = Store.getCards();
    const totalBlanks = cards.reduce((sum, c) => sum + (c.blanks ? c.blanks.length : 0), 0);
    const avgErrorRate = weakPoints.length > 0
      ? Math.round(weakPoints.reduce((sum, wp) => sum + wp.errorRate, 0) / weakPoints.length)
      : 0;

    let listHtml = '';
    if (weakPoints.length > 0) {
      listHtml = weakPoints.map(wp => `
        <div class="card" style="display:flex;align-items:center;gap:16px;padding:14px 16px;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:14px;font-weight:500;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${Utils.escapeHtml(wp.cardTitle)}
            </div>
            <div style="font-size:13px;color:var(--text-secondary);margin-bottom:4px;">
              挖空: "${Utils.escapeHtml(Utils.truncateText(wp.text, 30))}"
            </div>
            <div class="card-meta" style="margin-bottom:4px;">
              <span>${I18n.t('correctUnit')} ${wp.correctCount} ${I18n.t('unitTimes')}</span>
              <span>${I18n.t('wrongUnit')} ${wp.wrongCount} ${I18n.t('unitTimes')}</span>
            </div>
            <div class="progress-bar">
              <div class="progress-bar-fill red" style="width:${wp.errorRate}%"></div>
            </div>
          </div>
          <div style="text-align:center;min-width:60px;">
            <div style="font-size:24px;font-weight:700;color:#FA5151;">${wp.errorRate}%</div>
            <div style="font-size:11px;color:var(--text-hint);">${I18n.t('errorRate')}</div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="WeakpointsPage.reviewWeakPoint('${wp.cardId}', ${wp.blankIndex})">
            ${I18n.t('reviewNow')}
          </button>
        </div>
      `).join('');
    } else {
      listHtml = `
        <div class="empty-state">
          <div class="empty-icon">🎉</div>
          <div class="empty-text">${I18n.t('noWeakpoints')}</div>
          <div style="font-size:12px;color:var(--text-hint);">
            ${totalBlanks === 0 ? I18n.t('noWeakpointsHint2') : I18n.t('noWeakpointsHint')}
          </div>
        </div>
      `;
    }

    // Learning chart
    const chartHtml = this._renderLearningChart();

    return `
      <!-- 学习趋势图表 -->
      <div class="card mb-md">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <h3 style="font-size:15px;font-weight:600;margin:0;">📈 ${I18n.t('learnTrend')}</h3>
          <button class="btn btn-icon btn-sm" onclick="WeakpointsPage.refreshData()" title="${I18n.t('refresh')}" style="font-size:14px;padding:2px 6px;">${I18n.t('refresh')}</button>
        </div>
        ${chartHtml}
      </div>

      <!-- 统计卡片 -->
      <div class="grid-3 mb-md">
        <div class="card" style="text-align:center;">
          <div style="font-size:28px;font-weight:700;color:#FA5151;">${weakPoints.length}</div>
          <div style="font-size:13px;color:var(--text-secondary);">${I18n.t('weakBlanksCount')}</div>
        </div>
        <div class="card" style="text-align:center;">
          <div style="font-size:28px;font-weight:700;color:var(--text-primary);">${totalBlanks}</div>
          <div style="font-size:13px;color:var(--text-secondary);">${I18n.t('totalBlanksCount')}</div>
        </div>
        <div class="card" style="text-align:center;">
          <div style="font-size:28px;font-weight:700;color:${avgErrorRate > 50 ? '#FA5151' : 'var(--primary)'};">${avgErrorRate}%</div>
          <div style="font-size:13px;color:var(--text-secondary);">${I18n.t('avgErrorRate')}</div>
        </div>
      </div>

      <!-- 说明 -->
      <div style="font-size:13px;color:var(--text-hint);margin-bottom:16px;">
        ${I18n.t('weakpointsDesc')}
      </div>

      <!-- 薄弱点列表 -->
      <div class="flex flex-col gap-sm">
        ${listHtml}
      </div>
    `;
  },

  _renderLearningChart() {
    const stats = Store.getDailyStats();
    const days = 14;
    const today = new Date();
    const labels = [];
    const studyData = [];
    const accuracyData = [];

    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const label = (d.getMonth() + 1) + '/' + d.getDate();
      labels.push(label);
      const dayStats = stats.find(s => s.date === dateStr);
      if (dayStats) {
        studyData.push(Math.round(dayStats.studySeconds / 60));
        accuracyData.push(dayStats.totalAnswers > 0
          ? Math.round((dayStats.correctAnswers / dayStats.totalAnswers) * 100)
          : null);
      } else {
        studyData.push(0);
        accuracyData.push(null);
      }
    }

    const maxStudy = Math.max(...studyData, 1);
    const chartW = 600, chartH = 160, padL = 36, padR = 12, padT = 12, padB = 22;
    const barW = Math.max(8, Math.floor((chartW - padL - padR) / days - 4));
    const barGap = Math.floor((chartW - padL - padR - barW * days) / (days + 1));

    // Bar chart for daily study time
    let barSvg = '';
    for (let i = 0; i < days; i++) {
      const barH = studyData[i] > 0 ? Math.max(2, (studyData[i] / maxStudy) * (chartH - padT - padB)) : 0;
      const x = padL + barGap + i * (barW + barGap);
      const y = chartH - padB - barH;
      const color = studyData[i] > 0 ? 'var(--primary)' : 'var(--border)';
      barSvg += `<rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="2" fill="${color}" opacity="0.85">
        <title>${labels[i]}: ${studyData[i]}分钟</title></rect>`;
    }

    // Y-axis labels
    barSvg += `<text x="${padL - 4}" y="${padT + 10}" text-anchor="end" font-size="10" fill="var(--text-hint)">${maxStudy}分</text>`;
    barSvg += `<text x="${padL - 4}" y="${chartH - padB + 4}" text-anchor="end" font-size="10" fill="var(--text-hint)">0</text>`;

    // X-axis labels (every few days)
    for (let i = 0; i < days; i += 2) {
      const x = padL + barGap + i * (barW + barGap) + barW / 2;
      barSvg += `<text x="${x}" y="${chartH - 4}" text-anchor="middle" font-size="9" fill="var(--text-hint)">${labels[i]}</text>`;
    }

    const barChartHtml = `
      <div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;">📊 ${I18n.t('dailyStudyTime')}</div>
      <svg width="100%" viewBox="0 0 ${chartW} ${chartH}" style="max-width:${chartW}px;">
        <line x1="${padL}" y1="${chartH - padB}" x2="${chartW - padR}" y2="${chartH - padB}" stroke="var(--border)" stroke-width="1"/>
        ${barSvg}
      </svg>
    `;

    // Line chart for daily accuracy
    const validPoints = accuracyData.filter(v => v !== null);
    const maxAcc = validPoints.length > 0 ? Math.max(100, Math.max(...validPoints)) : 100;
    let linePath = '';
    let dotSvg = '';
    let firstPoint = true;
    for (let i = 0; i < days; i++) {
      if (accuracyData[i] === null) { firstPoint = true; continue; }
      const x = padL + barGap + i * (barW + barGap) + barW / 2;
      const y = chartH - padB - (accuracyData[i] / maxAcc) * (chartH - padT - padB);
      if (firstPoint) {
        linePath += `M${x},${y}`;
        firstPoint = false;
      } else {
        linePath += ` L${x},${y}`;
      }
      dotSvg += `<circle cx="${x}" cy="${y}" r="3" fill="var(--primary)"><title>${labels[i]}: ${accuracyData[i]}%</title></circle>`;
    }

    // Y-axis for accuracy
    let accYLabels = '';
    for (let pct = 0; pct <= 100; pct += 50) {
      const y = chartH - padB - (pct / maxAcc) * (chartH - padT - padB);
      accYLabels += `<text x="${padL - 4}" y="${y + 3}" text-anchor="end" font-size="10" fill="var(--text-hint)">${pct}%</text>`;
    }

    const lineChartHtml = (validPoints.length >= 2 && linePath) ? `
      <div style="font-size:12px;color:var(--text-secondary);margin-bottom:4px;margin-top:20px;">📈 ${I18n.t('dailyAccuracy')}</div>
      <svg width="100%" viewBox="0 0 ${chartW} ${chartH}" style="max-width:${chartW}px;">
        <line x1="${padL}" y1="${chartH - padB}" x2="${chartW - padR}" y2="${chartH - padB}" stroke="var(--border)" stroke-width="1"/>
        ${accYLabels}
        <path d="${linePath}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        ${dotSvg}
      </svg>
    ` : (validPoints.length === 1 ? `<div style="font-size:12px;color:var(--text-hint);text-align:center;padding:20px;">数据不足，继续学习将生成图表</div>` : `<div style="font-size:12px;color:var(--text-hint);text-align:center;padding:20px;">${I18n.t('noData')}</div>`);

    return barChartHtml + lineChartHtml;
  },

  init() {
    App.updateWeakpointsBadge();
  },

  refreshData() {
    App.refresh();
    Utils.showToast(I18n.t('weakpointsRefreshed'), 'success');
  },

  async reviewWeakPoint(cardId, blankIndex) {
    // Open study and highlight the target blank with weakpoint indicator
    StudyPage.openCard(cardId, blankIndex, 'dictation', true);
  }
};
