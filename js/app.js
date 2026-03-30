/**
 * app.js – Dashboard TopanBos88 v7
 * 3 Tab: Laporan Deposit | Validasi Manual | Laporan Lotto
 */

/* ─────────────── Loading Screen ─────────────── */
(function initLoading() {
  const bar = document.getElementById('loadingBar');
  const screen = document.getElementById('loadingScreen');
  if (!screen) return;
  let w = 0;
  const iv = setInterval(() => {
    w += Math.random() * 18 + 8;
    if (w >= 95) { w = 95; clearInterval(iv); }
    bar.style.width = w + '%';
  }, 120);
  window.addEventListener('load', () => {
    clearInterval(iv);
    bar.style.width = '100%';
    setTimeout(() => {
      screen.classList.add('loading-done');
      setTimeout(() => screen.remove(), 600);
    }, 400);
  });
})();

/* ─────────────── Theme Toggle ─────────────── */
const THEMES = ['dark','light','navy'];
const THEME_ICONS = { dark:'🌙', light:'☀️', navy:'🌊' };
let currentThemeIdx = 0;

(function initTheme() {
  const saved = localStorage.getItem('tb88-theme') || 'dark';
  currentThemeIdx = THEMES.indexOf(saved);
  if (currentThemeIdx < 0) currentThemeIdx = 0;
  applyTheme();
})();

function applyTheme() {
  const t = THEMES[currentThemeIdx];
  document.documentElement.setAttribute('data-theme', t);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = THEME_ICONS[t];
  localStorage.setItem('tb88-theme', t);
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('themeToggle');
  if (btn) {
    btn.addEventListener('click', () => {
      currentThemeIdx = (currentThemeIdx + 1) % THEMES.length;
      applyTheme();
    });
  }
});

/* ─────────────── Konstanta ─────────────── */
const BULAN = ['','Januari','Februari','Maret','April','Mei','Juni',
               'Juli','Agustus','September','Oktober','November','Desember'];

/* ─────────────── State ─────────────── */
let validasiMap = {};
let xlsMap      = {};
let autoRefresh = false;
let refreshTimer= null;

/* ─────────────── Helper ─────────────── */
function pad(n) { return String(n).padStart(2,'0'); }

function fmtRp(num) {
  if (!num || num === 0) return '0';
  return Math.round(num).toLocaleString('en-US');
}

function fmtNum(num) {
  if (!num && num !== 0) return '0';
  return Math.round(num).toLocaleString('en-US');
}

function formatReadableDate(ymd) {
  if (!ymd) return '-';
  const [y,m,d] = ymd.split('-');
  return `${parseInt(d)} ${BULAN[parseInt(m)]} ${y}`;
}

function toNum(v) {
  if (!v && v !== 0) return 0;
  const s = String(v).trim();
  // If it looks like a decimal number (e.g. 82613928.00 or 82,613,928.00), parse correctly
  // Detect: ends with .xx (decimal pattern) → treat comma as thousand separator
  if (/^[\d,]+\.\d+$/.test(s)) {
    // e.g. "82,613,928.00" → remove commas, parse as float, floor to int
    return Math.floor(parseFloat(s.replace(/,/g,'')));
  }
  // European format: dots as thousand sep, comma as decimal → remove dots, replace comma with dot
  if (/^[\d.]+,\d+$/.test(s)) {
    return Math.floor(parseFloat(s.replace(/\./g,'').replace(',','.')));
  }
  // Plain integer possibly with commas as thousand sep
  return parseFloat(s.replace(/[^0-9]/g,'')) || 0;
}

function cleanNum(s) {
  if (!s) return 0;
  const str = String(s).trim();
  // Handle decimal with .00 style → treat as integer (remove .00)
  if (/^[\d,]+\.\d+$/.test(str)) {
    return Math.floor(parseFloat(str.replace(/,/g,'')));
  }
  // European decimal with comma
  if (/^[\d.]+,\d+$/.test(str)) {
    return Math.floor(parseFloat(str.replace(/\./g,'').replace(',','.')));
  }
  return parseFloat(str.replace(/[^0-9]/g,'')) || 0;
}

function getToday() {
  const t = new Date();
  return `${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}`;
}

function getRandomDate() {
  // Random date within last 30 days
  const now = new Date();
  const daysBack = Math.floor(Math.random() * 30);
  now.setDate(now.getDate() - daysBack);
  return `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
}

/* ─────────────── Jam Real-Time ─────────────── */
function updateClock() {
  const n  = new Date();
  document.getElementById('liveClock').textContent =
    `${pad(n.getHours())}:${pad(n.getMinutes())}:${pad(n.getSeconds())} WIB`;
}
updateClock();
setInterval(updateClock, 1000);

/* ─────────────── Set tanggal default ─────────────── */
(function initDates() {
  const today = getToday();
  document.getElementById('reportDate').value = today;
  document.getElementById('v_date').value     = today;
  document.getElementById('syd_date').value   = today;
  document.getElementById('hk_date').value    = today;
})();

/* ─────────────── Toast ─────────────── */
let toastTimer;
function showToast(msg, type='success') {
  clearTimeout(toastTimer);
  const icons = { success:'✅', error:'❌', warn:'⚠️', info:'ℹ️' };
  document.getElementById('toastIcon').textContent = icons[type] || '✅';
  document.getElementById('toastMsg').textContent  = msg;
  const el = document.getElementById('toast');
  el.className = `toast ${type}`;
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3500);
}

/* ─────────────── Status badge ─────────────── */
function setStatus(el, msg, isErr=false, hide=false) {
  if (hide) { el.classList.add('hidden'); return; }
  el.textContent = msg;
  el.classList.remove('hidden');
  el.classList.toggle('err', isErr);
}

/* ─────────────── Copy helper ─────────────── */
function copyText(text, successMsg) {
  if (!text.trim()) { showToast('Tidak ada teks untuk disalin.', 'warn'); return; }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text)
      .then(() => showToast(successMsg || 'Berhasil disalin!', 'success'))
      .catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}
function fallbackCopy(text, msg) {
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
  document.body.appendChild(ta); ta.select();
  document.execCommand('copy'); document.body.removeChild(ta);
  showToast(msg || 'Berhasil disalin!', 'success');
}

/* ═══════════════════════════════════════════
   MAIN TABS
   ═══════════════════════════════════════════ */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  });
});

/* ═══════════════════════════════════════════
   TAB 1 – LAPORAN DEPOSIT
   ═══════════════════════════════════════════ */

/* --- Step 1: Parse W/L --- */
document.getElementById('parseWLBtn').addEventListener('click', () => {
  const raw = document.getElementById('wlInput').value.trim();
  if (!raw) { showToast('Data W/L kosong!', 'warn'); return; }
  const result = parseWLText(raw);
  if (result.total === 0) {
    showToast('Tidak ada data valid. Pastikan format W/L benar.', 'error');
    setStatus(document.getElementById('wlStatus'), '❌ Gagal parse', true);
    return;
  }
  validasiMap = result.map;
  setStatus(document.getElementById('wlStatus'), `✅ ${result.total} baris parsed`);
  showToast(`Berhasil: ${result.total} data W/L, ${Object.keys(validasiMap).length} upline.`, 'success');
  refreshUplineFilter();
});

document.getElementById('clearWLBtn').addEventListener('click', () => {
  document.getElementById('wlInput').value = '';
  validasiMap = {};
  setStatus(document.getElementById('wlStatus'), '', false, true);
  showToast('Data W/L dihapus.', 'warn');
});

function parseWLText(raw) {
  const lines = raw.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  const map = {}; let total = 0;
  for (const line of lines) {
    if (line.startsWith('W/L')) {
      const parts = line.split('\t');
      if (parts.length >= 4) {
        let upline = (parts[3] || '').trim();
        if (!upline || upline === '-') upline = '-';
        map[upline] = (map[upline] || 0) + 1;
        total++;
      }
    }
  }
  return { map, total };
}

/* --- Step 2: Upload Excel --- */
const dropZone  = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileNameEl= document.getElementById('fileName');
const xlsStatus = document.getElementById('xlsStatus');
const clearExcelBtn = document.getElementById('clearExcelBtn');

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
dropZone.addEventListener('click', () => fileInput.click());

// FIX: Reset input value before each click so same file can be re-uploaded
fileInput.addEventListener('click', function() { this.value = ''; });
fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) handleFile(fileInput.files[0]);
});

clearExcelBtn.addEventListener('click', () => {
  xlsMap = {};
  fileInput.value = '';
  fileNameEl.textContent = 'Belum ada file dipilih';
  fileNameEl.classList.remove('ok');
  clearExcelBtn.classList.add('hidden');
  setStatus(xlsStatus, '', false, true);
  showToast('File Excel dihapus.', 'warn');
  refreshUplineFilter();
});

function handleFile(file) {
  fileNameEl.textContent = `📂 ${file.name}`;
  fileNameEl.classList.add('ok');

  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb   = XLSX.read(data, { type:'array', cellDates:true });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(ws, { defval:'' });
      if (!json.length) { showToast('File kosong atau tidak terbaca.','error'); return; }
      xlsMap = buildXlsMap(json);
      const cnt = Object.keys(xlsMap).length;
      setStatus(xlsStatus, `✅ ${json.length} baris, ${cnt} upline`);
      showToast(`Excel berhasil dibaca: ${json.length} member, ${cnt} upline.`, 'success');
      clearExcelBtn.classList.remove('hidden');
      refreshUplineFilter();
    } catch(err) {
      showToast('Gagal baca Excel: ' + err.message, 'error');
      setStatus(xlsStatus, '❌ Error baca file', true);
    }
  };
  reader.readAsArrayBuffer(file);
}

function buildXlsMap(rows) {
  const map = {};
  for (const r of rows) {
    let upline = String(r['User name（upline）'] || r['upline'] || '').trim();
    if (!upline || upline === '-') upline = '-';
    const depo = toNum(r['Total Deposit'] || 0);
    const cnt  = toNum(r['Total Deposit Count'] || 0);
    const wd   = toNum(r['Total Withdraw'] || 0);
    if (!map[upline]) map[upline] = { aktif:0, depo:0, wd:0 };
    map[upline].depo += depo;
    map[upline].wd   += wd;
    if (cnt > 0) map[upline].aktif++;
  }
  return map;
}

function refreshUplineFilter() {
  const all = new Set([...Object.keys(validasiMap), ...Object.keys(xlsMap)]);
  all.delete('-');
  const sorted = [...all].sort();
  const sel = document.getElementById('uplineFilter');
  const prev = sel.value;
  sel.innerHTML = '<option value="all">Semua Upline</option>' +
    sorted.map(u => `<option value="${u}">${u}</option>`).join('');
  if ([...sorted, 'all'].includes(prev)) sel.value = prev;
}

/* --- Step 3: Generate --- */
document.getElementById('generateBtn').addEventListener('click', generateReport);

function generateReport() {
  const valHasData = Object.keys(validasiMap).length > 0;
  const xlsHasData = Object.keys(xlsMap).length > 0;
  if (!valHasData && !xlsHasData) {
    showToast('Belum ada data! Paste W/L dan/atau upload Excel dulu.', 'warn'); return;
  }

  const allUplines = new Set([...Object.keys(validasiMap), ...Object.keys(xlsMap)]);
  // Selalu sertakan '-' agar "non reff" SELALU muncul di laporan
  allUplines.add('-');

  const selUpline = document.getElementById('uplineFilter').value;
  if (selUpline !== 'all') {
    [...allUplines].forEach(u => { if (u !== '-' && u !== selUpline) allUplines.delete(u); });
  }

  const keys = [...allUplines].sort((a,b) => {
    if (a === '-') return -1; if (b === '-') return 1; return a.localeCompare(b);
  });

  const platform  = document.getElementById('platformName').value.trim() || 'TopanBos88';
  const dateLabel = formatReadableDate(document.getElementById('reportDate').value);
  const jamLabel  = getJamLabelDeposit();
  const lines = []; const tblRows = [];

  let gVal=0, gAktif=0, gDepo=0, gWD=0;

  for (const key of keys) {
    const isNonReff  = key === '-';
    const uplineName = isNonReff ? 'non reff' : key;
    const validasi   = validasiMap[key] || 0;
    const xlsData    = xlsMap[key] || { aktif:0, depo:0, wd:0 };
    gVal += validasi; gAktif += xlsData.aktif; gDepo += xlsData.depo; gWD += xlsData.wd;

    lines.push(`Refferal : ${uplineName}`);
    lines.push(`Total Validasi : ${validasi}`);
    lines.push(`Member Aktif : ${xlsData.aktif}`);
    lines.push(`Total Depo : ${xlsData.depo > 0 ? 'Rp. '+fmtRp(xlsData.depo)+',-' : 'Rp. 0,-'}`);
    lines.push(`Total WD : ${xlsData.wd > 0 ? 'Rp. '+fmtRp(xlsData.wd)+',-' : 'Rp. 0,-'}`);
    lines.push('');
    tblRows.push({ uplineName, isNonReff, validasi, aktif: xlsData.aktif, depo: xlsData.depo, wd: xlsData.wd });
  }
  // Hapus baris kosong terakhir
  if (lines.length && lines[lines.length - 1] === '') lines.pop();

  document.getElementById('reportOutput').textContent = lines.join('\n');
  renderTable(tblRows, { gVal, gAktif, gDepo, gWD });
  document.getElementById('summaryCard').classList.remove('hidden');
  document.getElementById('reportCard').classList.remove('hidden');
  document.getElementById('reportCard').scrollIntoView({ behavior:'smooth', block:'start' });
  showToast('Laporan berhasil di-generate! 🎉', 'success');
}

function getJamLabelDeposit() {
  const sel = document.getElementById('hourFilter').value;
  if (sel === 'realtime') return `${pad(new Date().getHours())}:00 Wib`;
  return `${sel}:00 Wib`;
}

function renderTable(rows, grand) {
  const body = rows.map((r,i) => `
    <tr>
      <td class="td-num">${i+1}</td>
      <td class="td-upline ${r.isNonReff?'td-nonreff':''}">${r.uplineName}</td>
      <td class="td-num">${r.validasi}</td>
      <td class="td-num">${r.aktif > 0 ? r.aktif : '<span class="td-zero">0</span>'}</td>
      <td class="td-depo td-num">${r.depo > 0 ? 'Rp '+fmtRp(r.depo) : '<span class="td-zero">Rp 0</span>'}</td>
      <td class="td-wd td-num">${r.wd > 0 ? 'Rp '+fmtRp(r.wd) : '<span class="td-zero">Rp 0</span>'}</td>
    </tr>`).join('');

  document.getElementById('summaryTable').innerHTML = `
    <table>
      <thead><tr><th>#</th><th>Upline / Referral</th><th>Total Validasi</th><th>Member Aktif</th><th>Total Deposit</th><th>Total WD</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td colspan="2">TOTAL</td><td>${grand.gVal}</td><td>${grand.gAktif}</td><td class="td-depo">Rp ${fmtRp(grand.gDepo)}</td><td class="td-wd">Rp ${fmtRp(grand.gWD)}</td></tr></tfoot>
    </table>`;
}

/* Auto Refresh */
document.getElementById('autoRefreshBtn').addEventListener('click', () => {
  autoRefresh = !autoRefresh;
  const btn = document.getElementById('autoRefreshBtn');
  btn.textContent = `⏱ Auto Refresh: ${autoRefresh ? 'ON' : 'OFF'}`;
  btn.classList.toggle('active', autoRefresh);
  if (autoRefresh) {
    refreshTimer = setInterval(() => {
      if (Object.keys(validasiMap).length || Object.keys(xlsMap).length) generateReport();
    }, 60_000);
    showToast('Auto Refresh aktif (60 detik).', 'info');
  } else {
    clearInterval(refreshTimer);
    showToast('Auto Refresh dimatikan.', 'warn');
  }
});

/* Copy */
document.getElementById('copyBtn').addEventListener('click', () => {
  copyText(document.getElementById('reportOutput').textContent, 'Laporan berhasil disalin! 📋');
});

/* Regenerate on filter change */
['hourFilter','uplineFilter','platformName','reportDate'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    if (Object.keys(validasiMap).length || Object.keys(xlsMap).length) generateReport();
  });
});


/* ═══════════════════════════════════════════
   TAB 2 – VALIDASI MANUAL
   ═══════════════════════════════════════════ */
document.getElementById('v_generateBtn').addEventListener('click', () => {
  const platform   = document.getElementById('v_platform').value.trim() || 'TopanBos88';
  const dateVal    = document.getElementById('v_date').value;
  const hourSel    = document.getElementById('v_hour').value;
  const validasi   = document.getElementById('v_validasi').value;
  const aktif      = document.getElementById('v_aktif').value;
  const memberDepo = document.getElementById('v_member_depo').value;
  const nominalDepo= cleanNum(document.getElementById('v_nominal_depo').value);
  const memberWd   = document.getElementById('v_member_wd').value;
  const nominalWd  = cleanNum(document.getElementById('v_nominal_wd').value);

  if (!dateVal) { showToast('Pilih tanggal dulu!', 'warn'); return; }

  const jamLabel = hourSel === 'realtime'
    ? `${pad(new Date().getHours())}:00 Wib`
    : `${hourSel}:00 Wib`;

  const lines = [
    `Info : ${platform}`,
    formatReadableDate(dateVal),
    `Pukul : ${jamLabel}`,
    ``,
    `Total Validasi : ${validasi || 0}`,
    ``,
    `Total Member Aktif / Deposit : ${aktif || 0}`,
    `Total Member Yang Deposit : ${memberDepo || 0}`,
    ``,
    `Total Nominal Deposit : Rp. ${fmtRp(nominalDepo)},-`,
    `Total Member Yang Withdraw : ${memberWd || 0}`,
    `Total Nominal Withdraw : Rp. ${fmtRp(nominalWd)},-`
  ];

  document.getElementById('v_reportOutput').textContent = lines.join('\n');
  document.getElementById('v_resultCard').classList.remove('hidden');
  document.getElementById('v_resultCard').scrollIntoView({ behavior:'smooth', block:'start' });
  showToast('Laporan validasi berhasil dibuat! 🎉', 'success');
});

document.getElementById('v_resetBtn').addEventListener('click', () => {
  ['v_validasi','v_aktif','v_member_depo','v_nominal_depo','v_member_wd','v_nominal_wd'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('v_platform').value = 'TopanBos88';
  document.getElementById('v_date').value = getToday();
  document.getElementById('v_hour').value = 'realtime';
  document.getElementById('v_resultCard').classList.add('hidden');
  showToast('Form di-reset.', 'warn');
});

document.getElementById('v_copyBtn').addEventListener('click', () => {
  copyText(document.getElementById('v_reportOutput').textContent, 'Laporan validasi berhasil disalin! 📋');
});


/* ═══════════════════════════════════════════
   TAB 3 – LOTTO TABS
   ═══════════════════════════════════════════ */
document.querySelectorAll('.lotto-tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lotto-tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.lotto-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('lotto-' + btn.dataset.lotto).classList.add('active');
  });
});

/* ── SYDNEY ── */
document.getElementById('syd_randomDate').addEventListener('click', () => {
  document.getElementById('syd_date').value = getRandomDate();
  showToast('Tanggal Sydney di-random!', 'info');
});

document.getElementById('syd_generateBtn').addEventListener('click', () => {
  generateLotto('syd', 'Sydney Lotto');
});
document.getElementById('syd_resetBtn').addEventListener('click', () => resetLotto('syd'));
document.getElementById('syd_copyBtn').addEventListener('click', () => {
  copyText(document.getElementById('syd_reportOutput').textContent, 'Laporan Sydney berhasil disalin! 📋');
});

/* ── HONGKONG ── */
document.getElementById('hk_randomDate').addEventListener('click', () => {
  document.getElementById('hk_date').value = getRandomDate();
  showToast('Tanggal Hongkong di-random!', 'info');
});

document.getElementById('hk_generateBtn').addEventListener('click', () => {
  generateLotto('hk', 'Hongkong Lotto');
});
document.getElementById('hk_resetBtn').addEventListener('click', () => resetLotto('hk'));
document.getElementById('hk_copyBtn').addEventListener('click', () => {
  copyText(document.getElementById('hk_reportOutput').textContent, 'Laporan Hongkong berhasil disalin! 📋');
});

function generateLotto(prefix, pasaranName) {
  const platform = document.getElementById(`${prefix}_platform`).value.trim() || 'TopanBos88';
  const dateVal  = document.getElementById(`${prefix}_date`).value;
  const status   = document.getElementById(`${prefix}_status`).value;
  const to       = cleanNum(document.getElementById(`${prefix}_to`).value);
  const winlose  = cleanNum(document.getElementById(`${prefix}_winlose`).value);

  if (!dateVal) { showToast('Pilih tanggal dulu!', 'warn'); return; }
  if (!to)      { showToast('Total TO tidak boleh kosong!', 'warn'); return; }
  if (!winlose) { showToast('Total Win/Lose tidak boleh kosong!', 'warn'); return; }

  const lines = [
    `Info : ${platform}`,
    `Perihal : Pendapatan ${pasaranName}`,
    `Tanggal : ${formatReadableDate(dateVal)}`,
    ``,
    `Total TO : ${fmtNum(to)},`,
    `Total Win/Lose : ${fmtNum(winlose)},- ( ${status} )`
  ];

  document.getElementById(`${prefix}_reportOutput`).textContent = lines.join('\n');
  document.getElementById(`${prefix}_resultCard`).classList.remove('hidden');
  document.getElementById(`${prefix}_resultCard`).scrollIntoView({ behavior:'smooth', block:'start' });
  showToast(`Laporan ${pasaranName} berhasil dibuat! 🎉`, 'success');
}

function resetLotto(prefix) {
  document.getElementById(`${prefix}_platform`).value = 'TopanBos88';
  document.getElementById(`${prefix}_date`).value     = getToday();
  document.getElementById(`${prefix}_status`).value   = 'WIN';
  document.getElementById(`${prefix}_to`).value       = '';
  document.getElementById(`${prefix}_winlose`).value  = '';
  document.getElementById(`${prefix}_resultCard`).classList.add('hidden');
  showToast('Form di-reset.', 'warn');
}
