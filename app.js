/**
 * Main application controller for Jarvis Français.
 * Coordinates Settings, Export/Import, Jarvis Live, Mode Économique,
 * End-of-Session summarization, and the Progression Dashboard.
 */
(function (global) {
  'use strict';

  const Memory = global.JarvisMemory;
  const LiveClient = global.JarvisLiveClient;
  const Usage = global.JarvisUsage;
  const Suggestions = global.JarvisSuggestions;
  const Placement = global.JarvisPlacement;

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
      history: [], // { role: 'user'|'model', text }
      audioCache: new Map(), // idx -> { url, voice, model }
      player: {
        idx: null,
        mode: null, // 'gemini' | 'browser' | null
        status: 'idle', // 'idle' | 'loading' | 'playing' | 'paused'
        muted: false,
        audio: null,
        token: 0,
        browserSegments: [],
        browserSegIdx: 0
      }
    },
    session: {
      running: false,
      elapsedSeconds: 0,
      timerId: null,
      lastMode: 'live',
      transcript: [], // { role: 'user'|'model', text, mode, timestamp }
      clickedSuggestionIds: []
    },
    placement: {
      active: false,
      mode: null, // 'live' | 'eco'
      scenario: null,
      transcript: [],
      bannerDismissed: false,
      pendingAnalysis: null
    },
    pendingSummary: null
  };

  const dom = {};

  function cacheDom() {
    const ids = [
      'header-student-label', 'btn-usage-badge', 'header-usage-text',
      'btn-auth-login', 'auth-user-box', 'sync-status-badge', 'auth-user-avatar', 'auth-user-name', 'btn-auth-logout',
      'btn-open-settings',
      'env-banner', 'env-banner-text', 'btn-banner-settings',
      'placement-banner', 'placement-banner-title', 'placement-banner-sub',
      'btn-placement-start-live', 'btn-placement-start-eco', 'btn-placement-dismiss',
      'placement-active-banner', 'placement-active-scenario', 'placement-turn-badge',
      'btn-placement-finish', 'btn-placement-cancel',
      'tab-live', 'tab-eco', 'tab-progress',
      'panel-live', 'panel-eco', 'panel-progress',
      'live-status-chip', 'live-status-text', 'live-timer',
      'jarvis-orb', 'orb-label-fr', 'orb-label-ja',
      'btn-live-toggle', 'live-toggle-fr', 'live-toggle-ja',
      'btn-live-mute', 'live-mute-icon', 'live-mute-fr', 'live-mute-ja',
      'btn-live-finish', 'live-turn-count', 'live-transcript',
      'live-suggestions-box', 'live-suggestions-level', 'btn-live-omakase', 'btn-live-refresh-suggestions', 'live-suggestions-list',
      'live-text-form', 'live-text-input', 'btn-live-send-text',
      'btn-eco-lang-fr', 'btn-eco-lang-ja', 'eco-tts-select', 'btn-eco-autospeak', 'eco-autospeak-label',
      'btn-eco-mute', 'eco-mute-icon', 'eco-mute-label',
      'btn-eco-speed', 'eco-speed-label', 'eco-timer', 'btn-eco-finish',
      'eco-suggestions-box', 'eco-suggestions-level', 'btn-eco-refresh-suggestions', 'eco-suggestions-list',
      'eco-messages', 'eco-form', 'btn-eco-mic', 'eco-mic-label',
      'eco-input', 'btn-eco-send',
      'kpi-total-time', 'kpi-sessions-count', 'kpi-vocab-count', 'kpi-level',
      'next-suggestion-text', 'btn-toggle-compact-profile', 'compact-profile-box',
      'vocab-search', 'vocab-list', 'focus-list',
      'progress-placement-card', 'progress-placement-actions', 'progress-placement-body',
      'progress-usage-card', 'btn-progress-open-billing', 'progress-usage-body',
      'sessions-list',
      'modal-settings', 'btn-close-settings', 'btn-cancel-settings', 'settings-form',
      'setting-api-key', 'setting-sync-api-key', 'btn-toggle-key-vis', 'setting-student-name', 'setting-level',
      'settings-placement-status', 'settings-placement-actions',
      'setting-voice', 'setting-eco-tts-engine', 'setting-browser-voice-fr', 'setting-browser-voice-ja',
      'setting-live-model', 'setting-text-model',
      'setting-billing-mode', 'billing-paid-fields', 'setting-credit-usd', 'setting-usd-eur',
      'btn-reset-monthly-usage',
      'btn-export-json', 'btn-import-json', 'input-import-file',
      'modal-summary', 'btn-close-summary', 'summary-modal-body',
      'modal-placement-result', 'btn-close-placement-result', 'placement-result-body',
      'modal-usage', 'btn-close-usage', 'usage-modal-body', 'btn-usage-open-settings', 'btn-usage-close-ok',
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
    const lvlCode = Memory.normalizeLevel(s.level);
    const lvl = Memory.LEVEL_LABELS[lvlCode] || Memory.LEVEL_LABELS.A0;
    const isSignedIn = Boolean(global.JarvisSync && global.JarvisSync.isSignedIn());
    const name = (s.studentName || '').trim();
    dom['header-student-label'].textContent = !isSignedIn && name
      ? `${name} · ${lvl.shortFr} (${lvl.ja})`
      : `${lvl.shortFr} (${lvl.ja})`;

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
    stopEcoAudio();
    clearEcoAudioCache();
    state.session.elapsedSeconds = 0;
    state.session.transcript = [];
    state.session.clickedSuggestionIds = [];
    state.liveDraft = { user: '', model: '', activeRole: null };
    state.eco.history = [];
    updateTimersUI();
    updateFinishButtonsState();
    renderLiveTranscript();
    renderSuggestionsUI();
  }

  function updateFinishButtonsState() {
    const hasTurns = state.session.transcript.length > 0;
    const isLiveActive = state.liveState === 'listening' || state.liveState === 'speaking' || state.liveState === 'connecting';
    const inPlacement = Boolean(state.placement.active);
    dom['btn-live-finish'].disabled = inPlacement || (!hasTurns && !isLiveActive);
    dom['btn-eco-finish'].disabled = inPlacement || !hasTurns;
    dom['live-turn-count'].textContent = `${state.session.transcript.length} échanges`;
    if (dom['placement-turn-badge']) {
      dom['placement-turn-badge'].textContent = `${state.placement.transcript.length} échanges`;
    }
    if (dom['btn-placement-finish']) {
      dom['btn-placement-finish'].disabled = !inPlacement || state.placement.transcript.length === 0;
    }
  }

  function pushTranscriptTurn(role, text, mode) {
    const clean = String(text || '').trim();
    if (!clean) return;
    if (state.placement.active) {
      state.placement.transcript.push({ role, text: clean });
    }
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

  async function toggleLiveSession(startOptions) {
    const initialPrompt = startOptions && typeof startOptions.initialPrompt === 'string'
      ? startOptions.initialPrompt.trim()
      : '';
    const customSystemInstruction = startOptions && typeof startOptions.customSystemInstruction === 'string'
      ? startOptions.customSystemInstruction
      : '';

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
    stopAllTtsPlayback();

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
      onUsageMetadata: (usage) => {
        if (Usage) {
          Usage.recordLiveUsage({
            model: state.settings.liveModel || 'gemini-4-live',
            usageMetadata: usage
          });
          refreshUsageUI();
          pushUsageToCloud(false);
        }
      },
      onUsageFallback: ({ inputAudioSeconds, outputAudioSeconds }) => {
        if (Usage) {
          Usage.recordLiveFallbackEstimate({
            model: state.settings.liveModel || 'gemini-4-live',
            inputAudioSeconds,
            outputAudioSeconds
          });
          refreshUsageUI();
          pushUsageToCloud(false);
        }
      },
      onError: (msg) => {
        showToast(msg, 'error');
      }
    });

    try {
      const systemInstruction = customSystemInstruction || Memory.buildSystemPrompt(state.settings, state.progress, 'live');
      await state.liveClient.connect({
        apiKey: state.settings.apiKey,
        model: state.settings.liveModel || 'gemini-4-live',
        voice: state.settings.voice || 'Aoede',
        systemInstruction,
        sendInitialGreeting: !initialPrompt && state.session.transcript.length === 0
      });
      if (initialPrompt) {
        if (!state.placement.active) {
          pushTranscriptTurn('user', initialPrompt, 'live');
          renderLiveTranscript();
        }
        state.liveClient.sendTextTurn(initialPrompt);
      }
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

  function scoreBrowserVoice(voice, langPrefix) {
    let score = 0;
    const name = String(voice.name || '');
    const lang = String(voice.lang || '').toLowerCase();
    if (/natural/i.test(name)) score += 100;
    if (/online/i.test(name)) score += 80;
    if (/google/i.test(name)) score += 60;
    if (!voice.localService) score += 20;
    if (langPrefix === 'fr' && lang === 'fr-fr') score += 10;
    if (langPrefix === 'ja' && lang === 'ja-jp') score += 10;
    return score;
  }

  function getSortedBrowserVoices(langPrefix) {
    if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== 'function') {
      return [];
    }
    return global.speechSynthesis
      .getVoices()
      .filter((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix))
      .slice()
      .sort((a, b) => scoreBrowserVoice(b, langPrefix) - scoreBrowserVoice(a, langPrefix));
  }

  function pickBestBrowserVoice(langPrefix, savedVoiceUri) {
    const candidates = getSortedBrowserVoices(langPrefix);
    if (candidates.length === 0) return null;
    if (savedVoiceUri) {
      const exact = candidates.find((v) => v.voiceURI === savedVoiceUri || v.name === savedVoiceUri);
      if (exact) return exact;
    }
    return candidates[0];
  }

  function populateBrowserVoicesDropdowns() {
    if (!dom['setting-browser-voice-fr'] || !dom['setting-browser-voice-ja']) return;
    const fillSelect = (selectEl, langPrefix, savedVal) => {
      const voices = getSortedBrowserVoices(langPrefix);
      const autoLabel = langPrefix === 'fr'
        ? 'Automatique (meilleure voix FR) / 自動選択'
        : 'Automatique (meilleure voix JA) / 自動選択';
      const opts = [`<option value="">${escapeHtml(autoLabel)}</option>`];
      for (const v of voices) {
        const tag = v.localService ? 'Local' : 'Online/Natural';
        opts.push(`<option value="${escapeHtml(v.voiceURI)}">${escapeHtml(v.name)} (${escapeHtml(v.lang)} · ${tag})</option>`);
      }
      selectEl.innerHTML = opts.join('');
      selectEl.value = savedVal && voices.some((v) => v.voiceURI === savedVal) ? savedVal : '';
    };
    fillSelect(dom['setting-browser-voice-fr'], 'fr', state.settings.browserVoiceFr);
    fillSelect(dom['setting-browser-voice-ja'], 'ja', state.settings.browserVoiceJa);
  }

  function clearEcoAudioCache() {
    for (const entry of state.eco.audioCache.values()) {
      if (entry && entry.url) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch (_) {}
      }
    }
    state.eco.audioCache.clear();
  }

  function pcmBase64ToWavBlobUrl(base64, mimeType) {
    const binary = global.atob(base64);
    const pcmBytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      pcmBytes[i] = binary.charCodeAt(i);
    }

    const mimeLower = String(mimeType || '').toLowerCase();
    if (mimeLower.includes('wav') || mimeLower.includes('mpeg') || mimeLower.includes('mp3') || mimeLower.includes('ogg')) {
      return URL.createObjectURL(new Blob([pcmBytes], { type: mimeType }));
    }

    const rateMatch = mimeLower.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = pcmBytes.byteLength;

    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const writeAscii = (offset, str) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeAscii(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM subchunk size
    view.setUint16(20, 1, true); // PCM format
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeAscii(36, 'data');
    view.setUint32(40, dataSize, true);

    const wavBlob = new Blob([header, pcmBytes], { type: 'audio/wav' });
    return URL.createObjectURL(wavBlob);
  }

  function stopEcoAudio() {
    const p = state.eco.player;
    p.token += 1;
    if (p.audio) {
      try {
        p.audio.onended = null;
        p.audio.onerror = null;
        p.audio.pause();
        p.audio.currentTime = 0;
      } catch (_) {}
      p.audio = null;
    }
    if (global.speechSynthesis) {
      global.speechSynthesis.cancel();
    }
    p.idx = null;
    p.mode = null;
    p.status = 'idle';
    p.browserSegments = [];
    p.browserSegIdx = 0;
    updateEcoBubbleButtonsUI();
  }

  function stopAllTtsPlayback() {
    stopEcoAudio();
  }

  function updateEcoBubbleButtonsUI() {
    if (!dom['eco-messages']) return;
    const p = state.eco.player;

    dom['eco-messages'].querySelectorAll('[data-audio-toggle]').forEach((btn) => {
      const idx = parseInt(btn.getAttribute('data-audio-toggle'), 10);
      const isCurrent = p.idx === idx;
      btn.classList.remove('btn-audio-active', 'btn-audio-paused', 'btn-audio-loading');
      btn.disabled = false;

      if (isCurrent && p.status === 'loading') {
        btn.textContent = '⏳ Génération...';
        btn.classList.add('btn-audio-loading');
        btn.disabled = true;
      } else if (isCurrent && p.status === 'playing') {
        btn.textContent = '⏸️ Pause';
        btn.classList.add('btn-audio-active');
      } else if (isCurrent && p.status === 'paused') {
        btn.textContent = '▶️ Reprendre';
        btn.classList.add('btn-audio-paused');
      } else {
        btn.textContent = '▶️ Écouter';
      }
    });

    dom['eco-messages'].querySelectorAll('[data-audio-stop]').forEach((btn) => {
      const idx = parseInt(btn.getAttribute('data-audio-stop'), 10);
      const isActive = p.idx === idx && p.status !== 'idle';
      btn.disabled = !isActive;
    });
  }

  function playBubbleWithBrowserTts(idx, startSegIdx) {
    const msg = state.eco.history[idx];
    if (!msg || !global.speechSynthesis) return;

    const segments = splitBilingualSegments(msg.text).filter((seg) =>
      /[a-zA-ZÀ-ÿ0-9\u3040-\u30FF\u4E00-\u9FFF]/.test(seg.text)
    );
    if (segments.length === 0) return;

    stopEcoAudio();
    const p = state.eco.player;
    const myToken = p.token;
    const initialIdx = typeof startSegIdx === 'number' && startSegIdx >= 0 && startSegIdx < segments.length
      ? startSegIdx
      : 0;

    p.idx = idx;
    p.mode = 'browser';
    p.status = 'playing';
    p.browserSegments = segments;
    p.browserSegIdx = initialIdx;
    updateEcoBubbleButtonsUI();

    const speakSegmentAt = (segIndex) => {
      if (state.eco.player.token !== myToken) return;
      if (segIndex >= segments.length) {
        p.idx = null;
        p.mode = null;
        p.status = 'idle';
        p.browserSegments = [];
        p.browserSegIdx = 0;
        updateEcoBubbleButtonsUI();
        return;
      }

      p.browserSegIdx = segIndex;
      const seg = segments[segIndex];
      const utt = new SpeechSynthesisUtterance(seg.text);
      utt.lang = seg.lang;
      utt.rate = state.settings.speechRate || 1;
      const voice = seg.lang === 'ja-JP'
        ? pickBestBrowserVoice('ja', state.settings.browserVoiceJa)
        : pickBestBrowserVoice('fr', state.settings.browserVoiceFr);
      if (voice) utt.voice = voice;

      utt.onend = () => {
        if (state.eco.player.token === myToken) {
          speakSegmentAt(segIndex + 1);
        }
      };
      utt.onerror = (ev) => {
        if (state.eco.player.token === myToken && ev.error !== 'interrupted' && ev.error !== 'canceled') {
          speakSegmentAt(segIndex + 1);
        }
      };

      global.speechSynthesis.speak(utt);
    };

    speakSegmentAt(initialIdx);
    if (p.muted) {
      global.speechSynthesis.pause();
      p.status = 'paused';
      updateEcoBubbleButtonsUI();
    }
  }

  async function playBubbleWithGeminiTts(idx, ttsModel) {
    const msg = state.eco.history[idx];
    if (!msg) return;
    const clean = sanitizeForSpeech(msg.text);
    if (!clean) return;

    if (!state.settings.apiKey) {
      showToast('Clé API manquante — lecture avec la voix du navigateur.', 'error');
      playBubbleWithBrowserTts(idx);
      return;
    }

    stopEcoAudio();
    const p = state.eco.player;
    const myToken = p.token;
    const voiceName = state.settings.voice || 'Aoede';

    try {
      const cached = state.eco.audioCache.get(idx);
      let audioUrl = cached && cached.voice === voiceName && cached.model === ttsModel ? cached.url : null;

      if (!audioUrl) {
        p.idx = idx;
        p.mode = 'gemini';
        p.status = 'loading';
        updateEcoBubbleButtonsUI();

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ttsModel)}:generateContent?key=${encodeURIComponent(state.settings.apiKey)}`;
        // IMPORTANT: never send systemInstruction to TTS endpoint; only contents text + AUDIO speechConfig
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: clean }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName
                  }
                }
              }
            }
          })
        });

        if (!res.ok) {
          throw new Error(`TTS HTTP ${res.status}`);
        }

        const data = await res.json();
        if (Usage) {
          Usage.recordRestUsage({
            category: 'tts',
            model: ttsModel,
            usageMetadata: data?.usageMetadata
          });
          refreshUsageUI();
          pushUsageToCloud(false);
        }

        const part = data?.candidates?.[0]?.content?.parts?.find((pt) => pt?.inlineData?.data);
        const inline = part && part.inlineData;
        if (!inline || !inline.data) {
          throw new Error('Audio TTS manquant.');
        }

        audioUrl = pcmBase64ToWavBlobUrl(inline.data, inline.mimeType);
        if (cached && cached.url) {
          try {
            URL.revokeObjectURL(cached.url);
          } catch (_) {}
        }
        state.eco.audioCache.set(idx, { url: audioUrl, voice: voiceName, model: ttsModel });

        if (state.eco.player.token !== myToken) {
          return;
        }
      }

      const audio = new Audio(audioUrl);
      audio.playbackRate = state.settings.speechRate || 1;
      audio.muted = p.muted;

      audio.onended = () => {
        if (state.eco.player.token === myToken) {
          p.audio = null;
          p.idx = null;
          p.mode = null;
          p.status = 'idle';
          updateEcoBubbleButtonsUI();
        }
      };

      audio.onerror = () => {
        if (state.eco.player.token === myToken) {
          showToast('Erreur de lecture audio — bascule sur la voix du navigateur.', 'error');
          playBubbleWithBrowserTts(idx);
        }
      };

      p.audio = audio;
      p.idx = idx;
      p.mode = 'gemini';
      p.status = 'playing';
      updateEcoBubbleButtonsUI();

      try {
        await audio.play();
      } catch (playErr) {
        if (state.eco.player.token !== myToken) return;
        if (playErr && playErr.name === 'NotAllowedError') {
          p.status = 'paused';
          updateEcoBubbleButtonsUI();
        } else {
          throw playErr;
        }
      }
    } catch (_) {
      if (state.eco.player.token !== myToken) return;
      showToast('Voix Jarvis indisponible — bascule sur la voix du navigateur.', 'error');
      playBubbleWithBrowserTts(idx);
    }
  }

  function playBubbleByIndex(idx) {
    const engine = state.settings.ecoTtsEngine || 'gemini-3.8-flash-lite-tts';
    if (engine === 'gemini-3.8-flash-lite-tts' || engine === 'gemini-3.8-flash-tts') {
      playBubbleWithGeminiTts(idx, engine);
    } else {
      playBubbleWithBrowserTts(idx);
    }
  }

  function handleBubbleAudioToggle(idx) {
    const p = state.eco.player;
    if (p.idx === idx) {
      if (p.status === 'loading') return;

      if (p.status === 'playing') {
        if (p.mode === 'gemini' && p.audio) {
          p.audio.pause();
          p.status = 'paused';
          updateEcoBubbleButtonsUI();
        } else if (p.mode === 'browser' && global.speechSynthesis) {
          global.speechSynthesis.pause();
          p.status = 'paused';
          updateEcoBubbleButtonsUI();
        }
        return;
      }

      if (p.status === 'paused') {
        if (p.mode === 'gemini' && p.audio) {
          p.audio.playbackRate = state.settings.speechRate || 1;
          p.audio.muted = p.muted;
          p.status = 'playing';
          updateEcoBubbleButtonsUI();
          p.audio.play().catch(() => {});
        } else if (p.mode === 'browser' && global.speechSynthesis) {
          if (p.muted) {
            p.muted = false;
            updateEcoToolbarUI();
          }
          p.status = 'playing';
          updateEcoBubbleButtonsUI();
          if (global.speechSynthesis.paused) {
            global.speechSynthesis.resume();
          } else if (!global.speechSynthesis.speaking) {
            playBubbleWithBrowserTts(idx, p.browserSegIdx);
          }
        }
        return;
      }
    }

    playBubbleByIndex(idx);
  }

  function handleBubbleAudioStop(idx) {
    if (state.eco.player.idx === idx) {
      stopEcoAudio();
    }
  }

  function speakFrenchWord(text) {
    if (!global.speechSynthesis) return;
    stopEcoAudio();
    const frVoice = pickBestBrowserVoice('fr', state.settings.browserVoiceFr);
    const utt = new SpeechSynthesisUtterance(sanitizeForSpeech(text));
    utt.lang = 'fr-FR';
    utt.rate = 0.85;
    if (frVoice) utt.voice = frVoice;
    global.speechSynthesis.speak(utt);
  }

  function renderEcoMessages() {
    const container = dom['eco-messages'];
    const visibleMessages = state.eco.history
      .map((msg, idx) => ({ msg, idx }))
      .filter((entry) => !entry.msg.hidden);

    if (visibleMessages.length === 0) {
      return;
    }

    const html = visibleMessages.map(({ msg, idx }) => {
      const isModel = msg.role === 'model';
      const sender = isModel ? 'Jarvis' : (state.settings.studentName || 'Vous / あなた');
      const actionsHtml = isModel
        ? `
          <div class="bubble-actions">
            <button type="button" class="btn btn-small btn-secondary" data-audio-toggle="${idx}">
              ▶️ Écouter
            </button>
            <button type="button" class="btn btn-small btn-secondary" data-audio-stop="${idx}" disabled>
              ⏹️ Stop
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
    updateEcoBubbleButtonsUI();
    container.scrollTop = container.scrollHeight;
  }

  async function sendEcoMessage(rawText, options) {
    const opts = options || {};
    const isKickoff = Boolean(opts.hiddenUser);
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
    if (!isKickoff) {
      dom['eco-input'].value = '';
    }

    state.eco.history.push({ role: 'user', text, hidden: isKickoff });
    if (!isKickoff) {
      pushTranscriptTurn('user', text, 'eco');
    }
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
      const systemInstruction = state.placement.active && Placement
        ? Placement.buildPlacementSystemPrompt(state.settings, state.placement.scenario, 'eco')
        : Memory.buildSystemPrompt(state.settings, state.progress, 'eco');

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
      if (Usage) {
        Usage.recordRestUsage({
          category: 'eco',
          model,
          usageMetadata: data?.usageMetadata
        });
        refreshUsageUI();
        pushUsageToCloud(false);
      }
      const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (!reply) {
        throw new Error('Réponse vide reçue du modèle.');
      }

      state.eco.history.push({ role: 'model', text: reply });
      const newIdx = state.eco.history.length - 1;
      pushTranscriptTurn('model', reply, 'eco');
      renderEcoMessages();

      if (state.settings.autoSpeakEco) {
        playBubbleByIndex(newIdx);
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

    if (dom['eco-tts-select']) {
      dom['eco-tts-select'].value = state.settings.ecoTtsEngine || 'gemini-3.8-flash-lite-tts';
    }

    const autoOn = Boolean(state.settings.autoSpeakEco);
    dom['btn-eco-autospeak'].setAttribute('aria-pressed', String(autoOn));
    dom['eco-autospeak-label'].textContent = autoOn
      ? 'Lecture auto : ON'
      : 'Lecture auto : OFF';

    const muted = Boolean(state.eco.player.muted);
    dom['btn-eco-mute'].classList.toggle('is-muted', muted);
    dom['btn-eco-mute'].setAttribute('aria-pressed', String(muted));
    dom['eco-mute-icon'].textContent = muted ? '🔇' : '🔊';
    dom['eco-mute-label'].textContent = muted ? 'Muet' : 'Son actif';

    const rate = state.settings.speechRate || 1;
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

    stopAllTtsPlayback();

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
    stopAllTtsPlayback();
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
      mode: triggeredMode || state.session.lastMode || 'live',
      clickedSuggestionIds: [...state.session.clickedSuggestionIds]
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
        progress: state.progress,
        activeSuggestions: state.progress.activeSuggestions,
        clickedSuggestionIds: state.pendingSummary.clickedSuggestionIds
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
      refreshUsageUI();

      // Priority 1 (0-token catalog) -> Priority 2 (AI enrichment) for handled suggestions
      if (Array.isArray(summaryData.completedSuggestionIds) && summaryData.completedSuggestionIds.length > 0) {
        await replaceSuggestions({
          replaceIds: summaryData.completedSuggestionIds,
          markCompleted: true,
          focusPoints: summaryData.focusPoints,
          compactProfile: summaryData.compactProfile
        });
      } else {
        pushMemoryToCloud();
      }

      pushUsageToCloud(true);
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
          La séance précédente a été mémorisée par Jarvis. Choisissez une des 5 idées de cours ci-dessus ou écrivez librement !<br>
          <span class="ja-muted">前回の記録はJarvisに保存されました。上のテーマを選ぶか、自由にメッセージを送って練習しましょう！</span>
        </p>
      </div>`;
  }

  /* -------------------------------------------------------------------------- */
  /* 5 Smart Persistent Suggestions & Shared Catalog                            */
  /* -------------------------------------------------------------------------- */

  function renderSuggestionsUI() {
    const level = Memory.normalizeLevel(state.settings.level);
    const items = Array.isArray(state.progress.activeSuggestions) ? state.progress.activeSuggestions : [];
    const usedSet = new Set(state.session.clickedSuggestionIds || []);

    if (dom['live-suggestions-level']) dom['live-suggestions-level'].textContent = level;
    if (dom['eco-suggestions-level']) dom['eco-suggestions-level'].textContent = level;

    const html = items.length > 0
      ? items.map((s) => {
          const isUsed = usedSet.has(s.id);
          return `
            <button type="button" class="suggestion-chip ${isUsed ? 'is-used' : ''}" data-suggestion-id="${escapeHtml(s.id)}">
              <span class="suggestion-emoji" aria-hidden="true">${escapeHtml(s.emoji || '💬')}</span>
              <span class="suggestion-text">
                <span class="suggestion-fr">${escapeHtml(s.titleFr)}${isUsed ? ' ✓' : ''}</span>
                <span class="suggestion-ja">${escapeHtml(s.titleJa || '')}</span>
              </span>
            </button>`;
        }).join('')
      : '<div class="ja-muted">Chargement des suggestions…</div>';

    if (dom['live-suggestions-list']) dom['live-suggestions-list'].innerHTML = html;
    if (dom['eco-suggestions-list']) dom['eco-suggestions-list'].innerHTML = html;
  }

  async function getCatalogForLevel(level) {
    const lvl = Memory.normalizeLevel(level);
    if (global.JarvisSync && global.JarvisSync.isSignedIn() && typeof global.JarvisSync.loadSharedCatalog === 'function') {
      return global.JarvisSync.loadSharedCatalog(lvl);
    }
    return Suggestions ? Suggestions.getLocalCatalog(lvl) : [];
  }

  async function ensureSuggestionsForLevel(level, options) {
    if (!Suggestions) return;
    const opts = options || {};
    const lvl = Memory.normalizeLevel(level);
    const current = Array.isArray(state.progress.activeSuggestions) ? state.progress.activeSuggestions : [];
    const validForLevel = current.filter((item) => item && item.level === lvl);

    if (!opts.forceLevelReset && validForLevel.length === 5) {
      renderSuggestionsUI();
      return;
    }

    const catalog = await getCatalogForLevel(lvl);
    const { active } = Suggestions.pickReplacements({
      level: lvl,
      currentActive: opts.forceLevelReset ? [] : validForLevel,
      completedIds: state.progress.completedSuggestionIds || [],
      replaceIds: [],
      catalogItems: catalog,
      targetCount: 5
    });

    let finalActive = active;
    if (finalActive.length < 5) {
      finalActive = Suggestions.fillFallbackCycle({
        level: lvl,
        currentActive: finalActive,
        catalogItems: catalog,
        replaceIds: [],
        targetCount: 5
      });
    }

    state.progress = Memory.saveProgress({
      ...state.progress,
      activeSuggestions: finalActive
    });
    renderSuggestionsUI();

    if (opts.syncCloud) {
      pushMemoryToCloud();
    }
  }

  async function replaceSuggestions({ replaceIds, markCompleted, focusPoints, compactProfile }) {
    if (!Suggestions) return;
    const lvl = Memory.normalizeLevel(state.settings.level);
    const idsToReplace = Array.isArray(replaceIds) ? replaceIds.filter(Boolean) : [];

    let completedIds = Array.isArray(state.progress.completedSuggestionIds)
      ? state.progress.completedSuggestionIds.slice()
      : [];

    if (markCompleted && idsToReplace.length > 0) {
      completedIds = Array.from(new Set([...completedIds, ...idsToReplace]));
    }

    // Priority 1 (0 token): pick unseen suggestions from shared catalog
    const catalog = await getCatalogForLevel(lvl);
    const picked = Suggestions.pickReplacements({
      level: lvl,
      currentActive: state.progress.activeSuggestions || [],
      completedIds,
      replaceIds: idsToReplace,
      catalogItems: catalog,
      targetCount: 5
    });

    let nextActive = picked.active;

    // Priority 2: enrich shared catalog with Gemini ONLY if unseen pool is exhausted
    if (picked.missingCount > 0 && state.settings.apiKey) {
      try {
        const excludeTitles = [
          ...catalog.map((s) => s.titleFr),
          ...nextActive.map((s) => s.titleFr)
        ];
        const generated = await Suggestions.generateCatalogSuggestions({
          apiKey: state.settings.apiKey,
          textModel: state.settings.textModel || 'gemini-4-hydrogen',
          level: lvl,
          count: picked.missingCount,
          excludeTitles,
          focusPoints: focusPoints || state.progress.focusPoints,
          compactProfile: compactProfile || state.progress.compactProfile
        });

        if (generated.length > 0) {
          if (global.JarvisSync && global.JarvisSync.isSignedIn() && typeof global.JarvisSync.appendSharedCatalog === 'function') {
            await global.JarvisSync.appendSharedCatalog(lvl, generated);
          } else {
            Suggestions.saveLocalCatalog(lvl, generated);
          }
          nextActive = nextActive.concat(generated).slice(0, 5);
          refreshUsageUI();
          pushUsageToCloud(false);
        }
      } catch (err) {
        console.warn('Suggestion generation fallback:', err);
      }
    }

    // Fallback cycle if still short (e.g. offline without API key)
    if (nextActive.length < 5) {
      nextActive = Suggestions.fillFallbackCycle({
        level: lvl,
        currentActive: nextActive,
        catalogItems: catalog,
        replaceIds: idsToReplace,
        targetCount: 5
      });
    }

    state.progress = Memory.saveProgress({
      ...state.progress,
      activeSuggestions: nextActive,
      completedSuggestionIds: completedIds
    });
    renderSuggestionsUI();
    pushMemoryToCloud();
  }

  function handleSuggestionClick(suggestionId, mode) {
    const items = Array.isArray(state.progress.activeSuggestions) ? state.progress.activeSuggestions : [];
    const sugg = items.find((item) => item.id === suggestionId);
    if (!sugg) return;

    if (!state.session.clickedSuggestionIds.includes(sugg.id)) {
      state.session.clickedSuggestionIds.push(sugg.id);
    }
    renderSuggestionsUI();

    if (mode === 'eco') {
      sendEcoMessage(sugg.promptInstruction);
      return;
    }

    if (mode === 'live') {
      if (state.liveClient && state.liveClient.connected) {
        finalizeLiveDraft();
        pushTranscriptTurn('user', sugg.promptInstruction, 'live');
        renderLiveTranscript();
        state.liveClient.sendTextTurn(sugg.promptInstruction);
        showToast(`Thème injecté : ${sugg.titleFr}`, 'success');
      } else {
        toggleLiveSession({ initialPrompt: sugg.promptInstruction });
      }
    }
  }

  function handleLiveOmakaseClick() {
    const omakasePrompt = 'Jarvis, je te laisse choisir ! Propose-moi un thème de conversation, un petit jeu de rôle ou un point de français adapté à mon niveau et à ma mémoire, puis lançons le dialogue.';
    if (state.liveClient && state.liveClient.connected) {
      finalizeLiveDraft();
      pushTranscriptTurn('user', omakasePrompt, 'live');
      renderLiveTranscript();
      state.liveClient.sendTextTurn(omakasePrompt);
      showToast('🎲 Jarvis choisit le thème ! / おまかせテーマを開始', 'success');
    } else {
      toggleLiveSession({ initialPrompt: omakasePrompt });
    }
  }

  async function handleRefreshSuggestionsClick(btnEl) {
    if (!btnEl || btnEl.disabled) return;
    const originalHtml = btnEl.innerHTML;
    btnEl.disabled = true;
    btnEl.textContent = '⏳ Chargement…';
    try {
      const currentIds = (state.progress.activeSuggestions || []).map((s) => s.id);
      await replaceSuggestions({
        replaceIds: currentIds,
        markCompleted: false
      });
    } finally {
      btnEl.innerHTML = originalHtml;
      btnEl.disabled = false;
    }
  }

  async function setStudentLevel(newLevel) {
    const lvl = Memory.normalizeLevel(newLevel);
    const prev = Memory.normalizeLevel(state.settings.level);
    state.settings = Memory.saveSettings({ level: lvl });
    refreshHeaderAndBanner();
    renderDashboard();
    pushProfileToCloud();
    if (prev !== lvl) {
      await ensureSuggestionsForLevel(lvl, { forceLevelReset: true, syncCloud: true });
    } else {
      renderSuggestionsUI();
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Progression Dashboard                                                      */
  /* -------------------------------------------------------------------------- */

  function renderDashboard() {
    const p = state.progress;
    const lvlCode = Memory.normalizeLevel(state.settings.level);
    const lvl = Memory.LEVEL_LABELS[lvlCode] || Memory.LEVEL_LABELS.A0;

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
    refreshPlacementUI();
    refreshUsageUI();
    renderSessionsList();
  }

  /* -------------------------------------------------------------------------- */
  /* Adaptive Placement Test (5 Shared Scenarios + 30-Day Cooldown)             */
  /* -------------------------------------------------------------------------- */

  function buildPlacementActionButtonsHtml(elig, compact) {
    if (!elig) return '';
    if (!elig.canTake) {
      const dayLabel = elig.daysRemaining <= 1 ? '1 jour' : `${elig.daysRemaining} jours`;
      return `
        <button type="button" class="btn btn-small btn-secondary" disabled>
          ⏳ Prochain test disponible dans ${dayLabel} / あと${elig.daysRemaining}日で再受験可能
        </button>`;
    }

    const labelLive = compact ? '🎙️ Test oral (Live)' : '🎙️ Passer le test oral (Live)';
    const labelEco = compact ? '💬 Test Mode Éco' : '💬 Passer le test (Mode Éco)';
    return `
      <button type="button" class="btn btn-small btn-primary" data-placement-launch="live">
        ${labelLive}
      </button>
      <button type="button" class="btn btn-small btn-secondary" data-placement-launch="eco">
        ${labelEco}
      </button>`;
  }

  function renderPlacementDashboardBody(elig) {
    if (!dom['progress-placement-body']) return;
    const rep = state.progress.latestPlacementReport;
    const history = Array.isArray(state.progress.placementHistory) ? state.progress.placementHistory : [];

    let reportHtml = '';
    if (rep) {
      const lvl = Memory.LEVEL_LABELS[Memory.normalizeLevel(rep.cefrLevel)] || Memory.LEVEL_LABELS.A0;
      const strengthsHtml = Array.isArray(rep.strengths) && rep.strengths.length > 0
        ? `<div class="placement-subbox"><h4>Points forts / 良い点</h4><ul>${rep.strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul></div>`
        : '';
      const prioritiesHtml = Array.isArray(rep.priorities) && rep.priorities.length > 0
        ? `<div class="placement-subbox"><h4>Besoins prioritaires / 優先課題</h4><ul>${rep.priorities.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>`
        : '';
      const planHtml = Array.isArray(rep.learningPlan) && rep.learningPlan.length > 0
        ? `
          <div class="form-group" style="margin-bottom:10px;">
            <strong>Feuille de route sur mesure / あなた専用の学習プラン</strong>
            <ul class="placement-plan-list">
              ${rep.learningPlan.map((st) => `
                <li class="placement-plan-step">
                  <strong>${st.step}. ${escapeHtml(st.titleFr)}</strong>
                  ${st.titleJa ? `<span class="ja-sub">${escapeHtml(st.titleJa)}</span>` : ''}
                  ${st.goal ? `<div class="vocab-example">${escapeHtml(st.goal)}</div>` : ''}
                </li>`).join('')}
            </ul>
          </div>`
        : '';

      reportHtml = `
        <div class="placement-level-hero">
          <span class="placement-cefr-badge">${escapeHtml(lvl.shortFr)}</span>
          <div>
            <strong>${escapeHtml(lvl.fr)} (${escapeHtml(lvl.ja)})</strong>
            <div class="ja-muted">${escapeHtml(rep.scenarioTitleFr || '')}</div>
          </div>
        </div>
        <p style="margin:0 0 4px;">${escapeHtml(rep.summaryFr)}</p>
        ${rep.summaryJa ? `<p class="ja-muted" style="margin:0 0 12px;">${escapeHtml(rep.summaryJa)}</p>` : ''}
        ${(strengthsHtml || prioritiesHtml) ? `<div class="placement-cols">${strengthsHtml}${prioritiesHtml}</div>` : ''}
        ${planHtml}`;
    } else {
      reportHtml = `
        <p style="margin:0; color:var(--text-secondary);">
          Vous n’avez pas encore passé le test de niveau initial (niveau actuel par défaut : <strong>${escapeHtml(Memory.normalizeLevel(state.settings.level))}</strong>). Passez-le en 3 minutes pour obtenir votre bilan CECRL et un plan sur mesure !<br>
          <span class="ja-muted">まだレベル診断を受けていません（現在の初期設定：${escapeHtml(Memory.normalizeLevel(state.settings.level))}）。約3分の会話でCECRLレベルと専用プランを作成できます。</span>
        </p>`;
    }

    let historyHtml = '';
    if (history.length > 0) {
      historyHtml = `
        <div style="margin-top:12px;">
          <strong style="font-size:0.86rem;">Historique des tests de niveau / 診断履歴</strong>
          <div class="placement-history-list">
            ${history.map((h) => {
              const d = h.date ? new Date(h.date).toLocaleDateString('fr-FR') : '';
              return `
                <div class="placement-history-item">
                  <div>
                    <span class="badge tag-live">${escapeHtml(h.cefrLevel)}</span>
                    <strong style="margin-left:6px;">${escapeHtml(d)}</strong>
                    <span class="ja-muted" style="margin-left:6px;">${escapeHtml(h.scenarioTitleFr || '')}</span>
                  </div>
                  <span class="tag ${h.mode === 'live' ? 'tag-live' : 'tag-eco'}">${h.mode === 'live' ? 'Live' : 'Éco'}</span>
                </div>`;
            }).join('')}
          </div>
        </div>`;
    } else if (elig && !elig.canTake) {
      historyHtml = '';
    }

    dom['progress-placement-body'].innerHTML = reportHtml + historyHtml;
  }

  function refreshPlacementUI() {
    if (!Placement) return;
    const elig = Placement.getEligibility(state.progress);

    // 1. Non-blocking invitation banner (Case A: never taken, Case B: 30+ days)
    if (dom['placement-banner']) {
      const shouldShow = !state.placement.active && !state.placement.bannerDismissed && elig.showBanner;
      dom['placement-banner'].classList.toggle('hidden', !shouldShow);
      if (shouldShow) {
        if (elig.status === 'due_retake') {
          dom['placement-banner-title'].textContent =
            '🎉 1 mois s’est écoulé ! Repassez le test pour mesurer vos progrès / 1ヶ月経ちました！レベル診断で成長を確認しましょう';
          dom['placement-banner-sub'].textContent =
            'Voyez tout ce que vous avez acquis depuis votre dernier test avec Jarvis. / 前回の診断からの成長をJarvisと一緒に確認しましょう。';
        } else {
          dom['placement-banner-title'].textContent =
            '🎯 Évaluez votre niveau de français avec Jarvis (3 min) / フランス語レベル診断テスト';
          dom['placement-banner-sub'].textContent =
            'Un court échange guidé et bienveillant en japonais/français pour créer votre programme sur mesure. / 緊張せずに5〜6回のやり取りであなた専用の学習プランを作ります。';
        }
      }
    }

    // 2. Active diagnostic banner + hiding regular suggestions during the test
    if (dom['placement-active-banner']) {
      dom['placement-active-banner'].classList.toggle('hidden', !state.placement.active);
      if (state.placement.active && state.placement.scenario) {
        dom['placement-active-scenario'].textContent =
          `Scénario ${state.placement.scenario.number} : ${state.placement.scenario.titleFr}`;
      }
    }
    if (dom['live-suggestions-box']) {
      dom['live-suggestions-box'].classList.toggle('hidden', state.placement.active);
    }
    if (dom['eco-suggestions-box']) {
      dom['eco-suggestions-box'].classList.toggle('hidden', state.placement.active);
    }

    // 3. Dashboard & Settings placement buttons / 30-day cooldown
    const dashActionsHtml = buildPlacementActionButtonsHtml(elig, false);
    if (dom['progress-placement-actions']) {
      dom['progress-placement-actions'].innerHTML = dashActionsHtml;
    }
    if (dom['settings-placement-actions']) {
      dom['settings-placement-actions'].innerHTML = buildPlacementActionButtonsHtml(elig, true);
    }
    if (dom['settings-placement-status']) {
      if (elig.canTake) {
        dom['settings-placement-status'].textContent = elig.status === 'due_retake'
          ? 'Disponible pour réévaluation (30 jours écoulés) / 再診断が可能です'
          : 'Non encore effectué / 未受験';
      } else {
        const dayLabel = elig.daysRemaining <= 1 ? '1 jour' : `${elig.daysRemaining} jours`;
        dom['settings-placement-status'].textContent =
          `Dernier test récent — prochain disponible dans ${dayLabel} / あと${elig.daysRemaining}日で再受験可能`;
      }
    }

    renderPlacementDashboardBody(elig);
    updateFinishButtonsState();
  }

  async function startPlacementTest(mode) {
    if (!Placement) return;
    const elig = Placement.getEligibility(state.progress);
    if (!elig.canTake) {
      showToast(`Prochain test disponible dans ${elig.daysRemaining} jours.`, 'error');
      return;
    }
    if (!state.settings.apiKey) {
      showToast('Veuillez d’abord saisir votre clé API Google Gemini dans les Paramètres.', 'error');
      openSettingsModal();
      return;
    }

    // Cleanly stop any current session/audio before starting placement diagnostic
    if (state.liveClient && (state.liveState === 'listening' || state.liveState === 'speaking' || state.liveState === 'connecting')) {
      state.liveClient.disconnect({ silent: true });
      updateLiveUI('idle');
    }
    if (state.eco.listening) {
      stopEcoRecognition();
    }
    stopAllTtsPlayback();
    closeSettingsModal();
    resetSessionState();

    let scenarios = Placement.getLocalScenarios();
    if (global.JarvisSync && global.JarvisSync.isSignedIn() && typeof global.JarvisSync.loadPlacementScenarios === 'function') {
      scenarios = await global.JarvisSync.loadPlacementScenarios();
    }
    const scenario = Placement.pickScenario(scenarios, state.progress.placementHistory);

    state.placement.active = true;
    state.placement.mode = mode === 'live' ? 'live' : 'eco';
    state.placement.scenario = scenario;
    state.placement.transcript = [];
    state.placement.pendingAnalysis = null;

    switchTab(state.placement.mode);
    refreshPlacementUI();

    if (state.placement.mode === 'live') {
      const prompt = Placement.buildPlacementSystemPrompt(state.settings, scenario, 'live');
      await toggleLiveSession({
        customSystemInstruction: prompt,
        initialPrompt: 'Bonjour Jarvis ! Commençons le test de niveau.'
      });
    } else {
      dom['eco-messages'].innerHTML = `
        <div class="eco-welcome">
          <h3>🎯 Test de niveau en cours / レベル診断中</h3>
          <p>
            <strong>Scénario ${scenario.number} : ${escapeHtml(scenario.titleFr)}</strong><br>
            <span class="ja-muted">${escapeHtml(scenario.titleJa)}</span>
          </p>
        </div>`;
      await sendEcoMessage('Bonjour Jarvis ! Je suis prêt(e) pour le test de niveau.', { hiddenUser: true });
    }
  }

  function cancelPlacementTest() {
    if (!state.placement.active) return;
    if (state.liveClient && state.liveClient.connected) {
      state.liveClient.disconnect({ silent: true });
      updateLiveUI('idle');
    }
    if (state.eco.listening) {
      stopEcoRecognition();
    }
    stopAllTtsPlayback();
    state.placement.active = false;
    state.placement.mode = null;
    state.placement.scenario = null;
    state.placement.transcript = [];
    resetSessionState();
    renderEcoWelcomeBack();
    refreshPlacementUI();
    showToast('Test de niveau annulé.', 'success');
  }

  async function finishPlacementTest() {
    if (!state.placement.active) return;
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
    stopAllTtsPlayback();
    pauseSessionTimer();

    if (state.placement.transcript.length === 0) {
      showToast('Répondez au moins à une question avant de terminer le test.', 'error');
      return;
    }

    state.placement.pendingAnalysis = {
      transcript: [...state.placement.transcript],
      scenario: state.placement.scenario,
      mode: state.placement.mode
    };

    await runPlacementAnalysis();
  }

  async function runPlacementAnalysis() {
    const pending = state.placement.pendingAnalysis;
    if (!pending || !Placement) return;

    dom['modal-placement-result'].classList.remove('hidden');
    dom['placement-result-body'].innerHTML = `
      <div class="summary-loading">
        <div class="spinner"></div>
        <p><strong>Jarvis analyse votre niveau et crée votre plan sur mesure…</strong></p>
        <p class="ja-muted">レベル診断結果と専用学習プランを作成しています…</p>
      </div>`;

    try {
      const report = await Placement.analyzePlacementTest({
        apiKey: state.settings.apiKey,
        textModel: state.settings.textModel || 'gemini-4-hydrogen',
        transcript: pending.transcript,
        scenario: pending.scenario,
        settings: state.settings
      });

      state.progress = Memory.commitPlacementResult({
        report,
        scenario: pending.scenario,
        mode: pending.mode
      });
      state.settings = Memory.saveSettings({ level: report.cefrLevel });

      state.placement.active = false;
      state.placement.mode = null;
      state.placement.scenario = null;
      state.placement.transcript = [];
      state.placement.pendingAnalysis = null;

      resetSessionState();
      renderEcoWelcomeBack();
      await ensureSuggestionsForLevel(report.cefrLevel, { forceLevelReset: true, syncCloud: false });
      refreshHeaderAndBanner();
      refreshUsageUI();
      renderDashboard();
      pushAllToCloud();

      renderPlacementResultModal(report);
      showToast(`Niveau évalué : ${report.cefrLevel} ! Programme mis à jour.`, 'success');
    } catch (err) {
      dom['placement-result-body'].innerHTML = `
        <div class="form-group">
          <p style="color: var(--rose); font-weight: 600;">
            Impossible d’analyser le test : ${escapeHtml(err?.message || 'Erreur inconnue')}
          </p>
          <p class="form-help">
            Vos échanges sont conservés. Vous pouvez réessayer sans rien perdre.<br>
            <span class="ja-muted">会話データは保持されています。再試行できます。</span>
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" id="btn-placement-retry-close">Fermer / 閉じる</button>
          <button type="button" class="btn btn-primary" id="btn-placement-retry">Réessayer / 再試行</button>
        </div>`;

      document.getElementById('btn-placement-retry')?.addEventListener('click', runPlacementAnalysis);
      document.getElementById('btn-placement-retry-close')?.addEventListener('click', closePlacementResultModal);
    }
  }

  function renderPlacementResultModal(report) {
    const lvl = Memory.LEVEL_LABELS[Memory.normalizeLevel(report.cefrLevel)] || Memory.LEVEL_LABELS.A0;
    const strengthsHtml = report.strengths.length > 0
      ? `<div class="placement-subbox"><h4>Points forts / 良い点</h4><ul>${report.strengths.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ul></div>`
      : '';
    const prioritiesHtml = report.priorities.length > 0
      ? `<div class="placement-subbox"><h4>Besoins prioritaires / 優先課題</h4><ul>${report.priorities.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul></div>`
      : '';
    const planHtml = report.learningPlan.length > 0
      ? `
        <div class="form-group">
          <strong>Feuille de route personnalisée / 学習ロードマップ</strong>
          <ul class="placement-plan-list">
            ${report.learningPlan.map((st) => `
              <li class="placement-plan-step">
                <strong>${st.step}. ${escapeHtml(st.titleFr)}</strong>
                ${st.titleJa ? `<span class="ja-sub">${escapeHtml(st.titleJa)}</span>` : ''}
                ${st.goal ? `<div class="vocab-example">${escapeHtml(st.goal)}</div>` : ''}
              </li>`).join('')}
          </ul>
        </div>`
      : '';

    dom['placement-result-body'].innerHTML = `
      <div class="placement-level-hero">
        <span class="placement-cefr-badge">${escapeHtml(lvl.shortFr)}</span>
        <div>
          <strong>Niveau détecté : ${escapeHtml(lvl.fr)} (${escapeHtml(lvl.ja)})</strong>
          <div class="ja-muted">5 nouvelles suggestions adaptées au niveau ${escapeHtml(lvl.shortFr)} ont été chargées !</div>
        </div>
      </div>
      <div class="form-group">
        <p style="margin:0 0 4px;">${escapeHtml(report.summaryFr)}</p>
        ${report.summaryJa ? `<p class="ja-muted" style="margin:0;">${escapeHtml(report.summaryJa)}</p>` : ''}
      </div>
      ${(strengthsHtml || prioritiesHtml) ? `<div class="placement-cols">${strengthsHtml}${prioritiesHtml}</div>` : ''}
      ${planHtml}
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" id="btn-placement-result-progress">
          📊 Ma Progression / 記録を見る
        </button>
        <button type="button" class="btn btn-primary" id="btn-placement-result-ok">
          Commencer à pratiquer / 練習を始める
        </button>
      </div>`;

    document.getElementById('btn-placement-result-ok')?.addEventListener('click', closePlacementResultModal);
    document.getElementById('btn-placement-result-progress')?.addEventListener('click', () => {
      closePlacementResultModal();
      switchTab('progress');
    });
  }

  function closePlacementResultModal() {
    dom['modal-placement-result'].classList.add('hidden');
  }

  /* -------------------------------------------------------------------------- */
  /* Usage & Cost Tracking UI                                                   */
  /* -------------------------------------------------------------------------- */

  function renderUsageBreakdownHtml(summary) {
    if (!Usage || !summary) return '';

    const isFree = summary.billingMode === 'free';
    const modeLabel = isFree
      ? 'Mode Gratuit (Free Tier — 0 €) / 無料枠'
      : 'Mode Payant / Crédits Google AI Pro / 有料・クレジット';

    let topTilesHtml = '';
    let creditBarHtml = '';

    if (isFree) {
      topTilesHtml = `
        <div class="usage-summary-grid">
          <div class="usage-stat-box">
            <span class="usage-stat-label">Coût estimé / 推定費用</span>
            <strong class="usage-stat-val" style="color:var(--emerald);">0,00 €</strong>
            <span class="usage-stat-sub">Free Tier actif</span>
          </div>
          <div class="usage-stat-box">
            <span class="usage-stat-label">Requêtes aujourd'hui / 本日の回数</span>
            <strong class="usage-stat-val" style="color:var(--cyan);">${summary.todayRequests} req/j</strong>
            <span class="usage-stat-sub">Remise à zéro quotidienne</span>
          </div>
          <div class="usage-stat-box">
            <span class="usage-stat-label">Requêtes ce mois (${escapeHtml(summary.monthKey)})</span>
            <strong class="usage-stat-val">${summary.monthRequests} req</strong>
            <span class="usage-stat-sub">Total brut : ${Usage.formatEur(summary.grossEur, true)}</span>
          </div>
        </div>`;
    } else {
      const pct = Math.min(100, Math.round(summary.creditUsedPercent));
      const overCredit = summary.netPayableUsd > 0;
      topTilesHtml = `
        <div class="usage-summary-grid">
          <div class="usage-stat-box">
            <span class="usage-stat-label">Coût brut estimé / 総推定額</span>
            <strong class="usage-stat-val">${Usage.formatEur(summary.grossEur, true)}</strong>
            <span class="usage-stat-sub">${Usage.formatUsd(summary.grossUsd, true)} (1 $ = ${summary.usdToEur} €)</span>
          </div>
          <div class="usage-stat-box">
            <span class="usage-stat-label">Crédit Google AI Pro restant / 残クレジット</span>
            <strong class="usage-stat-val" style="color:var(--emerald);">${Usage.formatUsd(summary.remainingCreditUsd, false)} ≈ ${Usage.formatEur(summary.remainingCreditEur, false)}</strong>
            <span class="usage-stat-sub">sur ${Usage.formatUsd(summary.creditUsd, false)} ≈ ${Usage.formatEur(summary.creditEur, false)} / mois</span>
          </div>
          <div class="usage-stat-box">
            <span class="usage-stat-label">Coût réel estimé à payer / 実質請求見込</span>
            <strong class="usage-stat-val" style="color:${overCredit ? 'var(--amber)' : 'var(--cyan)'};">${Usage.formatEur(summary.netPayableEur, true)}</strong>
            <span class="usage-stat-sub">${overCredit ? Usage.formatUsd(summary.netPayableUsd, true) + ' au-delà du crédit' : '0,00 € sous le crédit mensuel'}</span>
          </div>
        </div>`;

      creditBarHtml = `
        <div class="credit-progress-wrap">
          <div class="credit-progress-head">
            <span>Utilisation du crédit mensuel / クレジット消化率</span>
            <span>${pct}% (${Usage.formatUsd(summary.grossUsd, false)} / ${Usage.formatUsd(summary.creditUsd, false)})</span>
          </div>
          <div class="credit-bar">
            <div class="credit-bar-fill ${overCredit ? 'over' : ''}" style="width:${pct}%"></div>
          </div>
        </div>`;
    }

    const rows = [
      { key: 'live', label: '🎙️ Jarvis Live', model: state.settings.liveModel || 'gemini-4-live' },
      { key: 'eco', label: '💬 Mode Économique', model: state.settings.textModel || 'gemini-4-hydrogen' },
      { key: 'tts', label: '🔊 Voix TTS', model: state.settings.ecoTtsEngine === 'browser' ? 'gemini-3.8-flash-lite-tts' : state.settings.ecoTtsEngine },
      { key: 'memory', label: '🧠 Mémoire', model: state.settings.textModel || 'gemini-4-hydrogen' }
    ];

    const rowsHtml = rows.map((r) => {
      const m = summary.modes[r.key] || { requests: 0, textIn: 0, textOut: 0, audioIn: 0, audioOut: 0, costUsd: 0 };
      const costEur = m.costUsd * summary.usdToEur;
      const inTokens = r.key === 'live'
        ? `${Usage.formatTokens(m.audioIn)} audio / ${Usage.formatTokens(m.textIn)} txt`
        : Usage.formatTokens(m.textIn + m.audioIn);
      const outTokens = (r.key === 'live' || r.key === 'tts')
        ? `${Usage.formatTokens(m.audioOut)} audio / ${Usage.formatTokens(m.textOut)} txt`
        : Usage.formatTokens(m.textOut + m.audioOut);
      const estTag = r.key === 'live' && summary.estimatedLiveTurns > 0
        ? ` <span class="ja-muted">(dont ${summary.estimatedLiveTurns} tour(s) ~25 tok/s)</span>`
        : '';

      return `
        <tr>
          <td><strong>${r.label}</strong>${estTag}</td>
          <td class="num">${m.requests}</td>
          <td class="num">${inTokens}</td>
          <td class="num">${outTokens}</td>
          <td class="num"><strong>${Usage.formatEur(costEur, true)}</strong> <span class="ja-muted">(${Usage.formatUsd(m.costUsd, true)})</span></td>
        </tr>`;
    }).join('');

    return `
      <div class="usage-meta-bar">
        <span>Mois : <strong>${escapeHtml(summary.monthKey)}</strong> · Aujourd'hui : <strong>${summary.todayRequests} req</strong></span>
        <span class="badge">${escapeHtml(modeLabel)}</span>
      </div>
      ${topTilesHtml}
      ${creditBarHtml}
      <div class="usage-table-wrap">
        <table class="usage-table">
          <thead>
            <tr>
              <th>Mode / 機能</th>
              <th class="num">Req</th>
              <th class="num">Tokens entrée</th>
              <th class="num">Tokens sortie</th>
              <th class="num">Coût brut</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <p class="usage-note">
        ℹ️ Estimation locale basée sur les tokens renvoyés par Gemini (<code>usageMetadata</code>) sur cet appareil. Elle est purement indicative et ne remplace pas la facturation officielle Google Cloud.<br>
        <span class="ja-muted">この端末でGeminiから返されたトークン数に基づくローカル推定値です（公式請求額とは異なる場合があります）。</span>
      </p>`;
  }

  function refreshUsageUI() {
    if (!Usage) return;
    const summary = Usage.getCurrentSummary(state.settings);
    const badge = dom['btn-usage-badge'];
    const badgeText = dom['header-usage-text'];

    if (summary.billingMode === 'free') {
      badgeText.textContent = `🆓 ${summary.todayRequests} req/j`;
      badge.classList.add('is-free');
      badge.classList.remove('is-over-credit');
      badge.title = `Mode Gratuit (0,00 €) · ${summary.todayRequests} requête(s) aujourd'hui · Cliquez pour le détail`;
    } else {
      badgeText.textContent = `💶 ${Usage.formatEur(summary.netPayableEur, false)}`;
      badge.classList.remove('is-free');
      badge.classList.toggle('is-over-credit', summary.netPayableUsd > 0);
      badge.title = `Brut ce mois : ${Usage.formatEur(summary.grossEur, true)} · Crédit restant : ${Usage.formatUsd(summary.remainingCreditUsd, false)} · Cliquez pour le détail`;
    }

    const html = renderUsageBreakdownHtml(summary);
    if (dom['progress-usage-body']) {
      dom['progress-usage-body'].innerHTML = html;
    }
    if (dom['modal-usage'] && !dom['modal-usage'].classList.contains('hidden')) {
      dom['usage-modal-body'].innerHTML = html;
    }
  }

  function openUsageModal() {
    if (Usage && dom['usage-modal-body']) {
      dom['usage-modal-body'].innerHTML = renderUsageBreakdownHtml(Usage.getCurrentSummary(state.settings));
    }
    dom['modal-usage'].classList.remove('hidden');
  }

  function closeUsageModal() {
    dom['modal-usage'].classList.add('hidden');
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
  /* Firebase Auth & Cloud Sync Helpers                                         */
  /* -------------------------------------------------------------------------- */

  let cloudSyncBound = false;

  function pushProfileToCloud() {
    try {
      if (global.JarvisSync && global.JarvisSync.isSignedIn()) {
        global.JarvisSync.syncProfile(state.settings);
      }
    } catch (_) {}
  }

  function pushMemoryToCloud() {
    try {
      if (global.JarvisSync && global.JarvisSync.isSignedIn()) {
        global.JarvisSync.syncMemory(state.progress);
      }
    } catch (_) {}
  }

  function pushUsageToCloud(immediate) {
    try {
      if (global.JarvisSync && global.JarvisSync.isSignedIn() && Usage) {
        global.JarvisSync.syncUsage(Usage.exportUsageData(), { immediate: Boolean(immediate) });
      }
    } catch (_) {}
  }

  function pushAllToCloud() {
    try {
      if (global.JarvisSync && global.JarvisSync.isSignedIn()) {
        global.JarvisSync.syncAll({
          settings: state.settings,
          progress: state.progress,
          usage: Usage ? Usage.exportUsageData() : null
        });
      }
    } catch (_) {}
  }

  function updateAuthHeaderUI(user) {
    if (!dom['btn-auth-login'] || !dom['auth-user-box']) return;
    if (user) {
      dom['btn-auth-login'].classList.add('hidden');
      dom['auth-user-box'].classList.remove('hidden');

      const display = (user.displayName || '').trim();
      const firstName = display ? display.split(/\s+/)[0] : (user.email ? user.email.split('@')[0] : 'Compte');
      dom['auth-user-name'].textContent = firstName;

      if (user.photoURL) {
        dom['auth-user-avatar'].src = user.photoURL;
        dom['auth-user-avatar'].classList.remove('hidden');
      } else {
        dom['auth-user-avatar'].classList.add('hidden');
      }
    } else {
      dom['btn-auth-login'].classList.remove('hidden');
      dom['auth-user-box'].classList.add('hidden');
    }
    refreshHeaderAndBanner();
  }

  function updateSyncStatusUI(status) {
    const badge = dom['sync-status-badge'];
    if (!badge) return;
    badge.classList.remove('is-syncing', 'is-error');
    if (status === 'syncing') {
      badge.textContent = '⏳ Sync...';
      badge.classList.add('is-syncing');
    } else if (status === 'error') {
      badge.textContent = '⚠️ Sync locale';
      badge.classList.add('is-error');
    } else {
      badge.textContent = '☁️ Synchronisé';
    }
  }

  function attachCloudSync() {
    if (cloudSyncBound || !global.JarvisSync) return;
    cloudSyncBound = true;

    global.JarvisSync.initCallbacks({
      onAuthChange: (user) => {
        updateAuthHeaderUI(user);
      },
      onSyncStatusChange: (status) => {
        updateSyncStatusUI(status);
      },
      onCloudLoaded: async ({ settings, progress }) => {
        state.settings = settings || Memory.loadSettings();
        state.progress = progress || Memory.loadProgress();
        refreshHeaderAndBanner();
        updateEcoToolbarUI();
        refreshUsageUI();
        renderDashboard();
        refreshPlacementUI();
        await ensureSuggestionsForLevel(state.settings.level, { forceLevelReset: false, syncCloud: false });
        showToast('☁️ Données synchronisées depuis le cloud / クラウドから同期しました', 'success');
      }
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Settings Modal & Export / Import                                           */
  /* -------------------------------------------------------------------------- */

  function populateVoicesDropdown() {
    dom['setting-voice'].innerHTML = Memory.VOICES
      .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.label)}</option>`)
      .join('');
  }

  function toggleBillingPaidFields() {
    const isPaid = dom['setting-billing-mode'].value !== 'free';
    dom['billing-paid-fields'].classList.toggle('hidden', !isPaid);
  }

  function openSettingsModal() {
    const s = state.settings;
    populateBrowserVoicesDropdowns();
    dom['setting-api-key'].value = s.apiKey || '';
    dom['setting-api-key'].type = 'password';
    if (dom['setting-sync-api-key']) {
      dom['setting-sync-api-key'].checked = s.syncApiKey !== false;
    }
    dom['setting-student-name'].value = s.studentName || '';
    dom['setting-level'].value = Memory.normalizeLevel(s.level);
    dom['setting-voice'].value = s.voice || 'Aoede';
    dom['setting-eco-tts-engine'].value = s.ecoTtsEngine || 'gemini-3.8-flash-lite-tts';
    dom['setting-browser-voice-fr'].value = s.browserVoiceFr || '';
    dom['setting-browser-voice-ja'].value = s.browserVoiceJa || '';
    dom['setting-live-model'].value = s.liveModel || 'gemini-4-live';
    dom['setting-text-model'].value = s.textModel || 'gemini-4-hydrogen';
    dom['setting-billing-mode'].value = s.billingMode === 'free' ? 'free' : 'paid';
    dom['setting-credit-usd'].value = typeof s.monthlyCreditUsd === 'number' ? s.monthlyCreditUsd.toFixed(2) : '10.00';
    dom['setting-usd-eur'].value = typeof s.usdToEur === 'number' ? s.usdToEur.toFixed(2) : '0.92';
    toggleBillingPaidFields();
    refreshPlacementUI();
    dom['modal-settings'].classList.remove('hidden');
  }

  function closeSettingsModal() {
    dom['modal-settings'].classList.add('hidden');
  }

  async function handleSettingsSubmit(event) {
    event.preventDefault();
    const prevEngine = state.settings.ecoTtsEngine;
    const prevLevel = Memory.normalizeLevel(state.settings.level);
    const parsedCredit = parseFloat(dom['setting-credit-usd'].value);
    const parsedRate = parseFloat(dom['setting-usd-eur'].value);
    state.settings = Memory.saveSettings({
      apiKey: dom['setting-api-key'].value.trim(),
      studentName: dom['setting-student-name'].value.trim(),
      level: dom['setting-level'].value,
      voice: dom['setting-voice'].value,
      ecoTtsEngine: dom['setting-eco-tts-engine'].value,
      browserVoiceFr: dom['setting-browser-voice-fr'].value,
      browserVoiceJa: dom['setting-browser-voice-ja'].value,
      liveModel: dom['setting-live-model'].value.trim() || 'gemini-4-live',
      textModel: dom['setting-text-model'].value.trim() || 'gemini-4-hydrogen',
      billingMode: dom['setting-billing-mode'].value === 'free' ? 'free' : 'paid',
      monthlyCreditUsd: Number.isFinite(parsedCredit) && parsedCredit >= 0 ? parsedCredit : 10.00,
      usdToEur: Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 0.92,
      syncApiKey: dom['setting-sync-api-key'] ? dom['setting-sync-api-key'].checked : true
    });
    if (prevEngine !== state.settings.ecoTtsEngine) {
      stopEcoAudio();
    }
    closeSettingsModal();
    refreshHeaderAndBanner();
    updateEcoToolbarUI();
    refreshUsageUI();
    renderDashboard();
    if (prevLevel !== state.settings.level) {
      await ensureSuggestionsForLevel(state.settings.level, { forceLevelReset: true, syncCloud: true });
    }
    pushProfileToCloud();
    showToast('Paramètres enregistrés dans votre navigateur. / 設定を保存しました。', 'success');
  }

  function handleResetMonthlyUsage() {
    if (!Usage) return;
    Usage.resetCurrentMonth();
    refreshUsageUI();
    pushUsageToCloud(true);
    showToast('Compteur du mois réinitialisé à 0. / 今月のカウンターをリセットしました。', 'success');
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
        updateEcoToolbarUI();
        refreshUsageUI();
        renderDashboard();
        refreshPlacementUI();
        ensureSuggestionsForLevel(state.settings.level, { forceLevelReset: false, syncCloud: false });
        pushAllToCloud();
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

  function bindEvents() {
    // Tabs
    dom['tab-live'].addEventListener('click', () => switchTab('live'));
    dom['tab-eco'].addEventListener('click', () => switchTab('eco'));
    dom['tab-progress'].addEventListener('click', () => switchTab('progress'));

    // Header & Banner Settings & Usage & Auth buttons
    dom['btn-usage-badge'].addEventListener('click', openUsageModal);
    dom['btn-open-settings'].addEventListener('click', openSettingsModal);
    dom['btn-banner-settings'].addEventListener('click', openSettingsModal);
    dom['btn-progress-open-billing'].addEventListener('click', openSettingsModal);

    dom['btn-auth-login'].addEventListener('click', async () => {
      if (!global.JarvisSync || !global.JarvisSync.isAvailable()) {
        showToast('Connexion cloud indisponible hors ligne. / クラウド接続が利用できません。', 'error');
        return;
      }
      try {
        await global.JarvisSync.signInWithGoogle();
      } catch (err) {
        showToast(err?.message || 'Erreur lors de la connexion Google.', 'error');
      }
    });

    dom['btn-auth-logout'].addEventListener('click', async () => {
      if (global.JarvisSync) {
        await global.JarvisSync.signOutUser();
        showToast('Déconnecté. Le mode local reste actif. / ログアウトしました。', 'success');
      }
    });

    // Placement test banners, active strip & launch buttons
    dom['btn-placement-start-live'].addEventListener('click', () => startPlacementTest('live'));
    dom['btn-placement-start-eco'].addEventListener('click', () => startPlacementTest('eco'));
    dom['btn-placement-dismiss'].addEventListener('click', () => {
      state.placement.bannerDismissed = true;
      refreshPlacementUI();
    });
    dom['btn-placement-finish'].addEventListener('click', finishPlacementTest);
    dom['btn-placement-cancel'].addEventListener('click', cancelPlacementTest);

    [dom['progress-placement-actions'], dom['settings-placement-actions']].forEach((container) => {
      if (!container) return;
      container.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-placement-launch]');
        if (btn) {
          startPlacementTest(btn.getAttribute('data-placement-launch'));
        }
      });
    });

    // Live Mode
    dom['btn-live-toggle'].addEventListener('click', () => toggleLiveSession());
    dom['btn-live-mute'].addEventListener('click', toggleLiveMute);
    dom['btn-live-finish'].addEventListener('click', () => handleFinishAndSaveSession('live'));
    dom['live-text-form'].addEventListener('submit', handleLiveTextSubmit);
    dom['live-suggestions-list'].addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggestion-id]');
      if (btn) handleSuggestionClick(btn.getAttribute('data-suggestion-id'), 'live');
    });
    dom['btn-live-omakase'].addEventListener('click', handleLiveOmakaseClick);
    dom['btn-live-refresh-suggestions'].addEventListener('click', () => {
      handleRefreshSuggestionsClick(dom['btn-live-refresh-suggestions']);
    });

    // Eco Mode
    dom['btn-eco-lang-fr'].addEventListener('click', () => {
      state.eco.lang = 'fr-FR';
      updateEcoToolbarUI();
    });
    dom['btn-eco-lang-ja'].addEventListener('click', () => {
      state.eco.lang = 'ja-JP';
      updateEcoToolbarUI();
    });
    dom['eco-tts-select'].addEventListener('change', () => {
      state.settings = Memory.saveSettings({ ecoTtsEngine: dom['eco-tts-select'].value });
      stopEcoAudio();
      updateEcoToolbarUI();
      pushProfileToCloud();
    });
    dom['btn-eco-autospeak'].addEventListener('click', () => {
      const nextAuto = !state.settings.autoSpeakEco;
      state.settings = Memory.saveSettings({ autoSpeakEco: nextAuto });
      if (!nextAuto) {
        stopEcoAudio();
      }
      updateEcoToolbarUI();
      pushProfileToCloud();
    });
    dom['btn-eco-mute'].addEventListener('click', () => {
      const p = state.eco.player;
      p.muted = !p.muted;
      if (p.mode === 'gemini' && p.audio) {
        p.audio.muted = p.muted;
      } else if (p.mode === 'browser' && global.speechSynthesis) {
        if (p.muted && p.status === 'playing') {
          global.speechSynthesis.pause();
          p.status = 'paused';
          updateEcoBubbleButtonsUI();
        } else if (!p.muted && p.status === 'paused') {
          global.speechSynthesis.resume();
          p.status = 'playing';
          updateEcoBubbleButtonsUI();
        }
      }
      updateEcoToolbarUI();
    });
    dom['btn-eco-speed'].addEventListener('click', () => {
      const speeds = [1, 0.85, 0.7];
      const current = state.settings.speechRate || 1;
      const idx = speeds.indexOf(current);
      const nextRate = speeds[(idx + 1) % speeds.length];
      state.settings = Memory.saveSettings({ speechRate: nextRate });
      updateEcoToolbarUI();
      pushProfileToCloud();

      const p = state.eco.player;
      if (p.mode === 'gemini' && p.audio) {
        p.audio.playbackRate = nextRate;
      } else if (p.mode === 'browser' && p.status === 'playing' && p.idx !== null) {
        playBubbleWithBrowserTts(p.idx, p.browserSegIdx);
      }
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

    // Delegate Eco TTS bubble toggle & stop buttons
    dom['eco-messages'].addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-audio-toggle]');
      if (toggleBtn) {
        const idx = parseInt(toggleBtn.getAttribute('data-audio-toggle'), 10);
        handleBubbleAudioToggle(idx);
        return;
      }
      const stopBtn = e.target.closest('[data-audio-stop]');
      if (stopBtn) {
        const idx = parseInt(stopBtn.getAttribute('data-audio-stop'), 10);
        handleBubbleAudioStop(idx);
      }
    });

    dom['eco-suggestions-list'].addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggestion-id]');
      if (btn) handleSuggestionClick(btn.getAttribute('data-suggestion-id'), 'eco');
    });
    dom['btn-eco-refresh-suggestions'].addEventListener('click', () => {
      handleRefreshSuggestionsClick(dom['btn-eco-refresh-suggestions']);
    });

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
        pushMemoryToCloud();
      }
    });

    dom['focus-list'].addEventListener('click', (e) => {
      const toggleBtn = e.target.closest('[data-focus-toggle]');
      if (toggleBtn) {
        state.progress = Memory.toggleFocusPointMastered(toggleBtn.getAttribute('data-focus-toggle'));
        renderDashboard();
        pushMemoryToCloud();
        return;
      }
      const delBtn = e.target.closest('[data-focus-del]');
      if (delBtn) {
        state.progress = Memory.deleteFocusPoint(delBtn.getAttribute('data-focus-del'));
        renderDashboard();
        pushMemoryToCloud();
      }
    });

    dom['sessions-list'].addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-session-del]');
      if (delBtn) {
        state.progress = Memory.deleteSession(delBtn.getAttribute('data-session-del'));
        renderDashboard();
        pushMemoryToCloud();
      }
    });

    // Settings modal
    dom['btn-close-settings'].addEventListener('click', closeSettingsModal);
    dom['btn-cancel-settings'].addEventListener('click', closeSettingsModal);
    dom['btn-toggle-key-vis'].addEventListener('click', () => {
      const inp = dom['setting-api-key'];
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    dom['setting-billing-mode'].addEventListener('change', toggleBillingPaidFields);
    dom['btn-reset-monthly-usage'].addEventListener('click', handleResetMonthlyUsage);
    dom['settings-form'].addEventListener('submit', handleSettingsSubmit);
    dom['btn-export-json'].addEventListener('click', handleExportJson);
    dom['btn-import-json'].addEventListener('click', () => dom['input-import-file'].click());
    dom['input-import-file'].addEventListener('change', handleImportFile);

    // Usage modal
    dom['btn-close-usage'].addEventListener('click', closeUsageModal);
    dom['btn-usage-close-ok'].addEventListener('click', closeUsageModal);
    dom['btn-usage-open-settings'].addEventListener('click', () => {
      closeUsageModal();
      openSettingsModal();
    });

    // Summary & Placement Result modal close
    dom['btn-close-summary'].addEventListener('click', closeSummaryModal);
    dom['btn-close-placement-result'].addEventListener('click', closePlacementResultModal);

    // Close modals on backdrop click
    [dom['modal-settings'], dom['modal-summary'], dom['modal-usage'], dom['modal-placement-result']].forEach((backdrop) => {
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
    refreshUsageUI();
    updateLiveUI('idle');
    updateEcoToolbarUI();
    updateTimersUI();
    updateFinishButtonsState();
    renderDashboard();
    refreshPlacementUI();
    ensureSuggestionsForLevel(state.settings.level, { forceLevelReset: false, syncCloud: false });
    bindEvents();

    attachCloudSync();
    global.addEventListener('jarvis-sync-ready', attachCloudSync);
    global.JarvisApp = { setStudentLevel };

    if (global.speechSynthesis && typeof global.speechSynthesis.getVoices === 'function') {
      global.speechSynthesis.getVoices();
      populateBrowserVoicesDropdowns();
      if ('onvoiceschanged' in global.speechSynthesis) {
        global.speechSynthesis.onvoiceschanged = populateBrowserVoicesDropdowns;
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
