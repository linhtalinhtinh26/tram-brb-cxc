const hashtagsData = {
    en: "#CORTIS #코르티스",
    kr: "#CORTIS #코르티스"
};

// Đường dẫn âm thanh nút Copy
const COPY_SOUND_URL = "assets/audio/wink.mp3";
const copySoundEl = new Audio(COPY_SOUND_URL);
copySoundEl.preload = 'auto';

function playCopySound() {
    try {
        copySoundEl.currentTime = 0;
        const p = copySoundEl.play();
        if (p !== undefined) p.catch(() => {});
    } catch (e) {}
}

const poyoiyoiAudios = [
    "assets/audio/1.mp4", "assets/audio/2.mp3", "assets/audio/3.mp3", "assets/audio/4.mp3", "assets/audio/5.mp3",
    "assets/audio/6.mp3", "assets/audio/7.mp3", "assets/audio/8.mp3", "assets/audio/9.mp3", "assets/audio/10.mp3",
    "assets/audio/11.mp3", "assets/audio/12.mp3", "assets/audio/13.mp3", "assets/audio/14.mp3", "assets/audio/15.mp3",
    "assets/audio/16.mp3", "assets/audio/17.mp3", "assets/audio/18.mp3", "assets/audio/19.mp3", "assets/audio/20.mp3",
    "assets/audio/21.mp3", "assets/audio/22.mp3", "assets/audio/23.mp3", "assets/audio/24.mp3", "assets/audio/25.mp3",
    "assets/audio/26.mp3", "assets/audio/27.mp3", "assets/audio/28.mp3", "assets/audio/29.mp3", "assets/audio/30.mp3",
    "assets/audio/31.mp3", "assets/audio/32.mp3", "assets/audio/33.mp3", "assets/audio/34.mp3", "assets/audio/35.mp3",
    "assets/audio/36.mp3", "assets/audio/37.mp3", "assets/audio/38.mp3", "assets/audio/39.mp3", "assets/audio/40.mp3",
    "assets/audio/41.mp3", "assets/audio/42.mp3", "assets/audio/43.mp3", "assets/audio/44.mp3", "assets/audio/45.mp3",
    "assets/audio/46.mp3", "assets/audio/47.mp3", "assets/audio/48.mp3", "assets/audio/49.mp3", "assets/audio/50.mp3",
    "assets/audio/51.mp3", "assets/audio/52.mp3", "assets/audio/53.mp3", "assets/audio/54.mp3", "assets/audio/55.mp3",
    "assets/audio/56.mp3", "assets/audio/57.mp3", "assets/audio/58.mp3", "assets/audio/59.mp3", "assets/audio/60.mp3",
    "assets/audio/61.mp3", "assets/audio/62.mp3", "assets/audio/63.mp3", "assets/audio/64.mp3", "assets/audio/65.mp3",
    "assets/audio/66.mp3", "assets/audio/67.mp3", "assets/audio/68.mp3"
];

const poyoiyoiQuotes = [
    "Poyoiyoi! Chăm chỉ vì CORTIS nha Coer! 🍀",
    "Poyoiyoiii~ CORTIS no.1 trong tim tui! ✨🌟",
    "Ball Cortis đây! Cố lên nha Coer iu dấu! 💚",
    "Poyoiyoi! Mỗi bài đăng đều giúp CORTIS tỏa sáng! 🚀",
    "Poyoiyoi poyoiyoi! Hôm nay BR đỉnh nóc kịch trần luôn á! 💌",
    "Đừng quên nghỉ ngơi và uống nhiều nước nha! 💚🍀"
];

// ==========================================
// ⚙️ STATE MANAGEMENT
// ==========================================
let currentLang = null;
let currentCaptionText = "";
let currentCaptionRef = null;
let currentCaptionLang = null;
let isCopying = false;
let isLoadingCaption = false;

const welcomePlaceholder = document.getElementById('welcomePlaceholder');
const captionWorkspace = document.getElementById('captionWorkspace');
const captionTextEl = document.getElementById('captionText');
const captionHashtagsEl = document.getElementById('captionHashtags');
const captionBoxEl = document.getElementById('captionBox');
const copyCounterEl = document.getElementById('copyCounter');
const cuteToastEl = document.getElementById('cuteToast');
const toastMsgEl = document.getElementById('toastMsg');
const eyesOpenSvg = document.getElementById('eyesOpen');
const eyesWinkSvg = document.getElementById('eyesWink');
const copyBtn = document.getElementById('copyBtn');
const poyoiyoiBtn = document.getElementById('poyoiyoiBtn');
const speechTextEl = document.getElementById('speechText');

// ==========================================
// ⚙️ REAL-TIME CAPTION SYSTEM (FIREBASE)
// ==========================================
function setLanguage(lang) {
    if (currentLang === lang || isLoadingCaption) return;
    currentLang = lang;

    document.getElementById('btn-lang-en').classList.toggle('active', lang === 'en');
    document.getElementById('btn-lang-kr').classList.toggle('active', lang === 'kr');

    if (welcomePlaceholder) welcomePlaceholder.style.display = 'none';
    if (captionWorkspace) captionWorkspace.style.display = 'flex';

    if (lang === 'kr') {
        captionTextEl.classList.add('lang-kr');
    } else {
        captionTextEl.classList.remove('lang-kr');
    }

    pickRandomOtherCaption(false);
}

async function fetchNextUniqueCaption(lang, excludeId = null) {
    const snapshot = await db.collection('captions')
        .where('lang', '==', lang)
        .where('isUsed', '==', false)
        .limit(3)
        .get();

    const docs = snapshot.docs.filter(d => d.id !== excludeId);
    if (docs.length === 0) return null;

    const randomDoc = docs[Math.floor(Math.random() * docs.length)];
    return { text: randomDoc.data().text, ref: randomDoc.ref, lang: lang };
}

async function claimCaption(ref, lang) {
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            await db.runTransaction(async (transaction) => {
                const snap = await transaction.get(ref);
                if (!snap.exists || snap.data().isUsed) return;
                transaction.update(ref, { isUsed: true });
            });
            return;
        } catch (err) {
            console.warn('Sync state failed. Retrying:', err);
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
}

async function checkStock(lang) {
    const snap = await db.collection('captions').where('lang', '==', lang).where('isUsed', '==', false).limit(1).get();
    return !snap.empty;
}

async function pickRandomOtherCaption(animate = true, prefetch = null) {
    if (!currentLang) return;
    isLoadingCaption = true;
    currentCaptionRef = null;

    const requestLang = currentLang;
    const usePrefetch = prefetch && prefetch.lang === requestLang;

    if (!usePrefetch) {
        captionTextEl.classList.add('out-of-stock');
        captionTextEl.innerText = "⏳ Hệ thống đang bốc caption duy nhất...";
        captionHashtagsEl.innerText = "";
    }

    try {
        const picked = usePrefetch ? await prefetch.promise : await fetchNextUniqueCaption(requestLang);

        if (requestLang !== currentLang) {
            isLoadingCaption = false;
            return;
        }

        if (!picked) {
            const otherLang = currentLang === 'en' ? 'kr' : 'en';
            const otherLangName = otherLang === 'en' ? 'Tiếng Anh' : 'Tiếng Hàn';
            const currentLangName = currentLang === 'en' ? 'Tiếng Anh' : 'Tiếng Hàn';

            const otherStillHasStock = await checkStock(otherLang);
            captionTextEl.classList.add('out-of-stock');
            if (otherStillHasStock) {
                captionTextEl.innerText = `⚠️ Kho ${currentLangName} đã hết!\n👉 Bạn hãy chuyển qua lấy ${otherLangName} nhé!`;
            } else {
                captionTextEl.innerHTML = '🚨 Kho caption đã cạn kiệt!<br>📩 Vui lòng chờ hệ thống cập nhật thêm.';
            }

            currentCaptionText = "";
            captionHashtagsEl.innerText = "";
            if (copyBtn) copyBtn.style.display = 'none';
            isLoadingCaption = false;
            return;
        }
        captionTextEl.classList.remove('out-of-stock');

        if (copyBtn) copyBtn.style.display = 'flex';
        currentCaptionText = picked.text;
        currentCaptionRef = picked.ref;
        currentCaptionLang = picked.lang;
        if (animate) animateCaptionSwitch();
        else renderCaption();

    } catch (error) {
        captionTextEl.classList.add('out-of-stock');
        captionTextEl.innerHTML = `❌ Lỗi kết nối hoặc Firebase quá tải:<br><span style="font-size: 14px; color: #d32f2f;">${error.message}</span><br>Vui lòng F5 thử lại!`;
        currentCaptionText = "";
        captionHashtagsEl.innerText = "";
        if (copyBtn) copyBtn.style.display = 'none';
        console.error("Caption Load Error:", error);
    } finally {
        isCopying = false;
        isLoadingCaption = false;
    }
}

function animateCaptionSwitch() {
    captionBoxEl.classList.add('fading');
    setTimeout(() => {
        renderCaption();
        captionBoxEl.classList.remove('fading');
    }, 220);
}

function renderCaption() {
    if (!currentLang) return;
    captionTextEl.innerText = currentCaptionText;
    captionHashtagsEl.innerText = hashtagsData[currentLang] || "#CORTIS #코르티스";
}

// ==========================================
// 🌸 DYNAMIC SCALLOPED CLOUD FRAME GENERATOR (CACHED)
// ==========================================
let lastScallopW = 0;
let lastScallopH = 0;

function updateScallopFrame() {
    const card = document.getElementById('scallopCard');
    const svg = document.getElementById('scallopBgSvg');
    const pathOuter = document.getElementById('scallopPathOuter');
    const pathDashed = document.getElementById('scallopPathDashed');
    if (!card || !svg || !pathOuter) return;

    const w = card.offsetWidth;
    const h = card.offsetHeight;
    if (w <= 0 || h <= 0 || (w === lastScallopW && h === lastScallopH)) return;
    lastScallopW = w;
    lastScallopH = h;

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const r = 26;
    const bump = 5;

    const lx = w - 2 * r;
    const nx = Math.max(3, Math.round(lx / 22));
    const dx = lx / nx;

    let d = `M ${r} 0`;
    for (let i = 0; i < nx; i++) {
        const xMid = r + i * dx + dx / 2;
        const xEnd = r + (i + 1) * dx;
        d += ` Q ${xMid} ${-bump} ${xEnd} 0`;
    }

    d += ` A ${r} ${r} 0 0 1 ${w} ${r}`;

    const ly = h - 2 * r;
    const ny = Math.max(3, Math.round(ly / 22));
    const dy = ly / ny;
    for (let i = 0; i < ny; i++) {
        const yMid = r + i * dy + dy / 2;
        const yEnd = r + (i + 1) * dy;
        d += ` Q ${w + bump} ${yMid} ${w} ${yEnd}`;
    }

    d += ` A ${r} ${r} 0 0 1 ${w - r} ${h}`;

    for (let i = 0; i < nx; i++) {
        const xMid = w - r - i * dx - dx / 2;
        const xEnd = w - r - (i + 1) * dx;
        d += ` Q ${xMid} ${h + bump} ${xEnd} ${h}`;
    }

    d += ` A ${r} ${r} 0 0 1 0 ${h - r}`;

    for (let i = 0; i < ny; i++) {
        const yMid = h - r - i * dy - dy / 2;
        const yEnd = h - r - (i + 1) * dy;
        d += ` Q ${-bump} ${yMid} 0 ${yEnd}`;
    }

    d += ` A ${r} ${r} 0 0 1 ${r} 0 Z`;

    pathOuter.setAttribute('d', d);

    if (pathDashed) {
        const inR = 18;
        const pad = 10;
        const inD = `M ${pad + inR} ${pad} L ${w - pad - inR} ${pad} A ${inR} ${inR} 0 0 1 ${w - pad} ${pad + inR} L ${w - pad} ${h - pad - inR} A ${inR} ${inR} 0 0 1 ${w - pad - inR} ${h - pad} L ${pad + inR} ${h - pad} A ${inR} ${inR} 0 0 1 ${pad} ${h - pad - inR} L ${pad} ${pad + inR} A ${inR} ${inR} 0 0 1 ${pad + inR} ${pad} Z`;
        pathDashed.setAttribute('d', inD);
    }
}

let scallopResizeTimer = null;
function scheduleScallopUpdate() {
    if (!scallopResizeTimer) {
        scallopResizeTimer = setTimeout(() => {
            scallopResizeTimer = null;
            requestAnimationFrame(updateScallopFrame);
        }, 120);
    }
}
window.addEventListener('resize', scheduleScallopUpdate);

// ==========================================
// 3. COPY BUTTON & BURST PARTICLES (OPTIMIZED DOM)
// ==========================================
async function copyTextToClipboard(text) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (err) {
        console.warn('Clipboard API error. Falling back:', err);
    }
    try {
        const tempInput = document.createElement('textarea');
        tempInput.value = text;
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        tempInput.setSelectionRange(0, tempInput.value.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(tempInput);
        return ok;
    } catch (err) {
        return false;
    }
}

async function handleCopyClick() {
    if (!currentLang || !currentCaptionRef || isCopying) return;
    isCopying = true;

    const ref = currentCaptionRef;
    const lang = currentCaptionLang;
    const fullTextToCopy = `${captionTextEl.innerText}\n\n${captionHashtagsEl.innerText}`;

    const copied = await copyTextToClipboard(fullTextToCopy);
    if (!copied) {
        showToast('Chưa copy được, bạn bấm lại nha 🥲');
        isCopying = false;
        return;
    }

    playCopySound();

    currentCaptionRef = null;
    const claimPromise = claimCaption(ref, lang);

    const nextPromise = fetchNextUniqueCaption(lang, ref.id);
    nextPromise.catch(() => {});

    eyesOpenSvg.style.display = 'none';
    eyesWinkSvg.style.display = 'block';
    copyBtn.style.transform = 'scale(0.96)';

    setTimeout(() => {
        eyesOpenSvg.style.display = 'block';
        eyesWinkSvg.style.display = 'none';
        copyBtn.style.transform = '';
    }, 1000);

    burstAnimalEmojis();
    showToast('Đã copy! Vui lòng qua X ngay!! Trạm có giới hạn tài nguyên, xin đừng copy rồi bỏ đó (gõ cửa từng nhà đấy)!');

    const streakData = incrementDailyCounter();
    if (streakData.isRecovery) {
        setTimeout(() => {
            document.getElementById('recoverySuccessModal').classList.add('show');
            try {
                const audio = document.getElementById('milestoneAudioPlayer');
                audio.currentTime = 0; audio.play().catch(() => {});
            } catch (err) {}
        }, 800);
    } else if (streakData.isMilestone) {
        setTimeout(() => {
            showMilestoneModal(streakData.streak);
        }, 800);
    }

    setTimeout(async () => {
        await claimPromise;
        pickRandomOtherCaption(true, { lang: lang, promise: nextPromise });
    }, 1000);
}

function burstAnimalEmojis() {
    const emojis = ['🐶', '🦊', '🦅', '🦒', '🐢', '🍀', '✨'];
    const rect = copyBtn.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const count = 10;
    const frag = document.createDocumentFragment();
    const nodes = [];

    for (let i = 0; i < count; i++) {
        const particle = document.createElement('div');
        particle.className = 'burst-particle';
        particle.innerText = emojis[i % emojis.length];

        const angle = (i / count) * 2 * Math.PI + (Math.random() - 0.5) * 0.4;
        const distance = 75 + Math.random() * 85;
        const tx = Math.cos(angle) * distance;
        const ty = Math.sin(angle) * distance - 25;
        const rot = (Math.random() - 0.5) * 70;

        particle.style.setProperty('--tx', `${tx}px`);
        particle.style.setProperty('--ty', `${ty}px`);
        particle.style.setProperty('--rot', `${rot}deg`);
        particle.style.left = `${centerX}px`;
        particle.style.top = `${centerY}px`;

        frag.appendChild(particle);
        nodes.push(particle);
    }

    document.body.appendChild(frag);
    setTimeout(() => {
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
        }
    }, 1300);
}

// ==========================================
// 🍞 TOAST NOTIFICATION
// ==========================================
let toastTimeout = null;
function showToast(msg) {
    toastMsgEl.innerText = msg;
    cuteToastEl.classList.add('show');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        cuteToastEl.classList.remove('show');
    }, 4000);
}

// ==========================================
// 4. ADVANCED COUNTER, STREAK, 3-LAYER STORAGE & BACKUP SYSTEM
// ==========================================
const DATE_KEY = 'cloveris_br_date_record';
const DAILY_COUNT_KEY = 'cloveris_br_count_record';
const TOTAL_COUNT_KEY = 'cloveris_br_total_count';
const STREAK_KEY = 'cloveris_br_streak';
const LAST_STREAK_DATE_KEY = 'cloveris_br_last_streak_date';
const FROZEN_STREAK_KEY = 'cloveris_frozen_streak';
const MISSED_DAYS_KEY = 'cloveris_missed_days';
const FROZEN_DATE_KEY = 'cloveris_frozen_date';
const BACKUP_COOKIE_NAME = 'cloveris_br_mirror';

function safeGetStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch (e) {
        return null;
    }
}

function safeSetStorage(key, val) {
    try {
        localStorage.setItem(key, val);
    } catch (e) {}
}

function safeRemoveStorage(key) {
    try {
        localStorage.removeItem(key);
    } catch (e) {}
}

function getSafeInt(key) {
    const val = parseInt(safeGetStorage(key) || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
}

function getTodayString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDiffDays(dateStr1, dateStr2) {
    if (!dateStr1 || !dateStr2) return 0;
    const parts1 = dateStr1.split('-').map(Number);
    const parts2 = dateStr2.split('-').map(Number);
    if (parts1.length !== 3 || parts2.length !== 3) return 0;
    const utc1 = Date.UTC(parts1[0], parts1[1] - 1, parts1[2]);
    const utc2 = Date.UTC(parts2[0], parts2[1] - 1, parts2[2]);
    return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

// --- Đồng bộ dự phòng 3 lớp (localStorage + Cookie + IndexedDB) ---
function readMirrorCookie() {
    try {
        const match = document.cookie.match(new RegExp('(?:^|; )' + BACKUP_COOKIE_NAME + '=([^;]*)'));
        if (!match) return null;
        return JSON.parse(decodeURIComponent(match[1]));
    } catch (e) {
        return null;
    }
}

function writeMirrorCookie(payload) {
    try {
        const encoded = encodeURIComponent(JSON.stringify(payload));
        document.cookie = `${BACKUP_COOKIE_NAME}=${encoded}; max-age=31536000; path=/; SameSite=Lax`;
    } catch (e) {}
}

function openStatsIDB() {
    return new Promise((resolve) => {
        try {
            if (!window.indexedDB) return resolve(null);
            const req = indexedDB.open('cloveris_br_vault', 1);
            req.onupgradeneeded = (e) => {
                const idb = e.target.result;
                if (!idb.objectStoreNames.contains('stats')) {
                    idb.createObjectStore('stats');
                }
            };
            req.onsuccess = (e) => resolve(e.target.result);
            req.onerror = () => resolve(null);
        } catch (e) {
            resolve(null);
        }
    });
}

async function writeStatsIDB(payload) {
    const idb = await openStatsIDB();
    if (!idb) return;
    try {
        const tx = idb.transaction('stats', 'readwrite');
        tx.objectStore('stats').put(payload, 'current');
    } catch (e) {}
}

async function readStatsIDB() {
    const idb = await openStatsIDB();
    if (!idb) return null;
    return new Promise((resolve) => {
        try {
            const tx = idb.transaction('stats', 'readonly');
            const req = tx.objectStore('stats').get('current');
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
        } catch (e) {
            resolve(null);
        }
    });
}

function getCurrentStatsPayload() {
    return {
        date: safeGetStorage(DATE_KEY) || '',
        daily: getSafeInt(DAILY_COUNT_KEY),
        total: getSafeInt(TOTAL_COUNT_KEY),
        streak: getSafeInt(STREAK_KEY),
        lastStreakDate: safeGetStorage(LAST_STREAK_DATE_KEY) || '',
        frozenStreak: getSafeInt(FROZEN_STREAK_KEY),
        missedDays: getSafeInt(MISSED_DAYS_KEY),
        frozenDate: safeGetStorage(FROZEN_DATE_KEY) || ''
    };
}

function applyStatsPayload(data) {
    if (!data || typeof data !== 'object') return;
    if (data.date) safeSetStorage(DATE_KEY, data.date);
    safeSetStorage(DAILY_COUNT_KEY, String(Math.max(0, parseInt(data.daily || 0, 10))));
    safeSetStorage(TOTAL_COUNT_KEY, String(Math.max(0, parseInt(data.total || 0, 10))));
    safeSetStorage(STREAK_KEY, String(Math.max(0, parseInt(data.streak || 0, 10))));
    if (data.lastStreakDate) safeSetStorage(LAST_STREAK_DATE_KEY, data.lastStreakDate);
    if (data.frozenStreak > 0) {
        safeSetStorage(FROZEN_STREAK_KEY, String(data.frozenStreak));
        safeSetStorage(MISSED_DAYS_KEY, String(data.missedDays || 1));
        if (data.frozenDate) safeSetStorage(FROZEN_DATE_KEY, data.frozenDate);
    }
}

function syncAllStorageLayers() {
    const payload = getCurrentStatsPayload();
    writeMirrorCookie(payload);
    writeStatsIDB(payload);
}

// --- Cảnh báo nếu mở bằng trình duyệt nhúng trong app (X, Threads, FB, Zalo) ---
function checkInAppBrowserWarning() {
    const ua = navigator.userAgent || navigator.vendor || window.opera || '';
    const isInApp = /FBAN|FBAV|Instagram|Threads|Barcelona|Twitter|Zalo|Line|MicroMessenger|TikTok/i.test(ua);
    if (!isInApp) return;

    const contentEl = document.querySelector('.scrapbook-content');
    if (!contentEl || document.getElementById('inAppBrowserNotice')) return;

    const notice = document.createElement('div');
    notice.id = 'inAppBrowserNotice';
    notice.style.cssText = 'position:relative; background:#fff4e5; border:2px solid #ffb74d; color:#663c00; border-radius:14px; padding:10px 28px 10px 12px; margin:0 0 12px 0; font-size:12.5px; line-height:1.45; text-align:left; box-shadow:0 3px 0 rgba(255,183,77,0.35);';
    notice.innerHTML = '⚠️ <strong>Bạn đang mở trạm trong app (X / Threads / Zalo):</strong> Trình duyệt trong app hay tự xóa dữ liệu qua đêm! Hãy bấm <strong>⋯ / Chia sẻ</strong> ➔ <strong>Mở bằng Safari / Chrome</strong> để giữ chuỗi vĩnh viễn nhé!<button type="button" onclick="this.parentElement.remove()" aria-label="Đóng" style="position:absolute; top:6px; right:8px; background:none; border:none; color:#663c00; font-weight:800; font-size:14px; cursor:pointer;">✖</button>';
    contentEl.insertBefore(notice, contentEl.firstChild);
}

// --- Mã Giữ & Chuyển Chuỗi (Offline) ---
function computeBackupChecksum(streak, total, dateCompact) {
    const raw = `CXC_SALT_2026_${streak}_${total}_${dateCompact}`;
    let hash = 5381;
    for (let i = 0; i < raw.length; i++) {
        hash = ((hash << 5) + hash) + raw.charCodeAt(i);
        hash = hash & 0xFFFF;
    }
    return hash.toString(16).toUpperCase().padStart(4, '0');
}

function generateBackupCode() {
    const streak = getSafeInt(STREAK_KEY);
    const total = getSafeInt(TOTAL_COUNT_KEY);
    const lastDate = (safeGetStorage(LAST_STREAK_DATE_KEY) || safeGetStorage(DATE_KEY) || getTodayString()).replace(/-/g, '');
    const sig = computeBackupChecksum(streak, total, lastDate);
    return `CXC-${streak}-${total}-${lastDate}-${sig}`;
}

function openBackupModal() {
    let modal = document.getElementById('backupRestoreModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'backupRestoreModal';
        modal.className = 'custom-modal-overlay';
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('show');
        });
        modal.innerHTML = `
            <div class="custom-modal-box" style="max-width: 380px; text-align: left;">
                <h2 style="color: #1a6d30; text-align: center; margin-bottom: 6px;">🔑 CHUYỂN CHUỖI</h2>
                <p style="font-size: 12.5px; color: #5e7565; text-align: center; margin: 0 0 12px 0; line-height: 1.4;">
                    Dùng để chuyển mã chuỗi sang thiết bị hoặc trình duyệt khác. Và chỉ chuyển số chuỗi và số tổng số caption đã copy tính từ <strong>thời điểm nhận mã trở về trước</strong>!!
                </p>

                <div style="background: #f4fbf6; border: 1.5px solid #b8e3c4; border-radius: 12px; padding: 10px 12px; margin-bottom: 10px;">
                    <div style="font-size: 13px; font-weight: 800; color: #1a6d30; margin-bottom: 6px;">
                        📤 Lấy mã từ thiết bị / trình duyệt này:
                    </div>
                    <div style="display:flex; gap:6px;">
                        <input id="myBackupCodeInput" type="text" readonly style="flex:1; padding:8px 10px; border:1.5px solid #82c995; border-radius:10px; font-weight:800; color:#1a6d30; background:#ffffff; font-size:13px;" />
                        <button type="button" onclick="copyMyBackupCode()" style="background:#2e8b47; color:#fff; border:none; border-radius:10px; padding:0 14px; font-weight:800; cursor:pointer;">Copy</button>
                    </div>
                </div>

                <div style="background: #fff8fa; border: 1.5px solid #f7c2d2; border-radius: 12px; padding: 10px 12px; margin-bottom: 12px;">
                    <div style="font-size: 13px; font-weight: 800; color: #b83b66; margin-bottom: 6px;">
                        📥 Nhập mã từ thiết bị / trình duyệt cũ:
                    </div>
                    <input id="restoreCodeInput" type="text" placeholder="Dán mã CXC-... vào đây" onkeydown="if(event.key==='Enter')applyRestoreCode()" style="width:100%; box-sizing:border-box; padding:8px 10px; border:1.5px solid #f7c2d2; border-radius:10px; font-size:13px; margin-bottom:8px;" />
                    <button type="button" class="modal-btn" style="width:100%; margin:0; padding:10px;" onclick="applyRestoreCode()">Nạp Chuỗi Vào Máy Này</button>
                </div>

                <button type="button" class="modal-btn-secondary" style="width:100%;" onclick="document.getElementById('backupRestoreModal').classList.remove('show')">Đóng</button>
            </div>
        `;
        document.body.appendChild(modal);
    }
    document.getElementById('myBackupCodeInput').value = generateBackupCode();
    document.getElementById('restoreCodeInput').value = '';
    modal.classList.add('show');
}

async function copyMyBackupCode() {
    const code = document.getElementById('myBackupCodeInput').value;
    const ok = await copyTextToClipboard(code);
    showToast(ok ? '🍀 Đã copy mã chuyển chuỗi! Hãy dán sang thiết bị/trình duyệt mới nhé!' : 'Không copy được, bạn giữ tay chọn mã để copy nha!');
}

function applyRestoreCode() {
    const raw = (document.getElementById('restoreCodeInput').value || '').trim().toUpperCase();
    const parts = raw.split('-');
    if (parts.length !== 5 || parts[0] !== 'CXC' || !/^\d+$/.test(parts[1]) || !/^\d+$/.test(parts[2]) || !/^\d{8}$/.test(parts[3])) {
        showToast('❌ Mã chuyển chuỗi không đúng định dạng!');
        return;
    }
    const streak = parseInt(parts[1], 10);
    const total = parseInt(parts[2], 10);
    const dateCompact = parts[3];
    const sig = parts[4];

    if (computeBackupChecksum(streak, total, dateCompact) !== sig) {
        showToast('❌ Mã chuyển chuỗi bị sai hoặc thiếu ký tự!');
        return;
    }

    const formattedDate = `${dateCompact.slice(0, 4)}-${dateCompact.slice(4, 6)}-${dateCompact.slice(6, 8)}`;
    const today = getTodayString();
    const prevDate = safeGetStorage(DATE_KEY);
    const prevDaily = (prevDate === today) ? getSafeInt(DAILY_COUNT_KEY) : 0;

    clearFrozenState();

    // Nếu hôm nay trên máy này đã lỡ copy rồi, giữ nguyên số copy hôm nay và tự nối tiếp chuỗi
    if (prevDaily > 0 && getDiffDays(formattedDate, today) === 1 && streak > 0) {
        const nextStreak = streak + 1;
        safeSetStorage(STREAK_KEY, String(nextStreak));
        safeSetStorage(TOTAL_COUNT_KEY, String(total + prevDaily));
        safeSetStorage(LAST_STREAK_DATE_KEY, today);
        safeSetStorage(DATE_KEY, today);
        safeSetStorage(DAILY_COUNT_KEY, String(prevDaily));
    } else {
        safeSetStorage(STREAK_KEY, String(streak));
        safeSetStorage(TOTAL_COUNT_KEY, String(total));
        safeSetStorage(LAST_STREAK_DATE_KEY, formattedDate);
        safeSetStorage(DATE_KEY, formattedDate);
        if (formattedDate !== today) {
            safeSetStorage(DAILY_COUNT_KEY, '0');
        } else if (prevDaily > 0) {
            safeSetStorage(DAILY_COUNT_KEY, String(prevDaily));
        }
    }

    syncAllStorageLayers();
    initDailyCounter(true);
    document.getElementById('backupRestoreModal').classList.remove('show');
    checkAndShowRecoveryPrompt();

    const finalStreak = getSafeInt(STREAK_KEY);
    const finalTotal = getSafeInt(TOTAL_COUNT_KEY);
    showToast(`🎉 Đã chuyển thành công chuỗi ${finalStreak} ngày & tổng ${finalTotal} câu!`);
}

function clearFrozenState() {
    safeRemoveStorage(FROZEN_STREAK_KEY);
    safeRemoveStorage(MISSED_DAYS_KEY);
    safeRemoveStorage(FROZEN_DATE_KEY);
}

function updateRecoveryBanner() {
    const bannerEl = document.getElementById('recoveryStatusBanner');
    if (!bannerEl) return;

    const today = getTodayString();
    const frozenStreak = getSafeInt(FROZEN_STREAK_KEY);
    const missedDays = getSafeInt(MISSED_DAYS_KEY);
    const frozenDate = safeGetStorage(FROZEN_DATE_KEY);
    const dailyCount = (safeGetStorage(DATE_KEY) === today) ? getSafeInt(DAILY_COUNT_KEY) : 0;

    if (frozenStreak > 0 && (!frozenDate || frozenDate === today)) {
        const targetCaps = (missedDays * 2) + 1;
        const remaining = Math.max(0, targetCaps - dailyCount);

        const streakSpan = document.getElementById('bannerFrozenStreak');
        const remainSpan = document.getElementById('bannerRemainingCaps');
        if (streakSpan) streakSpan.innerText = frozenStreak;
        if (remainSpan) remainSpan.innerText = remaining;

        bannerEl.style.display = 'block';
    } else {
        bannerEl.style.display = 'none';
    }
}

function formatStatNumber(num) {
    if (num >= 10000) {
        return Math.floor(num / 1000) + 'k'; // VD: 12500 -> 12k
    }
    if (num >= 1000) {
        const k = Math.floor(num / 100) / 10;
        return (Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)) + 'k'; // VD: 1000 -> 1k, 1250 -> 1.2k
    }
    return String(num);
}

function renderStatsUI(streak, total) {
    const streakEl = document.getElementById('streakCount');
    const totalEl = document.getElementById('totalCount');
    if (streakEl) {
        streakEl.innerText = formatStatNumber(streak);
        if (streakEl.parentElement) streakEl.parentElement.title = `Chuỗi ngày copy liên tiếp: ${streak} ngày`;
    }
    if (totalEl) {
        totalEl.innerText = formatStatNumber(total);
        if (totalEl.parentElement) totalEl.parentElement.title = `Tổng số caption bạn đã copy: ${total} câu`;
    }
}

function initDailyCounter(isSilentRestore = false) {
    const today = getTodayString();
    let storedDate = safeGetStorage(DATE_KEY);
    const lastStreakDate = safeGetStorage(LAST_STREAK_DATE_KEY);

    let dailyCount = getSafeInt(DAILY_COUNT_KEY);
    let totalCount = getSafeInt(TOTAL_COUNT_KEY);
    let streak = getSafeInt(STREAK_KEY);
    let frozenStreak = getSafeInt(FROZEN_STREAK_KEY);
    let frozenDate = safeGetStorage(FROZEN_DATE_KEY);

    // Nếu localStorage trống nhưng Cookie dự phòng vẫn còn dữ liệu -> Phục hồi ngay lập tức
    if (totalCount === 0 && streak === 0 && frozenStreak === 0) {
        const cookieBackup = readMirrorCookie();
        if (cookieBackup && (cookieBackup.total > 0 || cookieBackup.streak > 0 || cookieBackup.frozenStreak > 0)) {
            applyStatsPayload(cookieBackup);
            storedDate = safeGetStorage(DATE_KEY);
            dailyCount = getSafeInt(DAILY_COUNT_KEY);
            totalCount = getSafeInt(TOTAL_COUNT_KEY);
            streak = getSafeInt(STREAK_KEY);
            frozenStreak = getSafeInt(FROZEN_STREAK_KEY);
            frozenDate = safeGetStorage(FROZEN_DATE_KEY);
        }
    }

    // Đồng bộ chéo nếu DATE_KEY bị thiếu nhưng LAST_STREAK_DATE_KEY còn
    if (!storedDate && lastStreakDate) {
        storedDate = lastStreakDate;
        safeSetStorage(DATE_KEY, storedDate);
    }

    // 1. Nếu có chuỗi đóng băng từ ngày hôm trước mà sang ngày mới vẫn chưa bù xong -> Hủy quyền bù
    if (frozenStreak > 0 && frozenDate && frozenDate !== today) {
        clearFrozenState();
        frozenStreak = 0;
        frozenDate = null;
    }

    // 2. Xử lý khi bước sang ngày mới so với lần copy gần nhất
    if (storedDate && storedDate !== today) {
        const diff = getDiffDays(storedDate, today);

        if (diff > 1 && streak > 0 && frozenStreak === 0) {
            frozenStreak = streak;
            const missedDays = diff - 1;
            safeSetStorage(FROZEN_STREAK_KEY, frozenStreak.toString());
            safeSetStorage(MISSED_DAYS_KEY, missedDays.toString());
            safeSetStorage(FROZEN_DATE_KEY, today);

            streak = 0;
            safeSetStorage(STREAK_KEY, '0');
        }

        dailyCount = 0;
        safeSetStorage(DAILY_COUNT_KEY, '0');
    }

    // 3. Tự vá lỗi dây chuyền: đã copy hôm nay và không trong chế độ bù nhưng chuỗi vẫn bằng 0
    if (frozenStreak === 0 && streak === 0 && storedDate === today && dailyCount > 0) {
        streak = 1;
        safeSetStorage(STREAK_KEY, '1');
        safeSetStorage(LAST_STREAK_DATE_KEY, today);
    }

    copyCounterEl.innerText = dailyCount;
    renderStatsUI(streak, totalCount);

    updateRecoveryBanner();
    syncAllStorageLayers();

    if (!isSilentRestore) {
        const lastSeenRulesDate = safeGetStorage(RULES_SEEN_DATE_KEY);
        if (lastSeenRulesDate !== today) {
            isManualRulesOpen = false;
            document.getElementById('rulesModal').classList.add('show');
        } else {
            checkAndShowRecoveryPrompt();
        }
    }
}

function incrementDailyCounter() {
    const today = getTodayString();
    const storedDate = safeGetStorage(DATE_KEY);
    const lastStreakDate = safeGetStorage(LAST_STREAK_DATE_KEY) || storedDate;

    let dailyCount = getSafeInt(DAILY_COUNT_KEY);
    let totalCount = getSafeInt(TOTAL_COUNT_KEY);
    let streak = getSafeInt(STREAK_KEY);
    let frozenStreak = getSafeInt(FROZEN_STREAK_KEY);
    let missedDays = getSafeInt(MISSED_DAYS_KEY);

    totalCount++;
    safeSetStorage(TOTAL_COUNT_KEY, totalCount.toString());

    if (storedDate !== today) {
        dailyCount = 1;
        safeSetStorage(DATE_KEY, today);
    } else {
        dailyCount++;
    }
    safeSetStorage(DAILY_COUNT_KEY, dailyCount.toString());
    copyCounterEl.innerText = dailyCount;

    let justHitMilestone = false;
    let justRecovered = false;

    if (frozenStreak > 0) {
        const requiredCaps = (missedDays * 2) + 1;
        if (dailyCount >= requiredCaps) {
            streak = frozenStreak + 1;
            safeSetStorage(STREAK_KEY, streak.toString());
            safeSetStorage(LAST_STREAK_DATE_KEY, today);

            clearFrozenState();
            frozenStreak = 0;
            missedDays = 0;

            justRecovered = true;
            document.getElementById('successTargetText').innerText = requiredCaps;
            document.getElementById('successStreakText').innerText = streak;
        }
    } else {
        if (lastStreakDate !== today || streak === 0) {
            if (streak > 0 && lastStreakDate && getDiffDays(lastStreakDate, today) === 1) {
                streak++;
            } else {
                streak = 1;
            }

            safeSetStorage(STREAK_KEY, streak.toString());
            safeSetStorage(LAST_STREAK_DATE_KEY, today);

            if (streak > 0 && streak % 5 === 0) justHitMilestone = true;
        }
    }

    renderStatsUI(streak, totalCount);
    updateRecoveryBanner();
    syncAllStorageLayers();

    return { streak: streak, isMilestone: justHitMilestone, isRecovery: justRecovered };
}

// ---------------------------------------------
// ĐIỀU KHIỂN CÁC BẢNG THÔNG BÁO (MODALS)
// ---------------------------------------------
const RULES_SEEN_DATE_KEY = 'cloveris_br_rules_seen_date';
let isManualRulesOpen = false;

function openRulesModal() {
    const rulesModal = document.getElementById('rulesModal');
    const scrollArea = document.getElementById('rulesScrollArea');
    if (!rulesModal) return;

    isManualRulesOpen = true;
    if (scrollArea) scrollArea.scrollTop = 0;
    rulesModal.classList.add('show');
}

function closeRulesModal() {
    const rulesModal = document.getElementById('rulesModal');
    if (rulesModal) rulesModal.classList.remove('show');

    safeSetStorage(RULES_SEEN_DATE_KEY, getTodayString());

    if (!isManualRulesOpen) {
        checkAndShowRecoveryPrompt();
    }
    isManualRulesOpen = false;
}

// Khóa tắt nhầm ở lần hiện tự động đầu ngày; cho phép chạm ra ngoài để đóng khi bấm xem lại từ nút nổi
(function lockRulesModal() {
    const rulesModal = document.getElementById('rulesModal');
    if (!rulesModal) return;

    rulesModal.addEventListener('click', (e) => {
        if (e.target === rulesModal) {
            if (isManualRulesOpen) {
                closeRulesModal();
            } else {
                e.stopPropagation();
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (rulesModal.classList.contains('show') && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            if (isManualRulesOpen && e.key === 'Escape') {
                closeRulesModal();
            } else {
                e.stopPropagation();
            }
        }
    }, true);
})();

function checkAndShowRecoveryPrompt() {
    const today = getTodayString();
    const frozenStreak = getSafeInt(FROZEN_STREAK_KEY);
    const missedDays = getSafeInt(MISSED_DAYS_KEY);
    const frozenDate = safeGetStorage(FROZEN_DATE_KEY);
    const dailyCount = (safeGetStorage(DATE_KEY) === today) ? getSafeInt(DAILY_COUNT_KEY) : 0;

    if (frozenStreak > 0 && (!frozenDate || frozenDate === today)) {
        const targetCaps = (missedDays * 2) + 1;
        document.getElementById('missedDaysText').innerText = missedDays;
        document.getElementById('frozenStreakText').innerText = frozenStreak;
        document.getElementById('targetCapsText').innerText = targetCaps;

        document.getElementById('recoveryPromptModal').classList.add('show');

        if (dailyCount > 0 && dailyCount < targetCaps) {
            showToast(`🍀 Bạn đang bù chuỗi: đã xong ${dailyCount}/${targetCaps} caption hôm nay!`);
        }
    }
}

function closeRecoveryPrompt() {
    document.getElementById('recoveryPromptModal').classList.remove('show');

    setTimeout(() => {
        alert("🍀 LỜI NHẮN TỪ TRẠM:\n\nĐừng vì nôn nóng khôi phục chuỗi mà chỉ bấm Copy cho đủ số lượng rồi bỏ đó nha 🥺\n\nCác COER hãy nhớ dán qua X và đăng bài đàng hoàng cách nhau ít nhất 10 phút để giúp CORTIS tăng Brand Reputation thật sự nhé! Cố lên! 💚");
    }, 400);
}

function declineRecovery() {
    const today = getTodayString();
    const dailyCount = (safeGetStorage(DATE_KEY) === today) ? getSafeInt(DAILY_COUNT_KEY) : 0;

    clearFrozenState();
    updateRecoveryBanner();

    if (dailyCount > 0) {
        safeSetStorage(STREAK_KEY, '1');
        safeSetStorage(LAST_STREAK_DATE_KEY, today);
        renderStatsUI(1, getSafeInt(TOTAL_COUNT_KEY));
    } else {
        safeSetStorage(STREAK_KEY, '0');
        safeRemoveStorage(LAST_STREAK_DATE_KEY);
        renderStatsUI(0, getSafeInt(TOTAL_COUNT_KEY));
    }

    syncAllStorageLayers();
    document.getElementById('recoveryPromptModal').classList.remove('show');
    showToast("Đã hủy khôi phục. Cùng cày lại từ đầu nhé!");
}

function closeRecoverySuccess() {
    document.getElementById('recoverySuccessModal').classList.remove('show');
}

const streakAudioFiles = [
    "assets/audio/streak_1.mp3",
    "assets/audio/streak_2.mp3",
    "assets/audio/streak_3.mp3",
    "assets/audio/streak_4.mp3",
    "assets/audio/streak_5.mp3",
    "assets/audio/streak_6.mp3",
    "assets/audio/streak_7.mp3",
    "assets/audio/streak_8.mp3",
    "assets/audio/streak_9.mp3",
    "assets/audio/streak_10.mp3",
    "assets/audio/streak_11.mp3",
    "assets/audio/streak_12.mp3",
    "assets/audio/streak_13.mp3",
    "assets/audio/streak_14.mp3",
    "assets/audio/streak_15.mp3"

];

let currentModalStreak = 0;
let mascotTapCount = 0;
let mascotTapStep = 0;
let isMilestoneAudioPlaying = false;

function playSingleMilestoneAudio(audioUrl) {
    const audio = document.getElementById('milestoneAudioPlayer');
    if (!audio || !audioUrl) return;

    try {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.src = audioUrl;
        audio.load();
        audio.currentTime = 0;

        isMilestoneAudioPlaying = true;

        audio.onended = () => {
            isMilestoneAudioPlaying = false;
        };

        audio.onerror = () => {
            isMilestoneAudioPlaying = false;
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch((err) => {
                isMilestoneAudioPlaying = false;
                if (err.name !== 'AbortError') {
                    console.warn("Không thể phát âm thanh:", err);
                }
            });
        }
    } catch (err) {
        isMilestoneAudioPlaying = false;
        console.error("Lỗi phát audio:", err);
    }
}

function showMilestoneModal(streakNum) {
    currentModalStreak = streakNum;
    mascotTapCount = 0;
    mascotTapStep = 0;

    const modal = document.getElementById('milestoneModal');
    const titleEl = document.getElementById('milestoneTitle');
    const descEl = document.getElementById('milestoneDesc');
    const subDescEl = document.getElementById('milestoneSubDesc');
    const hintEl = document.getElementById('milestoneHint');

    const isSpecialMilestone = (streakNum > 0 && streakNum % 5 === 0);

    if (isSpecialMilestone) {
        if (titleEl) titleEl.innerText = "Tuyệt vời quá!";
        if (descEl) {
            descEl.innerHTML = `COER đã duy trì được chuỗi <br><span id="milestoneNumber" class="milestone-num">${streakNum}</span>`;
        }
        if (subDescEl) {
            subDescEl.innerHTML = `ngày liên tiếp<br>cùng TRẠM BRB CxC! 🍀`;
        }
    } else {
        if (titleEl) titleEl.innerText = "Chúc mừng COER! 🌟";
        if (descEl) {
            descEl.innerHTML = `Cảm ơn bạn đã nỗ lực suốt <br><span id="milestoneNumber" class="milestone-num">${streakNum}</span>`;
        }
        if (subDescEl) {
            subDescEl.innerHTML = `ngày qua cùng TRẠM BRB CxC! 💚`;
        }
    }

    if (hintEl) {
        hintEl.innerText = "Nhấp vào poyoiyoi 5 lần để nghe lại những sound của cột mốc qua";
    }

    const latestMilestoneIndex = Math.floor(streakNum / 5) - 1;
    if (latestMilestoneIndex >= 0 && streakAudioFiles.length > 0) {
        const audioIndex = latestMilestoneIndex % streakAudioFiles.length;
        playSingleMilestoneAudio(streakAudioFiles[audioIndex]);
    }

    modal.classList.add('show');
}

function handleMilestoneMascotTap() {
    const mascotEl = document.getElementById('milestoneMascotBtn');
    if (mascotEl) {
        mascotEl.classList.remove('mascot-pop');
        void mascotEl.offsetWidth;
        mascotEl.classList.add('mascot-pop');
    }

    if (isMilestoneAudioPlaying) return;

    const passedCount = Math.floor(currentModalStreak / 5);
    if (passedCount <= 0) return;

    mascotTapCount++;
    if (mascotTapCount < 5) return;

    mascotTapCount = 0;

    const audioIndex = (mascotTapStep % passedCount) % streakAudioFiles.length;
    playSingleMilestoneAudio(streakAudioFiles[audioIndex]);

    mascotTapStep++;
}

function closeMilestoneModal() {
    document.getElementById('milestoneModal').classList.remove('show');
    mascotTapCount = 0;
    mascotTapStep = 0;
    isMilestoneAudioPlaying = false;
    try {
        const audio = document.getElementById('milestoneAudioPlayer');
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
        audio.currentTime = 0;
    } catch (err) {}
}

// ==========================================
// 5. POYOIYOI MASCOT (AUDIO & QUOTES)
// ==========================================
let shuffledAudios = [];

function handlePoyoiyoiClick() {
    poyoiyoiBtn.classList.remove('jiggle');
    void poyoiyoiBtn.offsetWidth;
    poyoiyoiBtn.classList.add('jiggle');

    const randomQuote = poyoiyoiQuotes[Math.floor(Math.random() * poyoiyoiQuotes.length)];
    speechTextEl.innerText = randomQuote;

    spawnAudioNotes();
    playPoyoiyoiSound();
}

function shuffleArray(array) {
    let currentIndex = array.length, randomIndex;
    while (currentIndex !== 0) {
        randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;
        [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
    }
    return array;
}

let poyoiyoiPrefetchEl = null;

function prefetchNextPoyoiyoiAudio() {
    try {
        if (!poyoiyoiAudios || poyoiyoiAudios.length === 0) return;
        if (shuffledAudios.length === 0) shuffledAudios = shuffleArray([...poyoiyoiAudios]);
        const next = shuffledAudios[shuffledAudios.length - 1];
        if (!poyoiyoiPrefetchEl) {
            poyoiyoiPrefetchEl = new Audio();
            poyoiyoiPrefetchEl.preload = 'auto';
        }
        poyoiyoiPrefetchEl.src = next;
    } catch (e) {}
}

let poyoiyoiPlayToken = 0;

function playPoyoiyoiSound(retry = 0) {
    if (!poyoiyoiAudios || poyoiyoiAudios.length === 0) return;

    if (shuffledAudios.length === 0) {
        shuffledAudios = shuffleArray([...poyoiyoiAudios]);
    }

    const audioUrl = shuffledAudios.pop();
    const player = document.getElementById('poyoiyoiAudioPlayer');
    const myToken = ++poyoiyoiPlayToken;

    const skipToNext = (reason) => {
        if (myToken !== poyoiyoiPlayToken) return;
        console.warn(`[Audio] Fetch failed for "${audioUrl}" (${reason}) - Advancing to next track`);
        if (retry < 5) playPoyoiyoiSound(retry + 1);
    };

    try {
        if (!player) {
            const a = new Audio(audioUrl);
            a.volume = 1.0;
            a.onerror = () => skipToNext('load error');
            a.play().catch(err => {
                if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') skipToNext(err.name);
            });
            return;
        }

        player.onerror = () => skipToNext('load error');
        player.pause();
        player.src = audioUrl;
        player.load();
        player.volume = 1.0;

        const playPromise = player.play();
        prefetchNextPoyoiyoiAudio();

        if (playPromise !== undefined) {
            playPromise.catch(err => {
                if (err.name === 'AbortError' || err.name === 'NotAllowedError') return;
                skipToNext(err.name);
            });
        }
    } catch (e) {
        console.warn('Playback exception:', e);
        skipToNext('exception');
    }
}

function spawnAudioNotes() {
    const notes = ['🎶', '🎵', '✨', '🍀', '💚'];
    const rect = poyoiyoiBtn.getBoundingClientRect();

    for (let i = 0; i < 3; i++) {
        const floater = document.createElement('div');
        floater.className = 'audio-note-floater';
        floater.innerText = notes[Math.floor(Math.random() * notes.length)];
        floater.style.left = `${rect.left + 35 + (i * 18)}px`;
        floater.style.top = `${rect.top + 10}px`;
        document.body.appendChild(floater);

        setTimeout(() => {
            if (floater.parentNode) floater.parentNode.removeChild(floater);
        }, 900);
    }
}

// ==========================================
// 🚀 INITIALIZE ON LOAD
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
    initDailyCounter(false);
    checkInAppBrowserWarning();

    // Kiểm tra thêm lớp dự phòng IndexedDB nếu localStorage & Cookie bị xóa sạch
    const currentTotal = getSafeInt(TOTAL_COUNT_KEY);
    const currentStreak = getSafeInt(STREAK_KEY);
    const currentFrozen = getSafeInt(FROZEN_STREAK_KEY);
    const idbBackup = await readStatsIDB();
    if (idbBackup && (idbBackup.total > currentTotal || idbBackup.streak > currentStreak || idbBackup.frozenStreak > currentFrozen)) {
        applyStatsPayload(idbBackup);
        initDailyCounter(true);
    }

    fitTitleLines();
    window.addEventListener('load', fitTitleLines);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitleLines);

    let fitRaf = null;
    window.addEventListener('resize', () => {
        if (fitRaf) return;
        fitRaf = requestAnimationFrame(() => { fitRaf = null; fitTitleLines(); });
    });

    if ('requestIdleCallback' in window) {
        requestIdleCallback(prefetchNextPoyoiyoiAudio, { timeout: 4000 });
    } else {
        setTimeout(prefetchNextPoyoiyoiAudio, 3000);
    }

    const scallopCard = document.getElementById('scallopCard');
    if (scallopCard) {
        const resizeObserver = new ResizeObserver(() => {
            scheduleScallopUpdate();
        });
        resizeObserver.observe(scallopCard);
    }
});

function fitTitleLines() {
    const banner = document.querySelector('.title-banner');
    if (!banner) return;

    const arcTexts = document.querySelectorAll('.title-arc-text');
    const arcPath = document.getElementById('titleArcPath');
    const arcTextPath = arcTexts.length ? arcTexts[0].querySelector('textPath') : null;
    if (arcPath && arcTextPath && arcTextPath.getComputedTextLength) {
        arcTexts.forEach(t => { t.style.fontSize = '30px'; });
        const len = arcTextPath.getComputedTextLength();
        if (len > 0) {
            const target = arcPath.getTotalLength() - 3;
            const size = Math.min(60, 30 * target / len).toFixed(2) + 'px';
            arcTexts.forEach(t => { t.style.fontSize = size; });
        }
    }

    const avail = banner.clientWidth - 16;
    banner.querySelectorAll('.title-small').forEach(el => {
        el.style.fontSize = '';
        const w = el.offsetWidth;
        if (w > avail && avail > 0) {
            const size = parseFloat(getComputedStyle(el).fontSize);
            el.style.fontSize = Math.floor(size * avail / w) + 'px';
        }
    });
}

// ==========================================
// 🍀 MỞ BẢNG KỶ NIỆM KHI TAP 5 LẦN VÀO TIÊU ĐỀ
// ==========================================
let titleClickCount = 0;
let titleClickTimer = null;

const titleBannerEl = document.querySelector('.title-banner');
if (titleBannerEl) {
    titleBannerEl.addEventListener('click', () => {
        titleClickCount++;

        if (titleClickTimer) clearTimeout(titleClickTimer);
        titleClickTimer = setTimeout(() => {
            titleClickCount = 0;
        }, 1500);

        if (titleClickCount === 5) {
            titleClickCount = 0;

            const currentStreak = getSafeInt(STREAK_KEY);

            if (currentStreak < 5) {
                showToast("🍀 Bạn cần đạt mốc tối thiểu 5 ngày để mở khóa sound kỷ niệm nhé!");
                return;
            }

            showMilestoneModal(currentStreak);
        }
    });
}