/**
 * JarvisSuggestions: 30 base CECRL-graded lesson suggestions (A0..C1),
 * local catalog cache, zero-token replacement picker, and on-demand
 * Gemini catalog enrichment when a user exhausts the shared catalog.
 */
(function (global) {
  'use strict';

  const CATALOG_CACHE_KEY = 'furansugo_jarvis_catalog_v1';
  const CEFR_LEVELS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'];

  function uiText(key, params) {
    return global.JarvisI18n ? global.JarvisI18n.t(key, params) : key;
  }

  const BASE_CATALOG = {
    A0: [
      {
        id: 'A0_presentation_1',
        level: 'A0',
        emoji: '👋',
        titleFr: 'Dire bonjour & son prénom',
        titleJa: 'あいさつと名前を言う',
        topicTag: 'presentation',
        promptInstruction: 'Bonjour Jarvis ! Apprends-moi les salutations de base (bonjour, merci, au revoir) et à dire mon prénom très simplement en français, avec des explications en japonais.'
      },
      {
        id: 'A0_prononciation_1',
        level: 'A0',
        emoji: '👄',
        titleFr: 'Les sons « u » et « ou »',
        titleJa: '「u」と「ou」の発音入門',
        topicTag: 'prononciation',
        promptInstruction: 'Explique-moi en japonais comment bien prononcer la différence entre « u » et « ou » avec des mots très simples (tu / tout, salut / bonjour) et fais-moi répéter.'
      },
      {
        id: 'A0_cafe_1',
        level: 'A0',
        emoji: '☕',
        titleFr: 'Au café : mots essentiels',
        titleJa: 'カフェの基本単語（水・コーヒー）',
        topicTag: 'cafe',
        promptInstruction: 'Apprends-moi 4 ou 5 mots essentiels pour commander au café (« un café, s’il vous plaît », « un thé », « de l’eau », « merci ») avec la prononciation et un mini essai.'
      },
      {
        id: 'A0_quotidien_1',
        level: 'A0',
        emoji: '🔢',
        titleFr: 'Compter de 1 à 10 & l’heure',
        titleJa: '1〜10の数字と簡単な時間',
        topicTag: 'quotidien',
        promptInstruction: 'Fais-moi pratiquer les chiffres de 1 à 10 en français et leur prononciation claire, puis pose-moi 2 mini questions très faciles.'
      },
      {
        id: 'A0_politesse_1',
        level: 'A0',
        emoji: '🙏',
        titleFr: 'Phrases de survie polies',
        titleJa: 'よく使う丁寧なフレーズ',
        topicTag: 'avis',
        promptInstruction: 'Apprends-moi les phrases de politesse indispensables (excusez-moi, s’il vous plaît, pardon, je ne comprends pas) en japonais et en français.'
      },
      {
        id: 'A0_grammaire_1',
        level: 'A0',
        emoji: '🧩',
        titleFr: 'Être, avoir & un/une en dialogue',
        titleJa: 'être・avoirとun/uneの会話練習',
        topicTag: 'grammaire',
        promptInstruction: 'Fais-moi pratiquer « je suis », « j’ai » et « un / une » dans un mini-dialogue très simple niveau A0, sans long cours de grammaire, avec des repères en japonais.'
      },
      {
        id: 'A0_roleplay_1',
        level: 'A0',
        emoji: '🥖',
        titleFr: 'Jeu de rôle : à la boulangerie',
        titleJa: 'ロールプレイ：パン屋さんで',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jouons une petite scène niveau A0 à la boulangerie : tu es le boulanger et je demande poliment une baguette ou un croissant avec 2 ou 3 mots.'
      }
    ],

    A1: [
      {
        id: 'A1_presentation_1',
        level: 'A1',
        emoji: '🪪',
        titleFr: 'Se présenter (ville, travail, goûts)',
        titleJa: '自己紹介（出身・仕事・好きなこと）',
        topicTag: 'presentation',
        promptInstruction: 'Faisons un exercice niveau A1 pour me présenter en 3 ou 4 phrases simples : mon prénom, ma ville, mon métier et ce que j’aime.'
      },
      {
        id: 'A1_cafe_1',
        level: 'A1',
        emoji: '🥐',
        titleFr: 'Commander café et croissant',
        titleJa: 'カフェとパン屋で注文する',
        topicTag: 'cafe',
        promptInstruction: 'Faisons un jeu de rôle niveau A1 : je suis à Paris et je commande un café, un croissant et je demande l’addition poliment.'
      },
      {
        id: 'A1_prononciation_1',
        level: 'A1',
        emoji: '👃',
        titleFr: 'Les voyelles nasales (an, on, in)',
        titleJa: '鼻母音（an / on / in）のコツ',
        topicTag: 'prononciation',
        promptInstruction: 'Fais-moi travailler les voyelles nasales françaises (an, on, in) avec des mots faciles comme « croissant », « bonjour », « matin », et explique en japonais.'
      },
      {
        id: 'A1_quotidien_1',
        level: 'A1',
        emoji: '🌅',
        titleFr: 'Raconter sa journée au présent',
        titleJa: '一日の流れを現在形で話す',
        topicTag: 'quotidien',
        promptInstruction: 'Aide-moi à décrire ma routine du matin au présent (se lever, prendre le petit-déjeuner, travailler) avec des verbes simples.'
      },
      {
        id: 'A1_avis_1',
        level: 'A1',
        emoji: '❤️',
        titleFr: 'Dire ce qu’on aime ou n’aime pas',
        titleJa: '好き・嫌いを伝える表現',
        topicTag: 'avis',
        promptInstruction: 'Pratiquons les expressions « j’aime », « j’adore », « je n’aime pas » autour de la nourriture et des loisirs.'
      },
      {
        id: 'A1_grammaire_1',
        level: 'A1',
        emoji: '🧩',
        titleFr: 'Questions & négation (ne… pas)',
        titleJa: '疑問文と否定文（ne...pas）を会話で',
        topicTag: 'grammaire',
        promptInstruction: 'Pratiquons ensemble les questions simples (« est-ce que… ? ») et la négation (« je ne veux pas », « je n’ai pas ») à travers un échange vivant niveau A1.'
      },
      {
        id: 'A1_roleplay_1',
        level: 'A1',
        emoji: '🗺️',
        titleFr: 'Jeu de rôle : demander son chemin',
        titleJa: 'ロールプレイ：道を尋ねる',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jeu de rôle niveau A1 : je cherche la gare ou une station de métro à Paris et tu joues un passant français très aimable qui me guide.'
      }
    ],

    A2: [
      {
        id: 'A2_presentation_1',
        level: 'A2',
        emoji: '🏡',
        titleFr: 'Décrire sa famille & sa ville',
        titleJa: '家族や住んでいる街を詳しく紹介',
        topicTag: 'presentation',
        promptInstruction: 'Aide-moi à décrire ma famille et mon quartier niveau A2 en utilisant des adjectifs et des comparaisons simples (plus grand que, plus calme).'
      },
      {
        id: 'A2_cafe_1',
        level: 'A2',
        emoji: '🧾',
        titleFr: 'Gérer un imprévu au restaurant',
        titleJa: 'カフェ・レストランでのトラブル対応',
        topicTag: 'cafe',
        promptInstruction: 'Jeu de rôle niveau A2 : il y a une erreur dans ma commande au café (j’ai reçu un thé au lieu d’un café et il manque une cuillère). Aide-moi à le signaler poliment.'
      },
      {
        id: 'A2_prononciation_1',
        level: 'A2',
        emoji: '🔗',
        titleFr: 'Maîtriser les liaisons & le « r / l »',
        titleJa: 'リエゾンと「R / L」の発音区別',
        topicTag: 'prononciation',
        promptInstruction: 'Travaillons les liaisons courantes (les amis, vous avez) et la distinction entre « r » français et « l » dans de courtes phrases niveau A2.'
      },
      {
        id: 'A2_quotidien_1',
        level: 'A2',
        emoji: '📅',
        titleFr: 'Raconter son week-end (passé composé)',
        titleJa: '週末の出来事を複合過去で話す',
        topicTag: 'quotidien',
        promptInstruction: 'Pose-moi des questions sur ce que j’ai fait le week-end dernier pour pratiquer le passé composé avec « avoir » et « être ».'
      },
      {
        id: 'A2_avis_1',
        level: 'A2',
        emoji: '🎁',
        titleFr: 'Choisir un cadeau & justifier',
        titleJa: 'プレゼント選びと理由の説明',
        topicTag: 'avis',
        promptInstruction: 'Discutons niveau A2 du choix d’un cadeau pour un ami en utilisant « parce que », « je pense que » et « c’est plus utile ».'
      },
      {
        id: 'A2_grammaire_1',
        level: 'A2',
        emoji: '🧩',
        titleFr: 'Futur proche & pronoms (le/la/lui)',
        titleJa: '近接未来と代名詞（le/la/lui）の対話',
        topicTag: 'grammaire',
        promptInstruction: 'Fais-moi pratiquer le futur proche (« je vais… ») et les pronoms compléments (le, la, lui) dans un dialogue concret sur nos projets de la semaine.'
      },
      {
        id: 'A2_roleplay_1',
        level: 'A2',
        emoji: '🩺',
        titleFr: 'Jeu de rôle : à la pharmacie',
        titleJa: 'ロールプレイ：薬局で症状を伝える',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jeu de rôle niveau A2 : tu es pharmacien en France et je viens expliquer que j’ai mal à la gorge ou un rhume pour demander un conseil.'
      }
    ],

    B1: [
      {
        id: 'B1_presentation_1',
        level: 'B1',
        emoji: '🧭',
        titleFr: 'Parler de son parcours & projets',
        titleJa: 'これまでの経験と将来の夢を語る',
        topicTag: 'presentation',
        promptInstruction: 'Discutons niveau B1 de mon parcours d’apprentissage du français et de mes projets de voyage ou de vie future (futur simple et projets).'
      },
      {
        id: 'B1_cafe_1',
        level: 'B1',
        emoji: '🗼',
        titleFr: 'Cafés en France vs au Japon',
        titleJa: 'フランスと日本のカフェ文化を比較',
        topicTag: 'cafe',
        promptInstruction: 'Comparons ensemble la culture des cafés en France et au Japon (service, pourboire, ambiance) en utilisant « alors que », « tandis que » et « par contre ».'
      },
      {
        id: 'B1_prononciation_1',
        level: 'B1',
        emoji: '🎵',
        titleFr: 'Fluidité, rythme & « e » muet',
        titleJa: '自然なリズムと脱落する「e」の発音',
        topicTag: 'prononciation',
        promptInstruction: 'Fais-moi travailler le rythme naturel du français, l’enchaînement et les « e » caducs (je ne sais pas, samedi matin) avec des conseils précis.'
      },
      {
        id: 'B1_quotidien_1',
        level: 'B1',
        emoji: '🎞️',
        titleFr: 'Raconter un souvenir (imparfait / PC)',
        titleJa: '思い出話を半過去と複合過去で表現',
        topicTag: 'quotidien',
        promptInstruction: 'Guide-moi pour raconter un souvenir de voyage ou d’enfance en alternant correctement l’imparfait (le décor) et le passé composé (l’action).'
      },
      {
        id: 'B1_avis_1',
        level: 'B1',
        emoji: '💭',
        titleFr: 'Donner et nuancer son opinion',
        titleJa: '自分の意見を根拠とともに述べる',
        topicTag: 'avis',
        promptInstruction: 'Propose-moi un sujet du quotidien (télétravail ou vie en ville vs campagne) et aide-moi à nuancer mon avis avec « d’un côté », « cependant » et « à mon avis ».'
      },
      {
        id: 'B1_grammaire_1',
        level: 'B1',
        emoji: '🧩',
        titleFr: 'Conditionnel de politesse & souhaits',
        titleJa: '条件法で丁寧な依頼・願望を言う',
        topicTag: 'grammaire',
        promptInstruction: 'Fais-moi utiliser le conditionnel présent (« je voudrais », « pourriez-vous », « j’aimerais ») en contexte réel pour formuler des demandes polies ou des envies.'
      },
      {
        id: 'B1_roleplay_1',
        level: 'B1',
        emoji: '🚆',
        titleFr: 'Jeu de rôle : organiser un week-end',
        titleJa: 'ロールプレイ：友人と週末旅行を計画',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jeu de rôle niveau B1 : tu es mon ami français et nous organisons ensemble un week-end en train en négociant le programme, les horaires et le budget.'
      }
    ],

    B2: [
      {
        id: 'B2_presentation_1',
        level: 'B2',
        emoji: '💼',
        titleFr: 'Convaincre en entretien ou réunion',
        titleJa: '説得力のある自己紹介とプレゼン',
        topicTag: 'presentation',
        promptInstruction: 'Simulons un échange professionnel niveau B2 où je présente un projet ou mes points forts avec un vocabulaire précis et structuré.'
      },
      {
        id: 'B2_cafe_1',
        level: 'B2',
        emoji: '🍷',
        titleFr: 'Gastronomie & arts de la table',
        titleJa: 'ガストロノミーと食文化を深く語る',
        topicTag: 'cafe',
        promptInstruction: 'Échangeons niveau B2 sur la gastronomie française et japonaise, les goûts subtils, les textures et les traditions culinaires.'
      },
      {
        id: 'B2_prononciation_1',
        level: 'B2',
        emoji: '🎭',
        titleFr: 'Intonation expressive & registres',
        titleJa: '感情を込めた抑揚と口語・丁寧語の使い分け',
        topicTag: 'prononciation',
        promptInstruction: 'Travaillons l’intonation expressive (surprise, hésitation, ironie légère) et la différence entre français familier parlé et français soutenu.'
      },
      {
        id: 'B2_quotidien_1',
        level: 'B2',
        emoji: '📰',
        titleFr: 'Commenter un fait d’actualité',
        titleJa: '時事ニュースを要約し見解を述べる',
        topicTag: 'quotidien',
        promptInstruction: 'Présente-moi brièvement un sujet d’actualité culturelle ou technologique et fais-moi réagir en utilisant le subjonctif et le conditionnel.'
      },
      {
        id: 'B2_avis_1',
        level: 'B2',
        emoji: '⚖️',
        titleFr: 'Débat : IA, travail & société',
        titleJa: '社会テーマのディベート（仮定・接続法）',
        topicTag: 'avis',
        promptInstruction: 'Débattons niveau B2 de l’impact de l’intelligence artificielle sur nos habitudes. Joue l’avocat du diable pour me faire argumenter.'
      },
      {
        id: 'B2_grammaire_1',
        level: 'B2',
        emoji: '🧩',
        titleFr: 'Hypothèses (si + imparfait/conditionnel)',
        titleJa: '仮定表現（si＋半過去・条件法）の対話',
        topicTag: 'grammaire',
        promptInstruction: 'Dialoguons sur des scénarios imaginaires (« et si on vivait… », « si j’avais su… ») pour pratiquer les hypothèses au présent et au passé sans théorie lourde.'
      },
      {
        id: 'B2_roleplay_1',
        level: 'B2',
        emoji: '🤝',
        titleFr: 'Jeu de rôle : négocier avec son patron',
        titleJa: 'ロールプレイ：上司との条件交渉',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jeu de rôle niveau B2 : tu es mon responsable et je dois te convaincre d’accepter plus de télétravail ou un nouveau projet avec des arguments solides.'
      }
    ],

    C1: [
      {
        id: 'C1_presentation_1',
        level: 'C1',
        emoji: '🎤',
        titleFr: 'Improvisation structurée (3 min)',
        titleJa: '論理的構成による即興スピーチ',
        topicTag: 'presentation',
        promptInstruction: 'Donne-moi une problématique culturelle ou philosophique niveau C1 : je dois improviser une réponse structurée (thèse, antithèse, synthèse) puis tu affines mon style.'
      },
      {
        id: 'C1_cafe_1',
        level: 'C1',
        emoji: '📚',
        titleFr: 'Sociologie des cafés & espaces publics',
        titleJa: 'カフェの社会学と日仏の公共空間論',
        topicTag: 'cafe',
        promptInstruction: 'Menons une discussion niveau C1 sur le rôle historique et littéraire des cafés en France comparé aux kissaten et espaces tiers au Japon, avec expressions idiomatiques.'
      },
      {
        id: 'C1_prononciation_1',
        level: 'C1',
        emoji: '🎙️',
        titleFr: 'Subtilités prosodiques & naturel natif',
        titleJa: 'ネイティブレベルの韻律・ニュアンス矯正',
        topicTag: 'prononciation',
        promptInstruction: 'Fais-moi lire ou prononcer des phrases complexes riches en groupes rythmiques et corrige les moindres accents toniques ou liaisons facultatives.'
      },
      {
        id: 'C1_quotidien_1',
        level: 'C1',
        emoji: '🎬',
        titleFr: 'Critique de film ou de livre',
        titleJa: '映画・文学作品の繊細な批評',
        topicTag: 'quotidien',
        promptInstruction: 'Discutons d’un film ou d’un roman que j’ai apprécié : aide-moi à employer des nuances stylistiques fines, des métaphores et un lexique littéraire juste.'
      },
      {
        id: 'C1_avis_1',
        level: 'C1',
        emoji: '🧠',
        titleFr: 'Contre-argumentation & diplomatie',
        titleJa: '反論・譲歩の高度な修辞技法',
        topicTag: 'avis',
        promptInstruction: 'Organisons un débat exigeant niveau C1 où je dois réfuter poliment un argument complexe à l’aide de concessions (« certes », « il n’en demeure pas moins que »).'
      },
      {
        id: 'C1_grammaire_1',
        level: 'C1',
        emoji: '🧩',
        titleFr: 'Subjonctif & nuances syntaxiques',
        titleJa: '接続法と繊細な構文ニュアンス実践',
        topicTag: 'grammaire',
        promptInstruction: 'Conduisons une conversation niveau C1 qui m’amène naturellement à employer le subjonctif, l’inversion soutenue et la concordance des temps avec finesse.'
      },
      {
        id: 'C1_roleplay_1',
        level: 'C1',
        emoji: '🏛️',
        titleFr: 'Jeu de rôle : médiation diplomatique',
        titleJa: 'ロールプレイ：職場での外交的な仲裁',
        topicTag: 'jeu_de_role',
        promptInstruction: 'Jeu de rôle niveau C1 : tu incarnes un partenaire ou collègue mécontent et je dois désamorcer le malentendu avec tact, nuance et précision stylistique.'
      }
    ]
  };

  function normalizeLevel(raw) {
    if (CEFR_LEVELS.includes(raw)) return raw;
    if (raw === 'debutant') return 'A0';
    if (raw === 'intermediaire') return 'B1';
    if (raw === 'avance') return 'C1';
    return 'A0';
  }

  function normalizeTitleKey(str) {
    return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function normalizeSuggestion(raw, fallbackLevel) {
    if (!raw || typeof raw !== 'object') return null;
    const titleFr = typeof raw.titleFr === 'string' ? raw.titleFr.trim() : '';
    const promptInstruction = typeof raw.promptInstruction === 'string' ? raw.promptInstruction.trim() : '';
    if (!titleFr || !promptInstruction) return null;

    const level = normalizeLevel(raw.level || fallbackLevel);
    const id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : `${level}_${normalizeTitleKey(titleFr).replace(/[^a-z0-9]+/g, '_').slice(0, 28)}`;

    return {
      id,
      level,
      emoji: typeof raw.emoji === 'string' && raw.emoji.trim() ? raw.emoji.trim() : '💬',
      titleFr,
      titleJa: typeof raw.titleJa === 'string' ? raw.titleJa.trim() : '',
      topicTag: typeof raw.topicTag === 'string' && raw.topicTag.trim() ? raw.topicTag.trim().toLowerCase() : 'general',
      promptInstruction
    };
  }

  function mergeCatalogLists(level, baseList, extraList) {
    const lvl = normalizeLevel(level);
    const byId = new Map();
    const seenTitles = new Set();

    const pushItem = (raw) => {
      const norm = normalizeSuggestion(raw, lvl);
      if (!norm) return;
      const titleKey = normalizeTitleKey(norm.titleFr);
      if (byId.has(norm.id) || seenTitles.has(titleKey)) return;
      byId.set(norm.id, norm);
      seenTitles.add(titleKey);
    };

    for (const item of (baseList || [])) pushItem(item);
    for (const item of (extraList || [])) pushItem(item);
    return Array.from(byId.values());
  }

  function getBaseCatalog(level) {
    const lvl = normalizeLevel(level);
    return (BASE_CATALOG[lvl] || BASE_CATALOG.A0).map((item) => ({ ...item }));
  }

  function loadCatalogStore() {
    try {
      const raw = global.localStorage.getItem(CATALOG_CACHE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function getLocalCatalog(level) {
    const lvl = normalizeLevel(level);
    const store = loadCatalogStore();
    const cached = Array.isArray(store[lvl]) ? store[lvl] : [];
    return mergeCatalogLists(lvl, getBaseCatalog(lvl), cached);
  }

  function saveLocalCatalog(level, items) {
    const lvl = normalizeLevel(level);
    const store = loadCatalogStore();
    const merged = mergeCatalogLists(lvl, getBaseCatalog(lvl), Array.isArray(items) ? items : []);
    store[lvl] = merged;
    try {
      global.localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(store));
    } catch (_) {}
    return merged;
  }

  function pickReplacements({ level, currentActive, completedIds, replaceIds, catalogItems, targetCount = 5 }) {
    const lvl = normalizeLevel(level);
    const completedSet = new Set(Array.isArray(completedIds) ? completedIds : []);
    const replaceSet = new Set(Array.isArray(replaceIds) ? replaceIds : []);

    const kept = [];
    const keptIds = new Set();
    const keptTitles = new Set();

    for (const raw of (Array.isArray(currentActive) ? currentActive : [])) {
      const item = normalizeSuggestion(raw, lvl);
      if (!item || item.level !== lvl) continue;
      if (replaceSet.has(item.id) || completedSet.has(item.id)) continue;
      const tKey = normalizeTitleKey(item.titleFr);
      if (keptIds.has(item.id) || keptTitles.has(tKey)) continue;
      kept.push(item);
      keptIds.add(item.id);
      keptTitles.add(tKey);
    }

    const pool = mergeCatalogLists(lvl, getBaseCatalog(lvl), Array.isArray(catalogItems) ? catalogItems : []);
    for (const candidate of pool) {
      if (kept.length >= targetCount) break;
      const tKey = normalizeTitleKey(candidate.titleFr);
      if (completedSet.has(candidate.id) || replaceSet.has(candidate.id)) continue;
      if (keptIds.has(candidate.id) || keptTitles.has(tKey)) continue;
      kept.push(candidate);
      keptIds.add(candidate.id);
      keptTitles.add(tKey);
    }

    const missingCount = Math.max(0, targetCount - kept.length);
    return {
      active: kept,
      missingCount
    };
  }

  function fillFallbackCycle({ level, currentActive, catalogItems, replaceIds, targetCount = 5 }) {
    const lvl = normalizeLevel(level);
    const replaceSet = new Set(Array.isArray(replaceIds) ? replaceIds : []);
    const kept = Array.isArray(currentActive) ? currentActive.slice() : [];
    const keptIds = new Set(kept.map((s) => s.id));
    const pool = mergeCatalogLists(lvl, getBaseCatalog(lvl), Array.isArray(catalogItems) ? catalogItems : []);

    // First try items not in replaceSet, then any item from pool
    for (const candidate of pool) {
      if (kept.length >= targetCount) break;
      if (keptIds.has(candidate.id) || replaceSet.has(candidate.id)) continue;
      kept.push(candidate);
      keptIds.add(candidate.id);
    }
    for (const candidate of pool) {
      if (kept.length >= targetCount) break;
      if (keptIds.has(candidate.id)) continue;
      kept.push(candidate);
      keptIds.add(candidate.id);
    }
    return kept.slice(0, targetCount);
  }

  function stripJsonFences(text) {
    let cleaned = String(text || '').trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    }
    return cleaned;
  }

  async function generateCatalogSuggestions({ apiKey, textModel, level, count, excludeTitles, focusPoints, compactProfile }) {
    const lvl = normalizeLevel(level);
    const needed = Math.max(1, Math.min(5, Number(count) || 1));
    if (!apiKey) {
      throw new Error(uiText('err_sugg_api_key'));
    }

    const model = textModel || 'gemini-4-hydrogen';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const excluded = Array.isArray(excludeTitles) && excludeTitles.length > 0
      ? excludeTitles.slice(0, 40).join(' | ')
      : '(aucun)';
    const focusSummary = Array.isArray(focusPoints) && focusPoints.length > 0
      ? focusPoints.slice(0, 5).map((f) => f.topic || '').filter(Boolean).join(', ')
      : '';

    const prompt = [
      `Tu conçois un catalogue réutilisable d'idées de cours de français pour des apprenantes japonaises au niveau CECRL ${lvl}.`,
      `Génère exactement ${needed} nouvelles suggestions de cours variées, motivantes et adaptées au niveau ${lvl}.`,
      'Veille à varier les thèmes entre conversation quotidienne, prononciation, jeux de rôle (commerçant, ami, collègue, patron, etc.) et grammaire/conjugaison appliquée en dialogue.',
      focusSummary ? `Tu peux t'inspirer de ces points à travailler (${focusSummary}), tout en gardant des titres généraux et utiles pour d'autres élèves du même niveau ${lvl}.` : '',
      compactProfile ? `Contexte élève (pour l'inspiration pédagogique) : ${compactProfile.slice(0, 220)}` : '',
      `Ne répète AUCUN de ces thèmes déjà existants : ${excluded}`,
      '',
      'Retourne UNIQUEMENT un objet JSON valide de la forme :',
      '{',
      '  "suggestions": [',
      '    {',
      '      "emoji": "1 emoji pertinent",',
      '      "titleFr": "Titre court en français (3 à 6 mots)",',
      '      "titleJa": "自然な日本語の短いタイトル",',
      '      "topicTag": "quotidien, prononciation, jeu_de_role, grammaire ou culture",',
      '      "promptInstruction": "Consigne naturelle à la 1re personne que l’élève envoie à Jarvis pour démarrer l’exercice en français/japonais"',
      '    }',
      '  ]',
      '}'
    ].filter(Boolean).join('\n');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.7
        }
      })
    });

    if (!res.ok) {
      throw new Error(uiText('err_sugg_gen', { status: res.status }));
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
    if (!rawText) return [];

    const parsed = JSON.parse(stripJsonFences(rawText));
    const arr = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
    const stamp = Date.now();
    const excludeSet = new Set((excludeTitles || []).map(normalizeTitleKey));

    const results = [];
    arr.forEach((raw, idx) => {
      const norm = normalizeSuggestion({
        ...raw,
        level: lvl,
        id: `${lvl}_ai_${stamp}_${idx}_${Math.random().toString(36).slice(2, 6)}`
      }, lvl);
      if (norm && !excludeSet.has(normalizeTitleKey(norm.titleFr))) {
        excludeSet.add(normalizeTitleKey(norm.titleFr));
        results.push(norm);
      }
    });

    return results.slice(0, needed);
  }

  global.JarvisSuggestions = {
    CEFR_LEVELS,
    BASE_CATALOG,
    normalizeLevel,
    normalizeSuggestion,
    mergeCatalogLists,
    getBaseCatalog,
    getLocalCatalog,
    saveLocalCatalog,
    pickReplacements,
    fillFallbackCycle,
    generateCatalogSuggestions
  };
})(window);
