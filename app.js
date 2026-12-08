/**
 * Main application controller for Jarvis Français.
 * Coordinates Settings, Export/Import, Jarvis Live, Mode Économique,
 * End-of-Session summarization, and the Progression Dashboard.
 */
(function (global) {
  'use strict';

  const Memory = global.JarvisMemory;
  const LiveClient = global.JarvisLiveClient;

  const state = {
    settings: Memory.loadSettings(),
    progress: Memory.loadProgress(),
    activeTab: 'live',
    liveClient: null,
    liveState: 'idle', // idle | connecting | listening | speaking | error
    liveMuted: false,
    liveDraft: {
      user: '',
      model: '',
      activeRole: null
    },
    eco: {
      lang: 'fr-FR',
      sending: false,
      recognition: null,
      listening: false,
      history: [] // { role: 'user'|'model', text }
    },
    session: {
      running: false,
      elapsedSeconds: 0,
      timerId: null,
      lastMode: 'live',
      transcript: [] // { role: 'user'|'model', text, mode, timestamp }
    },
    pendingSummary: null
  };

  const dom = {};

  function cacheDom() {
    const ids = [
      'header-student-label', 'btn-open-settings',
      'env-banner', 'env-banner-text', 'btn-banner-settings',
      'tab-live', 'tab-eco', 'tab-progress',
      'panel-live', 'panel-eco', 'panel-progress',
      'live-status-chip', 'live-status-text', 'live-timer',
      'jarvis-orb', 'orb-label-fr', 'orb-label-ja',
      'btn-live-toggle', 'live-toggle-fr', 'live-toggle-ja',
      'btn-live-mute', 'live-mute-icon', 'live-mute-fr', 'live-mute-ja',
      'btn-live-finish', 'live-turn-count', 'live-transcript',
      'live-text-form', 'live-text-input', 'btn-live-send-text',
      'btn-eco-lang-fr', 'btn-eco-lang-ja', 'btn-eco-autospeak', 'eco-autospeak-label',
      'btn-eco-speed', 'eco-speed-label', 'eco-timer', 'btn-eco-finish',
      'eco-messages', 'eco-starter-chips', 'eco-form', 'btn-eco-mic', 'eco-mic-label',
      'eco-input', 'btn-eco-send',
      'kpi-total-time', 'kpi-sessions-count', 'kpi-vocab-count', 'kpi-level',
      'next-suggestion-text', 'btn-toggle-compact-profile', 'compact-profile-box',
      'vocab-search', 'vocab-list', 'focus-list', 'sessions-list',
      'modal-settings', 'btn-close-settings', 'btn-cancel-settings', 'settings-form',
      'setting-api-key', 'btn-toggle-key-vis', 'setting-student-name', 'setting-level',
      'setting-voice', 'setting-live-model', 'setting-text-model',
      'btn-export-json', 'btn-import-json', 'input-import-file',
      'modal-summary', 'btn-close-summary', 'summary-modal-body',
      'toast-container'
    ];
    for (const id of ids) {
      dom[id] = document.getElementById(id);
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRichText(str) {
    const escaped = escapeHtml(str);
    return escaped
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  function formatDurationMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec || 0));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatTotalTimeLabel(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec || 0));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return `${h}h ${m}min`;
    if (m > 0) return `${m} min`;
    return `${sec} s`;
  }

  function showToast(message, type) {
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`;
    el.textContent = message;
    dom['toast-container'].appendChild(el);
    global.setTimeout(() => {
      el.remove();
    }, 4200);
  }

  /* -------------------------------------------------------------------------- */
  /* Header, Environment Banner & Tab Switching                                 */
  /* -------------------------------------------------------------------------- */

  function refreshHeaderAndBanner() {
    const s = state.settings;
    const lvl = Memory.LEVEL_LABELS[s.level] || Memory.LEVEL_LABELS.debutant;
    const name = (s.studentName || '').trim() || 'Élève';
    dom['header-student-label'].textContent = `${name} · ${lvl.fr} (${lvl.ja})`;

    const warnings = [];
    if (global.location.protocol === 'file:') {
      warnings.push(
        'Page ouverte via file:// — Jarvis Live (AudioWorklet & micro) nécessite un serveur HTTP (localhost ou GitHub Pages).'
      );
    }
    if (!s.apiKey) {
      warnings.push(
        'Aucune clé API Google Gemini configurée. Cliquez sur « Configurer » pour démarrer. / Gemini APIキーを設定してください。'
      );
    }

    if (warnings.length > 0) {
      dom['env-banner-text'].innerHTML = warnings.map((w) => `<div>${escapeHtml(w)}</div>`).join('');
      dom['env-banner'].classList.remove('hidden');
    } else {
      dom['env-banner'].classList.add('hidden');
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const tabs = ['live', 'eco', 'progress'];
    for (const t of tabs) {
      const btn = dom[`tab-${t}`];
      const panel = dom[`panel-${t}`];
      const active = t === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      panel.classList.toggle('active', active);
    }
    if (tabName === 'progress') {
      renderDashboard();
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Shared Session Timer & Transcript                                          */
  /* -------------------------------------------------------------------------- */

  function updateTimersUI() {
    const formatted = formatDurationMMSS(state.session.elapsedSeconds);
    dom['live-timer'].textContent = formatted;
    dom['eco-timer'].textContent = formatted;
  }

  function startSessionTimer(mode) {
    if (mode) state.session.lastMode = mode;
    if (state.session.running) return;
    state.session.running = true;
    if (!state.session.timerId) {
      state.session.timerId = global.setInterval(() => {
        state.session.elapsedSeconds += 1;
        updateTimersUI();
      }, 1000);
    }
  }

  function pauseSessionTimer() {
    state.session.running = false;
    if (state.session.timerId) {
      global.clearInterval(state.session.timerId);
      state.session.timerId = null;
    }
  }

  function resetSessionState() {
    pauseSessionTimer();
    state.session.elapsedSeconds = 0;
    state.session.transcript = [];
    state.liveDraft = { user: '', model: '', activeRole: null };
    state.eco.history = [];
    updateTimersUI();
    updateFinishButtonsState();
    renderLiveTranscript();
  }

  function updateFinishButtonsState() {
    const hasTurns = state.session.transcript.length > 0;
    const isLiveActive = state.liveState === 'listening' || state.liveState === 'speaking' || state.liveState === 'connecting';
    dom['btn-live-finish'].disabled = !hasTurns && !isLiveActive;
    dom['btn-eco-finish'].disabled = !hasTurns;
    dom['live-turn-count'].textContent = `${state.session.transcript.length} échanges`;
  }

  function pushTranscriptTurn(role, text, mode) {
    const clean = String(text || '').trim();
    if (!clean) return;
    state.session.transcript.push({
      role,
      text: clean,
      mode: mode || state.session.lastMode,
      timestamp: new Date().toISOString()
    });
    updateFinishButtonsState();
  }

  /* -------------------------------------------------------------------------- */
  /* Jarvis Live Mode                                                           */
  /* -------------------------------------------------------------------------- */

  function appendTranscriptChunk(existing, chunk) {
    if (!chunk) return existing;
    if (!existing) return chunk.trimStart();
    return existing + chunk;
  }

  function finalizeLiveDraft(roleToFinalize) {
    const roles = roleToFinalize ? [roleToFinalize] : ['user', 'model'];
    for (const r of roles) {
      const text = state.liveDraft[r].trim();
      if (text) {
        pushTranscriptTurn(r, text, 'live');
        state.liveDraft[r] = '';
      }
    }
    if (!roleToFinalize || state.liveDraft.activeRole === roleToFinalize) {
      state.liveDraft.activeRole = null;
    }
  }

  function renderLiveTranscript() {
    const feed = dom['live-transcript'];
    const liveTurns = state.session.transcript.filter((t) => t.mode === 'live');
    const hasDraft = Boolean(state.liveDraft.user.trim() || state.liveDraft.model.trim());

    if (liveTurns.length === 0 && !hasDraft) {
      feed.innerHTML = `
        <div class="empty-state">
          Les sous-titres en français et japonais s'afficheront ici en temps réel.<br>
          <span class="ja-muted">会話のリアルタイム字幕がここに表示されます。</span>
        </div>`;
      return;
    }

    const htmlParts = liveTurns.map((t) => {
      const label = t.role === 'user' ? (state.settings.studentName || 'Vous / あなた') : 'Jarvis';
      return `
        <div class="bubble-row ${t.role}">
          <div class="bubble-meta">${escapeHtml(label)}</div>
          <div class="bubble">${formatRichText(t.text)}</div>
        </div>`;
    });

    if (state.liveDraft.user.trim()) {
      htmlParts.push(`
        <div class="bubble-row user">
          <div class="bubble-meta">${escapeHtml(state.settings.studentName || 'Vous / あなた')} · …</div>
          <div class="bubble streaming">${formatRichText(state.liveDraft.user)}</div>
        </div>`);
    }

    if (state.liveDraft.model.trim()) {
      htmlParts.push(`
        <div class="bubble-row model">
          <div class="bubble-meta">Jarvis · …</div>
          <div class="bubble streaming">${formatRichText(state.liveDraft.model)}</div>
        </div>`);
    }

    feed.innerHTML = htmlParts.join('');
    feed.scrollTop = feed.scrollHeight;
  }

  function updateLiveUI(nextState) {
    state.liveState = nextState;
    dom['jarvis-orb'].setAttribute('data-state', nextState);
    dom['live-status-chip'].setAttribute('data-state', nextState);

    const statusLabels = {
      idle: { chip: 'Prêt à démarrer / 準備完了', orbFr: 'JARVIS', orbJa: '待機中' },
      connecting: { chip: 'Connexion en cours… / 接続中…', orbFr: 'CONNEXION', orbJa: '接続中' },
      listening: { chip: 'À l’écoute / 聞き取り中', orbFr: 'ÉCOUTE', orbJa: '聞いています' },
      speaking: { chip: 'Jarvis parle / 発話中', orbFr: 'JARVIS', orbJa: '話しています' },
      error: { chip: 'Erreur de connexion / 接続エラー', orbFr: 'ERREUR', orbJa: 'エラー' }
    };
    const info = statusLabels[nextState] || statusLabels.idle;
    dom['live-status-text'].textContent = info.chip;
    dom['orb-label-fr'].textContent = info.orbFr;
    dom['orb-label-ja'].textContent = info.orbJa;

    const isConnected = nextState === 'listening' || nextState === 'speaking';
    const isBusy = isConnected || nextState === 'connecting';

    dom['btn-live-toggle'].classList.toggle('active-stop', isBusy);
    dom['live-toggle-fr'].textContent = isBusy ? 'Arrêter Live' : 'Démarrer Jarvis Live';
    dom['live-toggle-ja'].textContent = isBusy ? 'ライブを停止' : 'ライブ会話を開始';

    dom['btn-live-mute'].disabled = !isConnected;
    dom['live-text-input'].disabled = !isConnected;
    dom['btn-live-send-text'].disabled = !isConnected;

    if (!isConnected) {
      document.documentElement.style.setProperty('--orb-level', '0');
    }
    updateFinishButtonsState();
  }

  async function toggleLiveSession() {
    if (state.liveClient && (state.liveState === 'listening' || state.liveState === 'speaking' || state.liveState === 'connecting')) {
      finalizeLiveDraft();
      renderLiveTranscript();
      state.liveClient.disconnect();
      pauseSessionTimer();
      return;
    }

    if (!state.settings.apiKey) {
      showToast('Veuillez d’abord saisir votre clé API Google Gemini dans les Paramètres.', 'error');
      openSettingsModal();
      return;
    }

    if (state.eco.listening) {
      stopEcoRecognition();
    }
    if (global.speechSynthesis) {
      global.speechSynthesis.cancel();
    }

    state.liveMuted = false;
    updateMuteButtonUI();

    state.liveClient = new LiveClient({
      onStateChange: (s) => {
        updateLiveUI(s);
        if (s === 'listening' || s === 'speaking') {
          startSessionTimer('live');
        } else if (s === 'idle' || s === 'error') {
          finalizeLiveDraft();
          renderLiveTranscript();
          pauseSessionTimer();
        }
      },
      onAudioLevel: (_src, level) => {
        const clamped = Math.max(0, Math.min(1, level || 0));
        document.documentElement.style.setProperty('--orb-level', clamped.toFixed(3));
      },
      onUserTranscript: (text, finished) => {
        if (state.liveDraft.activeRole === 'model') {
          finalizeLiveDraft('model');
        }
        state.liveDraft.activeRole = 'user';
        state.liveDraft.user = appendTranscriptChunk(state.liveDraft.user, text);
        if (finished) {
          finalizeLiveDraft('user');
        }
        renderLiveTranscript();
      },
      onModelTranscript: (text, finished) => {
        if (state.liveDraft.activeRole === 'user') {
          finalizeLiveDraft('user');
        }
        state.liveDraft.activeRole = 'model';
        state.liveDraft.model = appendTranscriptChunk(state.liveDraft.model, text);
        if (finished) {
          finalizeLiveDraft('model');
        }
        renderLiveTranscript();
      },
      onModelTextPart: (text) => {
        if (state.liveDraft.activeRole === 'user') {
          finalizeLiveDraft('user');
        }
        state.liveDraft.activeRole = 'model';
        state.liveDraft.model = appendTranscriptChunk(state.liveDraft.model, text);
        renderLiveTranscript();
      },
      onInterrupted: () => {
        finalizeLiveDraft('model');
        renderLiveTranscript();
      },
      onTurnComplete: () => {
        finalizeLiveDraft();
        renderLiveTranscript();
      },
      onError: (msg) => {
        showToast(msg, 'error');
      }
    });

    try {
      const systemInstruction = Memory.buildSystemPrompt(state.settings, state.progress, 'live');
      await state.liveClient.connect({
        apiKey: state.settings.apiKey,
        model: state.settings.liveModel || 'gemini-4-live',
        voice: state.settings.voice || 'Aoede',
        systemInstruction,
        sendInitialGreeting: state.session.transcript.length === 0
      });
      showToast('Jarvis Live connecté ! Parlez quand vous voulez.', 'success');
    } catch (err) {
      showToast(err?.message || 'Échec de connexion à Jarvis Live.', 'error');
    }
  }

  function updateMuteButtonUI() {
    dom['live-mute-icon'].textContent = state.liveMuted ? '🔇' : '🎤';
    dom['live-mute-fr'].textContent = state.liveMuted ? 'Réactiver micro' : 'Couper le micro';
    dom['live-mute-ja'].textContent = state.liveMuted ? 'ミュート解除' : 'ミュート';
  }

  function toggleLiveMute() {
    if (!state.liveClient) return;
    state.liveMuted = !state.liveMuted;
    state.liveClient.setMuted(state.liveMuted);
    updateMuteButtonUI();
  }

  function handleLiveTextSubmit(event) {
    event.preventDefault();
    const text = dom['live-text-input'].value.trim();
    if (!text || !state.liveClient || !state.liveClient.connected) return;
    finalizeLiveDraft();
    pushTranscriptTurn('user', text, 'live');
    renderLiveTranscript();
    state.liveClient.sendTextTurn(text);
    dom['live-text-input'].value = '';
  }

  /* -------------------------------------------------------------------------- */
  /* Mode Économique (Web Speech API + Gemini REST)                             */
  /* -------------------------------------------------------------------------- */

  function sanitizeForSpeech(text) {
    return String(text || '')
      .replace(/[*_`#>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function splitBilingualSegments(text) {
    const clean = sanitizeForSpeech(text);
    if (!clean) return [];
    // Match runs of Japanese characters + Japanese punctuation
    const jaRegex = /([\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]+(?:[\s、。！？「」（）\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF]*[\u3000-\u303F\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF])?)/g;

    const segments = [];
    let lastIndex = 0;
    let match;

    while ((match = jaRegex.exec(clean)) !== null) {
      if (match.index > lastIndex) {
        const frPart = clean.slice(lastIndex, match.index).trim();
        if (frPart) segments.push({ lang: 'fr-FR', text: frPart });
      }
      const jaPart = match[0].trim();
      if (jaPart) segments.push({ lang: 'ja-JP', text: jaPart });
      lastIndex = jaRegex.lastIndex;
    }

    if (lastIndex < clean.length) {
      const tail = clean.slice(lastIndex).trim();
      if (tail) segments.push({ lang: 'fr-FR', text: tail });
    }

    return segments;
  }

  function speakBilingual(text, customRate) {
    if (!global.speechSynthesis) return;
    global.speechSynthesis.cancel();

    const rate = typeof customRate === 'number' ? customRate : (state.settings.speechRate || 0.9);
    const voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
    const frVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr')) || null;
    const jaVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ja')) || null;

    const segments = splitBilingualSegments(text);
    for (const seg of segments) {
      if (!/[a-zA-ZÀ-ÿ0-9\u3040-\u30FF\u4E00-\u9FFF]/.test(seg.text)) continue;
      const utt = new SpeechSynthesisUtterance(seg.text);
      utt.lang = seg.lang;
      utt.rate = rate;
      if (seg.lang === 'ja-JP' && jaVoice) utt.voice = jaVoice;
      if (seg.lang === 'fr-FR' && frVoice) utt.voice = frVoice;
      global.speechSynthesis.speak(utt);
    }
  }

  function speakFrenchWord(text) {
    if (!global.speechSynthesis) return;
    global.speechSynthesis.cancel();
    const voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
    const frVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('fr')) || null;
    const utt = new SpeechSynthesisUtterance(sanitizeForSpeech(text));
    utt.lang = 'fr-FR';
    utt.rate = 0.85;
    if (frVoice) utt.voice = frVoice;
    global.speechSynthesis.speak(utt);
  }

  function renderEcoMessages() {
    const container = dom['eco-messages'];
    if (state.eco.history.length === 0) {
      dom['eco-starter-chips']?.closest('.eco-welcome')?.classList.remove('hidden');
      return;
    }

    const html = state.eco.history.map((msg, idx) => {
      const isModel = msg.role === 'model';
      const sender = isModel ? 'Jarvis' : (state.settings.studentName || 'Vous / あなた');
      const actionsHtml = isModel
        ? `
          <div class="bubble-actions">
            <button type="button" class="btn btn-small btn-secondary" data-speak-idx="${idx}" data-rate="${state.settings.speechRate || 0.9}">
              🔊 Écouter
            </button>
            <button type="button" class="btn btn-small btn-secondary" data-speak-idx="${idx}" data-rate="0.72">
              🐢 Lentement
            </button>
          </div>`
        : '';

      return `
        <div class="bubble-row ${msg.role}">
          <div class="bubble-meta">${escapeHtml(sender)}</div>
          <div class="bubble">${formatRichText(msg.text)}</div>
          ${actionsHtml}
        </div>`;
    }).join('');

    container.innerHTML = html;
    container.scrollTop = container.scrollHeight;
  }

  async function sendEcoMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || state.eco.sending) return;

    if (!state.settings.apiKey) {
      showToast('Veuillez configurer votre clé API Gemini dans les Paramètres.', 'error');
      openSettingsModal();
      return;
    }

    startSessionTimer('eco');
    state.eco.sending = true;
    dom['btn-eco-send'].disabled = true;
    dom['eco-input'].value = '';

    state.eco.history.push({ role: 'user', text });
    pushTranscriptTurn('user', text, 'eco');
    renderEcoMessages();

    // Add temporary typing indicator
    const container = dom['eco-messages'];
    const typingEl = document.createElement('div');
    typingEl.className = 'bubble-row model';
    typingEl.id = 'eco-typing-row';
    typingEl.innerHTML = '<div class="bubble-meta">Jarvis</div><div class="bubble streaming">Jarvis réfléchit… / 入力中…</div>';
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;

    try {
      const model = state.settings.textModel || 'gemini-4-hydrogen';
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(state.settings.apiKey)}`;
      const systemInstruction = Memory.buildSystemPrompt(state.settings, state.progress, 'eco');

      const contents = state.eco.history.map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text }]
      }));

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.7
          }
        })
      });

      if (!res.ok) {
        let msg = `Erreur API (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) msg = errJson.error.message;
        } catch (_) {}
        throw new Error(msg);
      }

      const data = await res.json();
      const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (!reply) {
        throw new Error('Réponse vide reçue du modèle.');
      }

      state.eco.history.push({ role: 'model', text: reply });
      pushTranscriptTurn('model', reply, 'eco');
      renderEcoMessages();

      if (state.settings.autoSpeakEco) {
        speakBilingual(reply, state.settings.speechRate || 0.9);
      }
    } catch (err) {
      typingEl.remove();
      showToast(err?.message || 'Erreur lors de la réponse en Mode Économique.', 'error');
    } finally {
      state.eco.sending = false;
      dom['btn-eco-send'].disabled = false;
    }
  }

  function updateEcoToolbarUI() {
    dom['btn-eco-lang-fr'].classList.toggle('active', state.eco.lang === 'fr-FR');
    dom['btn-eco-lang-ja'].classList.toggle('active', state.eco.lang === 'ja-JP');

    const autoOn = Boolean(state.settings.autoSpeakEco);
    dom['btn-eco-autospeak'].setAttribute('aria-pressed', String(autoOn));
    dom['eco-autospeak-label'].textContent = autoOn
      ? 'Lecture auto : ON / 自動読み上げ'
      : 'Lecture auto : OFF / 手動';

    const rate = state.settings.speechRate || 0.9;
    dom['eco-speed-label'].textContent = `Vitesse : ${rate}x`;
  }

  function stopEcoRecognition() {
    if (state.eco.recognition) {
      try {
        state.eco.recognition.stop();
      } catch (_) {}
    }
    state.eco.listening = false;
    dom['btn-eco-mic'].classList.remove('listening');
    dom['eco-mic-label'].textContent = 'Parler';
  }

  function toggleEcoRecognition() {
    const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('La reconnaissance vocale Web Speech API n’est pas supportée sur ce navigateur (essayez Chrome ou Edge).', 'error');
      return;
    }

    if (state.eco.listening) {
      stopEcoRecognition();
      return;
    }

    if (global.speechSynthesis) {
      global.speechSynthesis.cancel();
    }

    const recognition = new SpeechRec();
    recognition.lang = state.eco.lang;
    recognition.interimResults = true;
    recognition.continuous = false;

    const baseText = dom['eco-input'].value.trim();

    recognition.onstart = () => {
      state.eco.listening = true;
      dom['btn-eco-mic'].classList.add('listening');
      dom['eco-mic-label'].textContent = 'Écoute…';
    };

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      dom['eco-input'].value = baseText ? `${baseText} ${transcript}` : transcript;
    };

    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        showToast(`Micro (${event.error}) — vérifiez les permissions du navigateur.`, 'error');
      }
      stopEcoRecognition();
    };

    recognition.onend = () => {
      stopEcoRecognition();
    };

    state.eco.recognition = recognition;
    recognition.start();
  }

  /* -------------------------------------------------------------------------- */
  /* End of Session & Summarization Modal                                       */
  /* -------------------------------------------------------------------------- */

  async function handleFinishAndSaveSession(triggeredMode) {
    // Stop active streams cleanly before summarizing
    if (state.liveClient && state.liveClient.connected) {
      finalizeLiveDraft();
      renderLiveTranscript();
      state.liveClient.disconnect({ silent: true });
      updateLiveUI('idle');
    } else {
      finalizeLiveDraft();
    }

    if (state.eco.listening) {
      stopEcoRecognition();
    }
    if (global.speechSynthesis) {
      global.speechSynthesis.cancel();
    }
    pauseSessionTimer();

    if (state.session.transcript.length === 0) {
      showToast('Aucun échange enregistré dans cette séance pour le moment.', 'error');
      return;
    }

    if (!state.settings.apiKey) {
      showToast('Clé API requise pour générer le bilan de séance.', 'error');
      openSettingsModal();
      return;
    }

    state.pendingSummary = {
      transcript: [...state.session.transcript],
      durationSeconds: state.session.elapsedSeconds,
      mode: triggeredMode || state.session.lastMode || 'live'
    };

    await runPendingSummarization();
  }

  async function runPendingSummarization() {
    if (!state.pendingSummary) return;

    dom['modal-summary'].classList.remove('hidden');
    dom['summary-modal-body'].innerHTML = `
      <div class="summary-loading">
        <div class="spinner"></div>
        <p><strong>Jarvis prépare votre bilan personnalisé…</strong></p>
        <p class="ja-muted">レッスンの要約と単語リストを作成しています…</p>
      </div>`;

    try {
      const summaryData = await Memory.generateSessionSummary({
        apiKey: state.settings.apiKey,
        textModel: state.settings.textModel || 'gemini-4-hydrogen',
        transcript: state.pendingSummary.transcript,
        durationSeconds: state.pendingSummary.durationSeconds,
        mode: state.pendingSummary.mode,
        settings: state.settings,
        progress: state.progress
      });

      const { progress, session } = Memory.commitSessionSummary({
        summaryData,
        durationSeconds: state.pendingSummary.durationSeconds,
        mode: state.pendingSummary.mode
      });

      state.progress = progress;
      state.pendingSummary = null;
      resetSessionState();
      renderEcoWelcomeBack();
      renderDashboard();
      renderSavedSummaryModal(session);
      showToast('Séance sauvegardée dans votre mémoire à long terme !', 'success');
    } catch (err) {
      dom['summary-modal-body'].innerHTML = `
        <div class="form-group">
          <p style="color: var(--rose); font-weight: 600;">
            Impossible de générer le bilan : ${escapeHtml(err?.message || 'Erreur inconnue')}
          </p>
          <p class="form-help">
            Votre transcription est toujours conservée. Vous pouvez réessayer sans rien perdre.<br>
            <span class="ja-muted">会話データは保持されています。再試行できます。</span>
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="btn-summary-dismiss">Fermer / 閉じる</button>
          <button type="button" class="btn btn-primary" id="btn-summary-retry">Réessayer / 再試行</button>
        </div>`;

      document.getElementById('btn-summary-retry')?.addEventListener('click', runPendingSummarization);
      document.getElementById('btn-summary-dismiss')?.addEventListener('click', closeSummaryModal);
    }
  }

  function renderSavedSummaryModal(session) {
    const vocabHtml = session.vocabulary.length > 0
      ? session.vocabulary.map((v) => `
          <div class="vocab-item">
            <div>
              <span class="vocab-fr">${escapeHtml(v.fr)}</span>
              ${v.phonetic ? `<span class="vocab-phonetic">[${escapeHtml(v.phonetic)}]</span>` : ''}
              <div class="vocab-ja">${escapeHtml(v.ja)}</div>
              ${v.example ? `<div class="vocab-example">${escapeHtml(v.example)}</div>` : ''}
            </div>
          </div>`).join('')
      : '<p class="ja-muted">Aucun nouveau mot extrait pour cette séance.</p>';

    const focusHtml = session.focusPoints.length > 0
      ? session.focusPoints.map((f) => `
          <div class="focus-item">
            <div class="focus-head">
              <strong>${escapeHtml(f.topic)}</strong>
              <span class="tag tag-${f.category === 'grammar' ? 'grammar' : 'pronunciation'}">
                ${f.category === 'grammar' ? 'Grammaire / 文法' : 'Prononciation / 発音'}
              </span>
            </div>
            ${f.tipJa ? `<div class="vocab-ja" style="margin-top:6px;">${escapeHtml(f.tipJa)}</div>` : ''}
            ${f.tipFr ? `<div class="vocab-example">${escapeHtml(f.tipFr)}</div>` : ''}
          </div>`).join('')
      : '<p class="ja-muted">Aucun point particulier signalé.</p>';

    dom['summary-modal-body'].innerHTML = `
      <div class="form-group">
        <strong>Résumé / レッスン概要 (${formatDurationMMSS(session.durationSeconds)})</strong>
        <p style="margin:4px 0;">${escapeHtml(session.summaryFr)}</p>
        <p class="ja-muted" style="margin:0;">${escapeHtml(session.summaryJa)}</p>
      </div>
      <div class="form-group">
        <strong>Vocabulaire appris / 新しい単語・表現 (${session.vocabulary.length})</strong>
        <div class="vocab-list" style="max-height:180px;">${vocabHtml}</div>
      </div>
      <div class="form-group">
        <strong>Points à travailler / 今後の課題</strong>
        <div class="focus-list" style="max-height:180px;">${focusHtml}</div>
      </div>
      <div class="form-group">
        <strong>Pour la prochaine séance / 次回のおすすめ</strong>
        <p style="margin:4px 0;">${escapeHtml(session.nextSuggestionFr)}</p>
        <p class="ja-muted" style="margin:0;">${escapeHtml(session.nextSuggestionJa)}</p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="btn-summary-goto-progress">
          📊 Voir Ma Progression / 記録を見る
        </button>
        <button type="button" class="btn btn-primary" id="btn-summary-ok">
          Parfait / 完了
        </button>
      </div>`;

    document.getElementById('btn-summary-ok')?.addEventListener('click', closeSummaryModal);
    document.getElementById('btn-summary-goto-progress')?.addEventListener('click', () => {
      closeSummaryModal();
      switchTab('progress');
    });
  }

  function closeSummaryModal() {
    dom['modal-summary'].classList.add('hidden');
  }

  function renderEcoWelcomeBack() {
    dom['eco-messages'].innerHTML = `
      <div class="eco-welcome">
        <h3>Nouvelle séance prête 💬</h3>
        <p>
          La séance précédente a été mémorisée par Jarvis. Continuez votre apprentissage à votre rythme !<br>
          <span class="ja-muted">前回の記録はJarvisに保存されました。新しい練習を始めましょう！</span>
        </p>
        <div class="starter-chips" id="eco-starter-chips">
          <button type="button" class="chip-btn" data-prompt="Bonjour Jarvis ! Révisons ce que nous avons vu la dernière fois.">
            🔁 Réviser la dernière leçon / 前回の復習
          </button>
          <button type="button" class="chip-btn" data-prompt="Faisons un exercice de prononciation sur un son difficile pour les Japonais.">
            👄 Exercice de prononciation / 発音練習
          </button>
          <button type="button" class="chip-btn" data-prompt="Propose-moi un mini dialogue de la vie quotidienne en français.">
            ☕ Dialogue du quotidien / 日常会話
          </button>
        </div>
      </div>`;
    dom['eco-starter-chips'] = document.getElementById('eco-starter-chips');
    bindStarterChips();
  }

  /* -------------------------------------------------------------------------- */
  /* Progression Dashboard                                                      */
  /* -------------------------------------------------------------------------- */

  function renderDashboard() {
    const p = state.progress;
    const lvl = Memory.LEVEL_LABELS[state.settings.level] || Memory.LEVEL_LABELS.debutant;

    dom['kpi-total-time'].textContent = formatTotalTimeLabel(p.totalSeconds);
    dom['kpi-sessions-count'].textContent = String(p.sessions.length);
    dom['kpi-vocab-count'].textContent = String(p.vocabulary.length);
    dom['kpi-level'].textContent = `${lvl.fr} (${lvl.ja})`;

    if (p.sessions.length > 0 && (p.sessions[0].nextSuggestionFr || p.sessions[0].nextSuggestionJa)) {
      const latest = p.sessions[0];
      dom['next-suggestion-text'].innerHTML =
        `${escapeHtml(latest.nextSuggestionFr)}<br><span class="ja-muted">${escapeHtml(latest.nextSuggestionJa)}</span>`;
    } else {
      dom['next-suggestion-text'].textContent =
        'Terminez votre première séance pour recevoir une recommandation personnalisée ! / 最初のレッスンを終えると、次回のおすすめが表示されます。';
    }

    dom['compact-profile-box'].textContent =
      p.compactProfile || 'Le profil mémoire compact se construira automatiquement après votre première séance sauvegardée.';

    renderVocabularyList();
    renderFocusList();
    renderSessionsList();
  }

  function renderVocabularyList() {
    const query = (dom['vocab-search'].value || '').trim().toLowerCase();
    const items = state.progress.vocabulary.filter((v) => {
      if (!query) return true;
      return (
        (v.fr && v.fr.toLowerCase().includes(query)) ||
        (v.ja && v.ja.toLowerCase().includes(query))
      );
    });

    if (items.length === 0) {
      dom['vocab-list'].innerHTML =
        '<div class="empty-state">Aucun mot enregistré pour le moment.<br><span class="ja-muted">まだ単語が登録されていません。</span></div>';
      return;
    }

    dom['vocab-list'].innerHTML = items.map((v) => `
      <div class="vocab-item">
        <div>
          <div>
            <span class="vocab-fr">${escapeHtml(v.fr)}</span>
            ${v.phonetic ? `<span class="vocab-phonetic">[${escapeHtml(v.phonetic)}]</span>` : ''}
          </div>
          <div class="vocab-ja">${escapeHtml(v.ja)}</div>
          ${v.example ? `<div class="vocab-example">${escapeHtml(v.example)}</div>` : ''}
        </div>
        <div style="display:flex; gap:6px; flex-shrink:0;">
          <button type="button" class="btn btn-small btn-secondary" data-vocab-speak="${escapeHtml(v.fr)}" title="Écouter">🔊</button>
          <button type="button" class="btn btn-small btn-danger" data-vocab-del="${escapeHtml(v.fr)}" title="Supprimer">🗑️</button>
        </div>
      </div>`).join('');
  }

  function renderFocusList() {
    const items = state.progress.focusPoints;
    if (items.length === 0) {
      dom['focus-list'].innerHTML =
        '<div class="empty-state">Les points de prononciation et de grammaire apparaîtront ici.<br><span class="ja-muted">発音・文法のアドバイスがここに表示されます。</span></div>';
      return;
    }

    dom['focus-list'].innerHTML = items.map((f) => `
      <div class="focus-item ${f.mastered ? 'mastered' : ''}">
        <div class="focus-head">
          <div>
            <strong>${escapeHtml(f.topic)}</strong>
            <span class="tag tag-${f.category === 'grammar' ? 'grammar' : 'pronunciation'}" style="margin-left:6px;">
              ${f.category === 'grammar' ? 'Grammaire / 文法' : 'Prononciation / 発音'}
            </span>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-small ${f.mastered ? 'btn-accent' : 'btn-secondary'}" data-focus-toggle="${escapeHtml(f.id)}">
              ${f.mastered ? '✅ Maîtrisé / 習得済み' : '⬜ À travailler'}
            </button>
            <button type="button" class="btn btn-small btn-danger" data-focus-del="${escapeHtml(f.id)}" title="Supprimer">🗑️</button>
          </div>
        </div>
        ${f.tipJa ? `<div class="vocab-ja" style="margin-top:6px;">${escapeHtml(f.tipJa)}</div>` : ''}
        ${f.tipFr ? `<div class="vocab-example">${escapeHtml(f.tipFr)}</div>` : ''}
      </div>`).join('');
  }

  function renderSessionsList() {
    const sessions = state.progress.sessions;
    if (sessions.length === 0) {
      dom['sessions-list'].innerHTML =
        '<div class="empty-state">Aucune séance archivée pour le moment.<br><span class="ja-muted">レッスン履歴はまだありません。</span></div>';
      return;
    }

    dom['sessions-list'].innerHTML = sessions.map((s) => {
      const dateStr = s.date ? new Date(s.date).toLocaleString('fr-FR', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      }) : 'Date inconnue';
      const modeBadge = s.mode === 'live'
        ? '<span class="tag tag-live">🎙️ Jarvis Live</span>'
        : '<span class="tag tag-eco">💬 Mode Économique</span>';
      const chips = Array.isArray(s.vocabulary) && s.vocabulary.length > 0
        ? `<div class="vocab-chips">${s.vocabulary.map((v) => `<span class="vocab-chip">${escapeHtml(v.fr)} · ${escapeHtml(v.ja)}</span>`).join('')}</div>`
        : '';

      return `
        <div class="session-item">
          <div class="session-head">
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <strong>${escapeHtml(dateStr)}</strong>
              ${modeBadge}
              <span class="badge">⏱️ ${formatDurationMMSS(s.durationSeconds)}</span>
            </div>
            <button type="button" class="btn btn-small btn-danger" data-session-del="${escapeHtml(s.id)}" title="Supprimer">🗑️</button>
          </div>
          <p style="margin:8px 0 4px;">${escapeHtml(s.summaryFr)}</p>
          ${s.summaryJa ? `<p class="ja-muted" style="margin:0;">${escapeHtml(s.summaryJa)}</p>` : ''}
          ${chips}
          ${(s.nextSuggestionFr || s.nextSuggestionJa)
            ? `<div class="vocab-example" style="margin-top:8px;">👉 ${escapeHtml(s.nextSuggestionFr)} ${s.nextSuggestionJa ? `(${escapeHtml(s.nextSuggestionJa)})` : ''}</div>`
            : ''}
        </div>`;
    }).join('');
  }

  /* -------------------------------------------------------------------------- */
  /* Settings Modal & Export / Import                                           */
  /* -------------------------------------------------------------------------- */

  function populateVoicesDropdown() {
    dom['setting-voice'].innerHTML = Memory.VOICES
      .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.label)}</option>`)
      .join('');
  }

  function openSettingsModal() {
    const s = state.settings;
    dom['setting-api-key'].value = s.apiKey || '';
    dom['setting-api-key'].type = 'password';
    dom['setting-student-name'].value = s.studentName || '';
    dom['setting-level'].value = s.level || 'debutant';
    dom['setting-voice'].value = s.voice || 'Aoede';
    dom['setting-live-model'].value = s.liveModel || 'gemini-4-live';
    dom['setting-text-model'].value = s.textModel || 'gemini-4-hydrogen';
    dom['modal-settings'].classList.remove('hidden');
  }

  function closeSettingsModal() {
    dom['modal-settings'].classList.add('hidden');
  }

  function handleSettingsSubmit(event) {
    event.preventDefault();
    state.settings = Memory.saveSettings({
      apiKey: dom['setting-api-key'].value.trim(),
      studentName: dom['setting-student-name'].value.trim(),
      level: dom['setting-level'].value,
      voice: dom['setting-voice'].value,
      liveModel: dom['setting-live-model'].value.trim() || 'gemini-4-live',
      textModel: dom['setting-text-model'].value.trim() || 'gemini-4-hydrogen'
    });
    closeSettingsModal();
    refreshHeaderAndBanner();
    renderDashboard();
    showToast('Paramètres enregistrés dans votre navigateur. / 設定を保存しました。', 'success');
  }

  function handleExportJson() {
    const payload = Memory.exportProgressData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `jarvis-francais-progression-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Progression exportée (.json) sans votre clé API.', 'success');
  }

  function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = Memory.importProgressData(String(reader.result || ''));
        state.settings = result.settings;
        state.progress = result.progress;
        openSettingsModal(); // Refresh modal fields with imported profile
        refreshHeaderAndBanner();
        renderDashboard();
        showToast('Progression importée avec succès ! / インポート完了しました。', 'success');
      } catch (err) {
        showToast(err?.message || 'Erreur lors de l’importation.', 'error');
      } finally {
        dom['input-import-file'].value = '';
      }
    };
    reader.readAsText(file);
  }

  /* -------------------------------------------------------------------------- */
  /* Event Wiring                                                               */
  /* -------------------------------------------------------------------------- */

  function bindStarterChips() {
    if (!dom['eco-starter-chips']) return;
    dom['eco-starter-chips'].querySelectorAll('[data-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sendEcoMessage(btn.getAttribute('data-prompt'));
      });
    });
  }

  function bindEvents() {
    // Tabs
    dom['tab-live'].addEventListener('click', () => switchTab('live'));
    dom['tab-eco'].addEventListener('click', () => switchTab('eco'));
    dom['tab-progress'].addEventListener('click', () => switchTab('progress'));

    // Header & Banner Settings buttons
    dom['btn-open-settings'].addEventListener('click', openSettingsModal);
    dom['btn-banner-settings'].addEventListener('click', openSettingsModal);

    // Live Mode
    dom['btn-live-toggle'].addEventListener('click', toggleLiveSession);
    dom['btn-live-mute'].addEventListener('click', toggleLiveMute);
    dom['btn-live-finish'].addEventListener('click', () => handleFinishAndSaveSession('live'));
    dom['live-text-form'].addEventListener('submit', handleLiveTextSubmit);

    // Eco Mode
    dom['btn-eco-lang-fr'].addEventListener('click', () => {
      state.eco.lang = 'fr-FR';
      updateEcoToolbarUI();
    });
    dom['btn-eco-lang-ja'].addEventListener('click', () => {
      state.eco.lang = 'ja-JP';
      updateEcoToolbarUI();
    });
    dom['btn-eco-autospeak'].addEventListener('click', () => {
      state.settings = Memory.saveSettings({ autoSpeakEco: !state.settings.autoSpeakEco });
      updateEcoToolbarUI();
    });
    dom['btn-eco-speed'].addEventListener('click', () => {
      const nextRate = state.settings.speechRate >= 0.95 ? 0.75 : 1.0;
      state.settings = Memory.saveSettings({ speechRate: nextRate });
      updateEcoToolbarUI();
    });
    dom['btn-eco-mic'].addEventListener('click', toggleEcoRecognition);
    dom['btn-eco-finish'].addEventListener('click', () => handleFinishAndSaveSession('eco'));

    dom['eco-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      sendEcoMessage(dom['eco-input'].value);
    });
    dom['eco-input'].addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendEcoMessage(dom['eco-input'].value);
      }
    });

    // Delegate Eco TTS replay buttons
    dom['eco-messages'].addEventListener('click', (e) => {
      const btn = e.target.closest('[data-speak-idx]');
      if (!btn) return;
      const idx = parseInt(btn.getAttribute('data-speak-idx'), 10);
      const rate = parseFloat(btn.getAttribute('data-rate'));
      const msg = state.eco.history[idx];
      if (msg) speakBilingual(msg.text, rate);
    });

    bindStarterChips();

    // Dashboard interactions
    dom['btn-toggle-compact-profile'].addEventListener('click', () => {
      dom['compact-profile-box'].classList.toggle('hidden');
    });
    dom['vocab-search'].addEventListener('input', renderVocabularyList);

    dom['vocab-list'].addEventListener('click', (e) => {
      const speakBtn = e.target.closest('[data-vocab-speak]');
      if (speakBtn) {
        speakFrenchWord(speakBtn.getAttribute('data-vocab-speak'));
        return;
      }
      const delBtn = e.target.closest('[data-vocab-del]');
      if (delBtn) {
        state.progress = Memory.deleteVocabularyItem(delBtn.getAttribute('data-vocab-del'));
        renderDashboard();
      }
    });

    dom['focus-list'].addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-focus-toggle]');
      if (toggleBtn) {
        state.progress = Memory.toggleFocusPointMastered(toggleBtn.getAttribute('data-focus-toggle'));
        renderDashboard();
        return;
      }
      const delBtn = e.target.closest('[data-focus-del]');
      if (delBtn) {
        state.progress = Memory.deleteFocusPoint(delBtn.getAttribute('data-focus-del'));
        renderDashboard();
      }
    });

    dom['sessions-list'].addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-session-del]');
      if (delBtn) {
        state.progress = Memory.deleteSession(delBtn.getAttribute('data-session-del'));
        renderDashboard();
      }
    });

    // Settings modal
    dom['btn-close-settings'].addEventListener('click', closeSettingsModal);
    dom['btn-cancel-settings'].addEventListener('click', closeSettingsModal);
    dom['btn-toggle-key-vis'].addEventListener('click', () => {
      const inp = dom['setting-api-key'];
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    dom['settings-form'].addEventListener('submit', handleSettingsSubmit);
    dom['btn-export-json'].addEventListener('click', handleExportJson);
    dom['btn-import-json'].addEventListener('click', () => dom['input-import-file'].click());
    dom['input-import-file'].addEventListener('change', handleImportFile);

    // Summary modal close
    dom['btn-close-summary'].addEventListener('click', closeSummaryModal);

    // Close modals on backdrop click
    [dom['modal-settings'], dom['modal-summary']].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    // Clean teardown on page unload
    global.addEventListener('beforeunload', () => {
      if (state.liveClient) {
        state.liveClient.disconnect({ silent: true });
      }
    });
  }

  function init() {
    cacheDom();
    populateVoicesDropdown();
    refreshHeaderAndBanner();
    updateLiveUI('idle');
    updateEcoToolbarUI();
    updateTimersUI();
    updateFinishButtonsState();
    renderDashboard();
    bindEvents();

    if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === 'function') {
      global.speechSynthesis.getVoices();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
