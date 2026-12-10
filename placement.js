/**
 * JarvisPlacement: 5 progressive placement test scenarios (A0..C1),
 * 30-day retake cooldown logic, adaptive bilingual diagnostic System Prompt,
 * and structured JSON evaluation via gemini-4-hydrogen.
 */
(function (global) {
  'use strict';

  const COOLDOWN_DAYS = 30;
  const SCENARIOS_CACHE_KEY = 'furansugo_jarvis_placement_scenarios_v1';

  function uiText(key, params) {
    return global.JarvisI18n ? global.JarvisI18n.t(key, params) : key;
  }

  const BASE_SCENARIOS = [
    {
      id: 'placement_scenario_1',
      number: 1,
      titleFr: 'Vie quotidienne, salutations & café/boulangerie',
      titleJa: '日常のあいさつ・カフェとパン屋',
      themeFr: 'Salutations, politesse de base, commander un café ou une pâtisserie, puis habitudes du matin et opinion sur la culture des cafés.',
      themeJa: 'あいさつ、カフェでの注文から、朝の習慣・カフェ文化の話題まで段階的に診断します。',
      stageA0: 'Faire répéter « Bonjour », « Merci », « Un café, s’il vous plaît » et le son « u / ou » (tu / tout).',
      stageA1A2: 'Demander son prénom, d’où elle vient, puis mini jeu de rôle : commander un croissant et demander le prix ou signaler un petit oubli.',
      stageB1B2C1: 'Comparer les cafés français et les kissaten japonais (ambiance, service, télétravail au café) en demandant une opinion nuancée.'
    },
    {
      id: 'placement_scenario_2',
      number: 2,
      titleFr: 'Présentation, voyage & transports en France',
      titleJa: '自己紹介・フランス旅行と交通機関',
      themeFr: 'Se présenter, demander son chemin ou un billet, raconter un voyage passé et discuter du tourisme durable.',
      themeJa: '自己紹介から切符の購入、旅行の思い出、観光のマナーまで段階的に診断します。',
      stageA0: 'Faire répéter « Je m’appelle… », « Paris », « Le train » et vérifier si elle comprend « oui / non / merci ».',
      stageA1A2: 'Demander si elle aime voyager, puis jeu de rôle court : demander où est la gare ou acheter un billet pour Lyon.',
      stageB1B2C1: 'Raconter un souvenir de voyage marquant (imparfait/passé composé) et donner son avis sur le surtourisme au Japon et en France.'
    },
    {
      id: 'placement_scenario_3',
      number: 3,
      titleFr: 'Routine, loisirs & travail/études',
      titleJa: '毎日の習慣・趣味・仕事や勉強',
      themeFr: 'Mots du quotidien et chiffres, hobbies et emploi du temps, puis équilibre vie pro/perso et télétravail.',
      themeJa: '数字・基本単語から、趣味や一日の過ごし方、ワークライフバランスまで段階的に診断します。',
      stageA0: 'Faire compter de 1 à 5 ou dire « J’aime le cinéma / la musique » avec un mot simple et bienveillant.',
      stageA1A2: 'Poser 2 questions simples sur sa journée type ou ses loisirs du week-end (présent / passé composé simple).',
      stageB1B2C1: 'Discuter de l’évolution du travail (télétravail, semaine de 4 jours, rythme au Japon vs en France) avec argumentation.'
    },
    {
      id: 'placement_scenario_4',
      number: 4,
      titleFr: 'Courses, restaurant & imprévus du quotidien',
      titleJa: '買い物・レストラン・日常のハプニング',
      themeFr: 'Aliments simples, commander un plat ou demander une taille, gérer une erreur d’addition et parler d’alimentation.',
      themeJa: '食材の単語から、注文・お会計、トラブル対応、食習慣の議論まで段階的に診断します。',
      stageA0: 'Faire répéter « De l’eau », « Du pain », « C’est bon ! » en guidant la prononciation des voyelles.',
      stageA1A2: 'Jeu de rôle : choisir un plat au restaurant ou demander un vêtement en magasin et gérer une petite erreur poliment.',
      stageB1B2C1: 'Expliquer comment on gère un malentendu professionnel ou commercial avec tact, puis discuter de gastronomie et consommation locale.'
    },
    {
      id: 'placement_scenario_5',
      number: 5,
      titleFr: 'Amis, culture franco-japonaise & opinion sur l’actualité',
      titleJa: '友人との会話・日仏文化・時事への意見',
      themeFr: 'Parler d’un ami en mots simples, inviter quelqu’un, comparer des habitudes culturelles et débattre d’un sujet actuel.',
      themeJa: '簡単な紹介から、お誘いの会話、日仏の文化比較、社会ニュースの議論まで段階的に診断します。',
      stageA0: 'Faire répéter « Mon ami(e) », « Super ! », « À bientôt » et un son nasal simple (« bon », « bien »).',
      stageA1A2: 'Proposer une sortie simple à un(e) ami(e) (jour, heure, lieu) et accepter ou refuser poliment.',
      stageB1B2C1: 'Comparer les relations sociales ou l’usage du numérique/IA entre la France et le Japon avec nuances et exemples concrets.'
    }
  ];

  function getBaseScenarios() {
    return BASE_SCENARIOS.map((s) => ({ ...s }));
  }

  function normalizeScenario(raw, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const titleFr = typeof raw.titleFr === 'string' ? raw.titleFr.trim() : '';
    if (!titleFr) return null;
    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `placement_scenario_${idx + 1}`,
      number: Number.isFinite(Number(raw.number)) ? Number(raw.number) : idx + 1,
      titleFr,
      titleJa: typeof raw.titleJa === 'string' ? raw.titleJa.trim() : '',
      themeFr: typeof raw.themeFr === 'string' ? raw.themeFr.trim() : '',
      themeJa: typeof raw.themeJa === 'string' ? raw.themeJa.trim() : '',
      stageA0: typeof raw.stageA0 === 'string' ? raw.stageA0.trim() : '',
      stageA1A2: typeof raw.stageA1A2 === 'string' ? raw.stageA1A2.trim() : '',
      stageB1B2C1: typeof raw.stageB1B2C1 === 'string' ? raw.stageB1B2C1.trim() : ''
    };
  }

  function getLocalScenarios() {
    try {
      const raw = global.localStorage.getItem(SCENARIOS_CACHE_KEY);
      if (!raw) return getBaseScenarios();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return getBaseScenarios();
      const normalized = parsed.map(normalizeScenario).filter(Boolean);
      return normalized.length > 0 ? normalized : getBaseScenarios();
    } catch (_) {
      return getBaseScenarios();
    }
  }

  function saveLocalScenarios(list) {
    const clean = Array.isArray(list) ? list.map(normalizeScenario).filter(Boolean) : [];
    const finalList = clean.length > 0 ? clean : getBaseScenarios();
    try {
      global.localStorage.setItem(SCENARIOS_CACHE_KEY, JSON.stringify(finalList));
    } catch (_) {}
    return finalList;
  }

  function pickScenario(scenarios, placementHistory) {
    const pool = Array.isArray(scenarios) && scenarios.length > 0 ? scenarios : getBaseScenarios();
    const lastId = Array.isArray(placementHistory) && placementHistory[0]
      ? placementHistory[0].scenarioId
      : null;

    const candidates = lastId && pool.length > 1
      ? pool.filter((s) => s.id !== lastId)
      : pool;

    const idx = Math.floor(Math.random() * candidates.length);
    return candidates[idx] || pool[0];
  }

  function getEligibility(progress) {
    const done = Boolean(progress && progress.placementTestDone);
    if (!done) {
      return {
        status: 'never_taken',
        canTake: true,
        showBanner: true,
        daysRemaining: 0
      };
    }

    const lastDateStr = progress && progress.lastPlacementTestDate;
    const lastMs = lastDateStr ? Date.parse(lastDateStr) : NaN;
    if (!Number.isFinite(lastMs)) {
      return {
        status: 'due_retake',
        canTake: true,
        showBanner: true,
        daysRemaining: 0
      };
    }

    const elapsedDays = (Date.now() - lastMs) / (1000 * 60 * 60 * 24);
    if (elapsedDays >= COOLDOWN_DAYS) {
      return {
        status: 'due_retake',
        canTake: true,
        showBanner: true,
        daysRemaining: 0
      };
    }

    const daysRemaining = Math.max(1, Math.ceil(COOLDOWN_DAYS - elapsedDays));
    return {
      status: 'cooldown',
      canTake: false,
      showBanner: false,
      daysRemaining
    };
  }

  function buildPlacementSystemPrompt(settings, scenario, mode) {
    const s = settings || {};
    const sc = scenario || BASE_SCENARIOS[0];
    const studentName = (s.studentName || '').trim() || 'élève (生徒さん)';

    const modeNote = mode === 'live'
      ? 'MODE : Test vocal en temps réel (Jarvis Live). Écoute attentivement la prononciation, garde tes tours courts (2 à 4 phrases maximum) et laisse l’élève parler.'
      : 'MODE : Test en Mode Économique (texte + lecture vocale). Évite le markdown lourd pour que la lecture vocale reste fluide.';

    return [
      `Tu es Jarvis, professeur personnel de français très chaleureux et rassurant pour ${studentName} (apprenante japonaise).`,
      'MISSION ACTUELLE : Tu mènes un TEST DE NIVEAU INITIAL adaptatif et bienveillant (CECRL : A0, A1, A2, B1, B2 ou C1).',
      modeNote,
      '',
      `SCÉNARIO TIRÉ AU SORT : Scénario ${sc.number} — ${sc.titleFr} (${sc.titleJa})`,
      `Thème général : ${sc.themeFr}`,
      '',
      'RÈGLES STRICTES DE DÉROULEMENT (5 à 6 échanges au total) :',
      '1. ACCUEIL : Commence immédiatement par accueillir chaleureusement l’élève EN JAPONAIS. Explique-lui que ce n’est pas un examen stressant, juste 5-6 petits échanges progressifs pour créer son programme sur mesure, puis pose une toute première question très douce.',
      '2. PROGRESSION ADAPTATIVE STRICTE :',
      `   - Palier A0 (si l’élève ne sait pas du tout parler français ou bloque complètement) : arrête immédiatement de monter en difficulté ! Rassure-la chaleureusement en japonais et fais-lui simplement répéter 2 ou 3 sons/mots très faciles (${sc.stageA0}) sans jamais la mettre mal à l’aise.`,
      `   - Palier A1 / A2 (si elle se débrouille avec des mots ou phrases simples) : teste des phrases quotidiennes courtes puis une petite mise en situation concrète (${sc.stageA1A2}).`,
      `   - Palier B1 / B2 / C1 (si elle répond avec aisance) : amène-la vers un récit ou une opinion nuancée (${sc.stageB1B2C1}).`,
      '3. OBSERVATION : Adapte ta langue (japonais rassurant + français calibré) à chaque réponse et note mentalement son aisance, son vocabulaire, sa grammaire et sa prononciation.',
      '4. CONCLUSION (après 5 à 6 échanges) : Félicite chaleureusement l’élève en japonais pour sa participation et invite-la explicitement à cliquer sur le bouton « ✅ Terminer le test et voir mon bilan / 診断結果を見る ».'
    ].join('\n');
  }

  function stripJsonFences(text) {
    let cleaned = String(text || '').trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    }
    return cleaned;
  }

  function normalizeCefr(raw) {
    const clean = String(raw || '').trim().toUpperCase();
    if (['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].includes(clean)) return clean;
    if (clean.includes('C2') || clean.includes('C1')) return 'C1';
    if (clean.includes('B2')) return 'B2';
    if (clean.includes('B1')) return 'B1';
    if (clean.includes('A2')) return 'A2';
    if (clean.includes('A1')) return 'A1';
    return 'A0';
  }

  async function analyzePlacementTest({ apiKey, textModel, transcript, scenario, settings }) {
    if (!apiKey) {
      throw new Error(uiText('err_api_key_missing'));
    }
    if (!Array.isArray(transcript) || transcript.length === 0) {
      throw new Error(uiText('err_placement_empty'));
    }

    const model = textModel || 'gemini-4-hydrogen';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const formattedTranscript = transcript
      .map((entry) => `${entry.role === 'user' ? 'Élève' : 'Professeur Jarvis'}: ${entry.text}`)
      .join('\n');

    const studentName = (settings && settings.studentName) || 'Élève';
    const scTitle = scenario ? `${scenario.titleFr} (${scenario.titleJa})` : 'Test adaptatif';

    const prompt = [
      'Tu es un évaluateur pédagogique expert en FLE (CECRL) pour apprenantes japonaises.',
      `Analyse ce test de niveau initial passé avec ${studentName} sur le scénario : ${scTitle}.`,
      '',
      'Critères CECRL :',
      '- A0 : grand débutant (ne parle pas encore français ou répète uniquement quelques mots guidés)',
      '- A1 : débutant (mots simples, présent basique, phrases très courtes)',
      '- A2 : élémentaire (situations du quotidien, passé composé simple, comparatifs)',
      '- B1 : intermédiaire (récit cohérent, opinions simples, quelques erreurs)',
      '- B2 : avancé (aisance, argumentation nuancée, subjonctif/conditionnel)',
      '- C1 : autonome (fluidité naturelle, vocabulaire riche, nuance et prosodie fine)',
      '',
      'Retourne UNIQUEMENT un objet JSON valide respectant exactement cette structure :',
      '{',
      '  "cefrLevel": "A0",',
      '  "summaryFr": "Bilan bienveillant et concret en français (2-3 phrases)",',
      '  "summaryJa": "温かく分かりやすい日本語での診断結果 (2〜3文)",',
      '  "strengths": ["Point fort 1 (FR / JA)", "Point fort 2"],',
      '  "priorities": ["Besoin prioritaire 1 (ex: alphabet, sons u/ou, salutations)", "Besoin prioritaire 2"],',
      '  "learningPlan": [',
      '    { "step": 1, "titleFr": "Étape 1 courte", "titleJa": "ステップ1", "goal": "Objectif concret en français/japonais" }',
      '  ]',
      '}',
      'Règles :',
      '- "cefrLevel" doit être strictement l’un de : "A0", "A1", "A2", "B1", "B2", "C1".',
      '- "learningPlan" doit contenir 3 à 4 étapes progressives et adaptées au niveau détecté.',
      '- Si l’élève n’a presque pas parlé français ou uniquement en japonais, classe en A0 avec beaucoup d’encouragements.',
      '',
      'TRANSCRIPTION DU TEST DE NIVEAU :',
      formattedTranscript
    ].join('\n');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.25
        }
      })
    });

    if (!res.ok) {
      let msg = uiText('err_api_status', { status: res.status });
      try {
        const errBody = await res.json();
        if (errBody?.error?.message) msg = errBody.error.message;
      } catch (_) {}
      throw new Error(msg);
    }

    const data = await res.json();
    if (global.JarvisUsage) {
      global.JarvisUsage.recordRestUsage({
        category: 'memory',
        model,
        usageMetadata: data?.usageMetadata
      });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!rawText) {
      throw new Error(uiText('err_placement_empty_reply'));
    }

    const parsed = JSON.parse(stripJsonFences(rawText));

    const strengths = Array.isArray(parsed.strengths)
      ? parsed.strengths.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()).slice(0, 5)
      : [];

    const priorities = Array.isArray(parsed.priorities)
      ? parsed.priorities.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()).slice(0, 5)
      : [];

    const learningPlan = Array.isArray(parsed.learningPlan)
      ? parsed.learningPlan
          .filter((st) => st && (typeof st.titleFr === 'string' || typeof st.titleJa === 'string'))
          .slice(0, 4)
          .map((st, idx) => ({
            step: Number.isFinite(Number(st.step)) ? Number(st.step) : idx + 1,
            titleFr: typeof st.titleFr === 'string' ? st.titleFr.trim() : `Étape ${idx + 1}`,
            titleJa: typeof st.titleJa === 'string' ? st.titleJa.trim() : '',
            goal: typeof st.goal === 'string' ? st.goal.trim() : ''
          }))
      : [];

    return {
      cefrLevel: normalizeCefr(parsed.cefrLevel),
      summaryFr: typeof parsed.summaryFr === 'string' ? parsed.summaryFr.trim() : '',
      summaryJa: typeof parsed.summaryJa === 'string' ? parsed.summaryJa.trim() : '',
      strengths,
      priorities,
      learningPlan
    };
  }

  global.JarvisPlacement = {
    COOLDOWN_DAYS,
    BASE_SCENARIOS,
    getBaseScenarios,
    getLocalScenarios,
    saveLocalScenarios,
    pickScenario,
    getEligibility,
    buildPlacementSystemPrompt,
    analyzePlacementTest
  };
})(window);
