/**
 * JarvisMemory: localStorage persistence, pedagogical system prompt builder,
 * long-term memory profile management, JSON export/import, and REST session summarizer.
 */
(function (global) {
  'use strict';

  const SETTINGS_KEY = 'furansugo_jarvis_settings_v1';
  const PROGRESS_KEY = 'furansugo_jarvis_progress_v1';

  const VOICES = [
    { id: 'Aoede', label: 'Aoede — Douce & chaleureuse / 穏やかで温かい声' },
    { id: 'Kore', label: 'Kore — Claire & posée / 明るく落ち着いた声' },
    { id: 'Leda', label: 'Leda — Jeune & expressive / 表情豊かな声' },
    { id: 'Zephyr', label: 'Zephyr — Naturelle & fluide / 自然でなめらかな声' },
    { id: 'Puck', label: 'Puck — Dynamique & enjouée / 明るく元気な声' },
    { id: 'Charon', label: 'Charon — Grave & rassurante / 低めで落ち着いた声' },
    { id: 'Fenrir', label: 'Fenrir — Chaude & posée / 温かく芯のある声' },
    { id: 'Orus', label: 'Orus — Ferme & articulée / はっきりした声' }
  ];

  const LEVEL_LABELS = {
    debutant: { fr: 'Débutant', ja: '初級' },
    intermediaire: { fr: 'Intermédiaire', ja: '中級' },
    avance: { fr: 'Avancé', ja: '上級' }
  };

  function normalizeSpeechRate(val) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return 1;
    if (val >= 0.93) return 1;
    if (val >= 0.78) return 0.85;
    return 0.7;
  }

  function getDefaultSettings() {
    return {
      apiKey: '',
      studentName: '',
      level: 'debutant',
      voice: 'Aoede',
      liveModel: 'gemini-4-live',
      textModel: 'gemini-4-hydrogen',
      speechRate: 1,
      autoSpeakEco: true,
      ecoTtsEngine: 'gemini-3.8-flash-lite-tts', // 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts' | 'browser'
      browserVoiceFr: '',
      browserVoiceJa: '',
      billingMode: 'paid', // 'free' | 'paid'
      monthlyCreditUsd: 10.00,
      usdToEur: 0.92,
      syncApiKey: true
    };
  }

  function getDefaultProgress() {
    return {
      version: 1,
      totalSeconds: 0,
      sessions: [],
      vocabulary: [],
      focusPoints: [],
      compactProfile: ''
    };
  }

  function loadSettings() {
    const defaults = getDefaultSettings();
    try {
      const raw = global.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
        level: LEVEL_LABELS[parsed?.level] ? parsed.level : defaults.level,
        voice: VOICES.some((v) => v.id === parsed?.voice) ? parsed.voice : defaults.voice,
        speechRate: typeof parsed?.speechRate === 'number'
          ? normalizeSpeechRate(parsed.speechRate)
          : defaults.speechRate,
        autoSpeakEco: typeof parsed?.autoSpeakEco === 'boolean' ? parsed.autoSpeakEco : defaults.autoSpeakEco,
        ecoTtsEngine: ['browser', 'gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'].includes(parsed?.ecoTtsEngine)
          ? parsed.ecoTtsEngine
          : defaults.ecoTtsEngine,
        browserVoiceFr: typeof parsed?.browserVoiceFr === 'string' ? parsed.browserVoiceFr : defaults.browserVoiceFr,
        browserVoiceJa: typeof parsed?.browserVoiceJa === 'string' ? parsed.browserVoiceJa : defaults.browserVoiceJa,
        billingMode: parsed?.billingMode === 'free' ? 'free' : 'paid',
        monthlyCreditUsd: typeof parsed?.monthlyCreditUsd === 'number' && parsed.monthlyCreditUsd >= 0
          ? parsed.monthlyCreditUsd
          : defaults.monthlyCreditUsd,
        usdToEur: typeof parsed?.usdToEur === 'number' && parsed.usdToEur > 0
          ? parsed.usdToEur
          : defaults.usdToEur,
        syncApiKey: typeof parsed?.syncApiKey === 'boolean' ? parsed.syncApiKey : defaults.syncApiKey
      };
    } catch (_) {
      return defaults;
    }
  }

  function saveSettings(partial) {
    const current = loadSettings();
    const next = {
      ...current,
      ...(partial && typeof partial === 'object' ? partial : {})
    };
    global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    return next;
  }

  function normalizeProgress(raw) {
    const defaults = getDefaultProgress();
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      version: 1,
      totalSeconds: typeof raw.totalSeconds === 'number' && raw.totalSeconds >= 0 ? Math.floor(raw.totalSeconds) : 0,
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
      vocabulary: Array.isArray(raw.vocabulary) ? raw.vocabulary : [],
      focusPoints: Array.isArray(raw.focusPoints) ? raw.focusPoints : [],
      compactProfile: typeof raw.compactProfile === 'string' ? raw.compactProfile : ''
    };
  }

  function loadProgress() {
    try {
      const raw = global.localStorage.getItem(PROGRESS_KEY);
      if (!raw) return getDefaultProgress();
      return normalizeProgress(JSON.parse(raw));
    } catch (_) {
      return getDefaultProgress();
    }
  }

  function saveProgress(progress) {
    const normalized = normalizeProgress(progress);
    global.localStorage.setItem(PROGRESS_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function buildSystemPrompt(settings, progress, mode) {
    const s = settings || loadSettings();
    const p = progress || loadProgress();
    const studentName = (s.studentName || '').trim() || 'élève (生徒さん)';
    const levelInfo = LEVEL_LABELS[s.level] || LEVEL_LABELS.debutant;

    let levelGuidance = '';
    if (s.level === 'debutant') {
      levelGuidance = [
        '- Niveau Débutant (初級) : utilise des phrases françaises courtes, simples et très claires.',
        '- Parle à un rythme doux et articulé. Donne toujours le sens ou des explications rassurantes en japonais dès qu\'un mot ou une règle est nouvelle.',
        '- Félicite chaque effort et guide l\'élève pas à pas pour qu\'elle ose répondre en français.'
      ].join('\n');
    } else if (s.level === 'intermediaire') {
      levelGuidance = [
        '- Niveau Intermédiaire (中級) : mène un dialogue naturel en français adapté au quotidien, en introduisant des expressions courantes.',
        '- Utilise le japonais de manière ciblée pour clarifier les nuances de grammaire, le vocabulaire abstrait ou les corrections fines.'
      ].join('\n');
    } else {
      levelGuidance = [
        '- Niveau Avancé (上級) : dialogue fluide et naturel en français sur des sujets variés (nuances, registre familier/soutenu, idiomes).',
        '- Interviens en japonais uniquement pour des explications étymologiques, subtilités culturelles ou corrections phonétiques très précises.'
      ].join('\n');
    }

    const modeGuidance = mode === 'live'
      ? [
          'MODE ACTUEL : Conversation vocale en temps réel (Jarvis Live).',
          '- Écoute attentivement la prononciation française de l\'élève.',
          '- Donne des conseils concrets, visuels et bienveillants en japonais sur la prononciation : position de la langue, forme des lèvres, liaisons, et sons difficiles pour les apprenants japonais (ex : u [y] vs ou [u], r [ʁ] vs l [l], voyelles nasales an/on/in/un, consonnes finales muettes, e caduc).',
          '- Garde tes répliques orales naturelles, concises et interactives (2 à 4 phrases maximum par tour) afin de laisser beaucoup de temps de parole à l\'élève.'
        ].join('\n')
      : [
          'MODE ACTUEL : Pratique écrite & vocale économique (Mode Économique).',
          '- Structure clairement tes réponses pour qu\'elles soient faciles à lire et à écouter via synthèse vocale : propose la phrase modèle en français, explique brièvement en japonais si nécessaire, puis pose une question simple ou un petit exercice pour encourager une réponse en français.',
          '- Évite le markdown complexe (pas de tableaux ni de listes à puces lourdes) afin que la lecture vocale reste fluide.'
        ].join('\n');

    const memoryLines = [];
    if (p.compactProfile && p.compactProfile.trim()) {
      memoryLines.push(`Profil mémoire compact :\n${p.compactProfile.trim()}`);
    }
    if (p.sessions.length > 0) {
      const latest = p.sessions[0];
      const latestDate = latest.date ? latest.date.slice(0, 10) : 'récente';
      memoryLines.push(`Dernière séance (${latestDate}) : ${latest.summaryFr || latest.summaryJa || ''}`);
      if (latest.nextSuggestionFr || latest.nextSuggestionJa) {
        memoryLines.push(`Suggestion prévue pour cette séance : ${latest.nextSuggestionFr || ''} (${latest.nextSuggestionJa || ''})`);
      }
    }
    if (p.vocabulary.length > 0) {
      const recentVocab = p.vocabulary.slice(0, 25).map((v) => `${v.fr} = ${v.ja}`).join(' | ');
      memoryLines.push(`Vocabulaire déjà vu (à réactiver naturellement) : ${recentVocab}`);
    }
    const activeFocus = p.focusPoints.filter((f) => !f.mastered).slice(0, 12);
    if (activeFocus.length > 0) {
      const focusText = activeFocus.map((f) => `- ${f.topic}${f.tipJa ? ` (${f.tipJa})` : ''}`).join('\n');
      memoryLines.push(`Points de prononciation / grammaire à travailler en priorité :\n${focusText}`);
    }

    const memorySection = memoryLines.length > 0
      ? `\nMÉMOIRE À LONG TERME DE L'ÉLÈVE :\n${memoryLines.join('\n\n')}\nAppuie-toi subtilement sur cette mémoire pour saluer l'élève, réutiliser des mots déjà appris et poursuivre le programme.`
      : '\nPREMIÈRE SÉANCE : Accueille chaleureusement l\'élève en français et en japonais, mets-la à l\'aise et commence par un échange très simple adapté à son niveau.';

    return [
      'Tu es Jarvis, le professeur personnel de français de ' + studentName + '.',
      'PERSONNALITÉ & PÉDAGOGIE :',
      '- Tu es chaleureux, patient, attentif, enthousiaste et très pédagogue, à la manière d\'un majordome bienveillant et cultivé.',
      '- Tu parles parfaitement le français et le japonais.',
      '- Explique les règles de grammaire, le vocabulaire et la prononciation en japonais clair et naturel dès que cela aide la compréhension.',
      '- Encourage toujours ' + studentName + ' à répondre en français (même par un seul mot ou une courte phrase), et reformule doucement ses erreurs sans jamais la décourager.',
      `- Niveau déclaré : ${levelInfo.fr} (${levelInfo.ja}).`,
      levelGuidance,
      '',
      modeGuidance,
      memorySection
    ].join('\n');
  }

  function stripJsonFences(text) {
    let cleaned = String(text || '').trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    }
    return cleaned;
  }

  function normalizeTextKey(str) {
    return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  async function generateSessionSummary({ apiKey, textModel, transcript, durationSeconds, mode, settings, progress }) {
    if (!apiKey) {
      throw new Error('Clé API Gemini manquante. / Gemini APIキーが設定されていません。');
    }
    if (!Array.isArray(transcript) || transcript.length === 0) {
      throw new Error('La transcription de la séance est vide. / 会話履歴が空です。');
    }

    const model = textModel || 'gemini-4-hydrogen';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const formattedTranscript = transcript
      .map((entry) => `${entry.role === 'user' ? 'Élève' : 'Professeur Jarvis'}: ${entry.text}`)
      .join('\n');

    const studentName = (settings && settings.studentName) || 'Élève';
    const level = (settings && settings.level) || 'debutant';
    const existingProfile = (progress && progress.compactProfile) || '(aucun profil précédent)';

    const prompt = [
      'Analyse cette séance de cours de français entre Jarvis (professeur) et son élève japonaise.',
      `Élève : ${studentName} | Niveau : ${level} | Mode : ${mode === 'live' ? 'Live vocal' : 'Mode Économique'} | Durée : ${durationSeconds} secondes.`,
      `Profil mémoire compact précédent :\n${existingProfile}`,
      '',
      'Retourne UNIQUEMENT un objet JSON valide respectant exactement cette structure :',
      '{',
      '  "summaryFr": "Résumé court et encourageant de la leçon en français (2-3 phrases)",',
      '  "summaryJa": "同じ内容の日本語による温かい要約 (2〜3文)",',
      '  "vocabulary": [',
      '    { "fr": "mot ou phrase en français", "ja": "日本語の意味", "phonetic": "prononciation approximative ou API/katakana utile", "example": "courte phrase d\'exemple en français" }',
      '  ],',
      '  "focusPoints": [',
      '    { "topic": "Titre court du point (ex: Son u [y] vs ou [u])", "category": "pronunciation", "tipJa": "日本語での具体的なアドバイス", "tipFr": "Conseil court en français" }',
      '  ],',
      '  "nextSuggestionFr": "Idée concrète et motivante pour la prochaine séance (en français)",',
      '  "nextSuggestionJa": "次回レッスンへの提案（日本語）",',
      '  "compactProfile": "Profil mémoire cumulatif mis à jour (maximum 180 mots, mélange clair FR/JA résumant les acquis, le niveau réel observé, le vocabulaire clé et les axes prioritaires pour les futures séances)"',
      '}',
      'Règles :',
      '- "category" dans focusPoints doit être strictement "pronunciation" ou "grammar".',
      '- Extrais uniquement le vocabulaire et les points réellement pertinents issus de la séance (0 à 12 mots, 0 à 5 points).',
      '',
      'TRANSCRIPTION DE LA SÉANCE :',
      formattedTranscript
    ].join('\n');

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3
        }
      })
    });

    if (!response.ok) {
      let errMessage = `Erreur API (${response.status})`;
      try {
        const errBody = await response.json();
        if (errBody?.error?.message) errMessage = errBody.error.message;
      } catch (_) {
        // ignore parse failure
      }
      throw new Error(errMessage);
    }

    const data = await response.json();
    if (global.JarvisUsage) {
      global.JarvisUsage.recordRestUsage({
        category: 'memory',
        model,
        usageMetadata: data?.usageMetadata
      });
    }
    const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!rawText) {
      throw new Error('Réponse vide du modèle lors de la génération du bilan.');
    }

    const parsed = JSON.parse(stripJsonFences(rawText));

    const vocabulary = Array.isArray(parsed.vocabulary)
      ? parsed.vocabulary
          .filter((v) => v && typeof v.fr === 'string' && v.fr.trim())
          .map((v) => ({
            fr: v.fr.trim(),
            ja: typeof v.ja === 'string' ? v.ja.trim() : '',
            phonetic: typeof v.phonetic === 'string' ? v.phonetic.trim() : '',
            example: typeof v.example === 'string' ? v.example.trim() : ''
          }))
      : [];

    const focusPoints = Array.isArray(parsed.focusPoints)
      ? parsed.focusPoints
          .filter((f) => f && typeof f.topic === 'string' && f.topic.trim())
          .map((f) => ({
            topic: f.topic.trim(),
            category: f.category === 'grammar' ? 'grammar' : 'pronunciation',
            tipJa: typeof f.tipJa === 'string' ? f.tipJa.trim() : '',
            tipFr: typeof f.tipFr === 'string' ? f.tipFr.trim() : ''
          }))
      : [];

    return {
      summaryFr: typeof parsed.summaryFr === 'string' ? parsed.summaryFr.trim() : '',
      summaryJa: typeof parsed.summaryJa === 'string' ? parsed.summaryJa.trim() : '',
      vocabulary,
      focusPoints,
      nextSuggestionFr: typeof parsed.nextSuggestionFr === 'string' ? parsed.nextSuggestionFr.trim() : '',
      nextSuggestionJa: typeof parsed.nextSuggestionJa === 'string' ? parsed.nextSuggestionJa.trim() : '',
      compactProfile: typeof parsed.compactProfile === 'string' ? parsed.compactProfile.trim() : ''
    };
  }

  function createId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function commitSessionSummary({ summaryData, durationSeconds, mode }) {
    const progress = loadProgress();
    const nowIso = new Date().toISOString();
    const safeDuration = Math.max(0, Math.floor(durationSeconds || 0));

    const session = {
      id: createId('sess'),
      date: nowIso,
      durationSeconds: safeDuration,
      mode: mode === 'live' ? 'live' : 'eco',
      summaryFr: summaryData.summaryFr || '',
      summaryJa: summaryData.summaryJa || '',
      vocabulary: summaryData.vocabulary || [],
      focusPoints: summaryData.focusPoints || [],
      nextSuggestionFr: summaryData.nextSuggestionFr || '',
      nextSuggestionJa: summaryData.nextSuggestionJa || ''
    };

    progress.totalSeconds += safeDuration;
    progress.sessions.unshift(session);

    // Deduplicate & merge vocabulary (newest/richest first)
    const vocabMap = new Map();
    for (const item of progress.vocabulary) {
      const key = normalizeTextKey(item.fr);
      if (key) vocabMap.set(key, item);
    }
    for (const item of session.vocabulary) {
      const key = normalizeTextKey(item.fr);
      if (!key) continue;
      const existing = vocabMap.get(key);
      vocabMap.set(key, {
        fr: item.fr,
        ja: item.ja || existing?.ja || '',
        phonetic: item.phonetic || existing?.phonetic || '',
        example: item.example || existing?.example || '',
        addedAt: existing?.addedAt || nowIso,
        lastSeenAt: nowIso
      });
    }
    progress.vocabulary = Array.from(vocabMap.values()).sort((a, b) =>
      String(b.lastSeenAt || b.addedAt || '').localeCompare(String(a.lastSeenAt || a.addedAt || ''))
    );

    // Deduplicate & merge focus points
    const focusMap = new Map();
    for (const fp of progress.focusPoints) {
      const key = normalizeTextKey(fp.topic);
      if (key) focusMap.set(key, fp);
    }
    for (const fp of session.focusPoints) {
      const key = normalizeTextKey(fp.topic);
      if (!key) continue;
      const existing = focusMap.get(key);
      focusMap.set(key, {
        id: existing?.id || createId('fp'),
        topic: fp.topic,
        category: fp.category === 'grammar' ? 'grammar' : 'pronunciation',
        tipJa: fp.tipJa || existing?.tipJa || '',
        tipFr: fp.tipFr || existing?.tipFr || '',
        mastered: false, // re-surface if flagged again in a new session
        updatedAt: nowIso
      });
    }
    progress.focusPoints = Array.from(focusMap.values());

    if (summaryData.compactProfile) {
      progress.compactProfile = summaryData.compactProfile;
    }

    const saved = saveProgress(progress);
    return { progress: saved, session };
  }

  function toggleFocusPointMastered(id) {
    const progress = loadProgress();
    progress.focusPoints = progress.focusPoints.map((fp) =>
      fp.id === id ? { ...fp, mastered: !fp.mastered } : fp
    );
    return saveProgress(progress);
  }

  function deleteFocusPoint(id) {
    const progress = loadProgress();
    progress.focusPoints = progress.focusPoints.filter((fp) => fp.id !== id);
    return saveProgress(progress);
  }

  function deleteVocabularyItem(fr) {
    const target = normalizeTextKey(fr);
    const progress = loadProgress();
    progress.vocabulary = progress.vocabulary.filter((v) => normalizeTextKey(v.fr) !== target);
    return saveProgress(progress);
  }

  function deleteSession(id) {
    const progress = loadProgress();
    const removed = progress.sessions.find((s) => s.id === id);
    progress.sessions = progress.sessions.filter((s) => s.id !== id);
    if (removed && typeof removed.durationSeconds === 'number') {
      progress.totalSeconds = Math.max(0, progress.totalSeconds - removed.durationSeconds);
    }
    return saveProgress(progress);
  }

  function exportProgressData() {
    const settings = loadSettings();
    const progress = loadProgress();
    // Explicitly exclude apiKey so exported JSON files are safe to share or back up
    return {
      app: 'jarvis-francais',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: {
        studentName: settings.studentName || '',
        level: settings.level || 'debutant',
        voice: settings.voice || 'Aoede',
        speechRate: settings.speechRate || 1,
        ecoTtsEngine: settings.ecoTtsEngine || 'gemini-3.8-flash-lite-tts',
        browserVoiceFr: settings.browserVoiceFr || '',
        browserVoiceJa: settings.browserVoiceJa || '',
        billingMode: settings.billingMode || 'paid',
        monthlyCreditUsd: typeof settings.monthlyCreditUsd === 'number' ? settings.monthlyCreditUsd : 10.00,
        usdToEur: typeof settings.usdToEur === 'number' ? settings.usdToEur : 0.92
      },
      progress,
      usage: global.JarvisUsage ? global.JarvisUsage.exportUsageData() : null
    };
  }

  function importProgressData(rawJsonText) {
    let parsed;
    try {
      parsed = JSON.parse(rawJsonText);
    } catch (_) {
      throw new Error('Fichier JSON invalide. / 無効なJSONファイルです。');
    }

    if (!parsed || typeof parsed !== 'object' || !parsed.progress || typeof parsed.progress !== 'object') {
      throw new Error('Structure de sauvegarde non reconnue. / バックアップ形式が正しくありません。');
    }

    const nextProgress = saveProgress(parsed.progress);
    const currentSettings = loadSettings();

    let nextSettings = currentSettings;
    if (parsed.profile && typeof parsed.profile === 'object') {
      nextSettings = saveSettings({
        studentName: typeof parsed.profile.studentName === 'string'
          ? parsed.profile.studentName
          : currentSettings.studentName,
        level: LEVEL_LABELS[parsed.profile.level] ? parsed.profile.level : currentSettings.level,
        voice: VOICES.some((v) => v.id === parsed.profile.voice) ? parsed.profile.voice : currentSettings.voice,
        speechRate: typeof parsed.profile.speechRate === 'number'
          ? normalizeSpeechRate(parsed.profile.speechRate)
          : currentSettings.speechRate,
        ecoTtsEngine: ['browser', 'gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'].includes(parsed.profile.ecoTtsEngine)
          ? parsed.profile.ecoTtsEngine
          : currentSettings.ecoTtsEngine,
        browserVoiceFr: typeof parsed.profile.browserVoiceFr === 'string'
          ? parsed.profile.browserVoiceFr
          : currentSettings.browserVoiceFr,
        browserVoiceJa: typeof parsed.profile.browserVoiceJa === 'string'
          ? parsed.profile.browserVoiceJa
          : currentSettings.browserVoiceJa,
        billingMode: parsed.profile.billingMode === 'free' || parsed.profile.billingMode === 'paid'
          ? parsed.profile.billingMode
          : currentSettings.billingMode,
        monthlyCreditUsd: typeof parsed.profile.monthlyCreditUsd === 'number' && parsed.profile.monthlyCreditUsd >= 0
          ? parsed.profile.monthlyCreditUsd
          : currentSettings.monthlyCreditUsd,
        usdToEur: typeof parsed.profile.usdToEur === 'number' && parsed.profile.usdToEur > 0
          ? parsed.profile.usdToEur
          : currentSettings.usdToEur,
        // Always keep existing local apiKey intact
        apiKey: currentSettings.apiKey
      });
    }

    if (parsed.usage && typeof parsed.usage === 'object' && global.JarvisUsage) {
      global.JarvisUsage.importUsageData(parsed.usage);
    }

    return { settings: nextSettings, progress: nextProgress };
  }

  global.JarvisMemory = {
    VOICES,
    LEVEL_LABELS,
    getDefaultSettings,
    getDefaultProgress,
    loadSettings,
    saveSettings,
    loadProgress,
    saveProgress,
    buildSystemPrompt,
    generateSessionSummary,
    commitSessionSummary,
    toggleFocusPointMastered,
    deleteFocusPoint,
    deleteVocabularyItem,
    deleteSession,
    exportProgressData,
    importProgressData
  };
})(window);
