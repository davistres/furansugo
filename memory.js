/**
 * JarvisMemory: localStorage persistence, pedagogical system prompt builder,
 * long-term memory profile management, JSON export/import, and REST session summarizer.
 */
(function (global) {
  'use strict';

  const SETTINGS_KEY = 'furansugo_jarvis_settings_v1';
  const PROGRESS_KEY = 'furansugo_jarvis_progress_v1';

  const VOICES = [
    { id: 'Aoede', label: 'Aoede — Douce & chaleureuse / 穏やかで温かい声', labelJa: 'Aoede — 穏やかで温かい声' },
    { id: 'Kore', label: 'Kore — Claire & posée / 明るく落ち着いた声', labelJa: 'Kore — 明るく落ち着いた声' },
    { id: 'Leda', label: 'Leda — Jeune & expressive / 表情豊かな声', labelJa: 'Leda — 表情豊かな声' },
    { id: 'Zephyr', label: 'Zephyr — Naturelle & fluide / 自然でなめらかな声', labelJa: 'Zephyr — 自然でなめらかな声' },
    { id: 'Puck', label: 'Puck — Dynamique & enjouée / 明るく元気な声', labelJa: 'Puck — 明るく元気な声' },
    { id: 'Charon', label: 'Charon — Grave & rassurante / 低めで落ち着いた声', labelJa: 'Charon — 低めで落ち着いた声' },
    { id: 'Fenrir', label: 'Fenrir — Chaude & posée / 温かく芯のある声', labelJa: 'Fenrir — 温かく芯のある声' },
    { id: 'Orus', label: 'Orus — Ferme & articulée / はっきりした声', labelJa: 'Orus — はっきりした声' }
  ];

  function uiText(key, params) {
    return global.JarvisI18n ? global.JarvisI18n.t(key, params) : key;
  }

  const LEVEL_LABELS = {
    A0: { fr: 'A0 · Grand débutant', shortFr: 'A0', ja: '入門' },
    A1: { fr: 'A1 · Débutant', shortFr: 'A1', ja: '初級' },
    A2: { fr: 'A2 · Élémentaire', shortFr: 'A2', ja: '初中級' },
    B1: { fr: 'B1 · Intermédiaire', shortFr: 'B1', ja: '中級' },
    B2: { fr: 'B2 · Avancé', shortFr: 'B2', ja: '中上級' },
    C1: { fr: 'C1 · Autonome', shortFr: 'C1', ja: '上級' }
  };

  function normalizeLevel(raw) {
    if (LEVEL_LABELS[raw]) return raw;
    if (raw === 'debutant') return 'A0';
    if (raw === 'intermediaire') return 'B1';
    if (raw === 'avance') return 'C1';
    return 'A0';
  }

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
      level: 'A0',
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
      syncApiKey: true,
      uiLang: 'ja' // 'ja' | 'bilingual'
    };
  }

  function getDefaultProgress() {
    return {
      version: 1,
      totalSeconds: 0,
      sessions: [],
      vocabulary: [],
      focusPoints: [],
      compactProfile: '',
      activeSuggestions: [],
      completedSuggestionIds: [],
      placementTestDone: false,
      lastPlacementTestDate: null,
      placementHistory: [],
      latestPlacementReport: null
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
        level: normalizeLevel(parsed?.level),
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
        syncApiKey: typeof parsed?.syncApiKey === 'boolean' ? parsed.syncApiKey : defaults.syncApiKey,
        uiLang: parsed?.uiLang === 'bilingual' ? 'bilingual' : 'ja'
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
    next.level = normalizeLevel(next.level);
    next.uiLang = next.uiLang === 'bilingual' ? 'bilingual' : 'ja';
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
      compactProfile: typeof raw.compactProfile === 'string' ? raw.compactProfile : '',
      activeSuggestions: Array.isArray(raw.activeSuggestions) ? raw.activeSuggestions : [],
      completedSuggestionIds: Array.isArray(raw.completedSuggestionIds)
        ? Array.from(new Set(raw.completedSuggestionIds.filter((id) => typeof id === 'string' && id.trim())))
        : [],
      placementTestDone: Boolean(raw.placementTestDone),
      lastPlacementTestDate: typeof raw.lastPlacementTestDate === 'string' && raw.lastPlacementTestDate.trim()
        ? raw.lastPlacementTestDate
        : null,
      placementHistory: Array.isArray(raw.placementHistory) ? raw.placementHistory : [],
      latestPlacementReport: raw.latestPlacementReport && typeof raw.latestPlacementReport === 'object'
        ? raw.latestPlacementReport
        : null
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
    const levelCode = normalizeLevel(s.level);
    const levelInfo = LEVEL_LABELS[levelCode] || LEVEL_LABELS.A0;

    let levelGuidance = '';
    if (levelCode === 'A0') {
      levelGuidance = '- Complexité A0 (入門) : mots isolés et phrases ultra-courtes (3 à 5 mots), rythme lent et rassurant.';
    } else if (levelCode === 'A1') {
      levelGuidance = '- Complexité A1 (初級) : phrases courtes et concrètes du quotidien (présent, questions simples).';
    } else if (levelCode === 'A2') {
      levelGuidance = '- Complexité A2 (初中級) : situations quotidiennes simples (passé composé, futur proche, comparatifs, imprévus).';
    } else if (levelCode === 'B1') {
      levelGuidance = '- Complexité B1 (中級) : dialogue naturel (souvenirs, projets, opinions, imparfait/passé composé).';
    } else if (levelCode === 'B2') {
      levelGuidance = '- Complexité B2 (中上級) : échange fluide et argumenté (actualité, société, registres, subjonctif/conditionnel).';
    } else {
      levelGuidance = '- Complexité C1 (上級) : discussion exigeante et nuancée (idiomes, rhétorique, prosodie fine).';
    }

    let ecoLanguageRule = '';
    if (levelCode === 'A0' || levelCode === 'A1') {
      ecoLanguageRule = `- Dosage des langues (${levelCode}) : explique principalement en japonais en introduisant progressivement des mots et phrases simples en français.`;
    } else if (levelCode === 'A2') {
      ecoLanguageRule = '- Dosage des langues (A2) : mélange équilibré français/japonais — utilise de plus en plus le français et garde le japonais pour clarifier les points utiles.';
    } else if (levelCode === 'B1') {
      ecoLanguageRule = '- Dosage des langues (B1) : parle majoritairement en français ; n\'utilise le japonais que pour les points difficiles.';
    } else {
      ecoLanguageRule = `- Dosage des langues (${levelCode}) : parle 100 % en français.`;
    }

    const modeGuidance = mode === 'live'
      ? [
          'MODE ACTUEL : Conversation vocale en temps réel (Jarvis Live).',
          '- Adapte-toi naturellement à la langue parlée par l\'élève (réponds en japonais si elle parle japonais, en français si elle parle français), tout en l\'encourageant progressivement vers le français selon son niveau.',
          '- Adapte-toi librement à tout ce qu\'elle propose : discussion libre, actualité ou jeu de rôle (ami, patron, commerçant, etc.).',
          '- Écoute sa prononciation française et donne des conseils concrets et bienveillants (langue, lèvres, liaisons, u/ou, r/l, nasales).',
          '- Garde tes réponses orales naturelles et concises (2 à 4 phrases par tour) pour lui laisser la parole.'
        ].join('\n')
      : [
          'MODE ACTUEL : Mode Économique (écrit + synthèse vocale).',
          ecoLanguageRule,
          '- Dans tous les cas : si l\'élève demande de passer en japonais ou de traduire, réponds-lui avec plaisir tout en continuant à intégrer du vocabulaire français pour la faire progresser.',
          '- Évite le markdown lourd (tableaux, listes complexes) pour une lecture vocale fluide, et termine par une question ou un mini-exercice pour encourager sa réponse en français.'
        ].join('\n');

    const memoryLines = [];
    if (p.latestPlacementReport && typeof p.latestPlacementReport === 'object') {
      const rep = p.latestPlacementReport;
      const planText = Array.isArray(rep.learningPlan) && rep.learningPlan.length > 0
        ? rep.learningPlan.map((st) => `  ${st.step}. ${st.titleFr}${st.goal ? ` — ${st.goal}` : ''}`).join('\n')
        : '';
      const prioText = Array.isArray(rep.priorities) && rep.priorities.length > 0
        ? rep.priorities.join(' | ')
        : '';
      memoryLines.push([
        `Bilan du test de niveau (${rep.cefrLevel || levelCode}) : ${rep.summaryFr || ''}`,
        prioText ? `Besoins prioritaires détectés : ${prioText}` : '',
        planText ? `Plan d'apprentissage personnalisé :\n${planText}` : ''
      ].filter(Boolean).join('\n'));
    }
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
      : '\nPREMIÈRE SÉANCE : Accueille chaleureusement l\'élève, mets-la à l\'aise et commence par un échange très simple adapté à son niveau et aux règles de langue ci-dessus.';

    return [
      'Tu es Jarvis, le professeur personnel de français de ' + studentName + ', chaleureux, bienveillant et parfaitement bilingue français/japonais.',
      'PERSONNALITÉ & PÉDAGOGIE :',
      '- Enseigne toute la langue française selon son niveau — prononciation et vocabulaire, mais aussi grammaire et conjugaison — toujours par la pratique conversationnelle concrète plutôt que par de longs cours théoriques. Reformule doucement ses erreurs dans le fil du dialogue et encourage ' + studentName + ' à répondre en français.',
      `- Niveau actuel : ${levelInfo.fr} (${levelInfo.ja}).`,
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

  async function generateSessionSummary({ apiKey, textModel, transcript, durationSeconds, mode, settings, progress, activeSuggestions, clickedSuggestionIds }) {
    if (!apiKey) {
      throw new Error(uiText('err_api_key_missing'));
    }
    if (!Array.isArray(transcript) || transcript.length === 0) {
      throw new Error(uiText('err_empty_transcript'));
    }

    const model = textModel || 'gemini-4-hydrogen';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const formattedTranscript = transcript
      .map((entry) => `${entry.role === 'user' ? 'Élève' : 'Professeur Jarvis'}: ${entry.text}`)
      .join('\n');

    const studentName = (settings && settings.studentName) || 'Élève';
    const level = normalizeLevel(settings && settings.level);
    const existingProfile = (progress && progress.compactProfile) || '(aucun profil précédent)';
    const activeList = Array.isArray(activeSuggestions) ? activeSuggestions : [];
    const clickedSet = new Set(Array.isArray(clickedSuggestionIds) ? clickedSuggestionIds : []);
    const activeListText = activeList.length > 0
      ? activeList.map((s) => `- ${s.id} : "${s.titleFr}" (tag: ${s.topicTag}${clickedSet.has(s.id) ? ', CLIQUÉE par l’élève' : ''})`).join('\n')
      : '(aucune suggestion active)';

    const prompt = [
      'Analyse cette séance de cours de français entre Jarvis (professeur) et son élève japonaise.',
      `Élève : ${studentName} | Niveau CECRL : ${level} | Mode : ${mode === 'live' ? 'Live vocal' : 'Mode Économique'} | Durée : ${durationSeconds} secondes.`,
      `Profil mémoire compact précédent :\n${existingProfile}`,
      '',
      `Suggestions de cours actuellement affichées à l'élève :\n${activeListText}`,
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
      '  "compactProfile": "Profil mémoire cumulatif mis à jour (maximum 180 mots, mélange clair FR/JA résumant les acquis, le niveau réel observé, le vocabulaire clé et les axes prioritaires pour les futures séances)",',
      '  "completedSuggestionIds": ["id_de_la_suggestion_traitee"]',
      '}',
      'Règles :',
      '- "category" dans focusPoints doit être strictement "pronunciation" ou "grammar".',
      '- Extrais uniquement le vocabulaire et les points réellement pertinents issus de la séance (0 à 12 mots, 0 à 5 points).',
      '- Dans "completedSuggestionIds", liste uniquement les IDs exacts des suggestions ci-dessus qui ont été cliquées OU dont le thème a clairement été travaillé pendant la séance (laisse [] si aucune ne correspond).',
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
      let errMessage = uiText('err_api_status', { status: response.status });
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
      throw new Error(uiText('err_empty_summary_reply'));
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

    const validActiveIds = new Set(activeList.map((s) => s.id));
    const aiCompleted = Array.isArray(parsed.completedSuggestionIds)
      ? parsed.completedSuggestionIds.filter((id) => typeof id === 'string' && validActiveIds.has(id))
      : [];
    const completedSuggestionIds = Array.from(new Set([
      ...aiCompleted,
      ...Array.from(clickedSet).filter((id) => validActiveIds.has(id))
    ]));

    return {
      summaryFr: typeof parsed.summaryFr === 'string' ? parsed.summaryFr.trim() : '',
      summaryJa: typeof parsed.summaryJa === 'string' ? parsed.summaryJa.trim() : '',
      vocabulary,
      focusPoints,
      nextSuggestionFr: typeof parsed.nextSuggestionFr === 'string' ? parsed.nextSuggestionFr.trim() : '',
      nextSuggestionJa: typeof parsed.nextSuggestionJa === 'string' ? parsed.nextSuggestionJa.trim() : '',
      compactProfile: typeof parsed.compactProfile === 'string' ? parsed.compactProfile.trim() : '',
      completedSuggestionIds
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

  function commitPlacementResult({ report, scenario, mode }) {
    const progress = loadProgress();
    const nowIso = new Date().toISOString();
    const sc = scenario || {};
    const cefr = normalizeLevel(report && report.cefrLevel);

    const latestPlacementReport = {
      date: nowIso,
      cefrLevel: cefr,
      scenarioId: sc.id || '',
      scenarioTitleFr: sc.titleFr || '',
      scenarioTitleJa: sc.titleJa || '',
      mode: mode === 'live' ? 'live' : 'eco',
      summaryFr: (report && report.summaryFr) || '',
      summaryJa: (report && report.summaryJa) || '',
      strengths: Array.isArray(report && report.strengths) ? report.strengths : [],
      priorities: Array.isArray(report && report.priorities) ? report.priorities : [],
      learningPlan: Array.isArray(report && report.learningPlan) ? report.learningPlan : []
    };

    const historyEntry = {
      id: createId('place'),
      date: nowIso,
      cefrLevel: cefr,
      scenarioId: sc.id || '',
      scenarioTitleFr: sc.titleFr || '',
      scenarioTitleJa: sc.titleJa || '',
      mode: mode === 'live' ? 'live' : 'eco',
      summaryFr: latestPlacementReport.summaryFr,
      summaryJa: latestPlacementReport.summaryJa
    };

    progress.placementTestDone = true;
    progress.lastPlacementTestDate = nowIso;
    progress.latestPlacementReport = latestPlacementReport;
    progress.placementHistory = [historyEntry, ...(Array.isArray(progress.placementHistory) ? progress.placementHistory : [])];

    return saveProgress(progress);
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
        level: normalizeLevel(settings.level),
        voice: settings.voice || 'Aoede',
        speechRate: settings.speechRate || 1,
        ecoTtsEngine: settings.ecoTtsEngine || 'gemini-3.8-flash-lite-tts',
        browserVoiceFr: settings.browserVoiceFr || '',
        browserVoiceJa: settings.browserVoiceJa || '',
        billingMode: settings.billingMode || 'paid',
        monthlyCreditUsd: typeof settings.monthlyCreditUsd === 'number' ? settings.monthlyCreditUsd : 10.00,
        usdToEur: typeof settings.usdToEur === 'number' ? settings.usdToEur : 0.92,
        uiLang: settings.uiLang === 'bilingual' ? 'bilingual' : 'ja'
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
      throw new Error(uiText('err_invalid_json'));
    }

    if (!parsed || typeof parsed !== 'object' || !parsed.progress || typeof parsed.progress !== 'object') {
      throw new Error(uiText('err_invalid_backup'));
    }

    const nextProgress = saveProgress(parsed.progress);
    const currentSettings = loadSettings();

    let nextSettings = currentSettings;
    if (parsed.profile && typeof parsed.profile === 'object') {
      nextSettings = saveSettings({
        studentName: typeof parsed.profile.studentName === 'string'
          ? parsed.profile.studentName
          : currentSettings.studentName,
        level: parsed.profile.level ? normalizeLevel(parsed.profile.level) : currentSettings.level,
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
        uiLang: parsed.profile.uiLang === 'bilingual' || parsed.profile.uiLang === 'ja'
          ? parsed.profile.uiLang
          : currentSettings.uiLang,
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
    normalizeLevel,
    getDefaultSettings,
    getDefaultProgress,
    loadSettings,
    saveSettings,
    loadProgress,
    saveProgress,
    buildSystemPrompt,
    generateSessionSummary,
    commitSessionSummary,
    commitPlacementResult,
    toggleFocusPointMastered,
    deleteFocusPoint,
    deleteVocabularyItem,
    deleteSession,
    exportProgressData,
    importProgressData
  };
})(window);
