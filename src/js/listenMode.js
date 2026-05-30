/**
 * ListenMode V4 - 听读模式 (Embedded Overlay)
 * TTS朗读 + 跟读模式 + 片段循环 + 主题自定义
 */
const ListenMode = {
  card: null, sentences: [], currentIndex: 0,
  isPlaying: false, isPaused: false,
  loopMode: 'none', speed: 1.0, volume: 80,
  followMode: false, followSubMode: 'lineByLine',
  splitMode: 'strict', triggerMode: 'manual',
  recognitionEngine: 'webkit', // 'webkit' | 'disabled'
  utterance: null, recognition: null, recognitionActive: false,
  selectionStart: -1, selectionEnd: -1,
  selectionLoopActive: false, selectingForLoop: false,
  isWaitingForFollow: false, currentExpectedText: '',
  overlayEl: null, recognitionRetries: 0, maxRecognitionRetries: 3,
  // Theme
  themeBg: null, themeTextColor: null,

  // ---- Open / Close ----
  open(cardData) {
    this.reset();
    this.card = cardData;
    this.loadPrefs();
    this.loadTheme();
    this.splitSentences();
    this.renderOverlay();
    this.bindEvents();
    this.updateThemeUI();
    this.updateUI();
    this.renderSentences();
  },

  close() {
    this.stop();
    this.stopRecognition();
    this.savePrefs();
    this.unbindEvents();
    this.releaseResources();
    if (this.overlayEl) { this.overlayEl.remove(); this.overlayEl = null; }
  },

  reset() {
    this.isPlaying = false; this.isPaused = false; this.isWaitingForFollow = false;
    this.selectionLoopActive = false; this.selectingForLoop = false;
    this.selectionStart = -1; this.selectionEnd = -1;
    this.recognitionRetries = 0;
    this.currentIndex = 0;
  },

  releaseResources() {
    window.speechSynthesis.cancel();
    if (this.recognition) { try { this.recognition.abort(); } catch(e){} this.recognition = null; }
    this.recognitionActive = false;
    if (this._outlineEl) { this._outlineEl.style.outline = ''; this._outlineEl = null; }
    if (this.autoTimeout) { clearTimeout(this.autoTimeout); this.autoTimeout = null; }
  },

  // ---- Preferences & Theme ----
  loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem('listenModePrefs') || '{}');
      if (p.speed != null) this.speed = p.speed;
      if (p.volume != null) this.volume = p.volume;
      if (p.loopMode) this.loopMode = p.loopMode;
      if (p.splitMode) this.splitMode = p.splitMode;
      if (p.followMode != null) this.followMode = p.followMode;
      if (p.followSubMode) this.followSubMode = p.followSubMode;
      if (p.triggerMode) this.triggerMode = p.triggerMode;
      if (p.recognitionEngine) this.recognitionEngine = p.recognitionEngine;
    } catch(e){}
  },
  savePrefs() {
    try {
      localStorage.setItem('listenModePrefs', JSON.stringify({
        speed:this.speed, volume:this.volume, loopMode:this.loopMode,
        splitMode:this.splitMode, followMode:this.followMode,
        followSubMode:this.followSubMode, triggerMode:this.triggerMode,
        recognitionEngine:this.recognitionEngine
      }));
    } catch(e){}
  },
  loadTheme() {
    try {
      const s = JSON.parse(localStorage.getItem('listenTheme') || '{}');
      this.themeBg = s.bg || null;
      this.themeTextColor = s.textColor || null;
    } catch(e){}
  },

  splitSentences() {
    const text = (this.card.content || '').trim();
    if (!text) { this.sentences = []; return; }
    const pattern = this.splitMode === 'loose' ? /(?<=[。！？，；\n])/ : /(?<=[。！？\n])/;
    this.sentences = text.split(pattern).map(s => s.trim()).filter(s => s.length > 0);
    if (this.sentences.length === 0) this.sentences = [text];
    this.currentIndex = 0;
  },

  // ---- DOM ----
  renderOverlay() {
    const o = document.createElement('div');
    o.className = 'listen-overlay'; o.id = 'listen-overlay';
    o.innerHTML =
      `<div class="listen-container" id="listen-container">
        <div class="listen-header">
          <span>🎧 听读模式 - ${this.esc(this.card.title||'')}</span>
          <button class="listen-close-btn" id="listen-btn-close" title="关闭 (Esc)">✕</button>
        </div>
        <div class="listen-text-area" id="listen-text-area">
          <div id="listen-selection-hint" style="display:none;padding:8px 16px;background:rgba(7,193,96,0.1);color:#07C160;font-size:13px;border-bottom:1px solid rgba(7,193,96,0.2);text-align:center;">
            📌 请拖拽选中要循环的文本片段，松开后确认
          </div>
          <div id="listen-sentence-container"></div>
        </div>
        <div class="listen-comparison" id="listen-comparison" style="display:none;">
          <div class="listen-target-text" id="listen-target-text"></div>
          <div class="listen-result-text" id="listen-result-text"></div>
        </div>
        <div class="listen-controls">
          <div class="listen-row">
            <button class="listen-btn-circle" id="listen-btn-stop" title="停止">⏹</button>
            <button class="listen-btn-circle listen-play-btn" id="listen-btn-play" title="播放">▶</button>
            <button class="listen-btn-circle listen-play-btn" id="listen-btn-pause" title="暂停" style="display:none;">⏸</button>
            <button class="listen-btn listen-btn-done" id="listen-btn-read-done" title="已读" style="display:none;">✅ 已读</button>
            <button class="listen-btn" id="listen-btn-retry" style="display:none;">🔄 重试</button>
            <button class="listen-btn listen-btn-accent" id="listen-btn-continue" title="继续" style="display:none;">▶ 继续</button>
            <span class="listen-status" id="listen-status">就绪</span>
          </div>
          <div class="listen-row">
            <label>速度</label><input type="range" id="listen-speed" min="0.5" max="2.0" step="0.1" value="${this.speed}"><span id="listen-speed-val">${this.speed.toFixed(1)}x</span>
            <label>音量</label><input type="range" id="listen-volume" min="0" max="100" step="5" value="${this.volume}"><span id="listen-volume-val">${this.volume}</span>
          </div>
          <div class="listen-row">
            <label>循环</label>
            <select id="listen-loop">
              <option value="none" ${this.loopMode==='none'?'selected':''}>不循环</option>
              <option value="all" ${this.loopMode==='all'?'selected':''}>循环整卡</option>
              <option value="sentence" ${this.loopMode==='sentence'?'selected':''}>循环当前句</option>
            </select>
            <button class="listen-btn" id="listen-btn-selection-loop">🔁 片段循环</button>
            <button class="listen-btn" id="listen-btn-clear-selection" style="display:none;">取消片段循环</button>
          </div>
          <div class="listen-row">
            <label>分句</label>
            <select id="listen-split">
              <option value="strict" ${this.splitMode==='strict'?'selected':''}>严格 (。？！)</option>
              <option value="loose" ${this.splitMode==='loose'?'selected':''}>细分 (，；)</option>
            </select>
            <label class="listen-toggle"><input type="checkbox" id="listen-follow-toggle" ${this.followMode?'checked':''}> 跟读</label>
            <select id="listen-follow-submode" style="display:${this.followMode?'':'none'};">
              <option value="lineByLine" ${this.followSubMode==='lineByLine'?'selected':''}>逐句跟读</option>
              <option value="leadRead" ${this.followSubMode==='leadRead'?'selected':''}>领读跟读</option>
            </select>
            <label>触发</label>
            <select id="listen-trigger-mode">
              <option value="manual" ${this.triggerMode==='manual'?'selected':''}>手动</option>
              <option value="auto" ${this.triggerMode==='auto'?'selected':''}>自动</option>
            </select>
            <label>引擎</label>
            <select id="listen-recognition-engine">
              <option value="webkit" ${this.recognitionEngine==='webkit'?'selected':''}>Web Speech</option>
              <option value="disabled" ${this.recognitionEngine==='disabled'?'selected':''}>禁用</option>
            </select>
            <button class="listen-btn" id="listen-btn-check-api" title="检测语音识别可用性">🔍 检测</button>
            <button class="listen-btn" id="listen-btn-next" style="display:${this.followMode?'':'none'};">下一句</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(o); this.overlayEl = o;
    o.addEventListener('click', (e) => { if (e.target === o) this.close(); });
  },

  renderSentences() {
    const c = document.getElementById('listen-sentence-container'); if (!c) return;
    c.innerHTML = this.sentences.map((s,i)=>`<span class="sentence" data-index="${i}">${this.esc(s)}</span>`).join('');
    this.highlightSentence(this.currentIndex);
    c.querySelectorAll('.sentence').forEach(el => {
      el.addEventListener('click', () => { const idx=parseInt(el.dataset.index); if(!isNaN(idx)) this.jumpTo(idx); });
    });
    c.addEventListener('mouseup', () => { if (this.selectingForLoop) this._onSelectionForLoop(); });
  },

  highlightSentence(index) {
    const c = document.getElementById('listen-sentence-container'); if(!c) return;
    c.querySelectorAll('.sentence.active').forEach(e=>e.classList.remove('active'));
    const t=c.querySelector(`.sentence[data-index="${index}"]`);
    if(t){t.classList.add('active');t.scrollIntoView({behavior:'smooth',block:'center'});}
  },

  updateThemeUI() {
    const bg = this.themeBg, tc = this.themeTextColor;
    const overlay = document.getElementById('listen-overlay');
    if (!overlay) return;
    if (bg) overlay.style.background = bg;
    if (tc) { overlay.style.color = tc; const st = overlay.querySelector('.listen-status'); if(st) st.style.color = tc; }
  },

  // ---- Events ----
  bindEvents() {
    const $=id=>document.getElementById(id);
    $('listen-btn-close')?.addEventListener('click',()=>this.close());
    $('listen-btn-play')?.addEventListener('click',()=>this.play());
    $('listen-btn-pause')?.addEventListener('click',()=>this.pause());
    $('listen-btn-stop')?.addEventListener('click',()=>this.stop());
    $('listen-btn-read-done')?.addEventListener('click',()=>this.onReadDone());
    $('listen-btn-retry')?.addEventListener('click',()=>this.retryCurrent());
    $('listen-btn-continue')?.addEventListener('click',()=>this.onContinue());
    $('listen-btn-next')?.addEventListener('click',()=>this.nextSentence());
    $('listen-speed')?.addEventListener('input',e=>{this.speed=parseFloat(e.target.value);$('listen-speed-val').textContent=this.speed.toFixed(1)+'x';});
    $('listen-volume')?.addEventListener('input',e=>{this.volume=parseInt(e.target.value);$('listen-volume-val').textContent=this.volume;});
    $('listen-loop')?.addEventListener('change',e=>{this.loopMode=e.target.value;});
    $('listen-btn-selection-loop')?.addEventListener('click',()=>this.toggleSelectionLoop());
    $('listen-btn-clear-selection')?.addEventListener('click',()=>this.disableSelectionLoop());
    $('listen-follow-toggle')?.addEventListener('change',e=>{
      this.followMode=e.target.checked;
      $('listen-follow-submode').style.display=this.followMode?'':'none';
      this.updateFollowUI();
      if(this.followMode){this.disableSelectionLoop();} // Mutual exclusion
      if(!this.followMode)this.stopRecognition();
    });
    $('listen-follow-submode')?.addEventListener('change',e=>{this.followSubMode=e.target.value;});
    $('listen-trigger-mode')?.addEventListener('change',e=>{this.triggerMode=e.target.value;this.updateFollowUI();});
    $('listen-recognition-engine')?.addEventListener('change',e=>{this.recognitionEngine=e.target.value;});
    $('listen-btn-check-api')?.addEventListener('click',()=>{
      const r=this.checkRecognitionAvailability();
      Utils.showModal('语音识别检测',`<p>${r.available?'✅ 可用':'❌ 不可用'}</p><p style="margin-top:8px;color:var(--text-secondary);">${r.reason||'SpeechRecognition API 正常'}</p>`,()=>{},'知道了');
    });
    $('listen-split')?.addEventListener('change',e=>{
      const wp=this.isPlaying;this.stop();this.splitMode=e.target.value;
      this.splitSentences();this.renderSentences();
      if(wp)setTimeout(()=>this.play(),100);
    });
    this._keyHandler=e=>{
      if(e.key==='Escape'){e.preventDefault();this.close();return;}
      if(e.key===' '){e.preventDefault();this.togglePlayPause();return;}
      if(e.key==='ArrowRight'){e.preventDefault();this.nextSentence();return;}
      if(e.key==='ArrowLeft'){e.preventDefault();this.prevSentence();return;}
    };
    document.addEventListener('keydown',this._keyHandler);
  },

  unbindEvents(){if(this._keyHandler){document.removeEventListener('keydown',this._keyHandler);this._keyHandler=null;}},

  // ---- Playback ----
  togglePlayPause(){this.isPlaying&&!this.isPaused?this.pause():this.isPaused?this.play():this.play();},
  play(){
    if(this.sentences.length===0)return;
    if(this.isPaused){window.speechSynthesis.resume();this.isPaused=false;this.isPlaying=true;this.updatePlayBtn();this.setStatus('播放中...');return;}
    this.stopRecognition();this.isPlaying=true;this.isPaused=false;this.updatePlayBtn();this.speakCurrent();
  },
  pause(){window.speechSynthesis.pause();this.isPaused=true;this.isPlaying=false;this.updatePlayBtn();this.setStatus('已暂停');},
  stop(){
    window.speechSynthesis.cancel();this.isPlaying=false;this.isPaused=false;
    this.isWaitingForFollow=false;this.utterance=null;
    this.updatePlayBtn();this.updateFollowUI();this.setStatus('已停止');
  },
  speakCurrent(){
    if(!this.isPlaying)return;
    if(this.selectionLoopActive&&(this.currentIndex<this.selectionStart||this.currentIndex>this.selectionEnd))this.currentIndex=this.selectionStart;
    if(this.currentIndex<0||this.currentIndex>=this.sentences.length){
      if(this.loopMode==='all'){this.currentIndex=0;}
      else if(this.selectionLoopActive){this.currentIndex=this.selectionStart;}
      else{this.stop();this.setStatus('播放完毕');return;}
    }
    this.highlightSentence(this.currentIndex);
    this.setStatus(`朗读第 ${this.currentIndex+1}/${this.sentences.length} 句`);
    const utt=new SpeechSynthesisUtterance(this.sentences[this.currentIndex]);
    utt.lang='zh-CN';utt.rate=this.speed;utt.volume=this.volume/100;this.utterance=utt;
    utt.onend=()=>{if(this.isPlaying)this.onSentenceEnd();};
    utt.onerror=()=>{if(this.isPlaying)this.onSentenceEnd();};
    window.speechSynthesis.speak(utt);
  },
  onSentenceEnd(){
    if(this.loopMode==='sentence'){setTimeout(()=>this.speakCurrent(),300);return;}
    if(this.followMode){this.startFollowWait();return;}
    this.advanceAndPlay();
  },
  advanceAndPlay(){
    this.currentIndex++;
    if(this.currentIndex>=this.sentences.length){
      if(this.loopMode==='all'){this.currentIndex=0;}
      else if(this.selectionLoopActive){this.currentIndex=this.selectionStart;}
      else{this.stop();this.setStatus('播放完毕');return;}
    }
    setTimeout(()=>this.speakCurrent(),300);
  },
  jumpTo(i){this.stop();this.stopRecognition();this.currentIndex=Math.max(0,Math.min(this.sentences.length-1,i));this.highlightSentence(this.currentIndex);this.play();},
  nextSentence(){
    if(this.isWaitingForFollow){this.onContinue();return;}
    const wp=this.isPlaying;this.stop();this.stopRecognition();
    this.currentIndex=Math.min(this.sentences.length-1,this.currentIndex+1);
    this.highlightSentence(this.currentIndex);if(wp)this.play();
  },
  prevSentence(){const wp=this.isPlaying;this.stop();this.stopRecognition();this.currentIndex=Math.max(0,this.currentIndex-1);this.highlightSentence(this.currentIndex);if(wp)this.play();},
  retryCurrent(){
    this.stopRecognition();
    const ca=document.getElementById('listen-comparison');if(ca)ca.style.display='none';
    this.isPlaying=true;this.isPaused=false;this.updatePlayBtn();this.speakCurrent();
  },
  updatePlayBtn(){
    const pb=document.getElementById('listen-btn-play'),psb=document.getElementById('listen-btn-pause');
    if(this.isPlaying&&!this.isPaused){if(pb)pb.style.display='none';if(psb)psb.style.display='';}
    else{if(pb)pb.style.display='';if(psb)psb.style.display='none';}
  },
  setStatus(t){const el=document.getElementById('listen-status');if(el)el.textContent=t;},

  // ---- Selection Loop V4: enter mode → select → confirm ----
  toggleSelectionLoop(){
    if(this.followMode){this.setStatus('片段循环与跟读模式互斥，请先关闭跟读模式');return;}
    if(this.selectionLoopActive){this.disableSelectionLoop();return;}
    // Enter selection mode
    this.selectingForLoop=true;
    this.selectionStart=-1;this.selectionEnd=-1;
    const hint=document.getElementById('listen-selection-hint');
    if(hint)hint.style.display='';
    const btn=document.getElementById('listen-btn-selection-loop');
    if(btn){btn.textContent='📌 选择中...';btn.classList.add('active');}
    this.setStatus('请拖拽选中要循环的文本片段');
  },

  _onSelectionForLoop(){
    const sel=window.getSelection();
    if(!sel||sel.isCollapsed||sel.rangeCount===0)return;
    // Get selected text
    const selectedText=sel.toString().trim();
    if(!selectedText||selectedText.length===0)return;

    // Find the sentence indices covering the selection
    const c=document.getElementById('listen-sentence-container');if(!c)return;
    const range=sel.getRangeAt(0);
    const all=Array.from(c.querySelectorAll('.sentence'));
    let start=-1,end=-1;
    for(let i=0;i<all.length;i++){
      try{
        const nr=document.createRange();nr.selectNodeContents(all[i]);
        if(range.compareBoundaryPoints(Range.END_TO_START,nr)<0&&range.compareBoundaryPoints(Range.START_TO_END,nr)>0){
          if(start===-1)start=i;end=i;
        }
      }catch(e){}
    }
    if(start===-1){
      for(let i=0;i<all.length;i++){if(sel.containsNode(all[i],true)){if(start===-1)start=i;end=i;}}
    }
    if(start<0||end<0){this.setStatus('未选中有效句子，请重试');return;}

    // Show confirmation
    const preview=selectedText.length>50?selectedText.substring(0,50)+'...':selectedText;
    this.selectingForLoop=false;
    const hint=document.getElementById('listen-selection-hint');if(hint)hint.style.display='none';
    const btn=document.getElementById('listen-btn-selection-loop');if(btn){btn.textContent='确认中...';}

    const self = this;
    const modal = Utils.showModal('片段循环',`
      <div class="flex flex-col gap-md">
        <p style="font-size:13px;color:var(--text-secondary);">循环播放此片段？</p>
        <p style="font-size:14px;padding:8px;background:var(--bg-main);border-radius:4px;">${Utils.escapeHtml(preview)}</p>
      </div>
    `,(overlay)=>{
      self.selectionStart=start;self.selectionEnd=end;
      self.selectionLoopActive=true;
      self.currentIndex=start;
      self._updateSelectionHighlight();
      if(btn){btn.textContent='🔁 取消片段循环';btn.classList.add('active');}
      document.getElementById('listen-btn-clear-selection').style.display='';
      self.setStatus(`片段循环: 第${start+1}-${end+1}句`);
      if(!self.isPlaying){self.isPlaying=true;self.isPaused=false;self.updatePlayBtn();self.speakCurrent();}
    },'确认循环');
    // Cancel/closing resets selection
    const resetOnCancel = () => {
      self.selectingForLoop=false;self.selectionStart=-1;self.selectionEnd=-1;
      if(btn){btn.textContent='🔁 片段循环';btn.classList.remove('active');}
      const hint=document.getElementById('listen-selection-hint');if(hint)hint.style.display='none';
    };
    modal.querySelector('.cancel-btn')?.addEventListener('click', resetOnCancel);
    modal.querySelector('.modal-close')?.addEventListener('click', resetOnCancel);
    modal.addEventListener('click', (e) => { if (e.target === modal) resetOnCancel(); });
  },

  _updateSelectionHighlight(){
    const c=document.getElementById('listen-sentence-container');if(!c)return;
    c.querySelectorAll('.sentence.selection-range').forEach(e=>e.classList.remove('selection-range'));
    if(this.selectionStart<0||this.selectionEnd<0)return;
    for(let i=this.selectionStart;i<=this.selectionEnd;i++){const el=c.querySelector(`.sentence[data-index="${i}"]`);if(el)el.classList.add('selection-range');}
  },

  disableSelectionLoop(){
    this.selectionLoopActive=false;this.selectingForLoop=false;
    this.selectionStart=-1;this.selectionEnd=-1;
    const hint=document.getElementById('listen-selection-hint');if(hint)hint.style.display='none';
    const btn=document.getElementById('listen-btn-selection-loop');if(btn){btn.textContent='🔁 片段循环';btn.classList.remove('active');}
    document.getElementById('listen-btn-clear-selection').style.display='none';
    const c=document.getElementById('listen-sentence-container');if(c)c.querySelectorAll('.sentence.selection-range').forEach(e=>e.classList.remove('selection-range'));
    this.setStatus('片段循环已取消');
  },

  // ---- Follow Mode V4 ----
  startFollowWait(){
    this.isWaitingForFollow=true;this.updateFollowUI();
    let targetIdx=this.currentIndex;
    if(this.followSubMode==='leadRead'){
      targetIdx=this.currentIndex+1;
      if(targetIdx>=this.sentences.length){this.setStatus('卡片读完，跟读结束');this.isWaitingForFollow=false;this.updateFollowUI();return;}
      this.currentExpectedText=this.sentences[targetIdx];
      this.setStatus(`请朗读下一句 (第${targetIdx+1}句)`);
    }else{
      this.currentExpectedText=this.sentences[this.currentIndex];
      this.setStatus(`请跟读当前句 (第${this.currentIndex+1}句)`);
    }
    this.highlightTargetSentence(targetIdx);
    if(this.triggerMode==='auto'){
      if(this.recognitionEngine==='disabled'){
        this.setStatus('自动模式需要语音识别，已自动切换为手动触发');
        return;
      }
      this.startRecognition();
    }
  },

  onReadDone(){
    if(!this.isWaitingForFollow)return;
    if(this.recognitionEngine==='disabled'){
      // No recognition, just advance to next sentence
      this.setStatus('语音识别已禁用，已跳过比对');
      this.stopRecognition();this.clearTargetOutline();
      const ca=document.getElementById('listen-comparison');if(ca)ca.style.display='none';
      this.isWaitingForFollow=false;this.updateFollowUI();
      if(this.followSubMode==='leadRead'){this.currentIndex=Math.min(this.sentences.length-1,this.currentIndex+1);this.highlightSentence(this.currentIndex);}
      setTimeout(()=>{if(this.isPlaying)this.advanceAndPlay();},500);
      return;
    }
    this.startRecognition();
  },

  highlightTargetSentence(ti){
    if(ti>=this.sentences.length)ti=0;
    const c=document.getElementById('listen-sentence-container');
    if(c){const t=c.querySelector(`.sentence[data-index="${ti}"]`);if(t){t.style.outline='2px dashed #ffc107';this._outlineEl=t;}}
  },
  clearTargetOutline(){if(this._outlineEl){this._outlineEl.style.outline='';this._outlineEl=null;}},

  // ---- Speech Recognition V4 (enhanced error handling) ----
  checkRecognitionAvailability(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){return {available:false,reason:'浏览器不支持 SpeechRecognition API，请使用 Chrome'};}
    if(!navigator.onLine){return {available:false,reason:'当前无网络连接，语音识别需要联网'};}
    try{new SR();return {available:true,reason:''};}catch(e){return {available:false,reason:'初始化失败: '+e.message};}
  },
  startRecognition(){
    if(this.recognitionActive)return;
    if(this.recognitionEngine==='disabled'){
      this.setStatus('语音识别已禁用，请使用"已读"按钮手动推进');
      return;
    }
    const avail=this.checkRecognitionAvailability();
    if(!avail.available){
      Utils.showModal('语音识别不可用','<p>'+avail.reason+'</p><p style="margin-top:8px;">可切换到<b>手动模式</b>或<b>禁用语音识别</b>后使用"已读"按钮。</p>',()=>{},'知道了');
      this.setStatus(avail.reason);
      return;
    }
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    try{
      this.recognition=new SR();this.recognition.lang='zh-CN';
      this.recognition.interimResults=false;this.recognition.maxAlternatives=1;this.recognition.continuous=false;
      this.recognitionActive=true;
      this.recognition.onresult=(event)=>{
        const transcript=event.results[0][0].transcript.trim();
        this.recognitionActive=false;this.recognitionRetries=0;
        this.compareResult(transcript);
      };
      this.recognition.onerror=(event)=>{
        this.recognitionActive=false;
        if(event.error==='no-speech'){
          if(this.triggerMode==='auto'&&this.recognitionRetries<this.maxRecognitionRetries){
            this.recognitionRetries++;
            this.setStatus(`未检测到语音，重试 ${this.recognitionRetries}/${this.maxRecognitionRetries}...`);
            this.autoTimeout=setTimeout(()=>{if(this.isWaitingForFollow)this.startRecognition();},600);return;
          }
          this.setStatus('未检测到语音，请点击"重试"按钮');
        }else if(event.error==='network'){
          this.setStatus('网络错误：语音识别需要网络连接，请检查网络或使用手动模式');
          Utils.showModal('网络错误','<p>语音识别需要网络连接。</p><p style="margin-top:8px;">请检查网络后重试，或切换到<b>手动模式</b>（点击"已读"按钮）。</p>',()=>{},'知道了');
        }else if(event.error==='not-allowed'){
          this.setStatus('麦克风权限被拒绝，请在浏览器设置中允许麦克风访问');
          Utils.showModal('麦克风权限','<p>麦克风权限被拒绝。</p><p style="margin-top:8px;">请在浏览器/系统设置中允许麦克风访问后重试。</p>',()=>{},'知道了');
        }else if(event.error==='aborted'){/*silent*/}
        else{this.setStatus('语音识别出错: '+event.error);}
      };
      this.recognition.start();this.setStatus('正在听...');
    }catch(e){
      this.recognitionActive=false;
      this.setStatus('语音识别启动失败，请尝试手动模式');
      Utils.showModal('启动失败','<p>语音识别启动失败。</p><p style="margin-top:8px;">请切换到<b>手动模式</b>后重试。</p>',()=>{},'知道了');
    }
  },

  stopRecognition(){
    if(this.autoTimeout){clearTimeout(this.autoTimeout);this.autoTimeout=null;}
    if(this.recognition){try{this.recognition.abort();}catch(e){}this.recognition=null;}
    this.recognitionActive=false;this.recognitionRetries=0;
    this.isWaitingForFollow=false;this.clearTargetOutline();this.updateFollowUI();
  },

  compareResult(recognizedText){
    const expected=this.normalizeForCompare(this.currentExpectedText);
    const recognized=this.normalizeForCompare(recognizedText);
    this.clearTargetOutline();
    if(this.followSubMode==='leadRead'){this.currentIndex=Math.min(this.sentences.length-1,this.currentIndex+1);this.highlightSentence(this.currentIndex);}
    const te=document.getElementById('listen-target-text'),re=document.getElementById('listen-result-text'),ca=document.getElementById('listen-comparison');
    if(te)te.innerHTML='<b>原文：</b>'+this.esc(this.currentExpectedText);
    if(re)re.innerHTML='<b>你的发音：</b>'+this.diffChars(expected,recognized,this.currentExpectedText);
    if(ca)ca.style.display='';
    const mc=expected.split('').filter((ch,i)=>ch===recognized[i]).length;
    const acc=expected.length>0?Math.round(mc/expected.length*100):100;
    this.setStatus(`识别完成 - 准确率: ${acc}%`);
    this.isWaitingForFollow=false;this.updateFollowUI();
    setTimeout(()=>{if(!this.isWaitingForFollow&&this.isPlaying)this.advanceAndPlay();},2000);
  },

  normalizeForCompare(text){return text.replace(/[，。！？、；：""''（）\s,\.!\?;:'"\(\)\[\]]/g,'').toLowerCase().trim();},

  diffChars(expected,recognized,original){
    let html='';const ml=Math.max(expected.length,recognized.length);
    for(let i=0;i<ml;i++){
      const ec=expected[i],rc=recognized[i];
      if(!ec&&rc)html+=`<span class="char-wrong">${this.esc(original[i]||rc)}</span>`;
      else if(ec&&!rc)html+=`<span class="char-missing">${this.esc(original[i]||ec)}</span>`;
      else if(ec===rc)html+=`<span class="char-correct">${this.esc(original[i]||ec)}</span>`;
      else html+=`<span class="char-wrong">${this.esc(original[i]||ec)}</span>`;
    }
    return html;
  },

  onContinue(){
    if(!this.isWaitingForFollow)return;
    this.stopRecognition();this.clearTargetOutline();
    const ca=document.getElementById('listen-comparison');if(ca)ca.style.display='none';
    if(this.followSubMode==='leadRead'){this.currentIndex=Math.min(this.sentences.length-1,this.currentIndex+1);this.highlightSentence(this.currentIndex);}
    this.isWaitingForFollow=false;this.updateFollowUI();this.advanceAndPlay();
  },

  updateFollowUI(){
    const $=id=>document.getElementById(id);
    const followActive=this.followMode&&this.isWaitingForFollow;
    if(this.followMode){
      $('listen-btn-next').style.display='';
      if(followActive){
        const rb=$('listen-btn-read-done'),cb=$('listen-btn-continue');
        if(this.triggerMode==='manual'){if(rb)rb.style.display='';if(cb)cb.style.display='none';}
        else{if(rb)rb.style.display='none';if(cb)cb.style.display='';}
        $('listen-btn-retry').style.display='';
      }else{
        const rb=$('listen-btn-read-done'),cb=$('listen-btn-continue');
        if(rb)rb.style.display='none';if(cb)cb.style.display='none';
        $('listen-btn-retry').style.display='';
      }
    }else{
      const rb=$('listen-btn-read-done'),cb=$('listen-btn-continue');
      if(rb)rb.style.display='none';if(cb)cb.style.display='none';
      $('listen-btn-retry').style.display='none';
      $('listen-btn-next').style.display='none';
    }
  },

  updateUI(){
    const $=id=>document.getElementById(id);
    if($('listen-speed'))$.value=this.speed;
    if($('listen-speed-val'))$.textContent=this.speed.toFixed(1)+'x';
    if($('listen-volume'))$.value=this.volume;
    if($('listen-volume-val'))$.textContent=this.volume;
    this.updateFollowUI();
  },

  esc(t){if(!t)return'';return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
};
