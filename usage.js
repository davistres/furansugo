/**
 * JarvisUsage: Real-time token consumption tracking, official Gemini pricing
 * calculation in USD/EUR, Google AI Pro monthly credit tracking, daily free-tier
 * request counting, and localStorage persistence.
 */
(function (global) {
  'use strict';

  const USAGE_KEY = 'furansugo_jarvis_usage_v1';

  // Official pricing in USD per 1,000,000 tokens
  const PRICING_PER_MILLION = {
    'gemini-4-hydrogen': { textIn: 1.50, textOut: 7.50, audioIn: 1.50, audioOut: 7.50 },
    'gemini-4-live': { textIn: 0.75, textOut: 4.50, audioIn: 3.00, audioOut: 12.00 },
    'gemini-3.8-flash-lite-tts': { textIn: 0.50, textOut: 0.50, audioIn: 0.50, audioOut: 6.00 },
    'gemini-3.8-flash-tts': { textIn: 0.50, textOut: 0.50, audioIn: 0.50, audioOut: 9.00 }
  };

  const MODE_KEYS = ['live', 'eco', 'tts', 'memory'];

  function toInt(val) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
  }

  function toFloat(val) {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function getMonthKey(date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function getDayKey(date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createEmptyModeBucket() {
    return {
      requests: 0,
      textIn: 0,
      textOut: 0,
      audioIn: 0,
      audioOut: 0,
      costUsd: 0
    };
  }

  function createEmptyMonthBucket() {
    return {
      requests: 0,
      estimatedLiveTurns: 0,
      modes: {
        live: createEmptyModeBucket(),
        eco: createEmptyModeBucket(),
        tts: createEmptyModeBucket(),
        memory: createEmptyModeBucket()
      },
      totalCostUsd: 0
    };
  }

  function createEmptyDayBucket() {
    return {
      requests: 0,
      byMode: { live: 0, eco: 0, tts: 0, memory: 0 }
    };
  }

  function getDefaultStore() {
    return {
      version: 1,
      daily: {},
      months: {}
    };
  }

  function normalizeModeBucket(raw) {
    const b = createEmptyModeBucket();
    if (!raw || typeof raw !== 'object') return b;
    b.requests = toInt(raw.requests);
    b.textIn = toInt(raw.textIn);
    b.textOut = toInt(raw.textOut);
    b.audioIn = toInt(raw.audioIn);
    b.audioOut = toInt(raw.audioOut);
    b.costUsd = toFloat(raw.costUsd);
    return b;
  }

  function normalizeMonthBucket(raw) {
    const m = createEmptyMonthBucket();
    if (!raw || typeof raw !== 'object') return m;
    m.requests = toInt(raw.requests);
    m.estimatedLiveTurns = toInt(raw.estimatedLiveTurns);
    if (raw.modes && typeof raw.modes === 'object') {
      for (const k of MODE_KEYS) {
        m.modes[k] = normalizeModeBucket(raw.modes[k]);
      }
    }
    m.totalCostUsd = MODE_KEYS.reduce((sum, k) => sum + m.modes[k].costUsd, 0);
    return m;
  }

  function normalizeStore(raw) {
    const store = getDefaultStore();
    if (!raw || typeof raw !== 'object') return store;

    if (raw.months && typeof raw.months === 'object') {
      for (const [k, val] of Object.entries(raw.months)) {
        if (/^\d{4}-\d{2}$/.test(k)) {
          store.months[k] = normalizeMonthBucket(val);
        }
      }
    }

    if (raw.daily && typeof raw.daily === 'object') {
      for (const [k, val] of Object.entries(raw.daily)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && val && typeof val === 'object') {
          const d = createEmptyDayBucket();
          d.requests = toInt(val.requests);
          if (val.byMode && typeof val.byMode === 'object') {
            for (const mk of MODE_KEYS) {
              d.byMode[mk] = toInt(val.byMode[mk]);
            }
          }
          store.daily[k] = d;
        }
      }
    }

    return store;
  }

  function loadStore() {
    try {
      const raw = global.localStorage.getItem(USAGE_KEY);
      if (!raw) return getDefaultStore();
      return normalizeStore(JSON.parse(raw));
    } catch (_) {
      return getDefaultStore();
    }
  }

  function pruneOldDaily(store) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const cutoffKey = getDayKey(cutoff);
    for (const dayKey of Object.keys(store.daily)) {
      if (dayKey < cutoffKey) {
        delete store.daily[dayKey];
      }
    }
  }

  function saveStore(store) {
    const normalized = normalizeStore(store);
    pruneOldDaily(normalized);
    global.localStorage.setItem(USAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function resolvePricing(modelName, category) {
    const clean = String(modelName || '').replace(/^models\//i, '').trim().toLowerCase();
    if (PRICING_PER_MILLION[clean]) {
      return PRICING_PER_MILLION[clean];
    }
    if (clean.includes('flash-lite-tts')) {
      return PRICING_PER_MILLION['gemini-3.8-flash-lite-tts'];
    }
    if (clean.includes('flash-tts') || clean.includes('tts')) {
      return PRICING_PER_MILLION['gemini-3.8-flash-tts'];
    }
    if (clean.includes('live')) {
      return PRICING_PER_MILLION['gemini-4-live'];
    }
    if (category === 'tts') {
      return PRICING_PER_MILLION['gemini-3.8-flash-lite-tts'];
    }
    if (category === 'live') {
      return PRICING_PER_MILLION['gemini-4-live'];
    }
    return PRICING_PER_MILLION['gemini-4-hydrogen'];
  }

  function extractModalityCounts(detailsArray) {
    const counts = { text: 0, audio: 0 };
    if (!Array.isArray(detailsArray)) return counts;
    for (const item of detailsArray) {
      if (!item || typeof item !== 'object') continue;
      const tokens = toInt(item.tokenCount);
      const mod = String(item.modality || '').toUpperCase();
      if (mod === 'AUDIO') {
        counts.audio += tokens;
      } else {
        counts.text += tokens;
      }
    }
    return counts;
  }

  function computeOutputWithThinking(u) {
    if (!u || typeof u !== 'object') return 0;
    const prompt = toInt(u.promptTokenCount);
    const candidates = toInt(u.candidatesTokenCount ?? u.responseTokenCount);
    const thoughts = toInt(u.thoughtsTokenCount);
    const total = toInt(u.totalTokenCount);
    if (total > 0 && thoughts > 0 && prompt + candidates === total) {
      return candidates;
    }
    return candidates + thoughts;
  }

  function calculateCostUsd(pricing, tokens) {
    return (
      (tokens.textIn * pricing.textIn) +
      (tokens.textOut * pricing.textOut) +
      (tokens.audioIn * pricing.audioIn) +
      (tokens.audioOut * pricing.audioOut)
    ) / 1000000;
  }

  function commitTokens({ category, model, textIn, textOut, audioIn, audioOut, isEstimatedLive }) {
    const cat = MODE_KEYS.includes(category) ? category : 'eco';
    const pricing = resolvePricing(model, cat);
    const safeTokens = {
      textIn: toInt(textIn),
      textOut: toInt(textOut),
      audioIn: toInt(audioIn),
      audioOut: toInt(audioOut)
    };
    const costUsd = calculateCostUsd(pricing, safeTokens);

    const store = loadStore();
    const now = new Date();
    const monthKey = getMonthKey(now);
    const dayKey = getDayKey(now);

    if (!store.months[monthKey]) {
      store.months[monthKey] = createEmptyMonthBucket();
    }
    if (!store.daily[dayKey]) {
      store.daily[dayKey] = createEmptyDayBucket();
    }

    const monthBucket = store.months[monthKey];
    const modeBucket = monthBucket.modes[cat];

    modeBucket.requests += 1;
    modeBucket.textIn += safeTokens.textIn;
    modeBucket.textOut += safeTokens.textOut;
    modeBucket.audioIn += safeTokens.audioIn;
    modeBucket.audioOut += safeTokens.audioOut;
    modeBucket.costUsd += costUsd;

    monthBucket.requests += 1;
    if (isEstimatedLive) {
      monthBucket.estimatedLiveTurns += 1;
    }
    monthBucket.totalCostUsd = MODE_KEYS.reduce((sum, k) => sum + monthBucket.modes[k].costUsd, 0);

    store.daily[dayKey].requests += 1;
    store.daily[dayKey].byMode[cat] = (store.daily[dayKey].byMode[cat] || 0) + 1;

    saveStore(store);
    return { costUsd, tokens: safeTokens };
  }

  function recordRestUsage({ category, model, usageMetadata }) {
    const cat = category === 'tts' || category === 'memory' ? category : 'eco';
    const u = usageMetadata && typeof usageMetadata === 'object' ? usageMetadata : null;

    let textIn = 0;
    let textOut = 0;
    let audioIn = 0;
    let audioOut = 0;

    if (u) {
      if (cat === 'tts') {
        const promptMod = extractModalityCounts(u.promptTokensDetails);
        textIn = (promptMod.text + promptMod.audio) > 0 ? promptMod.text : toInt(u.promptTokenCount);
        audioIn = promptMod.audio;

        const outDetails = u.candidatesTokensDetails || u.responseTokensDetails;
        const outMod = extractModalityCounts(outDetails);
        if (outMod.audio > 0 || outMod.text > 0) {
          audioOut = outMod.audio;
          textOut = outMod.text;
          const totalOut = computeOutputWithThinking(u);
          if (totalOut > audioOut + textOut) {
            textOut += (totalOut - audioOut - textOut);
          }
        } else {
          audioOut = computeOutputWithThinking(u);
        }
      } else {
        textIn = toInt(u.promptTokenCount);
        textOut = computeOutputWithThinking(u);
      }
    }

    return commitTokens({
      category: cat,
      model,
      textIn,
      textOut,
      audioIn,
      audioOut,
      isEstimatedLive: false
    });
  }

  function recordLiveUsage({ model, usageMetadata }) {
    const u = usageMetadata && typeof usageMetadata === 'object' ? usageMetadata : null;
    if (!u) return null;

    const promptTotal = toInt(u.promptTokenCount);
    const promptMod = extractModalityCounts(u.promptTokensDetails);
    let textIn = promptMod.text;
    let audioIn = promptMod.audio;
    if (textIn + audioIn === 0 && promptTotal > 0) {
      audioIn = promptTotal;
    }

    const outDetails = u.responseTokensDetails || u.candidatesTokensDetails;
    const outMod = extractModalityCounts(outDetails);
    const respTotal = toInt(u.responseTokenCount ?? u.candidatesTokenCount);
    const thoughts = toInt(u.thoughtsTokenCount);
    const total = toInt(u.totalTokenCount);

    let textOut = outMod.text;
    let audioOut = outMod.audio;
    if (textOut + audioOut === 0 && respTotal > 0) {
      audioOut = respTotal;
    }

    if (thoughts > 0) {
      const accounted = promptTotal + textOut + audioOut;
      if (total === 0 || accounted + thoughts <= total) {
        textOut += thoughts;
      }
    }

    return commitTokens({
      category: 'live',
      model: model || 'gemini-4-live',
      textIn,
      textOut,
      audioIn,
      audioOut,
      isEstimatedLive: false
    });
  }

  function recordLiveFallbackEstimate({ model, inputAudioSeconds, outputAudioSeconds }) {
    // 25 tokens/second fallback estimation when Live server omits usageMetadata
    const audioIn = Math.round(Math.max(0, Number(inputAudioSeconds) || 0) * 25);
    const audioOut = Math.round(Math.max(0, Number(outputAudioSeconds) || 0) * 25);
    if (audioIn === 0 && audioOut === 0) return null;

    return commitTokens({
      category: 'live',
      model: model || 'gemini-4-live',
      textIn: 0,
      textOut: 0,
      audioIn,
      audioOut,
      isEstimatedLive: true
    });
  }

  function getCurrentSummary(settings) {
    const s = settings || {};
    const store = loadStore();
    const now = new Date();
    const monthKey = getMonthKey(now);
    const dayKey = getDayKey(now);

    const monthBucket = store.months[monthKey] || createEmptyMonthBucket();
    const dayBucket = store.daily[dayKey] || createEmptyDayBucket();

    const billingMode = s.billingMode === 'free' ? 'free' : 'paid';
    const usdToEur = typeof s.usdToEur === 'number' && s.usdToEur > 0 ? s.usdToEur : 0.92;
    const creditUsd = typeof s.monthlyCreditUsd === 'number' && s.monthlyCreditUsd >= 0 ? s.monthlyCreditUsd : 10.00;
    const creditEur = creditUsd * usdToEur;

    const grossUsd = monthBucket.totalCostUsd;
    const grossEur = grossUsd * usdToEur;

    const remainingCreditUsd = billingMode === 'free' ? 0 : Math.max(0, creditUsd - grossUsd);
    const remainingCreditEur = remainingCreditUsd * usdToEur;
    const creditUsedPercent = creditUsd > 0
      ? Math.min(100, (grossUsd / creditUsd) * 100)
      : (grossUsd > 0 ? 100 : 0);

    const netPayableUsd = billingMode === 'free' ? 0 : Math.max(0, grossUsd - creditUsd);
    const netPayableEur = netPayableUsd * usdToEur;

    return {
      monthKey,
      dayKey,
      billingMode,
      todayRequests: dayBucket.requests,
      monthRequests: monthBucket.requests,
      estimatedLiveTurns: monthBucket.estimatedLiveTurns,
      modes: monthBucket.modes,
      grossUsd,
      grossEur,
      creditUsd,
      creditEur,
      remainingCreditUsd,
      remainingCreditEur,
      creditUsedPercent,
      netPayableUsd,
      netPayableEur,
      usdToEur
    };
  }

  function resetCurrentMonth() {
    const store = loadStore();
    const now = new Date();
    const monthKey = getMonthKey(now);
    const dayKey = getDayKey(now);
    store.months[monthKey] = createEmptyMonthBucket();
    store.daily[dayKey] = createEmptyDayBucket();
    return saveStore(store);
  }

  function exportUsageData() {
    return loadStore();
  }

  function importUsageData(raw) {
    if (!raw || typeof raw !== 'object') return loadStore();
    return saveStore(raw);
  }

  function formatEur(amount, detailed) {
    const val = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const decimals = detailed && val > 0 && val < 0.01 ? 4 : 2;
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }) + ' €';
  }

  function formatUsd(amount, detailed) {
    const val = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const decimals = detailed && val > 0 && val < 0.01 ? 4 : 2;
    return '$' + val.toFixed(decimals);
  }

  function formatTokens(n) {
    return toInt(n).toLocaleString('fr-FR');
  }

  global.JarvisUsage = {
    PRICING_PER_MILLION,
    getMonthKey,
    getDayKey,
    resolvePricing,
    recordRestUsage,
    recordLiveUsage,
    recordLiveFallbackEstimate,
    getCurrentSummary,
    resetCurrentMonth,
    exportUsageData,
    importUsageData,
    formatEur,
    formatUsd,
    formatTokens
  };
})(window);
