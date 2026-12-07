tailwind.config = {
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fef2f2',
          100: '#fee2e2',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          900: '#7f1d1d'
        }
      }
    }
  }
};

// --- RESTRICTION MAPPING ---
const FILE_RESTRICTIONS = {
  audio: { accept: ".mp3,.wav,.mp4,.ogg", label: "Audio (.MP3, .WAV, .MP4 or Google Drive Link)" },
  video: { accept: ".mp4,.mov,.webm", label: "Video (.MP4, .MOV or Google Drive Link)" },
  notes: { accept: ".pdf,.doc,.docx", label: "Notes / Reports (.PDF or Google Drive Link)" },
  flashcards: { accept: ".csv", label: "Flashcards (.CSV or Google Drive/Sheets Link)" },
  slides: { accept: ".pdf,.ppt,.pptx", label: "Slides (.PDF, .PPT, .PPTX or Google Drive Link)" },
  quiz: { accept: ".csv", label: "Quiz (.CSV or Google Drive/Sheets Link)" },
  infographic: { accept: ".jpg,.jpeg,.png,.webp,.svg,.pdf,.glb,.gltf,.obj,.stl", label: "Infographic & 3D Models (.JPG, .PNG, .PDF, .GLB, .GLTF, .OBJ, .STL)" },
  datatable: { accept: ".csv", label: "Data Table (.CSV or Google Drive/Sheets Link)" }
};

// --- GOOGLE DRIVE & CSV UTILITIES ---
function extractGoogleDriveInfo(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return { isDrive: false, kind: null, id: null, raw: url };

  let m = url.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'sheet', id: m[1], raw: url };

  m = url.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'doc', id: m[1], raw: url };

  m = url.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'slides', id: m[1], raw: url };

  m = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'file', id: m[1], raw: url };

  m = url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'file', id: m[1], raw: url };

  m = url.match(/drive\.usercontent\.google\.com\/[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'file', id: m[1], raw: url };

  m = url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/i);
  if (m) return { isDrive: true, kind: 'file', id: m[1], raw: url };

  return { isDrive: false, kind: null, id: null, raw: url };
}

function isGoogleDriveUrl(url) {
  return extractGoogleDriveInfo(url).isDrive;
}

function resolveDriveImageUrl(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return String(url || '').trim();
  return `https://lh3.googleusercontent.com/d/${info.id}=w1600`;
}

function handleDriveImgError(imgEl, driveId) {
  if (!imgEl || !driveId) return;
  const step = parseInt(imgEl.dataset.fallbackStep || '0', 10);
  if (step === 0) {
    imgEl.dataset.fallbackStep = '1';
    imgEl.src = `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`;
  } else if (step === 1) {
    imgEl.dataset.fallbackStep = '2';
    imgEl.src = `https://drive.google.com/uc?export=view&id=${driveId}`;
  }
}

function buildDriveImgFallbackAttr(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return '';
  return `onerror="handleDriveImgError(this, '${info.id}')"`;
}

function resolveDriveEmbedUrl(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return String(url || '').trim();
  if (info.kind === 'sheet') return `https://docs.google.com/spreadsheets/d/${info.id}/preview`;
  if (info.kind === 'doc') return `https://docs.google.com/document/d/${info.id}/preview`;
  if (info.kind === 'slides') return `https://docs.google.com/presentation/d/${info.id}/embed?start=false&loop=false&delayms=3000`;
  return `https://drive.google.com/file/d/${info.id}/preview`;
}

function resolveDriveDownloadUrl(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return String(url || '').trim();
  if (info.kind === 'sheet') return `https://docs.google.com/spreadsheets/d/${info.id}/export?format=csv`;
  if (info.kind === 'doc') return `https://docs.google.com/document/d/${info.id}/export?format=pdf`;
  if (info.kind === 'slides') return `https://docs.google.com/presentation/d/${info.id}/export?format=pdf`;
  return `https://drive.google.com/uc?export=download&id=${info.id}`;
}

function resolveDriveMediaStreamUrl(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return String(url || '').trim();
  return `https://drive.usercontent.google.com/download?id=${info.id}&export=download&confirm=t`;
}

function resolveVideoStreamCandidates(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return [];
  const info = extractGoogleDriveInfo(trimmed);
  if (!info.isDrive || !info.id) return [trimmed];
  return [
    `https://drive.usercontent.google.com/download?id=${info.id}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&id=${info.id}`,
    `https://drive.google.com/uc?export=view&id=${info.id}`
  ];
}

function extractYouTubeId(rawUrl) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/i,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/i,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/i
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m && m[1]) return m[1];
  }
  return '';
}

function resolveDriveCsvFetchUrls(url) {
  const info = extractGoogleDriveInfo(url);
  if (!info.isDrive || !info.id) return [String(url || '').trim()];
  if (info.kind === 'sheet') {
    return [
      `https://docs.google.com/spreadsheets/d/${info.id}/gviz/tq?tqx=out:csv`,
      `https://docs.google.com/spreadsheets/d/${info.id}/export?format=csv`
    ];
  }
  return [
    `https://drive.google.com/uc?export=download&id=${info.id}`,
    `https://drive.google.com/uc?export=view&id=${info.id}`
  ];
}

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  const text = String(csvText || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        if (row.some(c => c !== '')) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  row.push(cell.trim());
  if (row.some(c => c !== '')) rows.push(row);
  return rows;
}

async function fetchCsvTextFromUrl(rawUrl) {
  const candidates = resolveDriveCsvFetchUrls(rawUrl);
  let lastError = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const resp = await fetch(candidate, { mode: 'cors' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const text = await resp.text();
      if (/^\s*<!doctype html/i.test(text) || /<html[\s>]/i.test(text.slice(0, 300))) {
        throw new Error('Drive returned an HTML page instead of raw CSV');
      }
      return text;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Could not fetch CSV from URL');
}

// --- INDEXEDDB LOCAL BINARY PERSISTENCE FOR UPLOADED 3D / MEDIA FILES ---
const IDB_NAME = 'newgurukulam_files_db';
const IDB_STORE = 'files';
const idbBlobUrlCache = new Map();

function openFilesIDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveFileToIDB(file) {
  const key = 'f-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  const db = await openFilesIDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(file, key);
    tx.oncomplete = () => {
      const idbUrl = `idb://${key}`;
      idbBlobUrlCache.set(idbUrl, URL.createObjectURL(file));
      resolve(idbUrl);
    };
    tx.onerror = () => reject(tx.error);
  });
}

async function resolvePlayableUrl(url) {
  const str = String(url || '').trim();
  if (!str.startsWith('idb://')) return str;
  if (idbBlobUrlCache.has(str)) return idbBlobUrlCache.get(str);
  try {
    const key = str.slice('idb://'.length);
    const db = await openFilesIDB();
    const blob = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (blob) {
      const objUrl = URL.createObjectURL(blob);
      idbBlobUrlCache.set(str, objUrl);
      return objUrl;
    }
  } catch (err) {
    console.warn('IDB read failed:', err);
  }
  return '';
}

async function hydrateIDBElements() {
  const els = document.querySelectorAll('[data-idb-src]');
  for (const el of els) {
    const idbUrl = el.dataset.idbSrc;
    if (!idbUrl) continue;
    const resolved = await resolvePlayableUrl(idbUrl);
    if (!resolved) continue;
    if (el.tagName === 'SOURCE') {
      el.src = resolved;
      if (el.parentElement && typeof el.parentElement.load === 'function') {
        el.parentElement.load();
      }
    } else {
      el.src = resolved;
    }
    el.removeAttribute('data-idb-src');
  }
}

// --- INITIAL SEED DATA WITH UNIVERSAL CUSTOMIZABLE STRINGS ---
const INITIAL_DATA = {
  config: {
    brandName: "New GURUKULAM",
    logoUrl: "",
    homeHoloImage: "",
    homeVideoDark: "",
    homeVideoLight: "",
    welcomePoster: "",
    cloudSyncUrl: "",
    cloudSyncKey: "",
    uiTexts: {
      homeBadge: "Smart Interactive Learning",
      homeHeadline: "Learn Smarter. Grow Beyond Limits.",
      homeSubtext: "Structured lessons, interactive tools, and guided practice for every learner.",
      startNowBtn: "Start Now",
      quickStartClass10Btn: "Quick Start - Class 10",
      classesTitle: "Academic Classes",
      classesSubtitle: "Select a class level to proceed to language medium selection.",
      selectMediumBtn: "Select Medium",
      backToClassesBtn: "Back to Classes",
      selectSubjectBtn: "View Subjects",
      backToMediumsBtn: "Back to Mediums",
      viewChaptersBtn: "View Chapters",
      backToSubjectsBtn: "Back to Subjects",
      openChapterHubBtn: "Open Chapter Hub",
      quizCompletedTitle: "Quiz Completed",
      retryQuizBtn: "Retry Quiz",
      submitQuizBtn: "Submit Assessment",
      searchPlaceholder: "Search rows...",
      aiChatTitle: "Chapter Syllabus AI Tutor",
      aiChatSubtitle: "Ask anything about this chapter's concepts, formulas, and topics",
      aiChatPlaceholder: "Ask your tutor a question about this chapter...",
      aboutBadge: "About Us",
      aboutTitle: "About New GURUKULAM",
      aboutDescription: "New GURUKULAM is a modern smart learning portal designed to make structured academic lessons, visual tools, and guided self-practice accessible on every device.",
      aboutMissionTitle: "Our Mission",
      aboutMissionText: "Empowering learners with organized chapter hubs covering audio lectures, video overviews, notes, flashcards, mind maps, quizzes, 3D models, and focused study tools.",
      aboutPhone: "+91 8129567800",
      aboutEmail: "",
      aboutLocation: ""
    }
  },
  classes: [
    {
      id: "cls-10",
      name: "Class 10",
      description: "Secondary Education Level Curriculum",
      imageUrl: "",
      mediums: [
        {
          id: "med-en",
          name: "English Medium",
          code: "ENG",
          icon: "fa-language",
          imageUrl: "",
          subjects: [
            {
              id: "sbj-phy",
              name: "Physics",
              code: "PHY10",
              description: "General Physics Concepts & Mechanics",
              icon: "fa-bolt",
              imageUrl: "",
              chapters: [
                {
                  id: "ch-optics",
                  name: "Optics & Light Reflection",
                  description: "Laws of reflection, spherical mirrors, refraction, Snell's law, and optical instruments.",
                  resources: {
                    audio: [
                      { id: "aud-1", title: "Optics Core Lecture", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3", type: "audio/mp3", content: "Introduction to Reflection & Spherical Mirror Laws." }
                    ],
                    video: [
                      { id: "vid-1", title: "Spherical Mirrors & Ray Diagrams", url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4", type: "video/mp4", content: "Ray tracing tutorial for concave and convex mirrors." }
                    ],
                    notes: [
                      { id: "not-1", title: "Comprehensive Optics Notes", url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf", content: "### Optics Standard Formulas\n1. Mirror Formula: 1/f = 1/v + 1/u\n2. Magnification: m = -v/u\n3. Snell's Law: n1 * sin(i) = n2 * sin(r)" }
                    ],
                    flashcards: [
                      { id: "fc-1", q: "What is the unit of power of a lens?", a: "Diopter (D)" },
                      { id: "fc-2", q: "What is the mirror formula?", a: "1/f = 1/v + 1/u" }
                    ],
                    slides: [
                      { id: "sld-1", title: "Optics Slide Deck Part 1", url: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf", type: "pdf", content: "Presentation deck covering mirror ray diagrams." }
                    ],
                    mindmap: {
                      name: "Optics & Light",
                      children: [
                        { name: "Reflection", color: "#0284c7", children: [{ name: "Concave Mirrors" }, { name: "Convex Mirrors" }] },
                        { name: "Refraction", color: "#10b981", children: [{ name: "Snell's Law" }, { name: "Lenses & Power" }] }
                      ]
                    },
                    quiz: [
                      { id: "qz-1", question: "What is the SI unit of power of a lens?", options: ["Diopter", "Meter", "Watt", "Joule"], answer: 0 }
                    ],
                    infographic: [
                      { id: "inf-1", title: "Ray Diagram Cheat Sheet", url: "https://placehold.co/1200x800/0284c7/ffffff?text=Optics", type: "image/png" }
                    ],
                    datatable: [
                      {
                        id: "dt-1",
                        columns: ["Medium", "Refractive Index (n)", "Speed of Light (km/s)"],
                        rows: [
                          ["Vacuum", "1.00", "300,000"],
                          ["Air", "1.0003", "299,700"]
                        ]
                      }
                    ]
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
};

function getDeviceTheme() {
  return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
}

let appState = {
  isAdmin: false,
  theme: getDeviceTheme(),
  currentView: 'home',
  selectedClassId: null,
  selectedMediumId: null,
  selectedSubjectId: null,
  selectedChapterId: null,
  selectedTab: 'video',
  data: { ...INITIAL_DATA, updatedAt: 0 }
};

let modalAction = null;
let modalTargetId = null;
let cursorMode = 'normal';

function applyCursorMode() {
  const canvas = document.getElementById('splash-cursor-canvas');
  const label = document.getElementById('cursor-mode-label');
  if (cursorMode === 'splash') {
    if (canvas) canvas.style.opacity = '1';
    if (label) {
      label.textContent = 'Splash';
      label.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand-500/15 text-brand-600 dark:text-brand-300';
    }
    if (typeof window.__resumeSplashCursor === 'function') {
      window.__resumeSplashCursor();
    }
  } else {
    if (canvas) canvas.style.opacity = '0';
    if (label) {
      label.textContent = 'Off';
      label.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300';
    }
  }
}

function toggleCursorMode() {
  cursorMode = cursorMode === 'splash' ? 'normal' : 'splash';
  applyCursorMode();
}

function toggleTopRightMenu(event) {
  if (event) event.stopPropagation();
  const dropdown = document.getElementById('top-right-menu-dropdown');
  const btn = document.getElementById('top-right-menu-btn');
  const chevron = document.getElementById('top-right-menu-chevron');
  if (!dropdown) return;
  const isOpen = !dropdown.classList.contains('hidden');
  if (isOpen) {
    closeTopRightMenu();
  } else {
    dropdown.classList.remove('hidden');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    if (chevron) chevron.style.transform = 'rotate(180deg)';
  }
}

function closeTopRightMenu() {
  const dropdown = document.getElementById('top-right-menu-dropdown');
  const btn = document.getElementById('top-right-menu-btn');
  const chevron = document.getElementById('top-right-menu-chevron');
  if (dropdown) dropdown.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
  if (chevron) chevron.style.transform = 'rotate(0deg)';
}

document.addEventListener('click', (e) => {
  const wrap = document.getElementById('top-right-menu-wrap');
  if (wrap && !wrap.contains(e.target)) {
    closeTopRightMenu();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeTopRightMenu();
});

// --- MULTI-USER PERSISTENCE & LIVE SYNC (SERVER / CLOUD / STATIC JSON / CROSS-TAB) ---
const PORTAL_STORAGE_KEY = 'newgurukulam_v4_data';
const POSTER_STORAGE_KEY = 'newgurukulam_welcome_poster';
const CLOUD_URL_STORAGE_KEY = 'newgurukulam_cloud_sync_url';
const CLOUD_KEY_STORAGE_KEY = 'newgurukulam_cloud_sync_key';

const syncState = {
  serverAvailable: false,
  serverChecked: false,
  mode: 'local', // 'server' | 'cloud' | 'static' | 'local'
  eventSource: null,
  pollTimer: null,
  lastAppliedTimestamp: 0,
  lastSyncError: '',
  lastSyncOkAt: 0,
  isSyncing: false
};

const syncChannel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('newgurukulam_portal_sync')
  : null;

function ensureDataShape(raw) {
  const base = JSON.parse(JSON.stringify(INITIAL_DATA));
  const data = raw && typeof raw === 'object' ? { ...base, ...raw } : base;
  if (!Array.isArray(data.classes)) data.classes = base.classes;
  data.classes = data.classes.filter(Boolean).map(cls => ({
    ...cls,
    mediums: (Array.isArray(cls.mediums) ? cls.mediums : []).filter(Boolean).map(med => ({
      ...med,
      subjects: (Array.isArray(med.subjects) ? med.subjects : []).filter(Boolean).map(sbj => ({
        ...sbj,
        chapters: (Array.isArray(sbj.chapters) ? sbj.chapters : []).filter(Boolean).map(ch => {
          const res = ch.resources && typeof ch.resources === 'object' ? { ...ch.resources } : {};
          if (Array.isArray(res.quiz)) {
            res.quiz = res.quiz.filter(Boolean).map(q => ({
              ...q,
              options: Array.isArray(q.options) ? q.options : ['', '', '', '']
            }));
          }
          if (Array.isArray(res.datatable)) {
            res.datatable = res.datatable.filter(Boolean).map(dt => ({
              ...dt,
              columns: Array.isArray(dt.columns) ? dt.columns : [],
              rows: Array.isArray(dt.rows) ? dt.rows : []
            }));
          }
          return { ...ch, resources: res };
        })
      }))
    }))
  }));
  data.config = { ...base.config, ...(data.config || {}) };
  data.config.uiTexts = { ...base.config.uiTexts, ...((data.config && data.config.uiTexts) || {}) };
  if (data.config.homeHoloImage === undefined) data.config.homeHoloImage = "";
  if (data.config.homeVideoDark === undefined) data.config.homeVideoDark = "";
  if (data.config.homeVideoLight === undefined) data.config.homeVideoLight = "";
  if (data.config.welcomePoster === undefined) data.config.welcomePoster = "";
  if (data.config.cloudSyncUrl === undefined) data.config.cloudSyncUrl = "";
  if (data.config.cloudSyncKey === undefined) data.config.cloudSyncKey = "";
  if (typeof data.updatedAt !== 'number') data.updatedAt = 0;
  return data;
}

function getCloudSyncConfig() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramUrl = params.get('sync');
    if (paramUrl) {
      localStorage.setItem(CLOUD_URL_STORAGE_KEY, paramUrl.trim());
    }
  } catch (e) {}

  const url = (appState.data?.config?.cloudSyncUrl || localStorage.getItem(CLOUD_URL_STORAGE_KEY) || '').trim();
  const key = (appState.data?.config?.cloudSyncKey || localStorage.getItem(CLOUD_KEY_STORAGE_KEY) || '').trim();
  return { url, key };
}

function buildCloudSyncHeaders(key, isWrite = false) {
  const headers = {};
  if (isWrite) headers['Content-Type'] = 'application/json';
  if (key) {
    if (key.startsWith('Bearer ') || key.startsWith('Basic ')) {
      headers['Authorization'] = key;
    } else {
      headers['X-Master-Key'] = key;
      headers['X-Access-Key'] = key;
    }
  }
  return headers;
}

function isFirebaseRtdbUrl(rawUrl) {
  const u = String(rawUrl || '').toLowerCase();
  return u.includes('firebaseio.com') || u.includes('firebasedatabase.app');
}

function resolveFirebaseTimestampUrl(rawUrl) {
  const readUrl = resolveCloudReadUrl(rawUrl);
  if (!readUrl || !isFirebaseRtdbUrl(readUrl)) return '';
  const [basePart, queryPart] = readUrl.split('?');
  const tsBase = basePart.replace(/\.json$/i, '') + '/updatedAt.json';
  return queryPart ? `${tsBase}?${queryPart}` : tsBase;
}

function resolveCloudReadUrl(rawUrl) {
  let u = String(rawUrl || '').trim();
  if (!u) return '';
  if (u.includes('firebaseio.com') || u.includes('firebasedatabase.app')) {
    if (!u.endsWith('.json') && !u.includes('.json?')) {
      u = u.replace(/\/$/, '') + '/portal.json';
    }
  }
  if (u.includes('api.jsonbin.io/v3/b/') && !u.includes('/latest')) {
    u = u.replace(/\/$/, '') + '/latest';
  }
  return u;
}

function resolveCloudWriteUrl(rawUrl) {
  let u = String(rawUrl || '').trim();
  if (!u) return '';
  if (u.includes('firebaseio.com') || u.includes('firebasedatabase.app')) {
    if (!u.endsWith('.json') && !u.includes('.json?')) {
      u = u.replace(/\/$/, '') + '/portal.json';
    }
  }
  if (u.includes('api.jsonbin.io/v3/b/')) {
    u = u.replace(/\/latest\/?$/, '');
  }
  return u;
}

function extractRemotePayload(json) {
  if (!json || typeof json !== 'object') return null;
  if (json.record && typeof json.record === 'object') return json.record; // JSONBin v3
  if (json.data && typeof json.data === 'object' && Array.isArray(json.data.classes)) return json.data;
  if (Array.isArray(json.classes)) return json;
  return null;
}

function updateSyncStatusBadge() {
  const btn = document.getElementById('sync-status-btn');
  const label = document.getElementById('sync-status-label');
  if (!btn || !label) return;

  const { url: cloudUrl } = getCloudSyncConfig();
  if (syncState.serverAvailable) {
    syncState.mode = 'server';
    label.textContent = 'Live Sync (Server)';
    btn.className = 'bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 rounded text-xs transition flex items-center gap-1 cursor-pointer';
  } else if (cloudUrl) {
    syncState.mode = 'cloud';
    if (syncState.lastSyncError) {
      label.textContent = 'Cloud Sync Error';
      btn.className = 'bg-rose-700 hover:bg-rose-800 text-white px-2.5 py-1 rounded text-xs transition flex items-center gap-1 cursor-pointer';
      btn.title = syncState.lastSyncError;
    } else {
      label.textContent = 'Live Sync (Cloud)';
      btn.className = 'bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1 rounded text-xs transition flex items-center gap-1 cursor-pointer';
      btn.title = 'Connected to Cloud Sync database';
    }
  } else {
    syncState.mode = 'local';
    label.textContent = 'Local Only (Sync Off)';
    btn.className = 'bg-amber-700 hover:bg-amber-800 text-white px-2.5 py-1 rounded text-xs transition flex items-center gap-1 cursor-pointer';
    btn.title = 'Changes are only saved on this browser until you connect a Cloud Database or publish portal-data.json';
  }
}

function applySharedData(rawData, { fromRemote = false } = {}) {
  const normalized = ensureDataShape(rawData);
  const { url: localCloudUrl, key: localCloudKey } = getCloudSyncConfig();
  if (!normalized.config.cloudSyncUrl && localCloudUrl) normalized.config.cloudSyncUrl = localCloudUrl;
  if (!normalized.config.cloudSyncKey && localCloudKey) normalized.config.cloudSyncKey = localCloudKey;

  const prevPoster = appState.data?.config?.welcomePoster || '';
  appState.data = normalized;
  syncState.lastAppliedTimestamp = normalized.updatedAt || Date.now();

  try {
    localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(appState.data));
    if (normalized.config.welcomePoster) {
      localStorage.setItem(POSTER_STORAGE_KEY, normalized.config.welcomePoster);
    } else if (fromRemote) {
      localStorage.removeItem(POSTER_STORAGE_KEY);
    }
  } catch (e) {}

  updateGlobalBranding();
  updateHoloAdminControls();
  updatePopupAdminStatus();
  updateSyncStatusBadge();

  const newPoster = normalized.config.welcomePoster || '';
  if (fromRemote && newPoster !== prevPoster) {
    if (newPoster) showWelcomeModal(newPoster);
    else closeWelcomePopup();
  }

  const actionModalOpen = !document.getElementById('action-modal')?.classList.contains('hidden');
  const activeTag = document.activeElement?.tagName;
  const userTypingInContent = (activeTag === 'INPUT' || activeTag === 'TEXTAREA') && document.getElementById('app-content')?.contains(document.activeElement);

  if (!actionModalOpen && !userTypingInContent) {
    const scrollY = window.scrollY;
    renderBreadcrumb();
    renderView();
    if (appState.currentView === 'home') {
      requestAnimationFrame(() => window.scrollTo(0, scrollY));
    }
  } else {
    syncHomeBackgroundVideo();
  }
}

async function fetchSharedData({ force = false } = {}) {
  if (syncState.isSyncing) return;
  syncState.isSyncing = true;
  try {
    let remotePayload = null;
    let staticFallbackPayload = null;
    let { url: cloudUrl, key: cloudKey } = getCloudSyncConfig();
    const hasLocalSaved = Boolean(localStorage.getItem(PORTAL_STORAGE_KEY));

    // 1. If no Cloud Sync URL yet on a web host, check static ./portal-data.json first to discover cloudSyncUrl
    if (!cloudUrl && window.location.protocol !== 'file:') {
      try {
        const resp = await fetch(`./portal-data.json?t=${Date.now()}`, { cache: 'no-store' });
        if (resp.ok) {
          const json = await resp.json();
          const parsed = extractRemotePayload(json);
          if (parsed) {
            const staticCloudUrl = (parsed.config?.cloudSyncUrl || '').trim();
            const staticCloudKey = (parsed.config?.cloudSyncKey || '').trim();
            if (staticCloudUrl) {
              cloudUrl = staticCloudUrl;
              cloudKey = staticCloudKey || cloudKey;
              appState.data.config.cloudSyncUrl = staticCloudUrl;
              if (staticCloudKey) appState.data.config.cloudSyncKey = staticCloudKey;
              try {
                localStorage.setItem(CLOUD_URL_STORAGE_KEY, staticCloudUrl);
                if (staticCloudKey) localStorage.setItem(CLOUD_KEY_STORAGE_KEY, staticCloudKey);
              } catch (e) {}
            }
            if (parsed.updatedAt > 0 || (!hasLocalSaved && syncState.lastAppliedTimestamp === 0)) {
              staticFallbackPayload = parsed;
            }
          }
        }
      } catch (err) {}
    }

    // 2. Try Cloud Sync endpoint if configured
    if (cloudUrl) {
      try {
        let shouldFetchFull = true;
        const localTs = typeof appState.data?.updatedAt === 'number' ? appState.data.updatedAt : 0;
        if (!force && localTs > 0 && isFirebaseRtdbUrl(cloudUrl)) {
          const tsUrl = resolveFirebaseTimestampUrl(cloudUrl);
          if (tsUrl) {
            try {
              const tsSep = tsUrl.includes('?') ? '&' : '?';
              const tsResp = await fetch(`${tsUrl}${tsSep}t=${Date.now()}`, {
                headers: buildCloudSyncHeaders(cloudKey, false),
                cache: 'no-store'
              });
              if (tsResp.ok) {
                const remoteTsVal = await tsResp.json();
                if (typeof remoteTsVal === 'number' && remoteTsVal === localTs) {
                  shouldFetchFull = false;
                  syncState.mode = 'cloud';
                  syncState.lastSyncError = '';
                  syncState.lastSyncOkAt = Date.now();
                }
              }
            } catch (e) {}
          }
        }

        if (shouldFetchFull) {
          const readUrl = resolveCloudReadUrl(cloudUrl);
          const sep = readUrl.includes('?') ? '&' : '?';
          const resp = await fetch(`${readUrl}${sep}t=${Date.now()}`, {
            headers: buildCloudSyncHeaders(cloudKey, false),
            cache: 'no-store'
          });
          if (resp.ok) {
            const json = await resp.json();
            const parsedCloud = extractRemotePayload(json);
            if (parsedCloud) remotePayload = parsedCloud;
            syncState.mode = 'cloud';
            syncState.lastSyncError = '';
            syncState.lastSyncOkAt = Date.now();
          } else {
            syncState.lastSyncError = `Cloud read failed (HTTP ${resp.status})`;
          }
        }
      } catch (err) {
        console.warn('Cloud sync fetch failed:', err);
        syncState.lastSyncError = err.message || 'Cloud read network/CORS error';
      }
    }

    // 3. Probe built-in server API (/api/portal-data) once, or poll if server is confirmed
    if (!remotePayload && window.location.protocol !== 'file:' && (!syncState.serverChecked || syncState.serverAvailable)) {
      syncState.serverChecked = true;
      try {
        const resp = await fetch(`/api/portal-data?t=${Date.now()}`, { cache: 'no-store' });
        if (resp.headers.get('X-Gurukulam-Server') === '1') {
          syncState.serverAvailable = true;
        }
        if (resp.ok) {
          const json = await resp.json();
          if (json && json.server === true) syncState.serverAvailable = true;
          remotePayload = extractRemotePayload(json);
        }
      } catch (err) {}
    }

    // 4. Fallback to static published portal-data.json when no cloud/server payload was loaded
    if (!remotePayload && staticFallbackPayload) {
      remotePayload = staticFallbackPayload;
    }

    if (syncState.serverAvailable && !syncState.eventSource && typeof EventSource !== 'undefined') {
      startServerSseListener();
    }

    updateSyncStatusBadge();

    if (remotePayload) {
      const remoteTs = typeof remotePayload.updatedAt === 'number' ? remotePayload.updatedAt : 0;
      const localTs = typeof appState.data?.updatedAt === 'number' ? appState.data.updatedAt : 0;
      const isInitialLoad = !hasLocalSaved && syncState.lastAppliedTimestamp === 0;
      const shouldApply = isInitialLoad || (force
        ? (remoteTs > 0 && remoteTs !== localTs)
        : (remoteTs > localTs || (!appState.isAdmin && remoteTs > 0 && remoteTs !== localTs)));

      if (shouldApply) {
        applySharedData(remotePayload, { fromRemote: true });
      }
    }
  } finally {
    syncState.isSyncing = false;
  }
}

async function pushSharedData(data) {
  const payload = JSON.stringify(data);

  // Broadcast across tabs in same browser
  if (syncChannel) {
    try {
      syncChannel.postMessage({ type: 'data-update', updatedAt: data.updatedAt, data });
    } catch (e) {}
  }

  // Push to built-in server API if available
  if (window.location.protocol !== 'file:' && (!syncState.serverChecked || syncState.serverAvailable)) {
    try {
      const resp = await fetch('/api/portal-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload
      });
      if (resp.ok || resp.headers.get('X-Gurukulam-Server') === '1') {
        syncState.serverAvailable = true;
      }
    } catch (e) {}
  }

  // Push to configured Cloud Sync endpoint
  const { url: cloudUrl, key: cloudKey } = getCloudSyncConfig();
  if (cloudUrl) {
    try {
      const writeUrl = resolveCloudWriteUrl(cloudUrl);
      let resp = await fetch(writeUrl, {
        method: 'PUT',
        headers: buildCloudSyncHeaders(cloudKey, true),
        body: payload
      });
      if (!resp.ok) {
        resp = await fetch(writeUrl, {
          method: 'POST',
          headers: buildCloudSyncHeaders(cloudKey, true),
          body: payload
        });
      }
      if (resp.ok) {
        syncState.lastSyncError = '';
        syncState.lastSyncOkAt = Date.now();
      } else {
        const errText = await resp.text().catch(() => '');
        syncState.lastSyncError = `Cloud save failed (HTTP ${resp.status})${errText ? ': ' + errText.slice(0, 120) : ''}`;
        console.warn(syncState.lastSyncError);
      }
    } catch (err) {
      syncState.lastSyncError = err.message || 'Cloud save network/CORS error';
      console.warn('Cloud sync push failed:', err);
    }
  }

  updateSyncStatusBadge();
  return !syncState.lastSyncError;
}

async function tryUploadFileToServer(file) {
  if (!file || window.location.protocol === 'file:') return null;
  if (!syncState.serverAvailable) {
    try {
      const probe = await fetch(`/api/portal-data?t=${Date.now()}`, { cache: 'no-store' });
      if (probe.headers.get('X-Gurukulam-Server') === '1') syncState.serverAvailable = true;
    } catch (e) {}
  }
  if (!syncState.serverAvailable) return null;
  try {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name || 'file')
      },
      body: file
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return json && json.url ? json.url : null;
  } catch (e) {
    return null;
  }
}

function startServerSseListener() {
  if (syncState.eventSource || window.location.protocol === 'file:' || typeof EventSource === 'undefined') return;
  try {
    const es = new EventSource('/api/events');
    es.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg && msg.type === 'portal-update') {
          fetchSharedData({ force: true });
        }
      } catch (e) {}
    };
    es.onerror = () => {
      es.close();
      syncState.eventSource = null;
    };
    syncState.eventSource = es;
  } catch (e) {}
}

function initSharedStateSync() {
  fetchSharedData({ force: true });

  // Cross-tab BroadcastChannel sync
  if (syncChannel) {
    syncChannel.onmessage = (evt) => {
      const msg = evt.data;
      if (msg && msg.type === 'data-update' && msg.data) {
        if ((msg.updatedAt || 0) !== (appState.data?.updatedAt || 0)) {
          applySharedData(msg.data, { fromRemote: true });
        }
      }
    };
  }

  // Cross-tab localStorage fallback event
  window.addEventListener('storage', (e) => {
    if (e.key === PORTAL_STORAGE_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        if ((parsed.updatedAt || 0) !== (appState.data?.updatedAt || 0)) {
          applySharedData(parsed, { fromRemote: true });
        }
      } catch (err) {}
    }
  });

  // Periodic polling for Cloud Sync / server updates across devices
  if (syncState.pollTimer) clearInterval(syncState.pollTimer);
  syncState.pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      const { url } = getCloudSyncConfig();
      if (url || syncState.serverAvailable) {
        fetchSharedData({ force: false });
      }
    }
  }, 5000);

  window.addEventListener('focus', () => fetchSharedData({ force: false }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') fetchSharedData({ force: false });
  });
}

function exportPortalDataJson() {
  const payload = JSON.stringify(appState.data, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'portal-data.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 100);
}

async function pushCurrentDataToCloud() {
  const urlInput = document.getElementById('f-cloud-sync-url');
  const keyInput = document.getElementById('f-cloud-sync-key');
  if (urlInput) {
    const nextUrl = urlInput.value.trim();
    const nextKey = (keyInput?.value || '').trim();
    appState.data.config.cloudSyncUrl = nextUrl;
    appState.data.config.cloudSyncKey = nextKey;
    if (nextUrl) localStorage.setItem(CLOUD_URL_STORAGE_KEY, nextUrl);
    else localStorage.removeItem(CLOUD_URL_STORAGE_KEY);
    if (nextKey) localStorage.setItem(CLOUD_KEY_STORAGE_KEY, nextKey);
    else localStorage.removeItem(CLOUD_KEY_STORAGE_KEY);
  }
  const { url } = getCloudSyncConfig();
  if (!url && !syncState.serverAvailable) {
    alert('Enter a Cloud Sync JSON URL first (e.g. Firebase Realtime Database .json URL), or download portal-data.json to commit to GitHub.');
    return;
  }
  appState.data = ensureDataShape(appState.data);
  appState.data.updatedAt = Date.now();
  try { localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(appState.data)); } catch (e) {}
  const ok = await pushSharedData(appState.data);
  const feedbackEl = document.getElementById('sync-modal-feedback');
  if (feedbackEl) {
    if (ok) {
      feedbackEl.className = 'p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300 font-semibold';
      feedbackEl.textContent = 'Pushed successfully! All users on other devices connected to this endpoint will receive the update.';
    } else {
      feedbackEl.className = 'p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 font-semibold';
      feedbackEl.textContent = syncState.lastSyncError || 'Push failed. Check your database URL, API key, or CORS/permission rules.';
    }
    feedbackEl.classList.remove('hidden');
  }
}

function copyShareableSyncLink() {
  const { url } = getCloudSyncConfig();
  const base = window.location.origin + window.location.pathname;
  const shareUrl = url ? `${base}?sync=${encodeURIComponent(url)}` : base;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(shareUrl).then(() => {
      alert('Shareable link copied to clipboard!');
    }).catch(() => prompt('Copy this shareable link:', shareUrl));
  } else {
    prompt('Copy this shareable link:', shareUrl);
  }
}

function loadState() {
  const saved = localStorage.getItem(PORTAL_STORAGE_KEY);
  if (saved) {
    try { appState.data = ensureDataShape(JSON.parse(saved)); } catch (e) { console.error(e); appState.data = ensureDataShape(INITIAL_DATA); }
  } else {
    appState.data = ensureDataShape(INITIAL_DATA);
  }

  // Migrate legacy standalone welcome poster into unified config
  const legacyPoster = localStorage.getItem(POSTER_STORAGE_KEY);
  if (legacyPoster && !appState.data.config.welcomePoster) {
    appState.data.config.welcomePoster = legacyPoster;
  }

  const { url: cloudUrl, key: cloudKey } = getCloudSyncConfig();
  if (cloudUrl) appState.data.config.cloudSyncUrl = cloudUrl;
  if (cloudKey) appState.data.config.cloudSyncKey = cloudKey;

  if (localStorage.getItem('newgurukulam_admin') === 'true') appState.isAdmin = true;
  const savedTheme = localStorage.getItem('newgurukulam_theme');
  appState.theme = (savedTheme === 'dark' || savedTheme === 'light') ? savedTheme : getDeviceTheme();
  applyTheme();
  applyCursorMode();
  updateGlobalBranding();
  updateSyncStatusBadge();
}

function saveData() {
  appState.data = ensureDataShape(appState.data);
  appState.data.updatedAt = Date.now();
  try {
    localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(appState.data));
  } catch (e) {
    console.warn('LocalStorage save failed (quota exceeded):', e);
  }
  pushSharedData(appState.data);
}

function resetToDefaults() {
  if (confirm("Reset all classes, subjects, branding, and all customized texts to defaults?")) {
    const cloudUrl = appState.data?.config?.cloudSyncUrl || '';
    const cloudKey = appState.data?.config?.cloudSyncKey || '';
    appState.data = ensureDataShape(INITIAL_DATA);
    appState.data.config.cloudSyncUrl = cloudUrl;
    appState.data.config.cloudSyncKey = cloudKey;
    localStorage.removeItem(POSTER_STORAGE_KEY);
    saveData();
    updateGlobalBranding();
    updateHoloAdminControls();
    updatePopupAdminStatus();
    closeWelcomePopup();
    renderBreadcrumb();
    renderView();
  }
}

function updateGlobalBranding() {
  const brandSpan = document.getElementById('app-brand-title');
  if (brandSpan) brandSpan.textContent = appState.data.config?.brandName || "New GURUKULAM";

  const logoImg = document.getElementById('header-logo-img');
  const logoIconWrap = document.getElementById('header-logo-icon-wrap');
  const logoUrl = appState.data.config?.logoUrl;
  if (logoImg && logoIconWrap) {
    if (logoUrl) {
      const info = extractGoogleDriveInfo(logoUrl);
      logoImg.dataset.fallbackStep = '0';
      logoImg.onerror = info.isDrive && info.id ? () => handleDriveImgError(logoImg, info.id) : null;
      logoImg.src = resolveDriveImageUrl(logoUrl);
      logoImg.classList.remove('hidden');
      logoIconWrap.classList.add('hidden');
    } else {
      logoImg.classList.add('hidden');
      logoIconWrap.classList.remove('hidden');
    }
  }
}

// --- BACKGROUND ANIMATION TOGGLE ---
if (appState.bgEnabled === undefined) {
  appState.bgEnabled = localStorage.getItem('newgurukulam_bg') !== 'false';
}

function toggleBackground() {
  appState.bgEnabled = !appState.bgEnabled;
  localStorage.setItem('newgurukulam_bg', appState.bgEnabled);
  applyBackgroundState();
}

function applyBackgroundState() {
  const bgStatus = document.getElementById('bg-status');
  const glCanvas = document.getElementById('galaxy-canvas');
  const dotCanvas = document.getElementById('dot-grid-canvas');

  if (bgStatus) {
    bgStatus.textContent = appState.bgEnabled ? 'ON' : 'OFF';
    bgStatus.className = appState.bgEnabled
      ? 'text-indigo-600 dark:text-amber-400 font-bold'
      : 'text-rose-500 font-bold';
  }

  if (!appState.bgEnabled) {
    if (glCanvas) glCanvas.style.display = 'none';
    if (dotCanvas) dotCanvas.style.display = 'none';
  }
}

applyBackgroundState();

// --- THEME MANAGEMENT ---
function toggleTheme() {
  appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('newgurukulam_theme', appState.theme);
  applyTheme();
}

if (window.matchMedia) {
  const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemThemeChange = (e) => {
    const savedTheme = localStorage.getItem('newgurukulam_theme');
    if (savedTheme !== 'dark' && savedTheme !== 'light') {
      appState.theme = e.matches ? 'dark' : 'light';
      applyTheme();
    }
  };
  if (systemThemeQuery.addEventListener) systemThemeQuery.addEventListener('change', onSystemThemeChange);
  else if (systemThemeQuery.addListener) systemThemeQuery.addListener(onSystemThemeChange);
}

function applyTheme() {
  const html = document.documentElement;
  const icon = document.getElementById('theme-icon');
  if (appState.theme === 'dark') {
    html.classList.add('dark');
    if (icon) icon.className = "fa-solid fa-sun text-yellow-400";
  } else {
    html.classList.remove('dark');
    if (icon) icon.className = "fa-solid fa-moon text-slate-700";
  }
  if (appState.currentView === 'home') {
    renderHomeView(document.getElementById('app-content'));
  } else {
    syncHomeBackgroundVideo();
  }
}

// --- AUTH MANAGEMENT ---
function openAdminModal() {
  if (appState.isAdmin) logoutAdmin();
  else document.getElementById('admin-login-modal').classList.remove('hidden');
}

function closeAdminModal() {
  document.getElementById('admin-login-modal').classList.add('hidden');
  document.getElementById('admin-login-error').classList.add('hidden');
}

function handleAdminLogin(e) {
  e.preventDefault();
  const val = document.getElementById('admin-password-input').value;
  if (val === '7655') {
    appState.isAdmin = true;
    localStorage.setItem('newgurukulam_admin', 'true');
    closeAdminModal();
    updateAdminUI();
    renderView();
  } else {
    document.getElementById('admin-login-error').classList.remove('hidden');
  }
}

function logoutAdmin() {
  appState.isAdmin = false;
  localStorage.setItem('newgurukulam_admin', 'false');
  updateAdminUI();
  renderView();
}

// --- EXTRAS SECTION: POMODORO TIMER ---
const DEFAULT_POMODORO_DURATIONS = { focus: 25, short: 5, long: 15 };
let pomodoroState = {
  mode: 'focus',
  durations: { ...DEFAULT_POMODORO_DURATIONS },
  remainingSeconds: 25 * 60,
  isRunning: false,
  intervalId: null,
  completedCount: 0,
  soundEnabled: true,
  taskLabel: '',
  isSectionOpen: false,
  floatVisible: false
};

(function loadPomodoroPrefs() {
  try {
    const savedDurations = localStorage.getItem('newgurukulam_pomodoro_durations');
    if (savedDurations) {
      const parsed = JSON.parse(savedDurations);
      pomodoroState.durations = {
        focus: Math.max(1, Math.min(120, parseInt(parsed.focus || 25, 10))),
        short: Math.max(1, Math.min(60, parseInt(parsed.short || 5, 10))),
        long: Math.max(1, Math.min(90, parseInt(parsed.long || 15, 10)))
      };
    }
    const savedCount = parseInt(localStorage.getItem('newgurukulam_pomodoro_count') || '0', 10);
    if (!isNaN(savedCount)) pomodoroState.completedCount = savedCount;
    pomodoroState.remainingSeconds = pomodoroState.durations.focus * 60;
  } catch (e) {}
})();

function savePomodoroPrefs() {
  try {
    localStorage.setItem('newgurukulam_pomodoro_durations', JSON.stringify(pomodoroState.durations));
    localStorage.setItem('newgurukulam_pomodoro_count', String(pomodoroState.completedCount));
  } catch (e) {}
}

function getPomodoroModeMeta(mode) {
  switch (mode) {
    case 'short': return { label: 'Short Break', color: '#10b981', badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30' };
    case 'long': return { label: 'Long Break', color: '#0ea5e9', badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30' };
    default: return { label: 'Focus Session', color: '#ef4444', badge: 'bg-brand-500/15 text-brand-600 dark:text-brand-300 border-brand-500/30' };
  }
}

function formatMMSS(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function playPomodoroChime() {
  if (!pomodoroState.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.48);
    });
  } catch (e) {}
}

function setPomodoroMode(mode) {
  if (!['focus', 'short', 'long'].includes(mode)) return;
  if (pomodoroState.intervalId) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
  }
  pomodoroState.isRunning = false;
  pomodoroState.mode = mode;
  pomodoroState.remainingSeconds = pomodoroState.durations[mode] * 60;
  updatePomodoroDOM();
}

function togglePomodoroSection(forceOpen = null) {
  pomodoroState.isSectionOpen = forceOpen !== null ? Boolean(forceOpen) : !pomodoroState.isSectionOpen;
  const panel = document.getElementById('extras-pomodoro-panel');
  const btn = document.getElementById('extras-pomodoro-btn');
  const chevron = document.getElementById('extras-pomodoro-chevron');
  const actionLabel = document.getElementById('extras-pomodoro-btn-label');

  if (panel) {
    panel.classList.toggle('hidden', !pomodoroState.isSectionOpen);
  }
  if (chevron) {
    chevron.style.transform = pomodoroState.isSectionOpen ? 'rotate(180deg)' : 'rotate(0deg)';
  }
  if (actionLabel) {
    actionLabel.textContent = pomodoroState.isSectionOpen ? 'Hide Pomodoro' : 'Open Pomodoro';
  }
  if (btn) {
    btn.setAttribute('aria-expanded', pomodoroState.isSectionOpen ? 'true' : 'false');
  }
  initClassCards3D();
  updatePomodoroDOM();
}

function closePomodoroFloat() {
  pomodoroState.floatVisible = false;
  updatePomodoroDOM();
}

function openPomodoroFromFloat() {
  pomodoroState.isSectionOpen = true;
  scrollToSection('extras-section');
  requestAnimationFrame(() => {
    togglePomodoroSection(true);
  });
}

function togglePomodoroTimer() {
  if (pomodoroState.isRunning) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
    pomodoroState.isRunning = false;
    updatePomodoroDOM();
    return;
  }

  pomodoroState.isRunning = true;
  pomodoroState.floatVisible = true;
  pomodoroState.intervalId = setInterval(() => {
    if (pomodoroState.remainingSeconds > 0) {
      pomodoroState.remainingSeconds -= 1;
      updatePomodoroDOM();
    } else {
      completePomodoroPhase();
    }
  }, 1000);
  updatePomodoroDOM();
}

function completePomodoroPhase() {
  clearInterval(pomodoroState.intervalId);
  pomodoroState.intervalId = null;
  pomodoroState.isRunning = false;
  playPomodoroChime();

  if (pomodoroState.mode === 'focus') {
    pomodoroState.completedCount += 1;
    savePomodoroPrefs();
    const nextMode = pomodoroState.completedCount % 4 === 0 ? 'long' : 'short';
    pomodoroState.mode = nextMode;
  } else {
    pomodoroState.mode = 'focus';
  }
  pomodoroState.remainingSeconds = pomodoroState.durations[pomodoroState.mode] * 60;
  updatePomodoroDOM();
}

function resetPomodoroTimer() {
  if (pomodoroState.intervalId) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
  }
  pomodoroState.isRunning = false;
  pomodoroState.remainingSeconds = pomodoroState.durations[pomodoroState.mode] * 60;
  updatePomodoroDOM();
}

function skipPomodoroPhase() {
  if (pomodoroState.intervalId) {
    clearInterval(pomodoroState.intervalId);
    pomodoroState.intervalId = null;
  }
  pomodoroState.isRunning = false;
  pomodoroState.mode = pomodoroState.mode === 'focus' ? 'short' : 'focus';
  pomodoroState.remainingSeconds = pomodoroState.durations[pomodoroState.mode] * 60;
  updatePomodoroDOM();
}

function updatePomodoroDuration(mode, value) {
  const mins = Math.max(1, Math.min(120, parseInt(value || 1, 10)));
  pomodoroState.durations[mode] = mins;
  savePomodoroPrefs();
  if (pomodoroState.mode === mode && !pomodoroState.isRunning) {
    pomodoroState.remainingSeconds = mins * 60;
  }
  updatePomodoroDOM();
}

function applyPomodoroPreset(focusMins, shortMins, longMins) {
  pomodoroState.durations = { focus: focusMins, short: shortMins, long: longMins };
  savePomodoroPrefs();
  if (!pomodoroState.isRunning) {
    pomodoroState.remainingSeconds = pomodoroState.durations[pomodoroState.mode] * 60;
  }
  const fIn = document.getElementById('pomo-input-focus');
  const sIn = document.getElementById('pomo-input-short');
  const lIn = document.getElementById('pomo-input-long');
  if (fIn) fIn.value = focusMins;
  if (sIn) sIn.value = shortMins;
  if (lIn) lIn.value = longMins;
  updatePomodoroDOM();
}

function togglePomodoroSound() {
  pomodoroState.soundEnabled = !pomodoroState.soundEnabled;
  updatePomodoroDOM();
}

function resetPomodoroCount() {
  pomodoroState.completedCount = 0;
  savePomodoroPrefs();
  updatePomodoroDOM();
}

function updatePomodoroDOM() {
  const timeEl = document.getElementById('pomodoro-time-display');
  const modeBadge = document.getElementById('pomodoro-mode-badge');
  const ringEl = document.getElementById('pomodoro-ring-progress');
  const toggleBtn = document.getElementById('pomodoro-toggle-btn');
  const countEl = document.getElementById('pomodoro-completed-count');
  const soundBtn = document.getElementById('pomodoro-sound-btn');

  const meta = getPomodoroModeMeta(pomodoroState.mode);
  const formatted = formatMMSS(pomodoroState.remainingSeconds);

  if (pomodoroState.isRunning) {
    document.title = `${formatted} • ${meta.label} — ${appState.data.config?.brandName || 'New GURUKULAM'}`;
  } else {
    document.title = `${appState.data.config?.brandName || 'New GURUKULAM'} - Smart Learning Portal`;
  }

  if (timeEl) timeEl.textContent = formatted;
  if (modeBadge) {
    modeBadge.textContent = meta.label;
    modeBadge.className = `inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${meta.badge}`;
  }

  if (ringEl) {
    const total = Math.max(1, pomodoroState.durations[pomodoroState.mode] * 60);
    const radius = 104;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.max(0, Math.min(1, pomodoroState.remainingSeconds / total));
    ringEl.style.strokeDasharray = `${circumference}`;
    ringEl.style.strokeDashoffset = `${circumference * (1 - progress)}`;
    ringEl.style.stroke = meta.color;
  }

  if (toggleBtn) {
    toggleBtn.innerHTML = pomodoroState.isRunning
      ? `<i class="fa-solid fa-pause"></i> <span>Pause</span>`
      : `<i class="fa-solid fa-play"></i> <span>Start</span>`;
  }

  if (countEl) countEl.textContent = String(pomodoroState.completedCount);

  if (soundBtn) {
    soundBtn.innerHTML = pomodoroState.soundEnabled
      ? `<i class="fa-solid fa-volume-high text-emerald-500"></i> <span>Sound On</span>`
      : `<i class="fa-solid fa-volume-xmark text-slate-400"></i> <span>Muted</span>`;
  }

  document.querySelectorAll('[data-pomo-tab]').forEach(btn => {
    const active = btn.dataset.pomoTab === pomodoroState.mode;
    btn.className = `px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
      active
        ? 'bg-brand-600 text-white shadow-md'
        : 'bg-slate-100 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
    }`;
  });

  // Update Extras launch button status badge
  const btnStatusEl = document.getElementById('extras-pomodoro-status');
  if (btnStatusEl) {
    btnStatusEl.textContent = pomodoroState.isRunning
      ? `${formatted} • Running`
      : (pomodoroState.isSectionOpen ? `${formatted} • Active` : 'Click to launch');
  }

  // Update small floating Pomodoro widget
  const floatEl = document.getElementById('pomodoro-floating-widget');
  if (floatEl) {
    floatEl.classList.toggle('hidden', !pomodoroState.floatVisible);
    const floatTime = document.getElementById('pomo-float-time');
    const floatMode = document.getElementById('pomo-float-mode');
    const floatDot = document.getElementById('pomo-float-dot');
    const floatToggleBtn = document.getElementById('pomo-float-toggle-btn');

    if (floatTime) floatTime.textContent = formatted;
    if (floatMode) floatMode.textContent = meta.label;
    if (floatDot) {
      floatDot.style.backgroundColor = meta.color;
      floatDot.classList.toggle('animate-pulse', pomodoroState.isRunning);
    }
    if (floatToggleBtn) {
      floatToggleBtn.innerHTML = pomodoroState.isRunning
        ? '<i class="fa-solid fa-pause"></i>'
        : '<i class="fa-solid fa-play"></i>';
      floatToggleBtn.title = pomodoroState.isRunning ? 'Pause Timer' : 'Resume Timer';
    }
  }
}

function buildExtrasSectionHtml() {
  const meta = getPomodoroModeMeta(pomodoroState.mode);
  const radius = 104;
  const circumference = 2 * Math.PI * radius;

  return `
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/25 text-brand-600 dark:text-brand-300 text-[11px] font-bold mb-2">
          <i class="fa-solid fa-sparkles"></i> Study Productivity Tools
        </div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">Extras</h1>
        <p class="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-0.5">Choose a study productivity tool below to get started.</p>
      </div>
    </div>

    <!-- Extras Launcher Buttons -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 class-card-grid">
      <button id="extras-pomodoro-btn" type="button" onclick="togglePomodoroSection()" aria-expanded="${pomodoroState.isSectionOpen ? 'true' : 'false'}" class="text-left bg-white dark:bg-slate-800/95 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-700/80 class-card-3d cursor-pointer group">
        <div class="class-card-3d__glare"></div>
        <div class="class-card-3d__body flex items-center justify-between gap-4">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md badge-3d group-hover:scale-105 transition">
              <i class="fa-solid fa-stopwatch"></i>
            </div>
            <div>
              <h2 class="text-base font-extrabold text-slate-900 dark:text-white">Pomodoro Timer</h2>
              <p id="extras-pomodoro-status" class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                ${pomodoroState.isRunning ? `${formatMMSS(pomodoroState.remainingSeconds)} • Running` : (pomodoroState.isSectionOpen ? `${formatMMSS(pomodoroState.remainingSeconds)} • Active` : 'Click to launch')}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span id="extras-pomodoro-btn-label" class="px-3 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-900/40 text-brand-600 dark:text-brand-300 text-xs font-bold">
              ${pomodoroState.isSectionOpen ? 'Hide Pomodoro' : 'Open Pomodoro'}
            </span>
            <i id="extras-pomodoro-chevron" class="fa-solid fa-chevron-down text-xs text-slate-400 transition-transform duration-200" style="transform: ${pomodoroState.isSectionOpen ? 'rotate(180deg)' : 'rotate(0deg)'}"></i>
          </div>
        </div>
      </button>
    </div>

    <!-- Collapsible Pomodoro Section (Visible after clicking Pomodoro button) -->
    <div id="extras-pomodoro-panel" class="${pomodoroState.isSectionOpen ? '' : 'hidden'} mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 class-card-grid">
      <!-- Pomodoro Timer Card -->
      <div class="lg:col-span-7 bg-white dark:bg-slate-800/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 dark:border-slate-700/80 class-card-3d">
        <div class="class-card-3d__glare"></div>
        <div class="class-card-3d__body flex flex-col items-center text-center space-y-6">
          <div class="w-full flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <div class="w-9 h-9 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center text-lg badge-3d">
                <i class="fa-solid fa-stopwatch"></i>
              </div>
              <div class="text-left">
                <h2 class="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight">Pomodoro Timer</h2>
                <p class="text-[11px] text-slate-400">Timed focus intervals & restorative breaks</p>
              </div>
            </div>
            <span id="pomodoro-mode-badge" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${meta.badge}">
              ${meta.label}
            </span>
          </div>

          <!-- Mode Switcher -->
          <div class="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700">
            <button type="button" data-pomo-tab="focus" onclick="setPomodoroMode('focus')" class="px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer">Focus</button>
            <button type="button" data-pomo-tab="short" onclick="setPomodoroMode('short')" class="px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer">Short Break</button>
            <button type="button" data-pomo-tab="long" onclick="setPomodoroMode('long')" class="px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer">Long Break</button>
          </div>

          <!-- Circular Countdown Ring -->
          <div class="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center">
            <svg class="w-full h-full" viewBox="0 0 240 240">
              <circle cx="120" cy="120" r="${radius}" fill="none" stroke="currentColor" stroke-width="12" class="text-slate-200 dark:text-slate-700/60" />
              <circle id="pomodoro-ring-progress" cx="120" cy="120" r="${radius}" fill="none" stroke="${meta.color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="0" class="pomodoro-ring-progress" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center">
              <span id="pomodoro-time-display" class="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                ${formatMMSS(pomodoroState.remainingSeconds)}
              </span>
              <span class="text-[11px] font-semibold uppercase tracking-widest text-slate-400 mt-1">Minutes : Seconds</span>
            </div>
          </div>

          <!-- Task Label -->
          <div class="w-full max-w-sm">
            <input type="text" value="${pomodoroState.taskLabel || ''}" oninput="pomodoroState.taskLabel = this.value" placeholder="What chapter or topic are you studying?" class="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-xs sm:text-sm text-center text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-brand-500" />
          </div>

          <!-- Controls -->
          <div class="flex flex-wrap items-center justify-center gap-3">
            <button id="pomodoro-toggle-btn" type="button" onclick="togglePomodoroTimer()" class="px-7 py-3 rounded-2xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white font-extrabold text-sm shadow-lg shadow-brand-600/25 flex items-center gap-2 cursor-pointer btn-3d">
              <i class="fa-solid fa-play"></i> <span>Start</span>
            </button>
            <button type="button" onclick="resetPomodoroTimer()" class="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer btn-3d" title="Reset Timer">
              <i class="fa-solid fa-rotate-left"></i> <span>Reset</span>
            </button>
            <button type="button" onclick="skipPomodoroPhase()" class="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer btn-3d" title="Skip to Next Phase">
              <i class="fa-solid fa-forward-step"></i> <span>Skip</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Settings & Session Tracker Card -->
      <div class="lg:col-span-5 bg-white dark:bg-slate-800/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 dark:border-slate-700/80 class-card-3d flex flex-col justify-between">
        <div class="class-card-3d__glare"></div>
        <div class="class-card-3d__body space-y-6">
          <div class="flex items-center justify-between">
            <h3 class="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <i class="fa-solid fa-sliders text-indigo-500"></i> Timer Settings
            </h3>
            <button id="pomodoro-sound-btn" type="button" onclick="togglePomodoroSound()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 cursor-pointer">
              <i class="fa-solid fa-volume-high text-emerald-500"></i> <span>Sound On</span>
            </button>
          </div>

          <!-- Completed Sessions -->
          <div class="p-4 rounded-2xl bg-gradient-to-br from-brand-500/10 via-indigo-500/10 to-purple-500/10 border border-brand-500/20 flex items-center justify-between">
            <div>
              <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Completed Focus Sessions</p>
              <p id="pomodoro-completed-count" class="text-3xl font-black text-slate-900 dark:text-white mt-0.5">${pomodoroState.completedCount}</p>
            </div>
            <button type="button" onclick="resetPomodoroCount()" class="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-500 border border-slate-200 dark:border-slate-700 cursor-pointer">
              Reset Count
            </button>
          </div>

          <!-- Duration Inputs -->
          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">Focus (min)</label>
              <input id="pomo-input-focus" type="number" min="1" max="120" value="${pomodoroState.durations.focus}" onchange="updatePomodoroDuration('focus', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-bold text-center text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">Short (min)</label>
              <input id="pomo-input-short" type="number" min="1" max="60" value="${pomodoroState.durations.short}" onchange="updatePomodoroDuration('short', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-bold text-center text-slate-900 dark:text-white" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">Long (min)</label>
              <input id="pomo-input-long" type="number" min="1" max="90" value="${pomodoroState.durations.long}" onchange="updatePomodoroDuration('long', this.value)" class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-bold text-center text-slate-900 dark:text-white" />
            </div>
          </div>

          <!-- Quick Presets -->
          <div class="space-y-2">
            <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Quick Presets</p>
            <div class="grid grid-cols-3 gap-2">
              <button type="button" onclick="applyPomodoroPreset(25, 5, 15)" class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-brand-500 hover:text-white text-xs font-bold transition cursor-pointer">
                25 / 5<br><span class="text-[10px] font-normal opacity-75">Classic</span>
              </button>
              <button type="button" onclick="applyPomodoroPreset(50, 10, 20)" class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-brand-500 hover:text-white text-xs font-bold transition cursor-pointer">
                50 / 10<br><span class="text-[10px] font-normal opacity-75">Deep Study</span>
              </button>
              <button type="button" onclick="applyPomodoroPreset(15, 3, 10)" class="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-brand-500 hover:text-white text-xs font-bold transition cursor-pointer">
                15 / 3<br><span class="text-[10px] font-normal opacity-75">Sprint</span>
              </button>
            </div>
          </div>

          <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            <strong class="text-slate-700 dark:text-slate-200">How it works:</strong> Study with full focus for one interval, take a short break, and after 4 focus sessions enjoy a longer break. Timer keeps running even if you browse chapters!
          </div>
        </div>
      </div>
    </div>
  `;
}

function updateHeaderOffset() {
  const header = document.getElementById('main-header') || document.querySelector('header');
  if (!header) return;
  document.documentElement.style.setProperty('--header-h', `${header.offsetHeight}px`);
}

function initHeaderOffsetObserver() {
  const header = document.getElementById('main-header') || document.querySelector('header');
  if (!header) return;
  updateHeaderOffset();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => updateHeaderOffset());
    ro.observe(header);
  }
  window.addEventListener('resize', updateHeaderOffset, { passive: true });
}

function updateAdminUI() {
  const bar = document.getElementById('admin-bar');
  const text = document.getElementById('admin-btn-text');
  const icon = document.getElementById('admin-btn-icon');
  const dot = document.getElementById('admin-active-dot');
  if (appState.isAdmin) {
    if (bar) bar.classList.remove('hidden');
    if (text) text.textContent = "Exit Admin";
    if (icon) icon.className = "fa-solid fa-lock-open text-emerald-500 w-4 text-center";
    if (dot) dot.classList.remove('hidden');
    updateHoloAdminControls();
  } else {
    if (bar) bar.classList.add('hidden');
    if (text) text.textContent = "Admin Login";
    if (icon) icon.className = "fa-solid fa-lock text-amber-500 w-4 text-center";
    if (dot) dot.classList.add('hidden');
  }
  updateHeaderOffset();
}

// --- NAVIGATION ROUTER & BREADCRUMBS ---
function navigateTo(view, classId = null, mediumId = null, subjectId = null, chapterId = null) {
  if (view === 'classes') {
    scrollToSection('portal-overview');
    return;
  }
  appState.currentView = view;
  if (classId !== null) appState.selectedClassId = classId;
  if (mediumId !== null) appState.selectedMediumId = mediumId;
  if (subjectId !== null) appState.selectedSubjectId = subjectId;
  if (chapterId !== null) {
    if (appState.selectedChapterId !== chapterId) {
      chatHistories = {};
      resetFlashcardStudyState(chapterId);
    }
    appState.selectedChapterId = chapterId;
  }
  renderBreadcrumb();
  renderView();
  window.scrollTo(0, 0);
}

const HOME_SECTIONS = [
  { id: 'home-section', label: 'Home', icon: 'fa-house' },
  { id: 'portal-overview', label: 'Classes & Hubs', icon: 'fa-layer-group' },
  { id: 'extras-section', label: 'Extras', icon: 'fa-stopwatch' },
  { id: 'about-section', label: 'About', icon: 'fa-circle-info' }
];

let activeSectionId = 'home-section';

function renderBreadcrumb() {
  const container = document.getElementById('breadcrumb');
  if (!container) return;

  container.innerHTML = HOME_SECTIONS.map(sec => {
    const isActive = appState.currentView === 'home' && activeSectionId === sec.id;
    return `
      <button type="button" data-section-id="${sec.id}" onclick="scrollToSection('${sec.id}')" class="liquid-glass-nav-btn ${isActive ? 'is-active' : ''} px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
        <i class="fa-solid ${sec.icon} text-[11px]"></i>
        <span>${sec.label}</span>
      </button>
    `;
  }).join('');
}

function setActiveSectionPill(sectionId) {
  activeSectionId = sectionId;
  const container = document.getElementById('breadcrumb');
  if (!container) return;
  container.querySelectorAll('[data-section-id]').forEach(btn => {
    const match = appState.currentView === 'home' && btn.dataset.sectionId === sectionId;
    btn.classList.toggle('is-active', match);
  });
}

function scrollToSection(sectionId) {
  const wasHome = appState.currentView === 'home';
  const performScroll = (smooth) => {
    if (sectionId === 'home-section') {
      if (smooth) window.scrollTo({ top: 0, behavior: 'smooth' });
      else window.scrollTo(0, 0);
    } else {
      const target = document.getElementById(sectionId);
      if (target) {
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY);
        if (smooth) window.scrollTo({ top, behavior: 'smooth' });
        else window.scrollTo(0, top);
      }
    }
    setActiveSectionPill(sectionId);
  };

  if (!wasHome) {
    appState.currentView = 'home';
    renderBreadcrumb();
    renderView();
    requestAnimationFrame(() => performScroll(false));
  } else {
    performScroll(true);
  }
}

window.addEventListener('scroll', () => {
  if (appState.currentView !== 'home') return;
  const overview = document.getElementById('portal-overview');
  const extras = document.getElementById('extras-section');
  const about = document.getElementById('about-section');
  if (!overview) return;
  const threshold = window.innerHeight * 0.45;
  let nextActive = 'home-section';
  if (about && about.getBoundingClientRect().top <= threshold) {
    nextActive = 'about-section';
  } else if (extras && extras.getBoundingClientRect().top <= threshold) {
    nextActive = 'extras-section';
  } else if (overview.getBoundingClientRect().top <= threshold) {
    nextActive = 'portal-overview';
  }
  if (nextActive !== activeSectionId) {
    setActiveSectionPill(nextActive);
  }
}, { passive: true });

function setMainLayout(isHome) {
  const main = document.getElementById('app-content');
  if (!main) return;
  updateHeaderOffset();
  main.className = isHome
    ? 'flex-grow w-full overflow-visible'
    : 'app-main-padded flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-8 overflow-visible';
}

function renderView() {
  disposeAll3DModelViewers();
  const main = document.getElementById('app-content');
  setMainLayout(appState.currentView === 'home');
  switch (appState.currentView) {
    case 'home': renderHomeView(main); break;
    case 'classes': renderClassesView(main); break;
    case 'mediums': renderMediumsView(main); break;
    case 'subjects': renderSubjectsView(main); break;
    case 'chapters': renderChaptersView(main); break;
    case 'chapter-detail': renderChapterDetailView(main); break;
  }
  initClassCards3D();
  hydrateIDBElements();
  initAll3DModelViewers();
  bindFlashcardTilt();
  updatePomodoroDOM();
}

// --- HOME SECTION & MEDIA CONTROLS ---
function quickStartClass10() {
  const cls10 = appState.data.classes.find(c =>
    c.id === 'cls-10' ||
    (c.name && c.name.toLowerCase().includes('10'))
  ) || appState.data.classes[0];

  if (cls10) {
    navigateTo('mediums', cls10.id);
  } else {
    navigateTo('classes');
  }
}

const homeVideoLoopState = {
  currentUrl: '',
  activeLayer: 'a',
  rafId: null,
  isCrossfading: false,
  fallbackLoop: false,
  sessionToken: 0,
  lastError: ''
};

function stopHomeVideoLoop() {
  homeVideoLoopState.sessionToken += 1;
  if (homeVideoLoopState.rafId) {
    cancelAnimationFrame(homeVideoLoopState.rafId);
    homeVideoLoopState.rafId = null;
  }
  homeVideoLoopState.isCrossfading = false;
  homeVideoLoopState.fallbackLoop = false;
  const videoA = document.getElementById('home-bg-video-a');
  const videoB = document.getElementById('home-bg-video-b');
  [videoA, videoB].forEach(v => {
    if (!v) return;
    v.pause();
    v.onended = null;
    v.onerror = null;
    v.oncanplay = null;
  });
}

function getRawActiveHomeVideoUrl() {
  const cfg = appState.data.config || {};
  const isDark = document.documentElement.classList.contains('dark') || appState.theme === 'dark';
  return (isDark ? (cfg.homeVideoDark || '') : (cfg.homeVideoLight || '')).trim();
}

function getActiveHomeVideoUrl() {
  const raw = getRawActiveHomeVideoUrl();
  if (!raw) return '';
  if (extractYouTubeId(raw)) return raw;
  return resolveDriveMediaStreamUrl(raw);
}

async function syncHomeBackgroundVideo() {
  const videoA = document.getElementById('home-bg-video-a');
  const videoB = document.getElementById('home-bg-video-b');
  const ytLayer = document.getElementById('home-bg-youtube-layer');
  const wrapperEl = document.getElementById('home-bg-video-wrapper');
  if (!videoA || !videoB || !wrapperEl) return;

  const rawInputUrl = getRawActiveHomeVideoUrl();
  if (!rawInputUrl) {
    stopHomeVideoLoop();
    homeVideoLoopState.currentUrl = '';
    homeVideoLoopState.lastError = '';
    if (ytLayer) {
      ytLayer.innerHTML = '';
      ytLayer.classList.add('hidden');
    }
    [videoA, videoB].forEach(v => {
      v.classList.remove('hidden');
      v.removeAttribute('src');
      v.dataset.currentSrc = '';
    });
    wrapperEl.classList.add('hidden');
    return;
  }

  // Handle YouTube URLs as muted, looping background embed
  const ytId = extractYouTubeId(rawInputUrl);
  if (ytId && ytLayer) {
    stopHomeVideoLoop();
    homeVideoLoopState.currentUrl = rawInputUrl;
    homeVideoLoopState.lastError = '';
    [videoA, videoB].forEach(v => {
      v.classList.add('hidden');
      v.removeAttribute('src');
      v.dataset.currentSrc = '';
    });
    const embedSrc = `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&controls=0&showinfo=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&disablekb=1`;
    if (ytLayer.dataset.ytId !== ytId) {
      ytLayer.dataset.ytId = ytId;
      ytLayer.innerHTML = `<iframe src="${escapeAttr(embedSrc)}" allow="autoplay; encrypted-media" tabindex="-1" aria-hidden="true" class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[177.78vh] min-w-full h-[56.25vw] min-h-full pointer-events-none border-0"></iframe>`;
    }
    ytLayer.classList.remove('hidden');
    wrapperEl.classList.remove('hidden');
    return;
  }

  if (ytLayer) {
    ytLayer.innerHTML = '';
    ytLayer.dataset.ytId = '';
    ytLayer.classList.add('hidden');
  }
  [videoA, videoB].forEach(v => v.classList.remove('hidden'));

  let candidates = resolveVideoStreamCandidates(rawInputUrl);
  if (rawInputUrl.startsWith('idb://')) {
    const resolvedIdb = await resolvePlayableUrl(rawInputUrl);
    candidates = resolvedIdb ? [resolvedIdb] : [];
  }

  if (candidates.length === 0) {
    stopHomeVideoLoop();
    homeVideoLoopState.currentUrl = '';
    homeVideoLoopState.lastError = rawInputUrl.startsWith('idb://')
      ? 'Local browser video (idb://) is not available on this device. Use a direct .mp4 URL or YouTube link.'
      : '';
    wrapperEl.classList.add('hidden');
    return;
  }

  const targetUrl = candidates[0];
  if (homeVideoLoopState.currentUrl === rawInputUrl && videoA.dataset.rawUrl === rawInputUrl && homeVideoLoopState.rafId) {
    return;
  }

  stopHomeVideoLoop();
  const token = homeVideoLoopState.sessionToken;
  homeVideoLoopState.currentUrl = rawInputUrl;
  homeVideoLoopState.activeLayer = 'a';
  homeVideoLoopState.isCrossfading = false;
  homeVideoLoopState.fallbackLoop = false;
  homeVideoLoopState.lastError = '';

  let candidateIndex = 0;
  const isDrive = isGoogleDriveUrl(rawInputUrl);

  const loadCandidate = (idx) => {
    if (token !== homeVideoLoopState.sessionToken) return;
    const url = candidates[idx];
    if (!url) {
      stopHomeVideoLoop();
      wrapperEl.classList.add('hidden');
      homeVideoLoopState.lastError = isDrive
        ? 'Google Drive blocked direct <video> streaming for this link. Upload the .mp4 into your GitHub repo (e.g. ./videos/bg.mp4), use Firebase Storage / a direct .mp4 URL, or paste a YouTube link.'
        : 'Video URL failed to load or is not a playable MP4/WebM stream.';
      return;
    }

    wrapperEl.classList.remove('hidden');
    [videoA, videoB].forEach((v, vIdx) => {
      v.muted = true;
      v.playsInline = true;
      v.loop = false;
      v.dataset.currentSrc = url;
      v.dataset.rawUrl = rawInputUrl;
      v.src = url;
      v.style.opacity = vIdx === 0 ? '1' : '0';
      v.style.zIndex = vIdx === 0 ? '1' : '2';
      v.load();
    });

    videoA.play().catch(() => {});
  };

  videoA.onerror = () => {
    if (token !== homeVideoLoopState.sessionToken) return;
    candidateIndex += 1;
    loadCandidate(candidateIndex);
  };

  videoA.oncanplay = () => {
    if (token !== homeVideoLoopState.sessionToken) return;
    homeVideoLoopState.lastError = '';
    wrapperEl.classList.remove('hidden');
  };

  const completeSwap = (active, standby, nextLayer) => {
    if (token !== homeVideoLoopState.sessionToken) return;
    standby.style.opacity = '1';
    standby.style.zIndex = '1';
    active.pause();
    try { active.currentTime = 0; } catch (e) {}
    active.style.opacity = '0';
    active.style.zIndex = '2';
    homeVideoLoopState.activeLayer = nextLayer;
    homeVideoLoopState.isCrossfading = false;
  };

  const attachEndedFallback = (layer) => {
    const el = layer === 'a' ? videoA : videoB;
    const other = layer === 'a' ? videoB : videoA;
    const otherLayer = layer === 'a' ? 'b' : 'a';
    el.onended = () => {
      if (token !== homeVideoLoopState.sessionToken) return;
      if (homeVideoLoopState.fallbackLoop) return;
      if (other.paused) {
        try { other.currentTime = 0; } catch (e) {}
        other.play().catch(() => {
          el.loop = true;
          el.play().catch(() => {});
        });
      }
      completeSwap(el, other, otherLayer);
    };
  };

  attachEndedFallback('a');
  attachEndedFallback('b');

  videoB.onerror = () => {
    if (token !== homeVideoLoopState.sessionToken) return;
    homeVideoLoopState.fallbackLoop = true;
    videoA.loop = true;
  };

  loadCandidate(0);

  const tick = () => {
    if (token !== homeVideoLoopState.sessionToken) return;
    if (!document.body.contains(videoA) || !document.body.contains(videoB)) {
      stopHomeVideoLoop();
      return;
    }

    const active = homeVideoLoopState.activeLayer === 'a' ? videoA : videoB;
    const standby = homeVideoLoopState.activeLayer === 'a' ? videoB : videoA;
    const nextLayer = homeVideoLoopState.activeLayer === 'a' ? 'b' : 'a';

    if (!homeVideoLoopState.fallbackLoop && active.duration > 0 && isFinite(active.duration)) {
      const dur = active.duration;
      if (dur <= 0.8) {
        homeVideoLoopState.fallbackLoop = true;
        active.loop = true;
      } else {
        const fadeDur = Math.min(1.5, Math.max(0.45, dur * 0.22));
        const fadeStart = dur - fadeDur;

        if (!homeVideoLoopState.isCrossfading && active.currentTime >= fadeStart && !active.paused) {
          homeVideoLoopState.isCrossfading = true;
          try { standby.currentTime = 0; } catch (e) {}
          standby.style.opacity = '0';
          standby.style.zIndex = '2';
          active.style.zIndex = '1';
          standby.play().catch(() => {
            homeVideoLoopState.fallbackLoop = true;
            active.loop = true;
            homeVideoLoopState.isCrossfading = false;
          });
        }

        if (homeVideoLoopState.isCrossfading) {
          const elapsed = Math.max(active.currentTime - fadeStart, standby.currentTime);
          const progress = Math.min(1, Math.max(0, elapsed / fadeDur));
          const eased = progress * progress * (3 - 2 * progress);
          standby.style.opacity = eased.toFixed(4);
          if (progress >= 1 || active.ended) {
            completeSwap(active, standby, nextLayer);
          }
        }
      }
    }

    homeVideoLoopState.rafId = requestAnimationFrame(tick);
  };

  homeVideoLoopState.rafId = requestAnimationFrame(tick);
}

async function handleHomeHoloImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';

  const serverUrl = await tryUploadFileToServer(file);
  if (serverUrl) {
    appState.data.config.homeHoloImage = serverUrl;
    saveData();
    updateHoloAdminControls();
    if (appState.currentView === 'home') renderView();
    return;
  }

  const reader = new FileReader();
  reader.onload = (evt) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_W = 800;
      let w = img.width;
      let h = img.height;
      if (w > MAX_W) {
        h *= MAX_W / w;
        w = MAX_W;
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      appState.data.config.homeHoloImage = canvas.toDataURL('image/jpeg', 0.85);
      saveData();
      updateHoloAdminControls();
      if (appState.currentView === 'home') renderView();
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

function setHomeHoloImageByUrl() {
  const current = appState.data.config.homeHoloImage || '';
  const entered = prompt('Enter image URL or path for the Home HoloCard:', current.startsWith('data:') ? '' : current);
  if (entered === null) return;
  appState.data.config.homeHoloImage = entered.trim();
  saveData();
  updateHoloAdminControls();
  if (appState.currentView === 'home') renderView();
}

function removeHomeHoloImage() {
  appState.data.config.homeHoloImage = '';
  saveData();
  updateHoloAdminControls();
  if (appState.currentView === 'home') renderView();
}

async function handleHomeVideoFileUpload(event, mode) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';

  let storedUrl = await tryUploadFileToServer(file);
  if (!storedUrl) {
    try {
      storedUrl = await saveFileToIDB(file);
      if (!syncState.serverAvailable && window.location.protocol !== 'file:') {
        alert('Note: Local video files (idb://) are stored ONLY in this browser and will NOT appear on other users\' devices on GitHub Pages. To show background videos on all devices, paste a direct MP4 URL or Google Drive video link instead.');
      }
    } catch (err) {
      storedUrl = URL.createObjectURL(file);
    }
  }

  if (mode === 'dark') {
    appState.data.config.homeVideoDark = storedUrl;
    const input = document.getElementById('f-home-video-dark');
    if (input) input.value = storedUrl;
  } else {
    appState.data.config.homeVideoLight = storedUrl;
    const input = document.getElementById('f-home-video-light');
    if (input) input.value = storedUrl;
  }
  saveData();
  syncHomeBackgroundVideo();
}

function updateHoloAdminControls() {
  const clearBtn = document.getElementById('remove-holo-img-btn');
  if (!clearBtn) return;
  if (appState.data.config?.homeHoloImage) {
    clearBtn.classList.remove('hidden');
  } else {
    clearBtn.classList.add('hidden');
  }
}

function buildAboutSectionHtml() {
  const cfg = appState.data.config || {};
  const ui = cfg.uiTexts || {};
  const brand = cfg.brandName || 'New GURUKULAM';
  const badge = ui.aboutBadge || 'About Us';
  const title = ui.aboutTitle || `About ${brand}`;
  const description = ui.aboutDescription || `${brand} is a modern smart learning portal designed to make structured academic lessons, visual tools, and guided self-practice accessible on every device.`;
  const missionTitle = ui.aboutMissionTitle || 'Our Mission';
  const missionText = ui.aboutMissionText || 'Empowering learners with organized chapter hubs covering audio lectures, video overviews, notes, flashcards, mind maps, quizzes, 3D models, and focused study tools.';
  const phone = (ui.aboutPhone || '+91 8129567800').trim();
  const email = (ui.aboutEmail || '').trim();
  const location = (ui.aboutLocation || '').trim();
  const phoneDigits = phone.replace(/[^0-9]/g, '');

  const highlights = [
    {
      icon: 'fa-layer-group',
      color: 'from-brand-500 to-rose-600',
      title: 'Structured Curriculum',
      desc: 'Browse smoothly from Class to Language Medium, Subject, and Chapter with zero clutter.'
    },
    {
      icon: 'fa-cubes',
      color: 'from-indigo-500 to-violet-600',
      title: '10-in-1 Chapter Hubs',
      desc: 'Audio, video, PDF notes, flashcards, slides, mind maps, quizzes, 3D models, data tables, and AI tutor.'
    },
    {
      icon: 'fa-stopwatch',
      color: 'from-emerald-500 to-teal-600',
      title: 'Focused Study Tools',
      desc: 'Built-in Pomodoro focus timer, responsive light/dark device themes, and mobile-friendly cards.'
    }
  ];

  return `
    <div class="space-y-8">
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div class="max-w-3xl">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold mb-2">
            <i class="fa-solid fa-circle-info"></i> ${badge}
          </div>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">${title}</h2>
          <p class="text-slate-600 dark:text-slate-300 text-sm sm:text-base mt-2 leading-relaxed">${description}</p>
        </div>
        ${appState.isAdmin ? `
          <button type="button" onclick="openModal('editAboutSection')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-md transition flex items-center gap-2 shrink-0 cursor-pointer btn-3d">
            <i class="fa-solid fa-pen-to-square"></i> Edit About Section
          </button>
        ` : ''}
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-5 class-card-grid">
        ${highlights.map(item => `
          <div class="bg-white dark:bg-slate-800/95 rounded-2xl p-6 border border-slate-200/90 dark:border-slate-700/80 class-card-3d">
            <div class="class-card-3d__glare"></div>
            <div class="class-card-3d__body space-y-3">
              <div class="w-11 h-11 rounded-2xl bg-gradient-to-br ${item.color} text-white flex items-center justify-center text-lg shadow-md badge-3d">
                <i class="fa-solid ${item.icon}"></i>
              </div>
              <h3 class="text-base font-extrabold text-slate-900 dark:text-white">${item.title}</h3>
              <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${item.desc}</p>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 class-card-grid">
        <div class="lg:col-span-7 bg-white dark:bg-slate-800/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 dark:border-slate-700/80 class-card-3d">
          <div class="class-card-3d__glare"></div>
          <div class="class-card-3d__body space-y-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center text-lg badge-3d">
                <i class="fa-solid fa-compass"></i>
              </div>
              <h3 class="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">${missionTitle}</h3>
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${missionText}</p>
            <div class="flex flex-wrap gap-2 pt-2">
              <span class="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <i class="fa-solid fa-graduation-cap text-brand-500 mr-1"></i> ${appState.data.classes?.length || 0} Academic Classes
              </span>
              <span class="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                <i class="fa-solid fa-mobile-screen text-indigo-500 mr-1"></i> Works Across Devices
              </span>
            </div>
          </div>
        </div>

        <div class="lg:col-span-5 bg-white dark:bg-slate-800/95 rounded-3xl p-6 sm:p-8 border border-slate-200/90 dark:border-slate-700/80 class-card-3d">
          <div class="class-card-3d__glare"></div>
          <div class="class-card-3d__body space-y-4">
            <h3 class="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <i class="fa-solid fa-headset text-emerald-500"></i> Connect With Us
            </h3>
            <div class="space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ${phone ? `
                <div class="flex items-center gap-2.5">
                  <i class="fa-solid fa-phone text-sky-500 w-4 text-center"></i>
                  <a href="tel:${escapeAttr(phone)}" class="font-semibold hover:text-brand-500 transition">${phone}</a>
                </div>
              ` : ''}
              ${email ? `
                <div class="flex items-center gap-2.5">
                  <i class="fa-solid fa-envelope text-indigo-500 w-4 text-center"></i>
                  <a href="mailto:${escapeAttr(email)}" class="font-semibold hover:text-brand-500 transition">${email}</a>
                </div>
              ` : ''}
              ${location ? `
                <div class="flex items-center gap-2.5">
                  <i class="fa-solid fa-location-dot text-rose-500 w-4 text-center"></i>
                  <span>${location}</span>
                </div>
              ` : ''}
            </div>
            ${phoneDigits ? `
              <div class="flex flex-wrap gap-2 pt-2">
                <a href="tel:${escapeAttr(phone)}" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 transition class-card-3d__cta">
                  <i class="fa-solid fa-phone"></i> Call Now
                </a>
                <a href="https://wa.me/${phoneDigits}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition class-card-3d__cta">
                  <i class="fa-brands fa-whatsapp text-sm"></i> WhatsApp
                </a>
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <footer class="pt-6 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>&copy; ${new Date().getFullYear()} <strong>${brand}</strong>. All rights reserved.</span>
        <div class="flex items-center gap-4">
          <button type="button" onclick="scrollToSection('home-section')" class="hover:text-brand-500 cursor-pointer transition">Home</button>
          <button type="button" onclick="scrollToSection('portal-overview')" class="hover:text-brand-500 cursor-pointer transition">Classes</button>
          <button type="button" onclick="scrollToSection('extras-section')" class="hover:text-brand-500 cursor-pointer transition">Extras</button>
        </div>
      </footer>
    </div>
  `;
}

function renderHomeView(container) {
  setMainLayout(true);
  const cfg = appState.data.config || {};
  const ui = cfg.uiTexts || {};
  const holoImg = cfg.homeHoloImage || '';
  const activeVideo = getActiveHomeVideoUrl();

  container.innerHTML = `
    <section id="home-section" class="home-hero-section relative w-full overflow-hidden flex items-center justify-center px-4 pb-6 sm:px-8 sm:pb-8 lg:px-14 lg:pb-10">
      <!-- Strictly Unfiltered Dual-Layer Crossfade Video Background (or YouTube BG) -->
      <div id="home-bg-video-wrapper" class="${activeVideo ? '' : 'hidden'} absolute inset-0 z-0 pointer-events-none overflow-hidden bg-transparent">
        <video id="home-bg-video-a" muted playsinline preload="auto" class="home-bg-video-el w-full h-full object-cover" style="opacity: 1; z-index: 1;"></video>
        <video id="home-bg-video-b" muted playsinline preload="auto" class="home-bg-video-el w-full h-full object-cover" style="opacity: 0; z-index: 2;"></video>
        <div id="home-bg-youtube-layer" class="hidden absolute inset-0 overflow-hidden pointer-events-none"></div>
      </div>

      <!-- Home Content Grid -->
      <div class="relative z-10 w-full max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-center">
        <!-- Left Column: Localized Scrim Strictly Behind Text -->
        <div class="lg:col-span-7 space-y-4 sm:space-y-5 lg:space-y-6 text-center lg:text-left p-5 sm:p-7 lg:p-9 rounded-3xl home-text-scrim">
          <div class="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-brand-600/15 dark:bg-brand-500/20 border border-brand-500/30 text-brand-700 dark:text-brand-300 text-[11px] sm:text-xs font-bold tracking-wide">
            <i class="fa-solid fa-sparkles"></i>
            <span>${ui.homeBadge || 'Smart Interactive Learning'}</span>
          </div>

          <h1 class="home-hero-title font-extrabold tracking-tight text-slate-900 dark:text-white">
            ${ui.homeHeadline || 'Learn Smarter. Grow Beyond Limits.'}
          </h1>

          <p class="home-hero-subtitle text-slate-700 dark:text-slate-200 max-w-xl mx-auto lg:mx-0 leading-relaxed font-medium">
            ${ui.homeSubtext || 'Structured lessons, interactive tools, and guided practice for every learner.'}
          </p>

          <div class="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 pt-1 sm:pt-2">
            <button onclick="scrollToSection('portal-overview')" class="w-full sm:w-auto px-5 py-3 sm:px-7 sm:py-3.5 rounded-2xl bg-gradient-to-r from-brand-600 via-red-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-brand-600/25 transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2.5 cursor-pointer btn-3d">
              <i class="fa-solid fa-play"></i>
              <span>${ui.startNowBtn || 'Start Now'}</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </button>

            <button onclick="quickStartClass10()" class="w-full sm:w-auto px-5 py-3 sm:px-7 sm:py-3.5 rounded-2xl bg-white/90 dark:bg-slate-800/90 hover:bg-white dark:hover:bg-slate-800 text-slate-900 dark:text-white border-2 border-amber-500/80 font-extrabold text-sm sm:text-base shadow-lg transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2.5 cursor-pointer btn-3d">
              <i class="fa-solid fa-bolt text-amber-500"></i>
              <span>${ui.quickStartClass10Btn || 'Quick Start - Class 10'}</span>
            </button>
          </div>
        </div>

        <!-- Right Column: Crisp Full-Bleed HoloCard Poster + Admin Controls -->
        <div class="lg:col-span-5 flex flex-col items-center justify-center gap-3 sm:gap-4">
          <div class="holo-card-wrapper" id="holo-card-demo" tabindex="0" aria-label="Interactive Holographic Card">
            <div class="holo-card__shadow"></div>
            <div class="holo-card__rotor">
              <div class="holo-card__face">
                ${holoImg
                  ? `<img src="${resolveDriveImageUrl(holoImg)}" ${buildDriveImgFallbackAttr(holoImg)} alt="HoloCard Media" class="holo-card__poster" />`
                  : `<div class="relative z-[1] w-full h-full bg-gradient-to-br from-slate-900 via-indigo-950 to-brand-950 flex flex-col items-center justify-center p-6 text-center text-white">
                      <i class="fa-solid fa-cube text-4xl text-amber-400 mb-3"></i>
                      <span class="text-sm font-bold tracking-wide">${cfg.brandName || 'New GURUKULAM'}</span>
                      <span class="text-[11px] text-slate-300 mt-1">Upload HoloCard Image in Admin</span>
                    </div>`
                }
                <canvas id="holo-webgl-canvas"></canvas>
              </div>
            </div>
          </div>

          ${appState.isAdmin ? `
            <div class="flex flex-wrap items-center justify-center gap-2 bg-slate-900/85 text-white px-3.5 py-2 rounded-2xl border border-amber-400/50 shadow-lg backdrop-blur-md">
              <button onclick="document.getElementById('home-holo-file-input').click()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer btn-3d">
                <i class="fa-solid fa-upload"></i> Upload HoloCard Image
              </button>
              <button onclick="setHomeHoloImageByUrl()" class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer">
                <i class="fa-solid fa-link"></i> URL
              </button>
              ${holoImg ? `
                <button onclick="removeHomeHoloImage()" class="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer">
                  <i class="fa-solid fa-trash"></i> Remove
                </button>
              ` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    </section>

    <!-- Scrollable Lower Sections Below Home Hero -->
    <section id="portal-overview" class="full-screen-section w-full flex flex-col justify-start pb-12">
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        ${buildClassesSectionHtml()}
      </div>
    </section>

    <!-- Extras Section (Under Classes Section) -->
    <section id="extras-section" class="full-screen-section w-full flex flex-col justify-start pb-16">
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        ${buildExtrasSectionHtml()}
      </div>
    </section>

    <!-- About Section (Bottom Section) -->
    <section id="about-section" class="w-full pt-16 sm:pt-20 pb-24 border-t border-slate-200/70 dark:border-slate-800/80 bg-white/40 dark:bg-slate-950/35 backdrop-blur-sm">
      <div class="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8">
        ${buildAboutSectionHtml()}
      </div>
    </section>
  `;

  syncHomeBackgroundVideo();
  initHoloCard();
  initClassCards3D();
  updatePomodoroDOM();
}

function initClassCards3D() {
  document.querySelectorAll('.class-card-3d').forEach(card => {
    if (card.dataset.tiltBound === 'true') return;
    card.dataset.tiltBound = 'true';

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 3.6;
      const ry = (x - 0.5) * 3.6;
      card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });

    card.addEventListener('mouseleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
}

function buildClassesSectionHtml() {
  const ui = appState.data.config.uiTexts;
  const cardsHtml = appState.data.classes.map(cls => `
    <div class="bg-white dark:bg-slate-800/95 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col justify-between group class-card-3d">
      <div class="class-card-3d__glare"></div>
      ${cls.imageUrl ? `
        <div class="w-full h-40 bg-slate-900 rounded-t-2xl overflow-hidden relative class-card-3d__media">
          <img src="${resolveDriveImageUrl(cls.imageUrl)}" ${buildDriveImgFallbackAttr(cls.imageUrl)} class="w-full h-full object-cover group-hover:scale-105 transition duration-300" alt="${cls.name}">
        </div>
      ` : ''}
      <div class="p-6 flex-grow flex flex-col justify-between class-card-3d__body">
        <div>
          <div class="flex justify-between items-start mb-4">
            ${!cls.imageUrl ? `
              <div class="w-12 h-12 rounded-2xl bg-brand-50 dark:bg-slate-700 text-brand-600 dark:text-brand-400 flex items-center justify-center text-2xl badge-3d group-hover:scale-105 transition">
                <i class="fa-solid fa-graduation-cap"></i>
              </div>
            ` : '<div></div>'}
            ${appState.isAdmin ? `
              <div class="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <button onclick="openModal('editClass', '${cls.id}')" class="p-1.5 text-slate-500 hover:text-brand-500" title="Edit Class Text & Image"><i class="fa-solid fa-pen"></i></button>
                <button onclick="deleteClass('${cls.id}')" class="p-1.5 text-slate-500 hover:text-red-500" title="Delete Class"><i class="fa-solid fa-trash"></i></button>
              </div>
            ` : ''}
          </div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white mb-1">${cls.name}</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">${cls.description || 'Instructional Modules & Resources'}</p>
        </div>
        <div class="pt-4 mt-6 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
          <span class="text-xs font-semibold text-slate-400">${cls.mediums?.length || 0} Mediums</span>
          <button onclick="navigateTo('mediums', '${cls.id}')" class="px-4 py-2 rounded-xl bg-brand-50 dark:bg-brand-900/40 text-brand-600 dark:text-brand-300 font-semibold text-xs hover:bg-brand-600 hover:text-white flex items-center gap-1.5 cursor-pointer class-card-3d__cta">
            ${ui.selectMediumBtn} <i class="fa-solid fa-arrow-right text-[10px]"></i>
          </button>
        </div>
      </div>
    </div>
  `).join('');

  return `
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div>
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">${ui.classesTitle}</h1>
        <p class="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-0.5">${ui.classesSubtitle}</p>
      </div>
      ${appState.isAdmin ? `
        <button onclick="openModal('addClass')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-md transition flex items-center gap-2 btn-3d">
          <i class="fa-solid fa-plus font-bold"></i> Add Class
        </button>
      ` : ''}
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 class-card-grid">
      ${cardsHtml}
    </div>
  `;
}

// 1. CLASS VIEW
function renderClassesView(container) {
  container.innerHTML = buildClassesSectionHtml();
  initClassCards3D();
}

function buildPathNavHtml(curClass = null, curMedium = null, curSubject = null, curChapter = null) {
  const items = [
    { label: 'Home', action: "scrollToSection('home-section')", active: false },
    { label: 'Classes', action: "scrollToSection('portal-overview')", active: !curClass }
  ];

  if (curClass) {
    items.push({
      label: curClass.name,
      action: `navigateTo('mediums', '${curClass.id}')`,
      active: !curMedium
    });
  }
  if (curClass && curMedium) {
    items.push({
      label: curMedium.name,
      action: `navigateTo('subjects', '${curClass.id}', '${curMedium.id}')`,
      active: !curSubject
    });
  }
  if (curClass && curMedium && curSubject) {
    items.push({
      label: curSubject.name,
      action: `navigateTo('chapters', '${curClass.id}', '${curMedium.id}', '${curSubject.id}')`,
      active: !curChapter
    });
  }
  if (curClass && curMedium && curSubject && curChapter) {
    items.push({
      label: curChapter.name,
      action: '',
      active: true
    });
  }

  return `
    <nav aria-label="Breadcrumb path" class="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
      ${items.map((item, idx) => `
        ${idx > 0 ? '<i class="fa-solid fa-chevron-right text-[10px] opacity-60"></i>' : ''}
        ${item.active || !item.action
          ? `<span class="text-slate-900 dark:text-white font-bold">${item.label}</span>`
          : `<button type="button" onclick="${item.action}" class="hover:text-brand-600 dark:hover:text-brand-400 hover:underline font-semibold cursor-pointer transition">${item.label}</button>`
        }
      `).join('')}
    </nav>
  `;
}

// 2. MEDIUM VIEW
function renderMediumsView(container) {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  if (!curClass) return navigateTo('classes');
  const ui = appState.data.config.uiTexts;

  let html = `
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div>
        ${buildPathNavHtml(curClass)}
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">${curClass.name} - Select Medium</h1>
        <p class="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">Choose instruction language for ${curClass.name}.</p>
      </div>
      ${appState.isAdmin ? `
        <button onclick="openModal('addMedium')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-md transition flex items-center gap-2 btn-3d">
          <i class="fa-solid fa-plus font-bold"></i> Add Medium
        </button>
      ` : ''}
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl class-card-grid">
  `;

  if (!curClass.mediums || curClass.mediums.length === 0) {
    html += `<div class="col-span-full text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-sm">No medium configured for ${curClass.name}.</div>`;
  } else {
    curClass.mediums.forEach(med => {
      html += `
        <div class="bg-white dark:bg-slate-800/95 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col justify-between group class-card-3d">
          <div class="class-card-3d__glare"></div>
          ${med.imageUrl ? `
            <div class="w-full h-36 bg-slate-900 rounded-t-2xl overflow-hidden relative class-card-3d__media">
              <img src="${resolveDriveImageUrl(med.imageUrl)}" ${buildDriveImgFallbackAttr(med.imageUrl)} class="w-full h-full object-cover group-hover:scale-105 transition duration-300" alt="${med.name}">
            </div>
          ` : ''}
          <div class="p-6 flex-grow flex flex-col justify-between class-card-3d__body">
            <div>
              <div class="flex justify-between items-start mb-4">
                ${!med.imageUrl ? `
                  <div class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-2xl badge-3d group-hover:scale-105 transition">
                    <i class="fa-solid ${med.icon || 'fa-language'}"></i>
                  </div>
                ` : '<div></div>'}
                ${appState.isAdmin ? `
                  <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                    <button onclick="openModal('editMedium', '${med.id}')" class="p-1.5 text-slate-500 hover:text-brand-500" title="Edit Medium Text & Image"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteMedium('${med.id}')" class="p-1.5 text-slate-500 hover:text-red-500" title="Delete Medium"><i class="fa-solid fa-trash"></i></button>
                  </div>
                ` : ''}
              </div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white mb-1">${med.name}</h2>
              <span class="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-mono font-semibold">${med.code || 'LANG'}</span>
            </div>
            <div class="pt-4 mt-6 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-400">${med.subjects?.length || 0} Subjects</span>
              <button onclick="navigateTo('subjects', '${curClass.id}', '${med.id}')" class="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 font-semibold text-xs hover:bg-indigo-600 hover:text-white flex items-center gap-1.5 cursor-pointer class-card-3d__cta">
                ${ui.selectSubjectBtn} <i class="fa-solid fa-arrow-right text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    });
  }

  html += `</div>`;
  container.innerHTML = html;
}

// 3. SUBJECTS VIEW
function renderSubjectsView(container) {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  if (!curClass || !curMedium) return navigateTo('classes');
  const ui = appState.data.config.uiTexts;

  let html = `
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div>
        ${buildPathNavHtml(curClass, curMedium)}
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">${curMedium.name} Subjects</h1>
        <p class="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">Course subjects for ${curClass.name}.</p>
      </div>
      ${appState.isAdmin ? `
        <button onclick="openModal('addSubject')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-md transition flex items-center gap-2 btn-3d">
          <i class="fa-solid fa-plus font-bold"></i> Add Subject
        </button>
      ` : ''}
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 class-card-grid">
  `;

  if (!curMedium.subjects || curMedium.subjects.length === 0) {
    html += `<div class="col-span-full text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-sm">No subjects added yet.</div>`;
  } else {
    curMedium.subjects.forEach(sbj => {
      html += `
        <div class="bg-white dark:bg-slate-800/95 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col justify-between group class-card-3d">
          <div class="class-card-3d__glare"></div>
          ${sbj.imageUrl ? `
            <div class="w-full h-36 bg-slate-900 rounded-t-2xl overflow-hidden relative class-card-3d__media">
              <img src="${resolveDriveImageUrl(sbj.imageUrl)}" ${buildDriveImgFallbackAttr(sbj.imageUrl)} class="w-full h-full object-cover group-hover:scale-105 transition duration-300" alt="${sbj.name}">
            </div>
          ` : ''}
          <div class="p-6 flex-grow flex flex-col justify-between class-card-3d__body">
            <div>
              <div class="flex justify-between items-start mb-4">
                ${!sbj.imageUrl ? `
                  <div class="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl badge-3d group-hover:scale-105 transition">
                    <i class="fa-solid ${sbj.icon || 'fa-book'}"></i>
                  </div>
                ` : '<div></div>'}
                ${appState.isAdmin ? `
                  <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                    <button onclick="openModal('editSubject', '${sbj.id}')" class="p-1.5 text-slate-500 hover:text-brand-500" title="Edit Subject Text & Image"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="deleteSubject('${sbj.id}')" class="p-1.5 text-slate-500 hover:text-red-500" title="Delete Subject"><i class="fa-solid fa-trash"></i></button>
                  </div>
                ` : ''}
              </div>
              <h2 class="text-xl font-bold text-slate-900 dark:text-white mb-1">${sbj.name}</h2>
              <p class="text-xs text-slate-500 dark:text-slate-400 mb-2">${sbj.description || 'Subject Course Module'}</p>
              <span class="inline-block px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-mono font-semibold">${sbj.code || 'SUBJ'}</span>
            </div>
            <div class="pt-4 mt-6 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-400">${sbj.chapters?.length || 0} Chapters</span>
              <button onclick="navigateTo('chapters', '${curClass.id}', '${curMedium.id}', '${sbj.id}')" class="px-4 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 font-semibold text-xs hover:bg-emerald-600 hover:text-white flex items-center gap-1.5 cursor-pointer class-card-3d__cta">
                ${ui.viewChaptersBtn} <i class="fa-solid fa-arrow-right text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    });
  }

  html += `</div>`;
  container.innerHTML = html;
}

// 4. CHAPTERS VIEW
function renderChaptersView(container) {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  if (!curClass || !curMedium || !curSubject) return navigateTo('classes');
  const ui = appState.data.config.uiTexts;

  let html = `
    <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
      <div>
        ${buildPathNavHtml(curClass, curMedium, curSubject)}
        <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">${curSubject.name} Chapters</h1>
        <p class="text-slate-500 dark:text-slate-400 text-xs sm:text-sm">Select a chapter to launch all 10 dedicated learning modules.</p>
      </div>
      ${appState.isAdmin ? `
        <button onclick="openModal('addChapter')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-md transition flex items-center gap-2 btn-3d">
          <i class="fa-solid fa-plus font-bold"></i> Add Chapter
        </button>
      ` : ''}
    </div>
    <div class="space-y-4 class-card-grid">
  `;

  if (!curSubject.chapters || curSubject.chapters.length === 0) {
    html += `<div class="text-center py-12 bg-white dark:bg-slate-800 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-400 text-sm">No chapters found for ${curSubject.name}.</div>`;
  } else {
    curSubject.chapters.forEach((ch, idx) => {
      html += `
        <div class="bg-white dark:bg-slate-800/95 rounded-2xl p-5 border border-slate-200/90 dark:border-slate-700/80 class-card-3d">
          <div class="class-card-3d__glare"></div>
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 class-card-3d__body">
            <div class="flex items-start gap-4">
              <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 badge-3d">
                ${idx + 1}
              </div>
              <div>
                <h2 class="text-lg font-bold text-slate-900 dark:text-white">${ch.name}</h2>
                <p class="text-slate-500 dark:text-slate-400 text-xs mt-0.5">${ch.description || 'Interactive learning chapter module.'}</p>
              </div>
            </div>
            <div class="flex items-center gap-3 self-end md:self-center">
              ${appState.isAdmin ? `
                <div class="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                  <button onclick="openModal('editChapter', '${ch.id}')" class="p-1.5 text-slate-500 hover:text-brand-500" title="Edit Chapter"><i class="fa-solid fa-pen"></i></button>
                  <button onclick="deleteChapter('${ch.id}')" class="p-1.5 text-slate-500 hover:text-red-500" title="Delete Chapter"><i class="fa-solid fa-trash"></i></button>
                </div>
              ` : ''}
              <button onclick="navigateTo('chapter-detail', '${curClass.id}', '${curMedium.id}', '${curSubject.id}', '${ch.id}')" class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs flex items-center gap-2 cursor-pointer class-card-3d__cta">
                ${ui.openChapterHubBtn} <i class="fa-solid fa-arrow-right text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      `;
    });
  }

  html += `</div>`;
  container.innerHTML = html;
}

// 5. CHAPTER RESOURCE HUB (10 DEDICATED SECTIONS)
function renderChapterDetailView(container) {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);

  if (!curClass || !curMedium || !curSubject || !curChapter) return navigateTo('classes');
  if (!curChapter.resources) curChapter.resources = {};

  const MODULES = [
    { id: 'audio', label: 'Audio Overview', icon: 'fa-headphones', format: '.MP3, .WAV, .MP4 / Drive' },
    { id: 'video', label: 'Video Overview', icon: 'fa-video', format: '.MP4, .MOV / Drive' },
    { id: 'notes', label: 'Reports / Notes', icon: 'fa-file-lines', format: '.PDF / Drive' },
    { id: 'flashcards', label: 'Flashcards', icon: 'fa-clone', format: '.CSV / Drive' },
    { id: 'slides', label: 'Slides', icon: 'fa-file-powerpoint', format: '.PDF, .PPT, .PPTX / Drive' },
    { id: 'mindmap', label: 'Mind Maps', icon: 'fa-diagram-project', format: 'Interactive SVG' },
    { id: 'quiz', label: 'Quiz', icon: 'fa-circle-question', format: '.CSV / Drive' },
    { id: 'infographic', label: 'Infographic', icon: 'fa-cubes', format: '.JPG, .PNG, .PDF, 3D (.GLB/.OBJ/.STL)' },
    { id: 'datatable', label: 'Data Table', icon: 'fa-table', format: '.CSV / Drive' },
    { id: 'chatbot', label: 'AI Tutor', icon: 'fa-robot', format: 'Syllabus AI' }
  ];

  const currentTabObj = MODULES.find(m => m.id === appState.selectedTab);
  const ui = appState.data.config.uiTexts;

  let html = `
    <div class="mb-6">
      ${buildPathNavHtml(curClass, curMedium, curSubject, curChapter)}
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-brand-100 dark:bg-brand-900/60 text-brand-700 dark:text-brand-300 font-mono">${curMedium.name}</span>
            <span class="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">${curSubject.name}</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">${curChapter.name}</h1>
        </div>
        ${appState.isAdmin && appState.selectedTab !== 'chatbot' ? `
          <button onclick="openModal('uploadResource', '${appState.selectedTab}')" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs shadow-md transition flex items-center gap-2 btn-3d">
            <i class="fa-solid fa-cloud-arrow-up"></i> Add File / Item to ${currentTabObj.label}
          </button>
        ` : ''}
      </div>
    </div>

    <div class="flex items-center gap-2 overflow-x-auto pb-3 mb-6 border-b border-slate-200 dark:border-slate-800 scrollbar-thin">
      ${MODULES.map(tab => `
        <button onclick="switchTab('${tab.id}')" class="flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-xs whitespace-nowrap transition class-card-3d__cta cursor-pointer ${appState.selectedTab === tab.id ? 'bg-brand-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}">
          <i class="fa-solid ${tab.icon}"></i> ${tab.label}
        </button>
      `).join('')}
    </div>

    <div class="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700/60 shadow-sm min-h-[420px] class-card-grid">
      ${renderActiveModule(curChapter, appState.selectedTab)}
    </div>
  `;

  disposeAll3DModelViewers();
  container.innerHTML = html;
  initClassCards3D();
  hydrateIDBElements();
  initAll3DModelViewers();
  bindFlashcardTilt();
  const chatBox = document.getElementById('chat-box');
  if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
}

function switchTab(tabId) {
  appState.selectedTab = tabId;
  renderChapterDetailView(document.getElementById('app-content'));
}

function getResourceList(resources, tab) {
  if (!resources || !resources[tab]) return [];
  if (Array.isArray(resources[tab])) return resources[tab];
  return [resources[tab]];
}

function detectInfographicKind(item) {
  const fmt = String(item?.modelFormat || '').toLowerCase().trim();
  if (['glb', 'gltf', 'obj', 'stl'].includes(fmt)) {
    return { kind: '3d', format: fmt };
  }
  if (fmt === 'pdf') return { kind: 'pdf', format: 'pdf' };
  if (fmt === 'image') return { kind: 'image', format: 'image' };

  const mime = String(item?.type || '').toLowerCase();
  const url = String(item?.url || '').toLowerCase().split('?')[0].split('#')[0];
  if (mime.includes('gltf-binary') || url.endsWith('.glb')) return { kind: '3d', format: 'glb' };
  if (mime.includes('gltf+json') || url.endsWith('.gltf')) return { kind: '3d', format: 'gltf' };
  if (url.endsWith('.obj') || mime.includes('model/obj')) return { kind: '3d', format: 'obj' };
  if (url.endsWith('.stl') || mime.includes('model/stl') || mime.includes('sla')) return { kind: '3d', format: 'stl' };
  if (mime === 'application/pdf' || url.endsWith('.pdf') || extractGoogleDriveInfo(item?.url).kind === 'doc') {
    return { kind: 'pdf', format: 'pdf' };
  }
  return { kind: 'image', format: 'image' };
}

function escapeAttr(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderActiveModule(chapter, tab) {
  const resources = chapter.resources || {};
  switch (tab) {
    case 'audio': {
      const list = getResourceList(resources, 'audio');
      if (list.length === 0) return emptyResourceState('Audio Overview (.MP3, .WAV, .MP4 or Drive)', 'fa-headphones');
      return `
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Audio Tracks (${list.length})</h3>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 class-card-grid">
            ${list.map((res, i) => {
              const isDrive = isGoogleDriveUrl(res.url);
              const isIdb = String(res.url || '').startsWith('idb://');
              const dlUrl = resolveDriveDownloadUrl(res.url);
              return `
              <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 relative group class-card-3d">
                <div class="class-card-3d__glare"></div>
                <div class="space-y-3 class-card-3d__body">
                  <div class="flex justify-between items-start">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-xl bg-brand-500/10 text-brand-500 flex items-center justify-center font-bold text-lg badge-3d">
                        <i class="fa-solid fa-music"></i>
                      </div>
                      <div>
                        <h4 class="font-bold text-sm text-slate-900 dark:text-white">${i + 1}. ${res.title || 'Audio Recording'}</h4>
                        <span class="text-[10px] text-slate-400 font-mono">${isDrive ? 'Google Drive Audio' : (res.type || 'audio/mp3')}</span>
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5">
                      ${res.url ? `<a href="${dlUrl}" target="_blank" download class="p-1 text-brand-500 hover:text-brand-600 text-xs" title="Download Audio"><i class="fa-solid fa-download"></i></a>` : ''}
                      ${appState.isAdmin ? `
                        <button onclick="openModal('editResourceItem', {tab: 'audio', id: '${res.id}'})" class="p-1 text-slate-400 hover:text-brand-500 text-xs" title="Edit Item"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="deleteResourceItem('audio', '${res.id}')" class="p-1 text-slate-400 hover:text-red-500 transition text-xs" title="Delete Audio Track"><i class="fa-solid fa-trash"></i></button>
                      ` : ''}
                    </div>
                  </div>
                  ${isDrive ? `
                    <div class="w-full h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
                      <iframe src="${resolveDriveEmbedUrl(res.url)}" allow="autoplay" class="w-full h-full border-0"></iframe>
                    </div>
                  ` : `
                    <audio controls class="w-full rounded-lg">
                      <source ${isIdb ? `data-idb-src="${escapeAttr(res.url)}"` : `src="${escapeAttr(res.url)}"`} type="${res.type || 'audio/mp3'}">
                      Your browser does not support audio playback.
                    </audio>
                  `}
                  ${res.content ? `<p class="text-xs text-slate-500 dark:text-slate-400">${res.content}</p>` : ''}
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>
      `;
    }
    case 'video': {
      const list = getResourceList(resources, 'video');
      if (list.length === 0) return emptyResourceState('Video Overview (.MP4, .MOV or Drive)', 'fa-video');
      return `
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Video Lectures (${list.length})</h3>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 class-card-grid">
            ${list.map((res, i) => {
              const isDrive = isGoogleDriveUrl(res.url);
              const isIdb = String(res.url || '').startsWith('idb://');
              const dlUrl = resolveDriveDownloadUrl(res.url);
              return `
              <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700/80 relative class-card-3d">
                <div class="class-card-3d__glare"></div>
                <div class="space-y-3 class-card-3d__body">
                  <div class="flex justify-between items-center">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white truncate pr-2">${i + 1}. ${res.title || 'Video Lecture'}</h4>
                    <div class="flex items-center gap-2">
                      ${isDrive ? `
                        <button onclick="openLightboxFile('${escapeAttr(res.url)}', 'drive-preview', '', '${escapeAttr(res.title || 'Video Lecture')}')" class="text-xs text-indigo-500 hover:underline cursor-pointer" title="Fullscreen">
                          <i class="fa-solid fa-expand"></i>
                        </button>
                      ` : ''}
                      <a href="${dlUrl}" target="_blank" download class="text-xs text-brand-500 hover:underline" title="Download Video">
                        <i class="fa-solid fa-download"></i>
                      </a>
                      ${appState.isAdmin ? `
                        <button onclick="openModal('editResourceItem', {tab: 'video', id: '${res.id}'})" class="p-1 text-slate-400 hover:text-brand-500 text-xs" title="Edit Item"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="deleteResourceItem('video', '${res.id}')" class="p-1 text-slate-400 hover:text-red-500 text-xs" title="Delete Video"><i class="fa-solid fa-trash"></i></button>
                      ` : ''}
                    </div>
                  </div>
                  <div class="aspect-video w-full rounded-xl overflow-hidden bg-black shadow relative">
                    ${isDrive ? `
                      <iframe src="${resolveDriveEmbedUrl(res.url)}" allow="autoplay; fullscreen" allowfullscreen class="w-full h-full border-0"></iframe>
                    ` : `
                      <video controls preload="metadata" class="w-full h-full object-contain">
                        <source ${isIdb ? `data-idb-src="${escapeAttr(res.url)}"` : `src="${escapeAttr(res.url)}"`} type="${res.type || 'video/mp4'}">
                        Your browser does not support video playback.
                      </video>
                    `}
                  </div>
                  ${res.content ? `<p class="text-xs text-slate-500 dark:text-slate-400">${res.content}</p>` : ''}
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>
      `;
    }
    case 'notes': {
      const list = getResourceList(resources, 'notes');
      if (list.length === 0) return emptyResourceState('Reports / Notes (.PDF or Drive)', 'fa-file-lines');
      return `
        <div class="space-y-6 class-card-grid">
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">Reports & Lecture Notes (${list.length})</h3>
          ${list.map((res, i) => {
            const isIdb = String(res.url || '').startsWith('idb://');
            const embedUrl = isGoogleDriveUrl(res.url) ? resolveDriveEmbedUrl(res.url) : res.url;
            const dlUrl = resolveDriveDownloadUrl(res.url);
            return `
            <div class="p-5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 class-card-3d">
              <div class="class-card-3d__glare"></div>
              <div class="space-y-4 class-card-3d__body">
                <div class="flex justify-between items-center flex-wrap gap-2">
                  <div class="flex items-center gap-2">
                    <span class="w-6 h-6 rounded-lg bg-brand-600 text-white flex items-center justify-center font-bold text-xs badge-3d">${i + 1}</span>
                    <h4 class="text-base font-bold text-slate-900 dark:text-white">${res.title || 'Lecture Report'}</h4>
                  </div>
                  <div class="flex items-center gap-2">
                    ${res.url ? `
                      <a href="${dlUrl}" target="_blank" download class="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-xs font-semibold hover:bg-slate-300 class-card-3d__cta"><i class="fa-solid fa-download"></i> Download</a>
                      <button onclick="openLightboxFile('${escapeAttr(res.url)}', 'pdf')" class="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 class-card-3d__cta cursor-pointer"><i class="fa-solid fa-expand"></i> Fullscreen</button>
                    ` : ''}
                    ${appState.isAdmin ? `
                      <button onclick="openModal('editResourceItem', {tab: 'notes', id: '${res.id}'})" class="px-2 py-1.5 text-slate-500 hover:text-brand-500 text-xs"><i class="fa-solid fa-pen"></i></button>
                      <button onclick="deleteResourceItem('notes', '${res.id}')" class="px-2 py-1.5 text-red-500 hover:text-red-700 text-xs"><i class="fa-solid fa-trash"></i></button>
                    ` : ''}
                  </div>
                </div>
                ${res.url ? `
                  <div class="w-full h-[400px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950">
                    <iframe ${isIdb ? `data-idb-src="${escapeAttr(res.url)}"` : `src="${escapeAttr(embedUrl)}"`} class="w-full h-full" frameborder="0"></iframe>
                  </div>
                ` : ''}
                ${res.content ? `
                  <div class="p-4 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-line text-xs sm:text-sm leading-relaxed font-mono">
                    ${res.content}
                  </div>
                ` : ''}
              </div>
            </div>
          `;
          }).join('')}
        </div>
      `;
    }
    case 'flashcards': {
      const cards = getResourceList(resources, 'flashcards');
      if (cards.length === 0) return emptyResourceState('Flashcards (.CSV or Drive Link)', 'fa-clone');
      return renderFlashcardModule(cards);
    }
    case 'slides': {
      const list = getResourceList(resources, 'slides');
      if (list.length === 0) return emptyResourceState('Slides (.PDF, .PPT, .PPTX or Drive)', 'fa-file-powerpoint');
      return `
        <div class="space-y-6">
          <h3 class="text-lg font-bold text-slate-900 dark:text-white">Slide Decks (${list.length})</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-6 class-card-grid">
            ${list.map((slides, i) => {
              const isIdb = String(slides.url || '').startsWith('idb://');
              const embedUrl = isGoogleDriveUrl(slides.url) ? resolveDriveEmbedUrl(slides.url) : slides.url;
              const dlUrl = resolveDriveDownloadUrl(slides.url);
              return `
              <div class="p-4 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 class-card-3d">
                <div class="class-card-3d__glare"></div>
                <div class="space-y-3 class-card-3d__body">
                  <div class="flex justify-between items-center gap-2">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white truncate">${i + 1}. ${slides.title || 'Presentation Deck'}</h4>
                    <div class="flex items-center gap-2 shrink-0">
                      <button onclick="openLightboxFile('${escapeAttr(slides.url)}', 'pdf')" class="text-xs text-indigo-500 hover:underline cursor-pointer" title="Fullscreen"><i class="fa-solid fa-expand"></i></button>
                      <a href="${dlUrl}" target="_blank" download class="text-xs text-brand-500 hover:underline"><i class="fa-solid fa-download"></i> Download</a>
                      ${appState.isAdmin ? `
                        <button onclick="openModal('editResourceItem', {tab: 'slides', id: '${slides.id}'})" class="text-xs text-slate-500 hover:text-brand-500"><i class="fa-solid fa-pen"></i></button>
                        <button onclick="deleteResourceItem('slides', '${slides.id}')" class="text-xs text-red-500 hover:text-red-700"><i class="fa-solid fa-trash"></i></button>
                      ` : ''}
                    </div>
                  </div>
                  <div class="w-full h-[320px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900">
                    <iframe ${isIdb ? `data-idb-src="${escapeAttr(slides.url)}"` : `src="${escapeAttr(embedUrl)}"`} allowfullscreen class="w-full h-full" frameborder="0"></iframe>
                  </div>
                </div>
              </div>
            `;
            }).join('')}
          </div>
        </div>
      `;
    }
    case 'mindmap': {
      const map = resources.mindmap;
      if (!map || !map.name) return emptyResourceState('Interactive Mind Maps', 'fa-diagram-project');
      return renderMindMapModule(map);
    }
    case 'quiz': {
      const quiz = getResourceList(resources, 'quiz');
      if (quiz.length === 0) return emptyResourceState('Quiz (.CSV or Drive Link)', 'fa-circle-question');
      return renderQuizEngine(quiz);
    }
    case 'infographic': {
      const list = getResourceList(resources, 'infographic');
      if (list.length === 0) return emptyResourceState('Infographics & 3D Objects (.JPG, .PNG, .PDF, .GLB, .GLTF, .OBJ, .STL)', 'fa-cubes');
      return `
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">Infographic Charts & Interactive 3D Objects (${list.length})</h3>
            <span class="text-[11px] text-slate-400">Drag 3D models to rotate, scroll to zoom, or open Fullscreen 3D Studio</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 class-card-grid">
            ${list.map((info, i) => {
              const detected = detectInfographicKind(info);
              const is3d = detected.kind === '3d';
              const isPdf = detected.kind === 'pdf';
              const isIdb = String(info.url || '').startsWith('idb://');
              const stageId = `model3d-card-${info.id || i}`;
              const embedUrl = isGoogleDriveUrl(info.url) ? resolveDriveEmbedUrl(info.url) : info.url;
              const imgUrl = isIdb ? '' : resolveDriveImageUrl(info.url);

              return `
                <div class="p-3.5 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 relative group class-card-3d">
                  <div class="class-card-3d__glare"></div>
                  <div class="space-y-2.5 class-card-3d__body">
                    <div class="flex justify-between items-center gap-2">
                      <div class="flex items-center gap-1.5 min-w-0">
                        ${is3d ? `<span class="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 text-[10px] font-extrabold uppercase tracking-wider shrink-0">3D ${detected.format}</span>` : ''}
                        <span class="text-xs font-bold text-slate-900 dark:text-white truncate">${i + 1}. ${info.title || (is3d ? '3D Object' : 'Infographic')}</span>
                      </div>
                      ${appState.isAdmin ? `
                        <div class="flex items-center gap-1 shrink-0">
                          <button onclick="openModal('editResourceItem', {tab: 'infographic', id: '${info.id}'})" class="text-xs text-slate-500 hover:text-brand-500"><i class="fa-solid fa-pen"></i></button>
                          <button onclick="deleteResourceItem('infographic', '${info.id}')" class="text-xs text-red-500"><i class="fa-solid fa-trash"></i></button>
                        </div>
                      ` : ''}
                    </div>
                    ${is3d ? `
                      <div id="${stageId}" class="model3d-stage w-full h-56 rounded-xl border border-slate-700/80" data-model-viewer="true" data-model-url="${escapeAttr(info.url)}" data-model-format="${escapeAttr(detected.format)}">
                        <div class="model3d-status absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-2 pointer-events-none">
                          <i class="fa-solid fa-cube fa-spin text-2xl text-indigo-400"></i>
                          <span>Loading 3D Object...</span>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                        <div class="flex items-center gap-1">
                          <button type="button" onclick="toggle3DAutoRotate('${stageId}', this)" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-semibold cursor-pointer" title="Toggle Auto-Rotate">
                            <i class="fa-solid fa-rotate"></i>
                          </button>
                          <button type="button" onclick="toggle3DWireframe('${stageId}', this)" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-semibold cursor-pointer" title="Toggle Wireframe">
                            <i class="fa-solid fa-border-all"></i>
                          </button>
                          <button type="button" onclick="toggle3DGrid('${stageId}', this)" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-semibold cursor-pointer" title="Toggle Grid">
                            <i class="fa-solid fa-table-cells"></i>
                          </button>
                          <button type="button" onclick="reset3DCamera('${stageId}')" class="px-2 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-700 dark:text-slate-200 font-semibold cursor-pointer" title="Reset View">
                            <i class="fa-solid fa-crosshairs"></i>
                          </button>
                        </div>
                        <button type="button" onclick="openLightboxFile('${escapeAttr(info.url)}', '3d', '${escapeAttr(detected.format)}', '${escapeAttr(info.title || '3D Object')}')" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer">
                          <i class="fa-solid fa-expand"></i> 3D Studio
                        </button>
                      </div>
                    ` : isPdf ? `
                      <div class="w-full h-48 rounded-xl overflow-hidden bg-slate-900">
                        <iframe ${isIdb ? `data-idb-src="${escapeAttr(info.url)}"` : `src="${escapeAttr(embedUrl)}"`} class="w-full h-full"></iframe>
                      </div>
                      <button onclick="openLightboxFile('${escapeAttr(info.url)}', 'pdf')" class="w-full py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 class-card-3d__cta cursor-pointer">
                        Preview PDF
                      </button>
                    ` : `
                      <div class="rounded-xl overflow-hidden cursor-pointer h-48 bg-slate-950 flex items-center justify-center" onclick="openLightboxFile('${escapeAttr(info.url)}', 'img')">
                        <img ${isIdb ? `data-idb-src="${escapeAttr(info.url)}"` : `src="${escapeAttr(imgUrl)}" ${buildDriveImgFallbackAttr(info.url)}`} class="max-h-full max-w-full object-contain" alt="Infographic" />
                      </div>
                      <button onclick="openLightboxFile('${escapeAttr(info.url)}', 'img')" class="w-full py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-300 class-card-3d__cta cursor-pointer">
                        Preview
                      </button>
                    `}
                    ${info.content ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">${info.content}</p>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }
    case 'datatable': {
      const list = getResourceList(resources, 'datatable');
      if (list.length === 0) return emptyResourceState('Data Table (.CSV / Admin Grid)', 'fa-table');
      return renderDataTableModule(list[0]);
    }
    case 'chatbot': {
      return renderContextAwareAIChatbot(chapter);
    }
  }
}

function emptyResourceState(title, icon) {
  return `
    <div class="text-center py-16">
      <div class="w-16 h-16 bg-slate-100 dark:bg-slate-700 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-3 text-2xl">
        <i class="fa-solid ${icon}"></i>
      </div>
      <h4 class="text-base font-bold text-slate-800 dark:text-slate-200">No ${title} Uploaded</h4>
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
        ${appState.isAdmin ? 'Click "Add File / Item" above to upload or assign local files.' : 'This module has not been uploaded yet for this chapter.'}
      </p>
    </div>
  `;
}

let flashcardStudyState = {
  chapterId: null,
  deckIds: null,
  currentIndex: 0,
  results: {},
  finished: false,
  flipped: false,
  transitionDir: null
};

function resetFlashcardStudyState(chapterId = null) {
  flashcardStudyState = {
    chapterId,
    deckIds: null,
    currentIndex: 0,
    results: {},
    finished: false,
    flipped: false,
    transitionDir: null
  };
}

function getCurrentChapterFlashcards() {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);
  return getResourceList(curChapter?.resources, 'flashcards');
}

function getActiveFlashcardDeck(allCards) {
  if (flashcardStudyState.chapterId !== appState.selectedChapterId) {
    resetFlashcardStudyState(appState.selectedChapterId);
  }
  if (Array.isArray(flashcardStudyState.deckIds) && flashcardStudyState.deckIds.length > 0) {
    const map = new Map(allCards.map(c => [c.id, c]));
    const filtered = flashcardStudyState.deckIds.map(id => map.get(id)).filter(Boolean);
    if (filtered.length > 0) return filtered;
    flashcardStudyState.deckIds = null;
  }
  return allCards;
}

function toggleFlashcardFlip() {
  flashcardStudyState.flipped = !flashcardStudyState.flipped;
  const inner = document.getElementById('flashcard-inner');
  if (inner) {
    inner.classList.toggle('is-flipped', flashcardStudyState.flipped);
  }
  const scene = document.getElementById('flashcard-scene');
  if (scene) {
    scene.setAttribute('aria-pressed', flashcardStudyState.flipped ? 'true' : 'false');
  }
}

function answerFlashcard(status) {
  const allCards = getCurrentChapterFlashcards();
  const deck = getActiveFlashcardDeck(allCards);
  if (!deck.length) return;

  if (flashcardStudyState.currentIndex >= deck.length) {
    flashcardStudyState.currentIndex = deck.length - 1;
  }
  const card = deck[flashcardStudyState.currentIndex];
  if (!card) return;

  flashcardStudyState.results[card.id] = status === 'known' ? 'known' : 'missed';
  flashcardStudyState.flipped = false;

  if (flashcardStudyState.currentIndex + 1 < deck.length) {
    flashcardStudyState.currentIndex += 1;
    flashcardStudyState.transitionDir = 'next';
  } else {
    flashcardStudyState.finished = true;
    flashcardStudyState.transitionDir = null;
  }
  renderChapterDetailView(document.getElementById('app-content'));
}

function stepFlashcardPrev() {
  if (flashcardStudyState.currentIndex <= 0) return;
  flashcardStudyState.currentIndex -= 1;
  flashcardStudyState.flipped = false;
  flashcardStudyState.transitionDir = 'prev';
  renderChapterDetailView(document.getElementById('app-content'));
}

function restudyMissedFlashcards() {
  const allCards = getCurrentChapterFlashcards();
  const currentDeck = getActiveFlashcardDeck(allCards);
  const missedIds = currentDeck
    .filter(c => flashcardStudyState.results[c.id] === 'missed')
    .map(c => c.id);

  if (missedIds.length === 0) return;
  missedIds.forEach(id => { delete flashcardStudyState.results[id]; });
  flashcardStudyState.deckIds = missedIds;
  flashcardStudyState.currentIndex = 0;
  flashcardStudyState.finished = false;
  flashcardStudyState.flipped = false;
  flashcardStudyState.transitionDir = 'next';
  renderChapterDetailView(document.getElementById('app-content'));
}

function restartAllFlashcards() {
  resetFlashcardStudyState(appState.selectedChapterId);
  flashcardStudyState.transitionDir = 'next';
  renderChapterDetailView(document.getElementById('app-content'));
}

function bindFlashcardTilt() {
  const wrap = document.getElementById('flashcard-tilt-wrap');
  if (!wrap || wrap.dataset.tiltBound === 'true') return;
  wrap.dataset.tiltBound = 'true';

  wrap.addEventListener('mousemove', (e) => {
    const rect = wrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - y) * 14;
    const ry = (x - 0.5) * 16;
    wrap.style.setProperty('--fc-rx', `${rx.toFixed(2)}deg`);
    wrap.style.setProperty('--fc-ry', `${ry.toFixed(2)}deg`);
    wrap.style.setProperty('--fc-mx', `${(x * 100).toFixed(1)}%`);
    wrap.style.setProperty('--fc-my', `${(y * 100).toFixed(1)}%`);
  });

  wrap.addEventListener('mouseleave', () => {
    wrap.style.setProperty('--fc-rx', '0deg');
    wrap.style.setProperty('--fc-ry', '0deg');
    wrap.style.setProperty('--fc-mx', '50%');
    wrap.style.setProperty('--fc-my', '35%');
  });
}

function renderFlashcardModule(cards) {
  const deck = getActiveFlashcardDeck(cards);
  if (!deck.length) return emptyResourceState('Flashcards (.CSV or Drive Link)', 'fa-clone');

  if (flashcardStudyState.finished) {
    const knownCards = deck.filter(c => flashcardStudyState.results[c.id] === 'known');
    const missedCards = deck.filter(c => flashcardStudyState.results[c.id] !== 'known');
    const total = deck.length;
    const pct = total ? Math.round((knownCards.length / total) * 100) : 0;

    return `
      <div id="flashcard-report-root" class="max-w-2xl mx-auto space-y-6 py-4">
        <div class="text-center space-y-3">
          <div class="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center text-2xl shadow-lg ${
            missedCards.length === 0
              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
              : 'bg-indigo-500/15 text-indigo-500 border border-indigo-500/30'
          }">
            <i class="fa-solid ${missedCards.length === 0 ? 'fa-trophy' : 'fa-chart-pie'}"></i>
          </div>
          <h3 class="text-2xl font-extrabold text-slate-900 dark:text-white">Flashcards Session Report</h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            ${missedCards.length === 0
              ? 'Awesome! You knew every card in this deck.'
              : `You knew ${knownCards.length} out of ${total} cards (${pct}%). Review or re-study the missed cards below.`}
          </p>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-center">
            <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Studied</div>
            <div class="text-2xl font-black text-slate-900 dark:text-white mt-1">${total}</div>
          </div>
          <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center">
            <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Know</div>
            <div class="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">${knownCards.length}</div>
          </div>
          <div class="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-center">
            <div class="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Don't Know</div>
            <div class="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">${missedCards.length}</div>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex justify-between text-xs font-bold">
            <span class="text-emerald-600 dark:text-emerald-400">Mastery: ${pct}%</span>
            <span class="text-slate-400">${knownCards.length}/${total} Known</span>
          </div>
          <div class="w-full h-2.5 rounded-full bg-rose-500/25 overflow-hidden">
            <div class="h-full bg-emerald-500 transition-all duration-500" style="width: ${pct}%"></div>
          </div>
        </div>

        <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
          ${deck.map((c, i) => {
            const isKnown = flashcardStudyState.results[c.id] === 'known';
            return `
              <div class="p-3 rounded-xl border flex items-start justify-between gap-3 ${
                isKnown
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                  : 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/50'
              }">
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-900 dark:text-white">${i + 1}. ${c.q}</p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">${c.a}</p>
                </div>
                <span class="shrink-0 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                  isKnown
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }">
                  ${isKnown ? 'Know' : "Don't Know"}
                </span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
          ${missedCards.length > 0 ? `
            <button type="button" onclick="restudyMissedFlashcards()" class="px-6 py-3 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs sm:text-sm font-extrabold shadow-lg flex items-center gap-2 cursor-pointer btn-3d">
              <i class="fa-solid fa-rotate-right"></i> Re-study Missed Cards (${missedCards.length})
            </button>
          ` : ''}
          <button type="button" onclick="restartAllFlashcards()" class="px-6 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-extrabold shadow-lg flex items-center gap-2 cursor-pointer btn-3d">
            <i class="fa-solid fa-clone"></i> Study All Cards (${cards.length})
          </button>
        </div>
      </div>
    `;
  }

  if (flashcardStudyState.currentIndex >= deck.length) {
    flashcardStudyState.currentIndex = 0;
  }
  const idx = flashcardStudyState.currentIndex;
  const card = deck[idx] || deck[0];
  const enterAnimClass = flashcardStudyState.transitionDir === 'next'
    ? 'flashcard-enter-next'
    : flashcardStudyState.transitionDir === 'prev'
      ? 'flashcard-enter-prev'
      : '';
  flashcardStudyState.transitionDir = null;

  const pct = Math.round(((idx + 1) / deck.length) * 100);
  const knownCount = deck.filter(c => flashcardStudyState.results[c.id] === 'known').length;
  const missedCount = deck.filter(c => flashcardStudyState.results[c.id] === 'missed').length;
  const isRestudy = Array.isArray(flashcardStudyState.deckIds) && flashcardStudyState.deckIds.length > 0;

  return `
    <div id="flashcard-module-root" class="max-w-lg mx-auto space-y-5 py-4">
      <div class="flex flex-wrap justify-between items-center gap-2 text-xs text-slate-400 font-semibold px-2">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold">Card ${idx + 1} / ${deck.length}</span>
          ${isRestudy ? `<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-bold">Missed Cards Review</span>` : ''}
        </div>
        <div class="flex items-center gap-2 text-[11px]">
          <span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold">Know: ${knownCount}</span>
          <span class="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 font-bold">Missed: ${missedCount}</span>
        </div>
        ${appState.isAdmin ? `
          <div class="flex gap-2">
            <button onclick="openModal('editFlashcard', '${card.id}')" class="text-slate-500 hover:text-brand-500 cursor-pointer"><i class="fa-solid fa-pen"></i> Edit</button>
            <button onclick="deleteResourceItem('flashcards', '${card.id}')" class="text-red-500 hover:text-red-700 cursor-pointer"><i class="fa-solid fa-trash"></i></button>
          </div>
        ` : ''}
      </div>

      <div class="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div class="h-full bg-gradient-to-r from-indigo-500 via-brand-500 to-emerald-500 transition-all duration-300" style="width: ${pct}%"></div>
      </div>

      <div id="flashcard-scene" role="button" tabindex="0" aria-pressed="${flashcardStudyState.flipped ? 'true' : 'false'}" class="flashcard-scene h-80 cursor-pointer select-none outline-none ${enterAnimClass}" onclick="toggleFlashcardFlip()" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();toggleFlashcardFlip();}">
        <div id="flashcard-tilt-wrap" class="flashcard-tilt-wrap w-full h-full">
          <div id="flashcard-inner" class="flashcard-inner ${flashcardStudyState.flipped ? 'is-flipped' : ''}">
            <div class="flashcard-face bg-gradient-to-br from-indigo-600 via-brand-600 to-purple-700 text-white p-8 flex flex-col justify-between items-center text-center border border-white/25">
              <div class="flashcard-glare"></div>
              <div class="w-full flex justify-between items-center text-indigo-100 flashcard-float-sm">
                <span class="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20">Question</span>
                <span class="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"><i class="fa-solid fa-rotate text-sm"></i></span>
              </div>
              <p class="text-xl sm:text-2xl font-extrabold leading-relaxed px-2 flashcard-float-lg">${card.q}</p>
              <span class="text-xs text-indigo-100 font-semibold bg-black/25 px-4 py-1.5 rounded-full backdrop-blur-sm border border-white/10 flashcard-float-sm">Tap to Reveal Answer</span>
            </div>

            <div class="flashcard-face flashcard-face--back bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-700 text-white p-8 flex flex-col justify-between items-center text-center border border-white/25">
              <div class="flashcard-glare"></div>
              <div class="w-full flex justify-between items-center text-emerald-100 flashcard-float-sm">
                <span class="text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20">Answer</span>
                <span class="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center"><i class="fa-solid fa-check text-sm"></i></span>
              </div>
              <p class="text-xl sm:text-2xl font-extrabold leading-relaxed px-2 flashcard-float-lg">${card.a}</p>
              <span class="text-xs text-emerald-100 font-semibold bg-black/25 px-4 py-1.5 rounded-full backdrop-blur-sm border border-white/10 flashcard-float-sm">Tap to Flip Back</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Know / Don't Know Options Under Every Card -->
      <div class="grid grid-cols-2 gap-3 px-1">
        <button type="button" onclick="answerFlashcard('missed')" class="py-3.5 px-4 rounded-2xl bg-rose-500/15 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white border-2 border-rose-500/40 hover:border-rose-600 text-xs sm:text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition cursor-pointer btn-3d">
          <i class="fa-solid fa-xmark text-base"></i>
          <span>Don't Know</span>
        </button>
        <button type="button" onclick="answerFlashcard('known')" class="py-3.5 px-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-600 text-emerald-600 dark:text-emerald-300 hover:text-white border-2 border-emerald-500/40 hover:border-emerald-600 text-xs sm:text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition cursor-pointer btn-3d">
          <i class="fa-solid fa-check text-base"></i>
          <span>Know</span>
        </button>
      </div>

      <div class="flex justify-between items-center gap-3 px-1">
        <button type="button" onclick="stepFlashcardPrev()" ${idx === 0 ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed btn-3d shadow flex items-center gap-2 cursor-pointer">
          <i class="fa-solid fa-arrow-left"></i> Previous
        </button>
        <button type="button" onclick="toggleFlashcardFlip()" class="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold btn-3d shadow flex items-center gap-2 cursor-pointer">
          <i class="fa-solid fa-arrows-rotate"></i> Flip 3D
        </button>
        <span class="text-[11px] font-semibold text-slate-400">Choose Know / Don't Know for next slide</span>
      </div>
    </div>
  `;
}

// --- THREE.JS 3D OBJECT VIEWER ENGINE (INFOGRAPHIC SECTION & LIGHTBOX) ---
const active3DViewers = new Map();

function dispose3DViewerById(stageId) {
  const entry = active3DViewers.get(stageId);
  if (!entry) return;
  entry.disposed = true;
  if (entry.rafId) cancelAnimationFrame(entry.rafId);
  if (entry.resizeObserver) entry.resizeObserver.disconnect();
  if (entry.controls && typeof entry.controls.dispose === 'function') entry.controls.dispose();
  if (entry.renderer && typeof entry.renderer.dispose === 'function') {
    entry.renderer.dispose();
    if (entry.renderer.domElement && entry.renderer.domElement.parentNode) {
      entry.renderer.domElement.parentNode.removeChild(entry.renderer.domElement);
    }
  }
  active3DViewers.delete(stageId);
}

function disposeAll3DModelViewers() {
  Array.from(active3DViewers.keys()).forEach(id => dispose3DViewerById(id));
}

function initAll3DModelViewers() {
  const stages = document.querySelectorAll('[data-model-viewer="true"]');
  stages.forEach(stage => {
    if (!stage.id) stage.id = 'model3d-' + Math.random().toString(36).slice(2, 9);
    const url = stage.dataset.modelUrl || '';
    const format = stage.dataset.modelFormat || 'glb';
    mountThreeModelViewer(stage.id, url, format);
  });
}

function fitCameraTo3DObject(object, camera, controls) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = 2.4 / maxDim;

  object.position.sub(center);
  const pivot = new THREE.Group();
  pivot.add(object);
  pivot.scale.setScalar(scale);

  camera.position.set(2.8, 2.0, 3.2);
  camera.near = 0.05;
  camera.far = 200;
  camera.updateProjectionMatrix();
  if (controls) {
    controls.target.set(0, 0, 0);
    controls.update();
  }
  return pivot;
}

async function mountThreeModelViewer(stageId, rawUrl, format) {
  const stage = document.getElementById(stageId);
  if (!stage) return;
  dispose3DViewerById(stageId);

  if (typeof window.THREE === 'undefined') {
    const statusEl = stage.querySelector('.model3d-status');
    if (statusEl) {
      statusEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber-400 text-xl"></i><span class="px-3 text-center">3D Engine unavailable offline. Check internet connection.</span>`;
    }
    return;
  }

  let resolvedUrl = rawUrl;
  if (String(rawUrl).startsWith('idb://')) {
    resolvedUrl = await resolvePlayableUrl(rawUrl);
  } else if (isGoogleDriveUrl(rawUrl)) {
    resolvedUrl = resolveDriveMediaStreamUrl(rawUrl);
  }

  const width = Math.max(200, stage.clientWidth || 320);
  const height = Math.max(180, stage.clientHeight || 224);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 200);
  camera.position.set(2.8, 2.0, 3.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputEncoding = THREE.sRGBEncoding;
  stage.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.6;
  controls.minDistance = 0.7;
  controls.maxDistance = 16;

  // Studio Three-Point Lighting
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.15));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
  keyLight.position.set(4, 6, 5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
  fillLight.position.set(-5, 2, -4);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0xfca5a5, 0.45);
  rimLight.position.set(0, -4, -3);
  scene.add(rimLight);

  const grid = new THREE.GridHelper(6, 16, 0x6366f1, 0x334155);
  grid.position.y = -1.25;
  grid.visible = false;
  scene.add(grid);

  const entry = {
    stageId,
    scene,
    camera,
    renderer,
    controls,
    grid,
    modelRoot: null,
    wireframe: false,
    disposed: false,
    rafId: null,
    resizeObserver: null
  };
  active3DViewers.set(stageId, entry);

  const onLoaded = (loadedObj) => {
    if (entry.disposed) return;
    const pivot = fitCameraTo3DObject(loadedObj, camera, controls);
    entry.modelRoot = pivot;
    scene.add(pivot);
    const statusEl = stage.querySelector('.model3d-status');
    if (statusEl) statusEl.remove();
  };

  const onError = (err) => {
    if (entry.disposed) return;
    console.warn('3D model load failed:', err);
    const statusEl = stage.querySelector('.model3d-status');
    if (statusEl) {
      const isDrive = isGoogleDriveUrl(rawUrl);
      statusEl.style.pointerEvents = 'auto';
      statusEl.innerHTML = `
        <i class="fa-solid fa-cube text-rose-400 text-2xl"></i>
        <span class="px-4 text-center text-[11px] leading-snug">
          ${isDrive
            ? 'Google Drive blocked direct 3D streaming (CORS). Download or preview in Drive:'
            : 'Unable to load 3D file. Verify format (.GLB, .GLTF, .OBJ, .STL) and URL.'}
        </span>
        ${isDrive ? `
          <div class="flex gap-2 mt-1">
            <button type="button" onclick="openLightboxFile('${escapeAttr(rawUrl)}', 'drive-preview')" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold cursor-pointer">Drive Preview</button>
            <a href="${escapeAttr(resolveDriveDownloadUrl(rawUrl))}" target="_blank" class="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-semibold">Download</a>
          </div>
        ` : ''}
      `;
    }
  };

  const fmt = String(format || 'glb').toLowerCase();
  try {
    if (fmt === 'glb' || fmt === 'gltf') {
      const loader = new THREE.GLTFLoader();
      if (typeof THREE.DRACOLoader !== 'undefined') {
        const draco = new THREE.DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
        loader.setDRACOLoader(draco);
      }
      loader.load(resolvedUrl, (gltf) => onLoaded(gltf.scene), undefined, onError);
    } else if (fmt === 'obj') {
      const loader = new THREE.OBJLoader();
      loader.load(resolvedUrl, (obj) => {
        obj.traverse(child => {
          if (child.isMesh && !child.material) {
            child.material = new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.45, metalness: 0.2 });
          }
        });
        onLoaded(obj);
      }, undefined, onError);
    } else if (fmt === 'stl') {
      const loader = new THREE.STLLoader();
      loader.load(resolvedUrl, (geometry) => {
        geometry.computeVertexNormals();
        const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.25 });
        const mesh = new THREE.Mesh(geometry, mat);
        onLoaded(mesh);
      }, undefined, onError);
    } else {
      onError(new Error('Unsupported 3D format: ' + fmt));
    }
  } catch (err) {
    onError(err);
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (entry.disposed) return;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(stage);
    entry.resizeObserver = ro;
  }

  function animate() {
    if (entry.disposed) return;
    entry.rafId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
}

function toggle3DAutoRotate(stageId, btn) {
  const entry = active3DViewers.get(stageId);
  if (!entry) return;
  entry.controls.autoRotate = !entry.controls.autoRotate;
  if (btn) btn.classList.toggle('bg-indigo-600', entry.controls.autoRotate);
  if (btn) btn.classList.toggle('text-white', entry.controls.autoRotate);
}

function toggle3DWireframe(stageId, btn) {
  const entry = active3DViewers.get(stageId);
  if (!entry || !entry.modelRoot) return;
  entry.wireframe = !entry.wireframe;
  entry.modelRoot.traverse(child => {
    if (child.isMesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(m => { m.wireframe = entry.wireframe; });
    }
  });
  if (btn) btn.classList.toggle('bg-indigo-600', entry.wireframe);
  if (btn) btn.classList.toggle('text-white', entry.wireframe);
}

function toggle3DGrid(stageId, btn) {
  const entry = active3DViewers.get(stageId);
  if (!entry || !entry.grid) return;
  entry.grid.visible = !entry.grid.visible;
  if (btn) btn.classList.toggle('bg-indigo-600', entry.grid.visible);
  if (btn) btn.classList.toggle('text-white', entry.grid.visible);
}

function reset3DCamera(stageId) {
  const entry = active3DViewers.get(stageId);
  if (!entry) return;
  entry.camera.position.set(2.8, 2.0, 3.2);
  entry.controls.target.set(0, 0, 0);
  entry.controls.update();
}

function zoom3DCamera(stageId, factor) {
  const entry = active3DViewers.get(stageId);
  if (!entry) return;
  const dir = entry.camera.position.clone().sub(entry.controls.target);
  dir.multiplyScalar(factor);
  const dist = dir.length();
  if (dist >= entry.controls.minDistance && dist <= entry.controls.maxDistance) {
    entry.camera.position.copy(entry.controls.target).add(dir);
    entry.controls.update();
  }
}

function renderMindMapModule(node) {
  return `
    <div class="p-4 space-y-4">
      <div class="flex justify-between items-center border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">Interactive Mind Map Graph</h3>
        ${appState.isAdmin ? `
          <div class="flex items-center gap-2">
            <button onclick="openModal('editMindmap')" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold btn-3d">
              <i class="fa-solid fa-diagram-next"></i> Mind Map Builder
            </button>
            <button onclick="deleteResourceItem('mindmap')" class="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-red-500 text-xs font-bold btn-3d">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        ` : ''}
      </div>
      <div class="overflow-x-auto py-6 min-w-[600px] flex justify-center">
        ${renderMindMapTree(node)}
      </div>
    </div>
  `;
}

function renderMindMapTree(node) {
  const bgColor = node.color || '#0369a1';
  return `
    <div class="flex flex-col items-center">
      <div class="px-5 py-2.5 rounded-2xl text-white font-bold text-xs shadow-lg border border-white/20 text-center transition transform hover:scale-105" style="background-color: ${bgColor}">
        ${node.name}
      </div>
      ${node.children && node.children.length > 0 ? `
        <div class="w-0.5 h-6 bg-slate-300 dark:bg-slate-600"></div>
        <div class="flex gap-8 relative before:content-[''] before:absolute before:top-0 before:left-4 before:right-4 before:h-0.5 before:bg-slate-300 dark:before:bg-slate-600">
          ${node.children.map(child => `
            <div class="pt-6 relative before:content-[''] before:absolute before:top-0 before:left-1/2 before:w-0.5 before:h-6 before:bg-slate-300 dark:before:bg-slate-600">
              ${renderMindMapTree(child)}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

let userAnswers = {};
let quizSubmitted = false;
function renderQuizEngine(quiz) {
  const ui = appState.data.config.uiTexts;
  if (quizSubmitted) {
    let score = 0;
    quiz.forEach((q, i) => { if (userAnswers[i] === q.answer) score++; });
    return `
      <div class="max-w-md mx-auto text-center py-8 space-y-6">
        <div class="w-20 h-20 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto text-3xl font-extrabold">
          ${score}/${quiz.length}
        </div>
        <div>
          <h3 class="text-2xl font-bold text-slate-900 dark:text-white">${ui.quizCompletedTitle}</h3>
          <p class="text-xs text-slate-400 mt-1">Score: ${Math.round((score/quiz.length)*100)}%</p>
        </div>
        <button onclick="quizSubmitted=false; userAnswers={}; renderChapterDetailView(document.getElementById('app-content'));" class="px-6 py-2.5 rounded-xl bg-brand-600 text-white font-semibold text-xs shadow-md btn-3d">${ui.retryQuizBtn}</button>
      </div>
    `;
  }

  return `
    <div class="max-w-xl mx-auto space-y-6">
      <h3 class="text-lg font-bold text-slate-900 dark:text-white">Interactive Assessment</h3>
      <div class="space-y-6 class-card-grid">
        ${quiz.map((q, idx) => `
          <div class="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 relative class-card-3d">
            <div class="class-card-3d__glare"></div>
            <div class="space-y-3 class-card-3d__body">
              ${appState.isAdmin ? `
                <div class="absolute top-0 right-0 flex gap-2">
                  <button onclick="openModal('editQuizItem', '${q.id}')" class="text-xs text-slate-500 hover:text-brand-500"><i class="fa-solid fa-pen"></i></button>
                  <button onclick="deleteResourceItem('quiz', '${q.id}')" class="text-xs text-red-500 hover:text-red-700"><i class="fa-solid fa-trash"></i></button>
                </div>
              ` : ''}
              <p class="font-semibold text-xs sm:text-sm text-slate-900 dark:text-white pr-12">${idx + 1}. ${q.question}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${q.options.map((opt, oIdx) => `
                  <button onclick="userAnswers[${idx}] = ${oIdx}; renderChapterDetailView(document.getElementById('app-content'));" class="p-2.5 rounded-lg border text-left text-xs font-medium transition class-card-3d__cta cursor-pointer ${userAnswers[idx] === oIdx ? 'bg-brand-600 text-white border-brand-600' : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-500'}">
                    ${opt}
                  </button>
                `).join('')}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
      <button onclick="quizSubmitted=true; renderChapterDetailView(document.getElementById('app-content'));" class="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-md btn-3d" ${Object.keys(userAnswers).length < quiz.length ? 'disabled opacity-50' : ''}>
        ${ui.submitQuizBtn}
      </button>
    </div>
  `;
}

let tableSearchQuery = "";
function renderDataTableModule(dt) {
  const ui = appState.data.config.uiTexts;
  if (!dt || !dt.columns) return emptyResourceState('Data Table (.CSV / Admin Grid)', 'fa-table');
  const filtered = dt.rows.filter(row => row.some(cell => String(cell).toLowerCase().includes(tableSearchQuery.toLowerCase())));
  return `
    <div class="space-y-4">
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h3 class="text-lg font-bold text-slate-900 dark:text-white">Reference Data Table</h3>
        <div class="flex items-center gap-2 w-full sm:w-auto">
          <input type="text" placeholder="${ui.searchPlaceholder}" value="${tableSearchQuery}" oninput="tableSearchQuery = this.value; renderChapterDetailView(document.getElementById('app-content'));" class="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-brand-500 w-full sm:w-64" />
          ${appState.isAdmin ? `<button onclick="deleteResourceItem('datatable', '${dt.id}')" class="px-3 py-1.5 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-600 btn-3d"><i class="fa-solid fa-trash"></i></button>` : ''}
        </div>
      </div>
      <div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table class="w-full text-left text-xs">
          <thead class="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 uppercase font-semibold">
            <tr>
              ${dt.columns.map(c => `<th class="p-3 border-b border-slate-200 dark:border-slate-700">${c}</th>`).join('')}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-700">
            ${filtered.map(row => `
              <tr class="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                ${row.map(cell => `<td class="p-3 text-slate-800 dark:text-slate-200">${cell}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

let chatHistories = {};
function getChatHistory(chapter) {
  if (!chatHistories[chapter.id]) {
    chatHistories[chapter.id] = [
      {
        sender: 'ai',
        text: `Hi! I'm your AI Tutor for **${chapter.name}**. Ask me any question about the concepts, formulas, definitions, or problems in this chapter!`
      }
    ];
  }
  return chatHistories[chapter.id];
}

function formatChatText(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');
}

function renderContextAwareAIChatbot(chapter) {
  const ui = appState.data.config.uiTexts;
  const messages = getChatHistory(chapter);
  return `
    <div class="max-w-2xl mx-auto flex flex-col h-[440px]">
      <div class="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-3">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center text-lg">
            <i class="fa-solid fa-robot"></i>
          </div>
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">${ui.aiChatTitle}</h3>
            <p class="text-[10px] text-slate-400">${ui.aiChatSubtitle}</p>
          </div>
        </div>
        <button onclick="chatHistories['${chapter.id}'] = null; renderChapterDetailView(document.getElementById('app-content'));" class="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition" title="Clear Chat">
          <i class="fa-solid fa-rotate-right"></i> New Chat
        </button>
      </div>
      <div id="chat-box" class="flex-grow overflow-y-auto space-y-3 pr-2">
        ${messages.map(m => `
          <div class="flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}">
            <div class="max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed shadow-sm ${m.sender === 'user' ? 'bg-brand-600 text-white rounded-br-none' : 'bg-slate-100 dark:bg-slate-700/80 text-slate-800 dark:text-slate-100 rounded-bl-none'}">
              ${formatChatText(m.text)}
            </div>
          </div>
        `).join('')}
      </div>
      <form onsubmit="handleAIChat(event)" class="flex gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 mt-3">
        <input type="text" id="ai-chat-input" placeholder="${ui.aiChatPlaceholder}" required autocomplete="off" class="flex-grow px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-brand-500" />
        <button type="submit" class="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold btn-3d"><i class="fa-solid fa-paper-plane"></i></button>
      </form>
    </div>
  `;
}

function handleAIChat(e) {
  e.preventDefault();
  const input = document.getElementById('ai-chat-input');
  const query = input.value.trim();
  if (!query) return;

  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);
  if (!curChapter) return;

  const messages = getChatHistory(curChapter);
  messages.push({ sender: 'user', text: query });
  input.value = '';
  renderChapterDetailView(document.getElementById('app-content'));

  const responseText = synthesizeTutorResponse(query, curChapter, curSubject);
  setTimeout(() => {
    messages.push({ sender: 'ai', text: responseText });
    renderChapterDetailView(document.getElementById('app-content'));
  }, 350);
}

function tokenize(text) {
  const stopWords = new Set(['what', 'is', 'the', 'a', 'an', 'of', 'in', 'to', 'for', 'and', 'or', 'how', 'why', 'when', 'where', 'which', 'who', 'can', 'you', 'explain', 'tell', 'me', 'about', 'define', 'does', 'do', 'are', 'with', 'on', 'at', 'by', 'from', 'it', 'its', 'this', 'that', 'give', 'example']);
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1 && !stopWords.has(w));
}

function computeMatchScore(queryTokens, targetText) {
  if (!targetText || queryTokens.length === 0) return 0;
  const targetLower = String(targetText).toLowerCase();
  const targetTokens = new Set(tokenize(targetText));
  let hits = 0;
  for (const qt of queryTokens) {
    if (targetTokens.has(qt)) hits += 2;
    else if (qt.length > 3 && targetLower.includes(qt)) hits += 1;
  }
  return hits / queryTokens.length;
}

function synthesizeTutorResponse(query, chapter, subject) {
  const qLower = query.toLowerCase().trim();
  const resources = chapter.resources || {};
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const isMalayalamMedium = curMedium && (curMedium.code === 'MAL' || curMedium.name.toLowerCase().includes('malayalam'));
  const isMalayalamInput = /[\u0D00-\u0D7F]/.test(query);
  const useMalayalam = isMalayalamMedium || isMalayalamInput;

  if (/^(hi|hello|hey|namaskaram|good morning|good afternoon|good evening)/.test(qLower)) {
    return useMalayalam
      ? `നമസ്കാരം! **${chapter.name}** പഠിക്കുവാൻ തയ്യാറാണോ? സംശയങ്ങൾ ചോദിക്കൂ!`
      : `Hello! Ready to study **${chapter.name}**? Ask me any concept or formula from this chapter.`;
  }

  const queryTokens = tokenize(query);
  let candidates = [];

  getResourceList(resources, 'flashcards').forEach(fc => {
    const score = Math.max(computeMatchScore(queryTokens, fc.q) * 1.2, computeMatchScore(queryTokens, fc.a));
    if (score > 0.35) candidates.push({ score, type: 'flashcard', q: fc.q, a: fc.a });
  });

  getResourceList(resources, 'quiz').forEach(qz => {
    const correctOpt = qz.options?.[qz.answer] || '';
    const score = computeMatchScore(queryTokens, `${qz.question} ${correctOpt}`);
    if (score > 0.4) candidates.push({ score, type: 'quiz', q: qz.question, a: correctOpt });
  });

  const textSources = [
    ...getResourceList(resources, 'notes').map(n => n.content || ''),
    ...getResourceList(resources, 'audio').map(a => a.content || ''),
    ...getResourceList(resources, 'video').map(v => v.content || ''),
    ...getResourceList(resources, 'slides').map(s => s.content || '')
  ];

  textSources.forEach(content => {
    if (!content) return;
    content.split(/\n+/).map(l => l.replace(/^#+\s*/, '').replace(/^\d+\.\s*/, '').trim()).filter(l => l.length > 6).forEach(line => {
      const score = computeMatchScore(queryTokens, line);
      if (score > 0.35) candidates.push({ score, type: 'note', text: line });
    });
  });

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0) {
    const top = candidates[0];
    if (top.type === 'flashcard' || top.type === 'quiz') {
      return `In **${chapter.name}**, **${top.a.trim()}** answers *${top.q.trim().replace(/\?$/, '')}*.`;
    }
    if (top.type === 'note') {
      return `In **${chapter.name}**: **${top.text}**.`;
    }
  }

  return `This chapter (**${chapter.name}**) covers core concepts of ${subject?.name || 'this subject'}. Try asking about a specific formula, law, or topic from **${chapter.name}**!`;
}

function openModal(action, targetId = null) {
  modalAction = action;
  modalTargetId = targetId;
  const modal = document.getElementById('action-modal');
  const title = document.getElementById('modal-title');
  const fields = document.getElementById('modal-fields');

  fields.innerHTML = '';
  loadedFileBlob = null;
  loadedFileType = null;
  loadedModelFormat = null;
  modal.classList.remove('hidden');

  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);
  const ui = appState.data.config.uiTexts;

  switch (action) {
    case 'syncSettings': {
      const { url: cloudUrl, key: cloudKey } = getCloudSyncConfig();
      const statusText = syncState.serverAvailable
        ? 'Connected to built-in Server API (/api/portal-data) — all admin edits sync live to every user!'
        : (cloudUrl
          ? (syncState.lastSyncError
            ? `Cloud Sync configured, but last sync had an error: ${syncState.lastSyncError}`
            : 'Connected to Cloud Sync database — admin edits sync automatically to other devices using this same Cloud URL!')
          : 'Local Browser Mode (NOT visible on other devices). GitHub Pages is static-only, so changes stay in this browser unless you connect a free Cloud Database (like Firebase RTDB) or publish portal-data.json to your GitHub repo.');
      title.textContent = "Multi-User Sync & Publish Settings";
      fields.innerHTML = `
        <div class="p-3 rounded-xl ${syncState.lastSyncError ? 'bg-rose-500/10 border-rose-500/30' : (cloudUrl || syncState.serverAvailable ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-amber-500/10 border-amber-500/30')} border text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
          <strong>Status:</strong> ${statusText}
        </div>
        <div id="sync-modal-feedback" class="hidden"></div>
        <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <label class="block text-xs font-bold text-indigo-500">Cloud Sync JSON Endpoint (Firebase RTDB .json / JSONBin / REST API)</label>
          <input type="text" id="f-cloud-sync-url" value="${escapeAttr(cloudUrl)}" placeholder="https://your-project-default-rtdb.firebaseio.com/portal.json" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <label class="block text-xs font-bold text-slate-500 pt-1">Optional Auth / API Key (if required by endpoint)</label>
          <input type="password" id="f-cloud-sync-key" value="${escapeAttr(cloudKey)}" placeholder="Optional X-Master-Key or Bearer token" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug pt-1">
            <strong>Tip for GitHub Pages:</strong> Paste your Firebase RTDB URL here, click <em>Push to Cloud</em>, then download <code>portal-data.json</code> and upload it to your GitHub repo once so every new visitor connects automatically!
          </p>
        </div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" onclick="pushCurrentDataToCloud()" class="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-cloud-arrow-up"></i> Push Local Data to Cloud
          </button>
          <button type="button" onclick="fetchSharedData({ force: true })" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-arrows-rotate"></i> Pull Latest Now
          </button>
          <button type="button" onclick="exportPortalDataJson()" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-file-export"></i> Download portal-data.json
          </button>
          <button type="button" onclick="copyShareableSyncLink()" class="px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <i class="fa-solid fa-share-nodes"></i> Copy Shareable Link
          </button>
        </div>
      `;
      break;
    }
    case 'editHomeVideos':
      title.textContent = "Home Section Background Videos (Dark & Light Theme)";
      fields.innerHTML = `
        <div class="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1">
          <p><strong>Best options for all devices (GitHub Pages):</strong></p>
          <p>&bull; Direct <code>.mp4</code> / <code>.webm</code> URL (e.g. commit video to your repo as <code>./videos/dark.mp4</code>, or use Firebase Storage / Cloudinary)</p>
          <p>&bull; Any <strong>YouTube video link</strong> (plays muted &amp; looped automatically)</p>
          <p class="text-amber-600 dark:text-amber-400"><strong>Note on Google Drive:</strong> Google Drive often blocks direct <code>&lt;video&gt;</code> background streaming in browsers (showing blank/black). If a Drive link doesn't play, use a repo <code>./videos/...mp4</code> file, Firebase Storage URL, or YouTube link.</p>
        </div>
        ${homeVideoLoopState.lastError ? `
          <div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 font-medium">
            <i class="fa-solid fa-triangle-exclamation mr-1"></i> ${homeVideoLoopState.lastError}
          </div>
        ` : ''}
        <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <label class="block text-xs font-bold text-indigo-500">Dark Theme Video URL / Path / YouTube Link</label>
          <input type="text" id="f-home-video-dark" value="${escapeAttr(appState.data.config.homeVideoDark || '')}" placeholder="https://.../dark-bg.mp4, YouTube link, or ./videos/dark.mp4" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <div class="flex items-center justify-between gap-2 pt-1">
            <button type="button" onclick="document.getElementById('home-video-dark-file').click()" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer">
              <i class="fa-solid fa-upload"></i> Upload Dark Video
            </button>
            <button type="button" onclick="document.getElementById('f-home-video-dark').value='';" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
              <i class="fa-solid fa-trash"></i> Remove Dark Video
            </button>
          </div>
        </div>

        <div class="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
          <label class="block text-xs font-bold text-amber-600">Light Theme Video URL / Path / YouTube Link</label>
          <input type="text" id="f-home-video-light" value="${escapeAttr(appState.data.config.homeVideoLight || '')}" placeholder="https://.../light-bg.mp4, YouTube link, or ./videos/light.mp4" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <div class="flex items-center justify-between gap-2 pt-1">
            <button type="button" onclick="document.getElementById('home-video-light-file').click()" class="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer">
              <i class="fa-solid fa-upload"></i> Upload Light Video
            </button>
            <button type="button" onclick="document.getElementById('f-home-video-light').value='';" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
              <i class="fa-solid fa-trash"></i> Remove Light Video
            </button>
          </div>
        </div>
      `;
      break;
    case 'editAboutSection':
      title.textContent = "Edit About Section";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Section Badge</label><input type="text" id="f-ui-aboutBadge" value="${escapeAttr(ui.aboutBadge || 'About Us')}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">About Title</label><input type="text" id="f-ui-aboutTitle" value="${escapeAttr(ui.aboutTitle || '')}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">About Description</label><textarea id="f-ui-aboutDescription" rows="3" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">${ui.aboutDescription || ''}</textarea></div>
        <div><label class="block text-xs font-semibold mb-1">Mission Title</label><input type="text" id="f-ui-aboutMissionTitle" value="${escapeAttr(ui.aboutMissionTitle || 'Our Mission')}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Mission Text</label><textarea id="f-ui-aboutMissionText" rows="3" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">${ui.aboutMissionText || ''}</textarea></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Contact Phone / WhatsApp</label><input type="text" id="f-ui-aboutPhone" value="${escapeAttr(ui.aboutPhone || '+91 8129567800')}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
          <div><label class="block text-xs font-semibold mb-1">Contact Email (Optional)</label><input type="email" id="f-ui-aboutEmail" value="${escapeAttr(ui.aboutEmail || '')}" placeholder="info@example.com" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        </div>
        <div><label class="block text-xs font-semibold mb-1">Location / Address (Optional)</label><input type="text" id="f-ui-aboutLocation" value="${escapeAttr(ui.aboutLocation || '')}" placeholder="City, State" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      `;
      break;
    case 'editGlobalConfig':
      title.textContent = "Edit Portal Branding & Every Static Text";
      fields.innerHTML = `
        <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-2 font-bold text-brand-500 text-xs uppercase tracking-wider">Branding & Home Section</div>
        <div><label class="block text-xs font-semibold mb-1">Portal / Brand Name</label><input type="text" id="f-brand-name" value="${appState.data.config?.brandName || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Logo Image URL or Local File Upload</label><input type="text" id="f-logo-url" value="${appState.data.config?.logoUrl || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseLogoFile(event)" class="w-full text-xs text-slate-400" /></div>
        <div><label class="block text-xs font-semibold mb-1">Home Headline</label><input type="text" id="f-ui-homeHeadline" value="${ui.homeHeadline || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Home Subtext</label><input type="text" id="f-ui-homeSubtext" value="${ui.homeSubtext || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Start Now Button Text</label><input type="text" id="f-ui-startNowBtn" value="${ui.startNowBtn || 'Start Now'}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Quick Start - Class 10 Button Text</label><input type="text" id="f-ui-quickStartClass10Btn" value="${ui.quickStartClass10Btn || 'Quick Start - Class 10'}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Classes View Title</label><input type="text" id="f-ui-classesTitle" value="${ui.classesTitle}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Classes Subtitle</label><input type="text" id="f-ui-classesSubtitle" value="${ui.classesSubtitle}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      `;
      break;
    case 'addClass':
      title.textContent = "Add Class";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Class Name</label><input type="text" id="f-name" placeholder="Class 11" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><input type="text" id="f-desc" placeholder="Higher Secondary Standard" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Class Image URL or Upload Image</label><input type="text" id="f-img-url" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    case 'editClass':
      title.textContent = "Edit Class Texts & Image";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Class Name</label><input type="text" id="f-name" value="${curClass?.name || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><input type="text" id="f-desc" value="${curClass?.description || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Class Image URL or Upload Image</label><input type="text" id="f-img-url" value="${curClass?.imageUrl || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    case 'addMedium':
      title.textContent = "Add Instruction Medium";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Medium Name</label><input type="text" id="f-name" placeholder="Malayalam Medium" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Language Code</label><input type="text" id="f-code" placeholder="MAL" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Medium Image URL or Upload Image</label><input type="text" id="f-img-url" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    case 'editMedium': {
      const med = curClass?.mediums?.find(m => m.id === targetId);
      title.textContent = "Edit Medium Texts & Image";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Medium Name</label><input type="text" id="f-name" value="${med?.name || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Language Code</label><input type="text" id="f-code" value="${med?.code || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Medium Image URL or Upload Image</label><input type="text" id="f-img-url" value="${med?.imageUrl || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    }
    case 'addSubject':
      title.textContent = "Add Subject";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Subject Name</label><input type="text" id="f-name" placeholder="Chemistry" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Subject Code</label><input type="text" id="f-code" placeholder="CHEM10" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><input type="text" id="f-desc" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Subject Image URL or Upload Image</label><input type="text" id="f-img-url" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    case 'editSubject': {
      const sbj = curMedium?.subjects?.find(s => s.id === targetId);
      title.textContent = "Edit Subject Texts & Image";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Subject Name</label><input type="text" id="f-name" value="${sbj?.name || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Subject Code</label><input type="text" id="f-code" value="${sbj?.code || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><input type="text" id="f-desc" value="${sbj?.description || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Subject Image URL or Upload Image</label><input type="text" id="f-img-url" value="${sbj?.imageUrl || ''}" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-1" /><input type="file" accept="image/*" onchange="parseClassImageFile(event)" class="w-full text-xs text-slate-400" /></div>
      `;
      break;
    }
    case 'addChapter':
      title.textContent = "Add Chapter";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Chapter Title</label><input type="text" id="f-name" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><textarea id="f-desc" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"></textarea></div>
      `;
      break;
    case 'editChapter': {
      const ch = curSubject?.chapters?.find(c => c.id === targetId);
      title.textContent = "Edit Chapter";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Chapter Title</label><input type="text" id="f-name" value="${ch?.name || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Description</label><textarea id="f-desc" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">${ch?.description || ''}</textarea></div>
      `;
      break;
    }
    case 'uploadResource': {
      const tab = targetId;
      const restr = FILE_RESTRICTIONS[tab] || { accept: "*", label: "File Resource" };
      title.textContent = `Add File / Item to ${restr.label}`;
      renderResourceFormFields(fields, tab, restr);
      break;
    }
    case 'editResourceItem': {
      const { tab, id } = targetId;
      const list = getResourceList(curChapter.resources, tab);
      const item = list.find(i => i.id === id);
      const fmtVal = item?.modelFormat || 'auto';
      title.textContent = "Edit Resource Item";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Resource Title</label><input type="text" id="f-res-title" value="${escapeAttr(item?.title || '')}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">File Path / Google Drive Link / URL</label><input type="text" id="f-res-url" value="${escapeAttr(item?.url || '')}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        ${tab === 'infographic' ? `
          <div>
            <label class="block text-xs font-semibold mb-1">Infographic / 3D Object Format</label>
            <select id="f-res-format" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">
              <option value="auto" ${fmtVal === 'auto' ? 'selected' : ''}>Auto-detect from file/URL</option>
              <option value="image" ${fmtVal === 'image' ? 'selected' : ''}>Image (.JPG, .PNG, .WEBP, Drive Image)</option>
              <option value="pdf" ${fmtVal === 'pdf' ? 'selected' : ''}>PDF Document (.PDF, Drive PDF)</option>
              <option value="glb" ${fmtVal === 'glb' ? 'selected' : ''}>3D Object (.GLB)</option>
              <option value="gltf" ${fmtVal === 'gltf' ? 'selected' : ''}>3D Object (.GLTF)</option>
              <option value="obj" ${fmtVal === 'obj' ? 'selected' : ''}>3D Object (.OBJ)</option>
              <option value="stl" ${fmtVal === 'stl' ? 'selected' : ''}>3D Object (.STL)</option>
            </select>
          </div>
        ` : ''}
        <div><label class="block text-xs font-semibold mb-1">Notes / Description</label><textarea id="f-res-content" rows="3" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">${item?.content || ''}</textarea></div>
      `;
      break;
    }
    case 'editFlashcard': {
      const list = getResourceList(curChapter.resources, 'flashcards');
      const card = list.find(c => c.id === targetId);
      title.textContent = "Edit Flashcard";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Front / Question</label><input type="text" id="f-fc-q" value="${card?.q || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Back / Answer</label><input type="text" id="f-fc-a" value="${card?.a || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      `;
      break;
    }
    case 'editQuizItem': {
      const list = getResourceList(curChapter.resources, 'quiz');
      const quiz = list.find(q => q.id === targetId);
      title.textContent = "Edit Quiz Question";
      fields.innerHTML = `
        <div><label class="block text-xs font-semibold mb-1">Question</label><input type="text" id="f-qz-q" value="${quiz?.question || ''}" required class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Option 1</label><input type="text" id="f-qz-o0" value="${quiz?.options[0] || ''}" required class="w-full px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Option 2</label><input type="text" id="f-qz-o1" value="${quiz?.options[1] || ''}" required class="w-full px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Option 3</label><input type="text" id="f-qz-o2" value="${quiz?.options[2] || ''}" required class="w-full px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Option 4</label><input type="text" id="f-qz-o3" value="${quiz?.options[3] || ''}" required class="w-full px-2 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
        <div><label class="block text-xs font-semibold mb-1">Correct Answer Index (0-3)</label><input type="number" min="0" max="3" id="f-qz-ans" value="${quiz?.answer || 0}" required class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      `;
      break;
    }
    case 'editMindmap':
      title.textContent = "Mind Map Builder";
      renderMindMapBuilder(fields);
      break;
  }
}

function renderResourceFormFields(container, tab, restr) {
  if (['flashcards', 'quiz', 'datatable'].includes(tab)) {
    container.innerHTML = `
      <div class="p-3 bg-amber-500/10 rounded-xl border border-amber-500/30 text-xs space-y-1">
        <p class="font-bold text-amber-500">CSV Upload or Google Drive / Google Sheets Link</p>
        <p class="text-slate-400">Flashcards CSV: <code>Question/Front, Answer/Back</code></p>
        <p class="text-slate-400">Quiz CSV: <code>Question, Option1, Option2, Option3, Option4, CorrectIndex</code></p>
        <p class="text-slate-400">Data Table CSV: <code>Header1, Header2, ...</code> followed by data rows</p>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">Google Drive CSV Link or Google Sheets Link</label>
        <div class="flex gap-2">
          <input type="text" id="f-csv-url" placeholder="https://docs.google.com/spreadsheets/d/... or Drive CSV link" class="flex-grow px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" />
          <button type="button" onclick="loadCsvFromUrl()" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer">
            <i class="fa-solid fa-cloud-arrow-down"></i> Load Link
          </button>
        </div>
        <p id="f-csv-status" class="text-[11px] mt-1 hidden"></p>
      </div>
      <div>
        <label class="block text-xs font-semibold mb-1">OR Select Local CSV File (${restr.accept})</label>
        <input type="file" accept="${restr.accept}" id="f-csv-file" onchange="parseLocalCsvFile(event)" class="w-full text-xs text-slate-400" />
      </div>
      <div class="text-center text-xs text-slate-400 font-bold">OR Direct CSV Input</div>
      <textarea id="f-raw-csv" rows="5" placeholder="Paste CSV text here..." class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"></textarea>
    `;
  } else {
    container.innerHTML = `
      <div class="p-2.5 bg-indigo-500/10 rounded-xl border border-indigo-500/25 text-[11px] text-slate-500 dark:text-slate-300">
        <i class="fa-brands fa-google-drive text-indigo-400 mr-1"></i>
        Paste any <strong>Google Drive sharing link</strong> (set to <em>Anyone with the link</em>), direct URL, or upload a local file below.
      </div>
      <div><label class="block text-xs font-semibold mb-1">Resource Title</label><input type="text" id="f-res-title" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      <div><label class="block text-xs font-semibold mb-1">Google Drive Link / Direct URL / Path</label><input type="text" id="f-res-url" placeholder="https://drive.google.com/file/d/.../view?usp=sharing" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs" /></div>
      ${tab === 'infographic' ? `
        <div>
          <label class="block text-xs font-semibold mb-1">Content Format (Image, PDF, or 3D Object)</label>
          <select id="f-res-format" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs">
            <option value="auto">Auto-detect (from file extension or URL)</option>
            <option value="image">Image (.JPG, .PNG, .WEBP, Drive Image)</option>
            <option value="pdf">PDF Document (.PDF, Drive PDF)</option>
            <option value="glb">3D Object (.GLB)</option>
            <option value="gltf">3D Object (.GLTF)</option>
            <option value="obj">3D Object (.OBJ)</option>
            <option value="stl">3D Object (.STL)</option>
          </select>
        </div>
      ` : ''}
      <div><label class="block text-xs font-semibold mb-1">OR Choose Local File (${restr.accept})</label><input type="file" accept="${restr.accept}" id="f-local-file" onchange="parseLocalFile(event, '${restr.accept}')" class="w-full text-xs text-slate-400" /></div>
      <div><label class="block text-xs font-semibold mb-1">Notes / Description</label><textarea id="f-res-content" rows="3" class="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"></textarea></div>
    `;
  }
}

async function loadCsvFromUrl() {
  const urlInput = document.getElementById('f-csv-url');
  const rawInput = document.getElementById('f-raw-csv');
  const statusEl = document.getElementById('f-csv-status');
  const url = urlInput ? urlInput.value.trim() : '';
  if (!url) return;

  if (statusEl) {
    statusEl.className = 'text-[11px] mt-1 text-indigo-400 font-medium';
    statusEl.textContent = 'Fetching CSV from link...';
    statusEl.classList.remove('hidden');
  }
  try {
    const csvText = await fetchCsvTextFromUrl(url);
    if (rawInput) rawInput.value = csvText;
    if (statusEl) {
      const rowCount = parseCsvRows(csvText).length;
      statusEl.className = 'text-[11px] mt-1 text-emerald-500 font-semibold';
      statusEl.textContent = `Loaded ${rowCount} CSV row(s) successfully!`;
    }
  } catch (err) {
    const dlUrl = resolveDriveDownloadUrl(url);
    if (statusEl) {
      statusEl.className = 'text-[11px] mt-1 text-amber-500 leading-snug';
      statusEl.innerHTML = `Browser blocked direct CORS fetch from this link. <a href="${escapeAttr(dlUrl)}" target="_blank" class="underline font-bold">Download CSV</a> or share as a Google Sheet (Anyone with link) for 1-click loading.`;
    }
  }
}

let loadedFileBlob = null;
let loadedFileType = null;
let loadedModelFormat = null;

function parseLogoFile(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (evt) {
      document.getElementById('f-logo-url').value = evt.target.result;
    };
    reader.readAsDataURL(file);
  }
}

function parseClassImageFile(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (evt) {
      document.getElementById('f-img-url').value = evt.target.result;
    };
    reader.readAsDataURL(file);
  }
}

async function parseLocalFile(e) {
  const file = e.target.files[0];
  if (!file) return;

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  loadedFileType = file.type || (['glb', 'gltf', 'obj', 'stl'].includes(ext) ? `model/${ext}` : 'application/octet-stream');
  loadedModelFormat = ['glb', 'gltf', 'obj', 'stl', 'pdf'].includes(ext) ? ext : null;

  const fmtSelect = document.getElementById('f-res-format');
  if (fmtSelect && loadedModelFormat) {
    fmtSelect.value = loadedModelFormat;
  } else if (fmtSelect && file.type && file.type.startsWith('image/')) {
    fmtSelect.value = 'image';
  }

  const titleInput = document.getElementById('f-res-title');
  if (titleInput && !titleInput.value) {
    titleInput.value = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
  }

  const urlInput = document.getElementById('f-res-url');
  const serverUrl = await tryUploadFileToServer(file);
  if (serverUrl) {
    loadedFileBlob = serverUrl;
    if (urlInput) urlInput.value = serverUrl;
    return;
  }

  try {
    const idbUrl = await saveFileToIDB(file);
    loadedFileBlob = idbUrl;
    if (urlInput) urlInput.value = idbUrl;
    if (!syncState.serverAvailable && window.location.protocol !== 'file:') {
      alert('Note: Local files uploaded from your device (idb://) are stored ONLY inside this browser and will NOT appear on other users\' devices on GitHub Pages. For multi-device sharing, upload the file to Google Drive and paste its sharing link instead.');
    }
  } catch (err) {
    if (loadedFileBlob && loadedFileBlob.startsWith('blob:')) {
      URL.revokeObjectURL(loadedFileBlob);
    }
    loadedFileBlob = URL.createObjectURL(file);
    if (urlInput) urlInput.value = loadedFileBlob;
  }
}

function parseLocalCsvFile(e) {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function (evt) {
      const rawInput = document.getElementById('f-raw-csv');
      if (rawInput) rawInput.value = evt.target.result;
    };
    reader.readAsText(file);
  }
}

function renderMindMapBuilder(container) {
  container.innerHTML = `
    <div class="space-y-3 text-xs">
      <div><label class="font-bold block mb-1">Central Root Node Title</label><input type="text" id="mm-root" value="Optics" class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-900 text-xs" /></div>
      <div><label class="font-bold block mb-1">Branch 1 Title</label><input type="text" id="mm-b1-title" value="Reflection" class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-900 text-xs" /></div>
      <div><label class="font-bold block mb-1">Branch 1 Subnodes</label><input type="text" id="mm-b1-sub" value="Concave Mirrors, Convex Mirrors" class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-900 text-xs" /></div>
      <div><label class="font-bold block mb-1">Branch 2 Title</label><input type="text" id="mm-b2-title" value="Refraction" class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-900 text-xs" /></div>
      <div><label class="font-bold block mb-1">Branch 2 Subnodes</label><input type="text" id="mm-b2-sub" value="Snell Law, Lenses, Power" class="w-full px-3 py-1.5 rounded-lg border dark:border-slate-700 bg-slate-900 text-xs" /></div>
    </div>
  `;
}

function closeModal() { document.getElementById('action-modal').classList.add('hidden'); }

async function handleModalSubmit(e) {
  e.preventDefault();
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);

  try {
    switch (modalAction) {
      case 'syncSettings': {
        const nextUrl = (document.getElementById('f-cloud-sync-url')?.value || '').trim();
        const nextKey = (document.getElementById('f-cloud-sync-key')?.value || '').trim();
        appState.data.config.cloudSyncUrl = nextUrl;
        appState.data.config.cloudSyncKey = nextKey;
        if (nextUrl) localStorage.setItem(CLOUD_URL_STORAGE_KEY, nextUrl);
        else localStorage.removeItem(CLOUD_URL_STORAGE_KEY);
        if (nextKey) localStorage.setItem(CLOUD_KEY_STORAGE_KEY, nextKey);
        else localStorage.removeItem(CLOUD_KEY_STORAGE_KEY);
        syncState.lastSyncError = '';
        try { localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(appState.data)); } catch (err) {}
        updateSyncStatusBadge();
        closeModal();
        if (nextUrl) await fetchSharedData({ force: true });
        return;
      }
      case 'editHomeVideos': {
        appState.data.config.homeVideoDark = document.getElementById('f-home-video-dark').value.trim();
        appState.data.config.homeVideoLight = document.getElementById('f-home-video-light').value.trim();
        break;
      }
      case 'editAboutSection': {
        if (!appState.data.config.uiTexts) appState.data.config.uiTexts = {};
        const u = appState.data.config.uiTexts;
        u.aboutBadge = document.getElementById('f-ui-aboutBadge').value.trim();
        u.aboutTitle = document.getElementById('f-ui-aboutTitle').value.trim();
        u.aboutDescription = document.getElementById('f-ui-aboutDescription').value.trim();
        u.aboutMissionTitle = document.getElementById('f-ui-aboutMissionTitle').value.trim();
        u.aboutMissionText = document.getElementById('f-ui-aboutMissionText').value.trim();
        u.aboutPhone = document.getElementById('f-ui-aboutPhone').value.trim();
        u.aboutEmail = document.getElementById('f-ui-aboutEmail').value.trim();
        u.aboutLocation = document.getElementById('f-ui-aboutLocation').value.trim();
        break;
      }
      case 'editGlobalConfig':
        appState.data.config.brandName = document.getElementById('f-brand-name').value;
        appState.data.config.logoUrl = document.getElementById('f-logo-url').value.trim();
        if (!appState.data.config.uiTexts) appState.data.config.uiTexts = {};
        if (document.getElementById('f-ui-homeHeadline')) appState.data.config.uiTexts.homeHeadline = document.getElementById('f-ui-homeHeadline').value;
        if (document.getElementById('f-ui-homeSubtext')) appState.data.config.uiTexts.homeSubtext = document.getElementById('f-ui-homeSubtext').value;
        if (document.getElementById('f-ui-startNowBtn')) appState.data.config.uiTexts.startNowBtn = document.getElementById('f-ui-startNowBtn').value;
        if (document.getElementById('f-ui-quickStartClass10Btn')) appState.data.config.uiTexts.quickStartClass10Btn = document.getElementById('f-ui-quickStartClass10Btn').value;
        if (document.getElementById('f-ui-classesTitle')) appState.data.config.uiTexts.classesTitle = document.getElementById('f-ui-classesTitle').value;
        if (document.getElementById('f-ui-classesSubtitle')) appState.data.config.uiTexts.classesSubtitle = document.getElementById('f-ui-classesSubtitle').value;
        updateGlobalBranding();
        break;
      case 'addClass':
        appState.data.classes.push({
          id: 'cls-' + Date.now(),
          name: document.getElementById('f-name').value,
          description: document.getElementById('f-desc').value,
          imageUrl: document.getElementById('f-img-url').value.trim(),
          mediums: []
        });
        break;
      case 'editClass':
        curClass.name = document.getElementById('f-name').value;
        curClass.description = document.getElementById('f-desc').value;
        curClass.imageUrl = document.getElementById('f-img-url').value.trim();
        break;
      case 'addMedium':
        curClass.mediums.push({
          id: 'med-' + Date.now(),
          name: document.getElementById('f-name').value,
          code: document.getElementById('f-code').value,
          imageUrl: document.getElementById('f-img-url').value.trim(),
          icon: 'fa-language',
          subjects: []
        });
        break;
      case 'editMedium': {
        const med = curClass.mediums.find(m => m.id === modalTargetId);
        if (med) {
          med.name = document.getElementById('f-name').value;
          med.code = document.getElementById('f-code').value;
          med.imageUrl = document.getElementById('f-img-url').value.trim();
        }
        break;
      }
      case 'addSubject':
        curMedium.subjects.push({
          id: 'sbj-' + Date.now(),
          name: document.getElementById('f-name').value,
          code: document.getElementById('f-code').value,
          description: document.getElementById('f-desc').value,
          imageUrl: document.getElementById('f-img-url').value.trim(),
          icon: 'fa-book',
          chapters: []
        });
        break;
      case 'editSubject': {
        const sbj = curMedium.subjects.find(s => s.id === modalTargetId);
        if (sbj) {
          sbj.name = document.getElementById('f-name').value;
          sbj.code = document.getElementById('f-code').value;
          sbj.description = document.getElementById('f-desc').value;
          sbj.imageUrl = document.getElementById('f-img-url').value.trim();
        }
        break;
      }
      case 'addChapter':
        curSubject.chapters.push({ id: 'ch-' + Date.now(), name: document.getElementById('f-name').value, description: document.getElementById('f-desc').value, resources: {} });
        break;
      case 'editChapter': {
        const ch = curSubject.chapters.find(c => c.id === modalTargetId);
        if (ch) { ch.name = document.getElementById('f-name').value; ch.description = document.getElementById('f-desc').value; }
        break;
      }
      case 'editResourceItem': {
        const { tab, id } = modalTargetId;
        const list = getResourceList(curChapter.resources, tab);
        const item = list.find(i => i.id === id);
        if (item) {
          item.title = document.getElementById('f-res-title').value;
          item.url = document.getElementById('f-res-url').value.trim();
          item.content = document.getElementById('f-res-content').value;
          const fmtEl = document.getElementById('f-res-format');
          if (fmtEl) {
            if (fmtEl.value === 'auto') delete item.modelFormat;
            else item.modelFormat = fmtEl.value;
          }
        }
        break;
      }
      case 'editFlashcard': {
        const list = getResourceList(curChapter.resources, 'flashcards');
        const card = list.find(c => c.id === modalTargetId);
        if (card) {
          card.q = document.getElementById('f-fc-q').value;
          card.a = document.getElementById('f-fc-a').value;
        }
        break;
      }
      case 'editQuizItem': {
        const list = getResourceList(curChapter.resources, 'quiz');
        const quiz = list.find(q => q.id === modalTargetId);
        if (quiz) {
          quiz.question = document.getElementById('f-qz-q').value;
          quiz.options = [
            document.getElementById('f-qz-o0').value,
            document.getElementById('f-qz-o1').value,
            document.getElementById('f-qz-o2').value,
            document.getElementById('f-qz-o3').value
          ];
          quiz.answer = parseInt(document.getElementById('f-qz-ans').value || 0);
        }
        break;
      }
      case 'uploadResource': {
        const tab = modalTargetId;
        if (!curChapter.resources) curChapter.resources = {};
        if (['flashcards', 'quiz', 'datatable'].includes(tab)) {
          let rawCsv = (document.getElementById('f-raw-csv')?.value || '').trim();
          const csvUrl = (document.getElementById('f-csv-url')?.value || '').trim();
          if (!rawCsv && csvUrl) {
            try {
              rawCsv = await fetchCsvTextFromUrl(csvUrl);
            } catch (fetchErr) {
              alert('Could not auto-fetch CSV from that link due to browser CORS. Click "Download CSV" in the modal or use a Google Sheets link.');
              return;
            }
          }
          const rows = parseCsvRows(rawCsv);
          if (tab === 'flashcards') {
            if (!Array.isArray(curChapter.resources.flashcards)) curChapter.resources.flashcards = [];
            rows.forEach((parts, idx) => {
              const q = parts[0] || '';
              const a = parts[1] || '';
              if (idx === 0 && /^(question|front|term|q)$/i.test(q) && /^(answer|back|definition|a)$/i.test(a)) return;
              if (q || a) {
                curChapter.resources.flashcards.push({ id: 'fc-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).slice(2, 6), q, a });
              }
            });
          } else if (tab === 'quiz') {
            if (!Array.isArray(curChapter.resources.quiz)) curChapter.resources.quiz = [];
            rows.forEach((p, idx) => {
              if (idx === 0 && /^question$/i.test(p[0] || '')) return;
              if (p[0]) {
                curChapter.resources.quiz.push({
                  id: 'qz-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).slice(2, 6),
                  question: p[0] || '',
                  options: [p[1] || '', p[2] || '', p[3] || '', p[4] || ''],
                  answer: Math.max(0, Math.min(3, parseInt(p[5] || 0, 10) || 0))
                });
              }
            });
          } else if (tab === 'datatable') {
            if (rows.length > 0) {
              curChapter.resources.datatable = [{ id: 'dt-' + Date.now(), columns: rows[0], rows: rows.slice(1) }];
            }
          }
        } else {
          if (!Array.isArray(curChapter.resources[tab])) {
            const existing = curChapter.resources[tab];
            curChapter.resources[tab] = existing && existing.url ? [existing] : [];
          }
          const title = document.getElementById('f-res-title').value;
          const url = document.getElementById('f-res-url').value.trim();
          const content = document.getElementById('f-res-content').value;
          const fmtEl = document.getElementById('f-res-format');
          const chosenFmt = fmtEl ? fmtEl.value : 'auto';
          const mimeType = loadedFileType || 'application/octet-stream';
          const newItem = {
            id: 'res-' + Date.now(),
            title: title || `Item ${curChapter.resources[tab].length + 1}`,
            url: url,
            content: content || '',
            type: mimeType
          };
          if (chosenFmt && chosenFmt !== 'auto') {
            newItem.modelFormat = chosenFmt;
          } else if (loadedModelFormat) {
            newItem.modelFormat = loadedModelFormat;
          }
          curChapter.resources[tab].push(newItem);
          loadedModelFormat = null;
        }
        break;
      }
      case 'editMindmap': {
        const root = document.getElementById('mm-root').value;
        const b1Title = document.getElementById('mm-b1-title').value;
        const b1Sub = document.getElementById('mm-b1-sub').value.split(',').map(s => ({ name: s.trim() }));
        const b2Title = document.getElementById('mm-b2-title').value;
        const b2Sub = document.getElementById('mm-b2-sub').value.split(',').map(s => ({ name: s.trim() }));
        curChapter.resources.mindmap = {
          name: root,
          children: [
            { name: b1Title, color: "#0284c7", children: b1Sub },
            { name: b2Title, color: "#10b981", children: b2Sub }
          ]
        };
        break;
      }
    }
    saveData();
  } catch (err) {
    console.error("Error saving state:", err);
  } finally {
    closeModal();
    renderView();
  }
}

function deleteResourceItem(tab, itemId) {
  const curClass = appState.data.classes.find(c => c.id === appState.selectedClassId);
  const curMedium = curClass?.mediums?.find(m => m.id === appState.selectedMediumId);
  const curSubject = curMedium?.subjects?.find(s => s.id === appState.selectedSubjectId);
  const curChapter = curSubject?.chapters?.find(ch => ch.id === appState.selectedChapterId);

  if (curChapter?.resources) {
    if (tab === 'mindmap') delete curChapter.resources.mindmap;
    else if (Array.isArray(curChapter.resources[tab])) {
      curChapter.resources[tab] = curChapter.resources[tab].filter(item => item.id !== itemId);
    }
    saveData();
    renderView();
  }
}

function deleteClass(id) { if (confirm("Delete this Class and all its subjects?")) { appState.data.classes = appState.data.classes.filter(c => c.id !== id); saveData(); renderView(); } }
function deleteMedium(id) { const c = appState.data.classes.find(cls => cls.id === appState.selectedClassId); if (c) { c.mediums = c.mediums.filter(m => m.id !== id); saveData(); renderView(); } }
function deleteSubject(id) { const c = appState.data.classes.find(cls => cls.id === appState.selectedClassId); const m = c?.mediums?.find(med => med.id === appState.selectedMediumId); if (m) { m.subjects = m.subjects.filter(s => s.id !== id); saveData(); renderView(); } }
function deleteChapter(id) { const c = appState.data.classes.find(cls => cls.id === appState.selectedClassId); const m = c?.mediums?.find(med => med.id === appState.selectedMediumId); const s = m?.subjects?.find(sbj => sbj.id === appState.selectedSubjectId); if (s) { s.chapters = s.chapters.filter(ch => ch.id !== id); saveData(); renderView(); } }

async function openLightboxFile(url, type, extraFormat = '', title = '') {
  const box = document.getElementById('file-lightbox');
  const container = document.getElementById('lightbox-container');
  dispose3DViewerById('lightbox-3d-stage');

  let finalUrl = String(url || '').trim();
  if (finalUrl.startsWith('idb://')) {
    finalUrl = await resolvePlayableUrl(finalUrl);
  }

  if (type === '3d') {
    container.innerHTML = `
      <div class="w-full h-full flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2 px-1">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[11px] font-extrabold uppercase">3D Studio • ${escapeAttr(extraFormat || 'glb')}</span>
            <h4 class="text-sm font-bold text-white truncate">${escapeAttr(title || 'Interactive 3D Object')}</h4>
          </div>
          <div class="flex items-center gap-1.5 text-xs pr-8">
            <button type="button" onclick="toggle3DAutoRotate('lightbox-3d-stage', this)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Toggle Auto-Rotate"><i class="fa-solid fa-rotate"></i> Auto-Rotate</button>
            <button type="button" onclick="toggle3DWireframe('lightbox-3d-stage', this)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Toggle Wireframe"><i class="fa-solid fa-border-all"></i> Wireframe</button>
            <button type="button" onclick="toggle3DGrid('lightbox-3d-stage', this)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Toggle Grid"><i class="fa-solid fa-table-cells"></i> Grid</button>
            <button type="button" onclick="zoom3DCamera('lightbox-3d-stage', 0.8)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Zoom In"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
            <button type="button" onclick="zoom3DCamera('lightbox-3d-stage', 1.25)" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Zoom Out"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
            <button type="button" onclick="reset3DCamera('lightbox-3d-stage')" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-white font-semibold cursor-pointer" title="Reset Camera"><i class="fa-solid fa-crosshairs"></i> Reset</button>
          </div>
        </div>
        <div id="lightbox-3d-stage" class="model3d-stage w-full flex-grow rounded-xl border border-slate-700">
          <div class="model3d-status absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs gap-2 pointer-events-none">
            <i class="fa-solid fa-cube fa-spin text-3xl text-indigo-400"></i>
            <span>Loading 3D Object...</span>
          </div>
        </div>
        <p class="text-[11px] text-slate-400 text-center">Left-drag to rotate • Scroll to zoom • Right-drag to pan</p>
      </div>
    `;
    box.classList.add('flex');
    box.classList.remove('hidden');
    mountThreeModelViewer('lightbox-3d-stage', url, extraFormat || 'glb');
    return;
  }

  if (type === 'pdf' || type === 'drive-preview') {
    const embedUrl = isGoogleDriveUrl(finalUrl) ? resolveDriveEmbedUrl(finalUrl) : finalUrl;
    container.innerHTML = `<iframe src="${escapeAttr(embedUrl)}" allow="autoplay; fullscreen" allowfullscreen class="w-full h-full rounded-xl border-0"></iframe>`;
  } else {
    const imgUrl = resolveDriveImageUrl(finalUrl);
    container.innerHTML = `<img src="${escapeAttr(imgUrl)}" ${buildDriveImgFallbackAttr(finalUrl)} class="max-w-full max-h-full object-contain" />`;
  }
  box.classList.add('flex');
  box.classList.remove('hidden');
}

function closeLightbox() {
  dispose3DViewerById('lightbox-3d-stage');
  const container = document.getElementById('lightbox-container');
  if (container) container.innerHTML = '';
  const box = document.getElementById('file-lightbox');
  box.classList.add('hidden');
  box.classList.remove('flex');
}

// --- WELCOME POP-UP & ADMIN POSTER MANAGER ---
let popupTimer = null;

function getActiveWelcomePoster() {
  return appState.data?.config?.welcomePoster || localStorage.getItem(POSTER_STORAGE_KEY) || '';
}

function initWelcomePopup() {
  const savedPoster = getActiveWelcomePoster();
  if (savedPoster) showWelcomeModal(savedPoster);
  updatePopupAdminStatus();
}

function showWelcomeModal(imageSrc) {
  const popup = document.getElementById('welcome-popup');
  const img = document.getElementById('welcome-popup-img');
  const progress = document.getElementById('popup-progress');
  if (!popup || !img) return;

  const info = extractGoogleDriveInfo(imageSrc);
  img.dataset.fallbackStep = '0';
  img.onerror = info.isDrive && info.id ? () => handleDriveImgError(img, info.id) : null;
  img.src = resolveDriveImageUrl(imageSrc);
  popup.classList.remove('hidden');

  if (progress) {
    progress.style.transition = 'none';
    progress.style.width = '100%';
    setTimeout(() => {
      progress.style.transition = 'width 5000ms linear';
      progress.style.width = '0%';
    }, 50);
  }

  if (popupTimer) clearTimeout(popupTimer);
  popupTimer = setTimeout(closeWelcomePopup, 5000);
}

function closeWelcomePopup() {
  const popup = document.getElementById('welcome-popup');
  if (popup) popup.classList.add('hidden');
  if (popupTimer) clearTimeout(popupTimer);
}

function updatePopupAdminStatus() {
  const labelEl = document.getElementById('upload-popup-label');
  const previewBtn = document.getElementById('preview-popup-btn');
  const deleteBtn = document.getElementById('delete-popup-btn');
  const savedPoster = getActiveWelcomePoster();

  if (savedPoster) {
    if (labelEl) labelEl.textContent = 'Change Poster';
    if (previewBtn) previewBtn.classList.remove('hidden');
    if (deleteBtn) deleteBtn.classList.remove('hidden');
  } else {
    if (labelEl) labelEl.textContent = 'Upload Pop-Up Poster';
    if (previewBtn) previewBtn.classList.add('hidden');
    if (deleteBtn) deleteBtn.classList.add('hidden');
  }
}

async function handlePosterUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';

  const serverUrl = await tryUploadFileToServer(file);
  if (serverUrl) {
    appState.data.config.welcomePoster = serverUrl;
    localStorage.setItem(POSTER_STORAGE_KEY, serverUrl);
    saveData();
    updatePopupAdminStatus();
    showWelcomeModal(serverUrl);
    return;
  }

  const reader = new FileReader();
  reader.onload = (evt) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 900;
      let width = img.width;
      let height = img.height;
      if (width > MAX_WIDTH) {
        height *= MAX_WIDTH / width;
        width = MAX_WIDTH;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      try {
        appState.data.config.welcomePoster = compressedDataUrl;
        localStorage.setItem(POSTER_STORAGE_KEY, compressedDataUrl);
        saveData();
        updatePopupAdminStatus();
        showWelcomeModal(compressedDataUrl);
      } catch (err) {
        alert('Image could not be saved (storage full). Try a smaller image.');
      }
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

function setPosterByUrl() {
  const currentUrl = getActiveWelcomePoster();
  const enteredUrl = prompt('Paste the direct image URL / link for the welcome pop-up poster:', currentUrl.startsWith('data:') ? '' : currentUrl);
  if (enteredUrl === null) return;
  const trimmedUrl = enteredUrl.trim();
  if (!trimmedUrl) {
    alert('Please enter a valid image link or URL.');
    return;
  }
  appState.data.config.welcomePoster = trimmedUrl;
  localStorage.setItem(POSTER_STORAGE_KEY, trimmedUrl);
  saveData();
  updatePopupAdminStatus();
  showWelcomeModal(trimmedUrl);
}

function previewWelcomePoster() {
  const savedPoster = getActiveWelcomePoster();
  if (savedPoster) showWelcomeModal(savedPoster);
}

function deleteWelcomePoster() {
  if (confirm('Delete the welcome pop-up poster?')) {
    appState.data.config.welcomePoster = '';
    localStorage.removeItem(POSTER_STORAGE_KEY);
    saveData();
    closeWelcomePopup();
    updatePopupAdminStatus();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const closeBtn = document.getElementById('close-popup-btn');
  if (closeBtn) closeBtn.addEventListener('click', closeWelcomePopup);
  initHeaderOffsetObserver();
});

window.onload = function () {
  loadState();
  updateAdminUI();
  initHeaderOffsetObserver();
  renderBreadcrumb();
  renderView();
  initWelcomePopup();
  initSharedStateSync();
};

// --- 3D FLUID SPLASH CURSOR WEBGL ENGINE ---
(function () {
  const CANVAS_ID = 'splash-cursor-canvas';
  const SIM_RESOLUTION = 160;
  const DYE_RESOLUTION = 768;
  const PRESSURE_ITERATIONS = 16;
  const VELOCITY_DISSIPATION = 2.1;
  const DYE_DISSIPATION = 3.8;
  const PRESSURE_DAMPING = 0.8;
  const CURL_STRENGTH = 15.0;
  const SPLAT_RADIUS = 0.00055;

  const VERTEX = `#version 300 es
  precision highp float;
  in vec2 aPosition;
  uniform vec2 texelSize;
  out vec2 vUv;
  out vec2 vL;
  out vec2 vR;
  out vec2 vT;
  out vec2 vB;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    vL = vUv - vec2(texelSize.x, 0.0);
    vR = vUv + vec2(texelSize.x, 0.0);
    vT = vUv + vec2(0.0, texelSize.y);
    vB = vUv - vec2(0.0, texelSize.y);
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }`;

  const HEADER = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUv;
  in vec2 vL;
  in vec2 vR;
  in vec2 vT;
  in vec2 vB;
  out vec4 outColor;
  `;

  const SHADERS = {
    clear: `uniform sampler2D uTexture; uniform float value;
    void main() { outColor = value * texture(uTexture, vUv); }`,
    splat: `uniform sampler2D uTarget; uniform float aspectRatio; uniform vec3 color; uniform vec2 pointA; uniform vec2 pointB; uniform float radius;
    void main() {
      vec2 scale = vec2(aspectRatio, 1.0);
      vec2 pa = (vUv - pointA) * scale;
      vec2 ba = (pointB - pointA) * scale;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0);
      vec2 d = pa - ba * h;
      vec3 base = texture(uTarget, vUv).xyz;
      outColor = vec4(base + exp(-dot(d, d) / radius) * color, 1.0);
    }`,
    advection: `uniform sampler2D uVelocity; uniform sampler2D uSource; uniform vec2 velTexelSize; uniform float dt; uniform float dissipation;
    void main() {
      vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * velTexelSize;
      vec4 result = texture(uSource, clamp(coord, 0.0, 1.0));
      outColor = result / (1.0 + dissipation * dt);
    }`,
    curl: `uniform sampler2D uVelocity;
    void main() {
      float L = texture(uVelocity, vL).y;
      float R = texture(uVelocity, vR).y;
      float T = texture(uVelocity, vT).x;
      float B = texture(uVelocity, vB).x;
      outColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
    }`,
    vorticity: `uniform sampler2D uVelocity; uniform sampler2D uCurl; uniform float curl; uniform float dt;
    void main() {
      float L = texture(uCurl, vL).x;
      float R = texture(uCurl, vR).x;
      float T = texture(uCurl, vT).x;
      float B = texture(uCurl, vB).x;
      float C = texture(uCurl, vUv).x;
      vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
      force /= length(force) + 0.0001;
      force *= curl * C;
      force.y *= -1.0;
      vec2 vel = clamp(texture(uVelocity, vUv).xy + force * dt, -1000.0, 1000.0);
      outColor = vec4(vel, 0.0, 1.0);
    }`,
    divergence: `uniform sampler2D uVelocity;
    void main() {
      float L = texture(uVelocity, vL).x;
      float R = texture(uVelocity, vR).x;
      float T = texture(uVelocity, vT).y;
      float B = texture(uVelocity, vB).y;
      vec2 C = texture(uVelocity, vUv).xy;
      if (vL.x < 0.0) L = -C.x;
      if (vR.x > 1.0) R = -C.x;
      if (vT.y > 1.0) T = -C.y;
      if (vB.y < 0.0) B = -C.y;
      outColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
    }`,
    pressure: `uniform sampler2D uPressure; uniform sampler2D uDivergence;
    void main() {
      float L = texture(uPressure, vL).x;
      float R = texture(uPressure, vR).x;
      float T = texture(uPressure, vT).x;
      float B = texture(uPressure, vB).x;
      float div = texture(uDivergence, vUv).x;
      outColor = vec4((L + R + B + T - div) * 0.25, 0.0, 0.0, 1.0);
    }`,
    gradient: `uniform sampler2D uPressure; uniform sampler2D uVelocity;
    void main() {
      float L = texture(uPressure, vL).x;
      float R = texture(uPressure, vR).x;
      float T = texture(uPressure, vT).x;
      float B = texture(uPressure, vB).x;
      vec2 vel = texture(uVelocity, vUv).xy - 0.5 * vec2(R - L, T - B);
      outColor = vec4(vel, 0.0, 1.0);
    }`,
    display: `uniform sampler2D uTexture;
    void main() {
      vec3 c = texture(uTexture, vUv).rgb;
      float hC = dot(c, vec3(0.299, 0.587, 0.114));
      float hL = dot(texture(uTexture, vL).rgb, vec3(0.299, 0.587, 0.114));
      float hR = dot(texture(uTexture, vR).rgb, vec3(0.299, 0.587, 0.114));
      float hT = dot(texture(uTexture, vT).rgb, vec3(0.299, 0.587, 0.114));
      float hB = dot(texture(uTexture, vB).rgb, vec3(0.299, 0.587, 0.114));

      vec3 normal = normalize(vec3((hL - hR) * 3.2, (hB - hT) * 3.2, 1.0));
      vec3 lightDir = normalize(vec3(-0.35, 0.65, 0.72));
      vec3 halfVec = normalize(lightDir + vec3(0.0, 0.0, 1.0));

      float diffuse = 0.78 + 0.26 * max(dot(normal, lightDir), 0.0);
      float spec = pow(max(dot(normal, halfVec), 0.0), 34.0) * smoothstep(0.03, 0.32, hC);
      float fresnel = pow(1.0 - max(normal.z, 0.0), 2.2) * smoothstep(0.02, 0.24, hC);

      vec3 shaded = c * diffuse + vec3(1.0) * (spec * 0.72 + fresnel * 0.22);
      float alpha = clamp(max(shaded.r, max(shaded.g, shaded.b)) * 0.9, 0.0, 0.88);
      outColor = vec4(min(shaded, vec3(alpha)), alpha);
    }`
  };

  const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
  const hsv = (h, s, v) => {
    let i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    let sector = i % 6;
    if (sector === 0) return [v, t, p]; if (sector === 1) return [q, v, p]; if (sector === 2) return [p, v, t];
    if (sector === 3) return [p, q, v]; if (sector === 4) return [t, p, v]; return [v, p, q];
  };

  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById(CANVAS_ID);
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;
    gl.getExtension('EXT_color_buffer_float');

    const compile = (type, source) => {
      let shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    let vertex = compile(gl.VERTEX_SHADER, VERTEX);
    let programs = {};
    Object.entries(SHADERS).forEach(([name, body]) => {
      let fragment = compile(gl.FRAGMENT_SHADER, HEADER + body);
      let program = gl.createProgram();
      gl.attachShader(program, vertex); gl.attachShader(program, fragment);
      gl.bindAttribLocation(program, 0, 'aPosition');
      gl.linkProgram(program);
      gl.deleteShader(fragment);
      let uniforms = {};
      let count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        let info = gl.getActiveUniform(program, i);
        if (info) uniforms[info.name] = gl.getUniformLocation(program, info.name);
      }
      programs[name] = { program, uniforms };
    });
    gl.deleteShader(vertex);

    let buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const use = name => { gl.useProgram(programs[name].program); return programs[name].uniforms; };
    const blit = target => {
      if (target) { gl.viewport(0, 0, target.width, target.height); gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); }
      else { gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const createTarget = (width, height, format, filter) => {
      let texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, format.internal, width, height, 0, format.format, gl.HALF_FLOAT, null);
      let fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      return {
        texture,
        fbo,
        width,
        height,
        texelSizeX: 1 / width,
        texelSizeY: 1 / height,
        attach: unit => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, texture); return unit; }
      };
    };

    const createDouble = (w, h, format, filter) => ({
      width: w,
      height: h,
      texelSizeX: 1 / w,
      texelSizeY: 1 / h,
      read: createTarget(w, h, format, filter),
      write: createTarget(w, h, format, filter),
      swap() { let temp = this.read; this.read = this.write; this.write = temp; }
    });

    const getResolution = base => {
      let aspectRatio = (gl.drawingBufferWidth || window.innerWidth) / Math.max(1, gl.drawingBufferHeight || window.innerHeight);
      if (aspectRatio < 1) aspectRatio = 1 / aspectRatio;
      const min = Math.round(base);
      const max = Math.round(base * aspectRatio);
      return (gl.drawingBufferWidth >= gl.drawingBufferHeight) ? { width: max, height: min } : { width: min, height: max };
    };

    const rgba = { internal: gl.RGBA16F, format: gl.RGBA };
    const rg = { internal: gl.RG16F, format: gl.RG };
    const r = { internal: gl.R16F, format: gl.RED };

    let dye, velocity, divergence, curlTarget, pressure;

    const disposeTarget = target => {
      if (!target) return;
      if (target.read && target.write) {
        disposeTarget(target.read);
        disposeTarget(target.write);
        return;
      }
      if (target.texture) gl.deleteTexture(target.texture);
      if (target.fbo) gl.deleteFramebuffer(target.fbo);
    };

    const initTargets = () => {
      disposeTarget(dye);
      disposeTarget(velocity);
      disposeTarget(divergence);
      disposeTarget(curlTarget);
      disposeTarget(pressure);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      const simRes = getResolution(SIM_RESOLUTION);
      const dyeRes = getResolution(DYE_RESOLUTION);
      dye = createDouble(dyeRes.width, dyeRes.height, rgba, gl.LINEAR);
      velocity = createDouble(simRes.width, simRes.height, rg, gl.LINEAR);
      divergence = createTarget(simRes.width, simRes.height, r, gl.NEAREST);
      curlTarget = createTarget(simRes.width, simRes.height, r, gl.NEAREST);
      pressure = createDouble(simRes.width, simRes.height, r, gl.NEAREST);
    };

    initTargets();
    window.addEventListener('resize', initTargets, { passive: true });

    let pointers = new Map();
    let lastTime = performance.now();
    let hueOffset = Math.random();

    const splat = (px, py, x, y, vx, vy, color, radius) => {
      const uSplat = use('splat');
      gl.uniform1i(uSplat.uTarget, velocity.read.attach(0));
      gl.uniform1f(uSplat.aspectRatio, canvas.width / canvas.height);
      gl.uniform2f(uSplat.pointA, px, py);
      gl.uniform2f(uSplat.pointB, x, y);
      gl.uniform3f(uSplat.color, vx, vy, 0);
      gl.uniform1f(uSplat.radius, radius);
      blit(velocity.write); velocity.swap();

      gl.uniform1i(uSplat.uTarget, dye.read.attach(0));
      gl.uniform3f(uSplat.color, color[0], color[1], color[2]);
      blit(dye.write); dye.swap();
    };

    window.addEventListener('pointermove', e => {
      if (cursorMode !== 'splash') return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      const p = pointers.get(e.pointerId) || { x, y, px: x, py: y, moved: false };
      p.x = x;
      p.y = y;
      p.moved = Math.hypot(p.x - p.px, p.y - p.py) > 0.00025;
      pointers.set(e.pointerId, p);
    }, { passive: true });

    window.addEventListener('pointerdown', e => {
      if (cursorMode !== 'splash') return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      const baseHue = Math.random();
      const petals = 6;
      for (let i = 0; i < petals; i++) {
        const angle = (i / petals) * Math.PI * 2 + Math.random() * 0.35;
        const speed = 850;
        const col = hsv((baseHue + i * 0.08) % 1, 0.85, 0.72);
        splat(x, y, x + Math.cos(angle) * 0.0014, y + Math.sin(angle) * 0.0014, Math.cos(angle) * speed, Math.sin(angle) * speed, col, SPLAT_RADIUS * 0.9);
      }
    }, { passive: true });

    let isLoopActive = false;

    function update() {
      const now = performance.now();
      const dt = clamp((now - lastTime) / 1000, 0.001, 1 / 60);
      lastTime = now;

      if (cursorMode !== 'splash') {
        pointers.clear();
        isLoopActive = false;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }

      hueOffset = (hueOffset + dt * 0.14) % 1;
      pointers.forEach(p => {
        if (!p.moved) return;
        p.moved = false;
        const dx = p.x - p.px;
        const dy = p.y - p.py;
        const aspect = canvas.width / Math.max(1, canvas.height);
        const vx = clamp(dx * aspect * 2600, -1350, 1350);
        const vy = clamp(dy * 2600, -1350, 1350);
        const color = hsv(hueOffset, 0.85, 0.55);
        splat(p.px, p.py, p.x, p.y, vx, vy, color, SPLAT_RADIUS);
        p.px = p.x;
        p.py = p.y;
      });

      const uCurl = use('curl');
      gl.uniform2f(uCurl.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uCurl.uVelocity, velocity.read.attach(0));
      blit(curlTarget);

      const uVort = use('vorticity');
      gl.uniform2f(uVort.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uVort.uVelocity, velocity.read.attach(0));
      gl.uniform1i(uVort.uCurl, curlTarget.attach(1));
      gl.uniform1f(uVort.curl, CURL_STRENGTH);
      gl.uniform1f(uVort.dt, dt);
      blit(velocity.write); velocity.swap();

      const uDiv = use('divergence');
      gl.uniform2f(uDiv.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uDiv.uVelocity, velocity.read.attach(0));
      blit(divergence);

      const uClear = use('clear');
      gl.uniform1i(uClear.uTexture, pressure.read.attach(0));
      gl.uniform1f(uClear.value, PRESSURE_DAMPING);
      blit(pressure.write); pressure.swap();

      const uPres = use('pressure');
      gl.uniform2f(uPres.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uPres.uDivergence, divergence.attach(1));
      for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
        gl.uniform1i(uPres.uPressure, pressure.read.attach(0));
        blit(pressure.write); pressure.swap();
      }

      const uGrad = use('gradient');
      gl.uniform2f(uGrad.texelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uGrad.uPressure, pressure.read.attach(0));
      gl.uniform1i(uGrad.uVelocity, velocity.read.attach(1));
      blit(velocity.write); velocity.swap();

      const uAdv = use('advection');
      gl.uniform2f(uAdv.velTexelSize, velocity.texelSizeX, velocity.texelSizeY);
      gl.uniform1i(uAdv.uVelocity, velocity.read.attach(0));
      gl.uniform1i(uAdv.uSource, velocity.read.attach(0));
      gl.uniform1f(uAdv.dt, dt);
      gl.uniform1f(uAdv.dissipation, VELOCITY_DISSIPATION);
      blit(velocity.write); velocity.swap();

      gl.uniform1i(uAdv.uVelocity, velocity.read.attach(0));
      gl.uniform1i(uAdv.uSource, dye.read.attach(1));
      gl.uniform1f(uAdv.dissipation, DYE_DISSIPATION);
      blit(dye.write); dye.swap();

      const uDisp = use('display');
      gl.uniform2f(uDisp.texelSize, dye.texelSizeX * 1.5, dye.texelSizeY * 1.5);
      gl.uniform1i(uDisp.uTexture, dye.read.attach(0));
      blit(null);

      requestAnimationFrame(update);
    }

    window.__resumeSplashCursor = () => {
      if (cursorMode !== 'splash' || isLoopActive) return;
      isLoopActive = true;
      lastTime = performance.now();
      requestAnimationFrame(update);
    };

    if (cursorMode === 'splash') {
      isLoopActive = true;
      requestAnimationFrame(update);
    }
  });
})();

// --- COMBINED 3D TILT & SUBTLE HOLOCARD FOIL SHADER ---
function initHoloCard() {
  const canvas = document.getElementById('holo-webgl-canvas');
  const cardWrapper = document.getElementById('holo-card-demo');
  if (!canvas || !cardWrapper) return;

  cardWrapper.addEventListener('mousemove', (e) => {
    const rect = cardWrapper.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotor = cardWrapper.querySelector('.holo-card__rotor');
    if (rotor) {
      rotor.style.transform = `perspective(1000px) rotateX(${-y * 18}deg) rotateY(${x * 18}deg) scale(1.03)`;
    }
  });

  cardWrapper.addEventListener('mouseleave', () => {
    const rotor = cardWrapper.querySelector('.holo-card__rotor');
    if (rotor) {
      rotor.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1)`;
    }
  });

  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  if (!gl) {
    cardWrapper.setAttribute('data-ready', 'true');
    return;
  }

  const vsSource = `
    attribute vec2 aPosition;
    void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
  `;

  const fsSource = `
    precision mediump float;
    uniform vec2 uResolution;
    uniform vec2 uMouse;
    uniform float uTime;

    void main() {
      vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
      float angle = uMouse.x * 3.14159 + uTime * 0.45;
      float sheen = sin(p.x * 8.0 + angle + sin(p.y * 6.0 - uTime)) * 0.5 + 0.5;
      vec3 col = vec3(
        sin(sheen * 3.14 + 0.0) * 0.5 + 0.5,
        sin(sheen * 3.14 + 2.09) * 0.5 + 0.5,
        sin(sheen * 3.14 + 4.18) * 0.5 + 0.5
      );
      float d = length(p - (uMouse - 0.5));
      float glare = smoothstep(0.55, 0.0, d) * 0.45;
      col = mix(col, vec3(1.0), glare);
      float alpha = clamp(sheen * 0.14 + glare * 0.24, 0.04, 0.36);
      gl_FragColor = vec4(col * alpha, alpha);
    }
  `;

  const compileShader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };

  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

  const posAttr = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(posAttr);
  gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, "uResolution");
  const uMouse = gl.getUniformLocation(program, "uMouse");
  const uTime = gl.getUniformLocation(program, "uTime");

  let mouseX = 0.5, mouseY = 0.5;
  cardWrapper.addEventListener('mousemove', (e) => {
    const rect = cardWrapper.getBoundingClientRect();
    mouseX = (e.clientX - rect.left) / rect.width;
    mouseY = 1.0 - (e.clientY - rect.top) / rect.height;
  });

  let startTime = performance.now();
  function render() {
    if (!canvas.clientWidth) return;
    canvas.width = canvas.clientWidth * window.devicePixelRatio;
    canvas.height = canvas.clientHeight * window.devicePixelRatio;
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, mouseX, mouseY);
    gl.uniform1f(uTime, (performance.now() - startTime) / 1000.0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  cardWrapper.setAttribute('data-ready', 'true');
}
