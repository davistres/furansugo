/**
 * Firebase Authentication (Google 1-click sign-in) & Cloud Firestore automatic
 * synchronization using official Firebase 11.6.0 ES Modules via CDN (no bundler).
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyB-g7f5QZvqR4RaA4cofjPgrk2V6yyYNDw',
  authDomain: 'furansugo-sync.firebaseapp.com',
  projectId: 'furansugo-sync',
  storageBucket: 'furansugo-sync.firebasestorage.app',
  messagingSenderId: '696717747770',
  appId: '1:696717747770:web:a7ce4f9a0ee02b8c7e3703'
};

let app = null;
let auth = null;
let db = null;
let initialized = false;

let currentUser = null;
let syncStatus = 'offline'; // offline | syncing | synced | error
let usageDebounceTimer = null;
let pendingUsagePayload = null;
let callbacks = {
  onAuthChange: null,
  onSyncStatusChange: null,
  onCloudLoaded: null
};

function sanitizeForFirestore(obj) {
  return JSON.parse(JSON.stringify(obj || {}));
}

function setSyncStatus(nextStatus) {
  syncStatus = nextStatus;
  if (typeof callbacks.onSyncStatusChange === 'function') {
    try {
      callbacks.onSyncStatusChange(nextStatus);
    } catch (_) {}
  }
}

function getDocRefs(uid) {
  return {
    profileRef: doc(db, 'users', uid, 'data', 'profile'),
    memoryRef: doc(db, 'users', uid, 'data', 'memory'),
    usageRef: doc(db, 'users', uid, 'data', 'usage')
  };
}

function getSharedCatalogRef(level) {
  return doc(db, 'shared_catalog', `suggestions_${level}`);
}

function getPlacementTestsRef() {
  return doc(db, 'shared_catalog', 'placement_tests');
}

function buildProfilePayload(settings) {
  const s = settings || {};
  const includeKey = s.syncApiKey !== false;
  return sanitizeForFirestore({
    studentName: s.studentName || '',
    level: s.level || 'A0',
    voice: s.voice || 'Aoede',
    speechRate: typeof s.speechRate === 'number' ? s.speechRate : 1,
    autoSpeakEco: typeof s.autoSpeakEco === 'boolean' ? s.autoSpeakEco : true,
    ecoTtsEngine: s.ecoTtsEngine || 'gemini-3.8-flash-lite-tts',
    browserVoiceFr: s.browserVoiceFr || '',
    browserVoiceJa: s.browserVoiceJa || '',
    liveModel: s.liveModel || 'gemini-4-live',
    textModel: s.textModel || 'gemini-4-hydrogen',
    billingMode: s.billingMode === 'free' ? 'free' : 'paid',
    monthlyCreditUsd: typeof s.monthlyCreditUsd === 'number' ? s.monthlyCreditUsd : 10.00,
    usdToEur: typeof s.usdToEur === 'number' ? s.usdToEur : 0.92,
    syncApiKey: includeKey,
    uiLang: s.uiLang === 'bilingual' ? 'bilingual' : 'ja',
    apiKey: includeKey ? (s.apiKey || '') : '',
    updatedAt: new Date().toISOString()
  });
}

function hasMeaningfulProgress(progress) {
  if (!progress || typeof progress !== 'object') return false;
  return Boolean(
    (progress.totalSeconds && progress.totalSeconds > 0) ||
    (Array.isArray(progress.sessions) && progress.sessions.length > 0) ||
    (Array.isArray(progress.vocabulary) && progress.vocabulary.length > 0) ||
    (Array.isArray(progress.focusPoints) && progress.focusPoints.length > 0) ||
    (Array.isArray(progress.activeSuggestions) && progress.activeSuggestions.length > 0) ||
    (Array.isArray(progress.completedSuggestionIds) && progress.completedSuggestionIds.length > 0) ||
    Boolean(progress.placementTestDone) ||
    (Array.isArray(progress.placementHistory) && progress.placementHistory.length > 0) ||
    (progress.compactProfile && progress.compactProfile.trim())
  );
}

function hasMeaningfulUsage(usage) {
  if (!usage || typeof usage !== 'object') return false;
  const hasMonths = usage.months && Object.keys(usage.months).length > 0;
  const hasDaily = usage.daily && Object.keys(usage.daily).length > 0;
  return Boolean(hasMonths || hasDaily);
}

async function writeProfile(uid, settings) {
  const { profileRef } = getDocRefs(uid);
  await setDoc(profileRef, buildProfilePayload(settings));
}

async function writeMemory(uid, progress) {
  const { memoryRef } = getDocRefs(uid);
  const payload = sanitizeForFirestore({
    ...(progress || {}),
    updatedAt: new Date().toISOString()
  });
  await setDoc(memoryRef, payload);
}

async function writeUsage(uid, usageStore) {
  const { usageRef } = getDocRefs(uid);
  const payload = sanitizeForFirestore({
    ...(usageStore || {}),
    updatedAt: new Date().toISOString()
  });
  await setDoc(usageRef, payload);
}

async function hydrateOrSeedFromCloud(user) {
  const Memory = window.JarvisMemory;
  const Usage = window.JarvisUsage;
  if (!user || !db || !Memory) return;

  setSyncStatus('syncing');
  try {
    const { profileRef, memoryRef, usageRef } = getDocRefs(user.uid);
    const [profileSnap, memorySnap, usageSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(memoryRef),
      getDoc(usageRef)
    ]);

    const localSettings = Memory.loadSettings();
    const localProgress = Memory.loadProgress();
    const localUsage = Usage ? Usage.exportUsageData() : null;

    const anyCloudDoc = profileSnap.exists() || memorySnap.exists() || usageSnap.exists();

    if (!anyCloudDoc) {
      // First cloud login: upload existing local data so nothing is lost
      await Promise.all([
        writeProfile(user.uid, localSettings),
        writeMemory(user.uid, localProgress),
        localUsage ? writeUsage(user.uid, localUsage) : Promise.resolve()
      ]);
      try {
        await JarvisSync.loadSharedCatalog(localSettings.level || 'A0');
        await JarvisSync.loadPlacementScenarios();
      } catch (_) {}
      setSyncStatus('synced');
      return;
    }

    let updatedSettings = localSettings;
    let updatedProgress = localProgress;

    if (profileSnap.exists()) {
      const cloudProfile = profileSnap.data() || {};
      const shouldAdoptKey = cloudProfile.syncApiKey === true && typeof cloudProfile.apiKey === 'string' && cloudProfile.apiKey.trim().length > 0;
      const merged = {
        ...cloudProfile,
        apiKey: shouldAdoptKey ? cloudProfile.apiKey.trim() : (localSettings.apiKey || '')
      };
      delete merged.updatedAt;
      updatedSettings = Memory.saveSettings(merged);
    } else {
      await writeProfile(user.uid, localSettings);
    }

    if (memorySnap.exists()) {
      const cloudMemory = memorySnap.data() || {};
      delete cloudMemory.updatedAt;
      updatedProgress = Memory.saveProgress(cloudMemory);
    } else if (hasMeaningfulProgress(localProgress)) {
      await writeMemory(user.uid, localProgress);
    }

    if (usageSnap.exists() && Usage) {
      const cloudUsage = usageSnap.data() || {};
      delete cloudUsage.updatedAt;
      Usage.importUsageData(cloudUsage);
    } else if (localUsage && hasMeaningfulUsage(localUsage)) {
      await writeUsage(user.uid, localUsage);
    }

    // Also warm/seed shared_catalog for the user's current CECRL level & placement scenarios
    try {
      await JarvisSync.loadSharedCatalog(updatedSettings.level || 'A0');
      await JarvisSync.loadPlacementScenarios();
    } catch (_) {}

    setSyncStatus('synced');
    if (typeof callbacks.onCloudLoaded === 'function') {
      callbacks.onCloudLoaded({
        settings: updatedSettings,
        progress: updatedProgress
      });
    }
  } catch (err) {
    console.warn('Firestore hydration error:', err);
    setSyncStatus('error');
  }
}

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  initialized = true;

  getRedirectResult(auth).catch(() => {});

  onAuthStateChanged(auth, async (user) => {
    currentUser = user || null;
    if (typeof callbacks.onAuthChange === 'function') {
      try {
        callbacks.onAuthChange(currentUser);
      } catch (_) {}
    }

    if (currentUser) {
      await hydrateOrSeedFromCloud(currentUser);
    } else {
      if (usageDebounceTimer) {
        window.clearTimeout(usageDebounceTimer);
        usageDebounceTimer = null;
      }
      pendingUsagePayload = null;
      setSyncStatus('offline');
    }
  });
} catch (err) {
  console.warn('Firebase initialization skipped (offline or blocked):', err);
  initialized = false;
}

const JarvisSync = {
  isAvailable() {
    return Boolean(initialized && auth && db);
  },

  isSignedIn() {
    return Boolean(initialized && auth && db && currentUser);
  },

  getUser() {
    return currentUser;
  },

  getSyncStatus() {
    return syncStatus;
  },

  initCallbacks(nextCallbacks) {
    callbacks = {
      ...callbacks,
      ...(nextCallbacks || {})
    };
    if (typeof callbacks.onAuthChange === 'function') {
      try {
        callbacks.onAuthChange(currentUser);
      } catch (_) {}
    }
    if (typeof callbacks.onSyncStatusChange === 'function') {
      try {
        callbacks.onSyncStatusChange(syncStatus);
      } catch (_) {}
    }
  },

  async signInWithGoogle() {
    const tr = (key) => (window.JarvisI18n ? window.JarvisI18n.t(key) : key);
    if (!this.isAvailable()) {
      throw new Error(tr('err_firebase_offline'));
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(auth, provider);
      return cred.user;
    } catch (err) {
      const code = err && err.code;
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, provider);
        return null;
      }
      if (code === 'auth/popup-closed-by-user') {
        return null;
      }
      throw new Error(err?.message || tr('err_google_signin'));
    }
  },

  async signOutUser() {
    if (!auth) return;
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Sign-out error:', err);
    }
  },

  async syncProfile(settings) {
    if (!this.isSignedIn()) return false;
    setSyncStatus('syncing');
    try {
      await writeProfile(currentUser.uid, settings);
      setSyncStatus('synced');
      return true;
    } catch (err) {
      console.warn('syncProfile error:', err);
      setSyncStatus('error');
      return false;
    }
  },

  async syncMemory(progress) {
    if (!this.isSignedIn()) return false;
    setSyncStatus('syncing');
    try {
      await writeMemory(currentUser.uid, progress);
      setSyncStatus('synced');
      return true;
    } catch (err) {
      console.warn('syncMemory error:', err);
      setSyncStatus('error');
      return false;
    }
  },

  async syncUsage(usageStore, options) {
    if (!this.isSignedIn()) return false;
    const immediate = options && options.immediate;

    if (immediate) {
      if (usageDebounceTimer) {
        window.clearTimeout(usageDebounceTimer);
        usageDebounceTimer = null;
      }
      pendingUsagePayload = null;
      setSyncStatus('syncing');
      try {
        await writeUsage(currentUser.uid, usageStore);
        setSyncStatus('synced');
        return true;
      } catch (err) {
        console.warn('syncUsage error:', err);
        setSyncStatus('error');
        return false;
      }
    }

    pendingUsagePayload = usageStore;
    if (usageDebounceTimer) {
      window.clearTimeout(usageDebounceTimer);
    }
    usageDebounceTimer = window.setTimeout(async () => {
      usageDebounceTimer = null;
      const payload = pendingUsagePayload;
      pendingUsagePayload = null;
      if (!this.isSignedIn() || !payload) return;
      setSyncStatus('syncing');
      try {
        await writeUsage(currentUser.uid, payload);
        setSyncStatus('synced');
      } catch (err) {
        console.warn('syncUsage debounced error:', err);
        setSyncStatus('error');
      }
    }, 1200);
    return true;
  },

  async syncAll({ settings, progress, usage }) {
    if (!this.isSignedIn()) return false;
    if (usageDebounceTimer) {
      window.clearTimeout(usageDebounceTimer);
      usageDebounceTimer = null;
    }
    pendingUsagePayload = null;
    setSyncStatus('syncing');
    try {
      await Promise.all([
        settings ? writeProfile(currentUser.uid, settings) : Promise.resolve(),
        progress ? writeMemory(currentUser.uid, progress) : Promise.resolve(),
        usage ? writeUsage(currentUser.uid, usage) : Promise.resolve()
      ]);
      setSyncStatus('synced');
      return true;
    } catch (err) {
      console.warn('syncAll error:', err);
      setSyncStatus('error');
      return false;
    }
  },

  async loadSharedCatalog(level) {
    const Suggestions = window.JarvisSuggestions;
    const lvl = Suggestions ? Suggestions.normalizeLevel(level) : (level || 'A0');
    const localFallback = Suggestions ? Suggestions.getLocalCatalog(lvl) : [];
    if (!this.isSignedIn() || !Suggestions) {
      return localFallback;
    }

    try {
      const ref = getSharedCatalogRef(lvl);
      const snap = await getDoc(ref);
      const base = Suggestions.getBaseCatalog(lvl);
      if (!snap.exists()) {
        await setDoc(ref, sanitizeForFirestore({
          level: lvl,
          items: base,
          updatedAt: new Date().toISOString()
        }));
        return Suggestions.saveLocalCatalog(lvl, base);
      }

      const data = snap.data() || {};
      const cloudItems = Array.isArray(data.items) ? data.items : [];
      const merged = Suggestions.mergeCatalogLists(lvl, cloudItems, base);
      const existingIds = new Set(cloudItems.map((it) => it && it.id).filter(Boolean));
      const hasNew = merged.some((it) => !existingIds.has(it.id));

      if (hasNew) {
        await setDoc(ref, sanitizeForFirestore({
          level: lvl,
          items: merged,
          updatedAt: new Date().toISOString()
        }));
      }

      return Suggestions.saveLocalCatalog(lvl, merged);
    } catch (err) {
      console.warn('loadSharedCatalog error:', err);
      return localFallback;
    }
  },

  async appendSharedCatalog(level, newItems) {
    const Suggestions = window.JarvisSuggestions;
    const lvl = Suggestions ? Suggestions.normalizeLevel(level) : (level || 'A0');
    const incoming = Array.isArray(newItems) ? newItems : [];
    const localMerged = Suggestions ? Suggestions.saveLocalCatalog(lvl, incoming) : incoming;

    if (!this.isSignedIn() || !Suggestions || incoming.length === 0) {
      return localMerged;
    }

    try {
      const ref = getSharedCatalogRef(lvl);
      const snap = await getDoc(ref);
      const existingCloud = snap.exists() && Array.isArray(snap.data()?.items) ? snap.data().items : [];
      const merged = Suggestions.mergeCatalogLists(lvl, existingCloud, localMerged);
      const existingIds = new Set(existingCloud.map((it) => it && it.id).filter(Boolean));
      const hasNew = !snap.exists() || merged.some((it) => !existingIds.has(it.id));

      if (hasNew) {
        await setDoc(ref, sanitizeForFirestore({
          level: lvl,
          items: merged,
          updatedAt: new Date().toISOString()
        }));
      }
      return Suggestions.saveLocalCatalog(lvl, merged);
    } catch (err) {
      console.warn('appendSharedCatalog error:', err);
      return localMerged;
    }
  },

  async loadPlacementScenarios() {
    const Placement = window.JarvisPlacement;
    const localFallback = Placement ? Placement.getLocalScenarios() : [];
    if (!this.isSignedIn() || !Placement) {
      return localFallback;
    }

    try {
      const ref = getPlacementTestsRef();
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        const base = Placement.getBaseScenarios();
        await setDoc(ref, sanitizeForFirestore({
          scenarios: base,
          updatedAt: new Date().toISOString()
        }));
        return Placement.saveLocalScenarios(base);
      }

      const data = snap.data() || {};
      const cloudScenarios = Array.isArray(data.scenarios) ? data.scenarios : [];
      return Placement.saveLocalScenarios(cloudScenarios);
    } catch (err) {
      console.warn('loadPlacementScenarios error:', err);
      return localFallback;
    }
  }
};

window.JarvisSync = JarvisSync;
window.dispatchEvent(new CustomEvent('jarvis-sync-ready', { detail: JarvisSync }));
