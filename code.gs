/**
 * ============================================================================
 * BACKEND GOOGLE APPS SCRIPT (Code.gs) - SISTEM E-SURAT & KEUANGAN UNIGHA
 * Universitas Jabal Ghafur (Gle Gapui, Sigli)
 * ============================================================================
 */

const SPREADSHEET_ID = '1_WKHftd4eThrmf5M808-MFTUJUBNG00dw1XsawybLTY';
// Semua lampiran surat disimpan langsung di folder ini (Drive Saya > e-Surat Unigha > Dokumen)
const ROOT_FOLDER_ID = '1vESaNjMUlJt2LvUfWpagEYJJY_chg1uQ';
const HTML_TEMPLATE_NAME = 'Index';

// Batas & jenis berkas yang boleh disimpan ke folder Drive
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;       // 8 MB per berkas
const MAX_INLINE_VIEW_BYTES = 8 * 1024 * 1024;  // batas kirim balik berkas ke browser (fallback tampil)
const UPLOAD_MIME_BY_EXT = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif'
};
const UPLOAD_EXT_BY_MIME = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};
const TIMEZONE = 'Asia/Jakarta';

const SHEET_NAMES = {
  USERS: 'Users',
  SURAT_MASUK: 'Surat Masuk',
  SURAT_KELUAR: 'Surat Keluar',
  MOU: 'MoU',
  SPPD: 'SPPD',
  SPT: 'SPT',
  SPK: 'SPK',
  S_KEP: 'S-Kep',
  STATISTIK: 'Statistik',
  DISPOSISI: 'Disposisi',
  NOTIF: 'Notifikasi',
  DANA_MASUK: 'Dana Masuk',
  DANA_KELUAR: 'Dana Keluar',
  REKAP_DANA: 'Rekap Dana',
  KUITANSI: 'Kuitansi',
  KARYAWAN: 'Karyawan',
  TAHUN_AKTIF: 'Tahun Aktif'
};

const SURAT_HEADERS = [
  'No_Agenda', 'Jenis', 'Kode_Surat', 'Nomor_Surat',
  'Tanggal', 'Tanggal_Diterima', 'Unit', 'Pengirim', 'Kontak_Pengirim',
  'Tujuan_Unit', 'Perihal', 'Isi_Ringkas', 'Sifat_Surat',
  'Link_Lampiran', 'Disposisi_Ke', 'Status', 'Input_Oleh', 'Timestamp', 'Nama_Lampiran',
  'Akun_Pengguna',   // kolom Q: Surat Masuk = akun pengirim; Surat Keluar = akun tujuan (Username di sheet Users), dipisah ';'
  'Tembusan', 'Catatan_Kirim', 'NIDN', 'Lampiran_Template'
];

// Kolom ini boleh dihapus dari sheet; tidak akan dibuat ulang
const SURAT_OPTIONAL = ['Kode_Surat', 'Kontak_Pengirim'];

const DISPOSISI_HEADERS = [
  'No_Agenda', 'Tanggal_Terima', 'Sifat', 'No_Surat', 'Tanggal_Surat',
  'Asal Surat', 'Perihal', 'Ditujukan', 'Instruksi', 'Catatan'
];

// Urutan kolom = urutan di spreadsheet (kolom A, B, C, ...)
// Setiap penandatangan punya kolom Nama dan kolom Jabatan.
const DANA_MASUK_HEADERS = [
  'No', 'Tanggal', 'No. Bukti', 'Sumber Dana',
  'Yang Menyerahkan', 'Jabatan Yang Menyerahkan',
  'Yang Menerima', 'Jabatan Yang Menerima',
  'Mengetahui', 'Jabatan Mengetahui',
  'Jumlah Dana', 'Saldo Dana'
];

const DANA_KELUAR_HEADERS = [
  'No', 'Tanggal', 'No. Bukti', 'Kebutuhan',
  'Yang Menyerahkan', 'Jabatan Yang Menyerahkan',
  'Yang Menerima', 'Jabatan Yang Menerima',
  'Mengetahui', 'Jabatan Mengetahui',
  'Jumlah Dana'
];

const REKAP_DANA_HEADERS = [
  'No', 'Uraian / Kategori', 'Total Dana Masuk', 'Total Dana Keluar',
  'Saldo Akhir', 'Terakhir Update'
];

const KUITANSI_HEADERS = [
  'No. Kuitansi', 'Jenis Transaksi', 'Tanggal', 'No_Bukti',
  'Yang Menyerahkan', 'Jabatan Yang Menyerahkan',
  'Yang Menerima', 'Jabatan Yang Menerima',
  'Mengetahui', 'Jabatan Mengetahui',
  'Uraian Kebutuhan', 'Jumlah Dana', 'Terbilang', 'Status Cetak', 'Timestamp'
];

// Awalan nomor otomatis (urut mulai 001): BKM-001, BKK-001, KWT-001
const AWALAN_BUKTI_MASUK = 'BKM';
const AWALAN_BUKTI_KELUAR = 'BKK';
const AWALAN_KUITANSI = 'KWT';

// Nama lama / salah ketik pada judul kolom -> nama baku (dipakai saat migrasi otomatis)
const KEUANGAN_ALIAS = {
  'no': 'No', 'tanggal': 'Tanggal',
  'nobukti': 'No. Bukti', 'sumberdana': 'Sumber Dana',
  'yangmenyerahkan': 'Yang Menyerahkan', 'yangmenyerah': 'Yang Menyerahkan', 'serahterimadari': 'Yang Menyerahkan',
  'yangmenerima': 'Yang Menerima', 'penerima': 'Yang Menerima',
  'mengetahui': 'Mengetahui', 'menegtahui': 'Mengetahui', 'mengetahuii': 'Mengetahui',
  'jumlahdana': 'Jumlah Dana', 'saldodana': 'Saldo Dana', 'kebutuhan': 'Kebutuhan',
  'nokuitansi': 'No. Kuitansi', 'jenistransaksi': 'Jenis Transaksi',
  'uraiankebutuhan': 'Uraian Kebutuhan', 'terbilang': 'Terbilang',
  'statuscetak': 'Status Cetak', 'timestamp': 'Timestamp'
};

const KARYAWAN_HEADERS = ['ID', 'Nama', 'Jabatan', 'Masa_Jabatan', 'TMT', 'Unit', 'Riwayat_Jabatan', 'Perpanjangan', 'Masa Kerja (Otomatis)'];

// Sheet "Tahun Aktif" (kolom A-E)
const TAHUN_HEADERS = ['Tahun', 'Keterangan', 'Periode', 'Status', 'Akses Input'];

const HEADERS = {
  KARYAWAN: KARYAWAN_HEADERS,
  TAHUN_AKTIF: TAHUN_HEADERS,
  USERS: ['Username', 'Password', 'Nama_Lengkap', 'Jabatan_Unit', 'Role', 'Status_Aktif', 'Foto', 'Email'],
  SURAT_MASUK: SURAT_HEADERS,
  SURAT_KELUAR: SURAT_HEADERS,
  MOU: SURAT_HEADERS,
  SPPD: SURAT_HEADERS,
  SPT: SURAT_HEADERS,
  SPK: SURAT_HEADERS,
  S_KEP: SURAT_HEADERS,
  STATISTIK: ['Kategori', 'Kode_Surat', 'Jumlah_Masuk', 'Jumlah_Keluar', 'Total', 'Terakhir_Update'],
  DISPOSISI: DISPOSISI_HEADERS,
  NOTIF: ['ID_Notif', 'Title', 'Desc', 'Time', 'Read', 'Timestamp'],
  DANA_MASUK: DANA_MASUK_HEADERS,
  DANA_KELUAR: DANA_KELUAR_HEADERS,
  REKAP_DANA: REKAP_DANA_HEADERS,
  KUITANSI: KUITANSI_HEADERS
};

/**
 * ============================================================================
 * WEB APP ENTRY POINTS & ROUTER
 * ============================================================================
 */

/** Pintu masuk untuk situs di luar Apps Script (Vercel). */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    // Hanya fungsi berikut yang boleh dipanggil dari luar
    const boleh = { api, authenticateUser, kirimSuratPublik, cekStatusPublik, getInfoPublik,
      getWebAppUrl, daftarPengirim, masukPengirim, suratSayaPengirim, ambilLampiranSaya,
      hadirPengirim, mintaKodeSandi, gantiSandi, ketSurat, ambilTemplateSurat, lihatSuratBebas, klaimTembusan, profilPengirim, infoPush, daftarPerangkat };
    if (!Object.prototype.hasOwnProperty.call(boleh, req.rpc)) throw new Error('Perintah tidak dikenali.');
    const hasil = boleh[req.rpc].apply(null, req.args || []);
    out = { ok: true, hasil: hasil === undefined ? null : hasil };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ===== Tembusan via WhatsApp: nomor akun & tautan surat tanpa login =====
function sheetKontak_() {
  const ss = getDatabaseSpreadsheet_();
  let sheet = ss.getSheetByName('Kontak Tembusan');
  if (!sheet) {
    sheet = ss.insertSheet('Kontak Tembusan');
    sheet.appendRow(['Nama', 'No_WA']);
  }
  return sheet;
}

function daftarKontakTembusan_() {
  // Kontak yang disimpan + akun yang sudah punya No. WA (satu nomor tampil sekali)
  const peta = {};
  akunBerWA_().forEach(u => { peta[u.wa] = { nama: u.nama, wa: u.wa }; });
  readSheetObjects_(sheetKontak_()).forEach(r => {
    const k = { nama: String(r.Nama || '').replace(/^'/, ''), wa: normalWA_(r.No_WA) };
    if (k.nama && k.wa) peta[k.wa] = k;
  });
  return Object.keys(peta).map(w => peta[w]).sort((x, y) => x.nama.localeCompare(y.nama));
}

// Nomor yang sama = kontak yang sama: namanya diperbarui, tidak digandakan
function simpanKontakTembusan_(nama, nomor) {
  const namaBaru = amankanTeks_(String(nama || '').replace(/[;|]/g, ' '), 100);
  const wa = String(nomor || '').replace(/\D/g, '').replace(/^0/, '62');
  if (!namaBaru) return { status: 'error', message: 'Nama wajib diisi.' };
  if (!/^62\d{8,13}$/.test(wa)) return { status: 'error', message: 'Nomor WhatsApp tidak valid. Contoh: 081234567890' };
  const sheet = sheetKontak_();
  const data = sheet.getDataRange().getValues();
  let baris = data.findIndex((r, i) => i > 0 && String(r[1]).replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628') === wa) + 1;
  if (!baris) baris = data.length + 1;
  sheet.getRange(baris, 1, 1, 2).setNumberFormat('@').setValues([[namaBaru, wa]]);
  SpreadsheetApp.flush();
  return { status: 'success', nama: namaBaru.replace(/^'/, ''), wa: wa };
}

function normalWA_(nomor) {
  return String(nomor || '').replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628');
}

function akunBerWA_() {
  return readSheetObjects_(getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS))
    .filter(u => String(u.Status_Aktif || 'Aktif').trim().toLowerCase() === 'aktif' && normalWA_(u.No_WA))
    .map(u => ({ username: String(u.Username || '').trim(), nama: String(u.Nama_Lengkap || u.Username || '').replace(/^'/, ''), wa: normalWA_(u.No_WA) }));
}

function waSaya_(username) {
  const akun = cariAkun_(username);
  return { status: 'success', wa: akun ? normalWA_(akun.No_WA) : '' };
}

function simpanWaSaya_(username, nomor) {
  const wa = normalWA_(nomor);
  if (String(nomor || '').trim() && !/^62\d{8,13}$/.test(wa)) return { status: 'error', message: 'Nomor WhatsApp tidak valid. Contoh: 081234567890' };
  const sheet = getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS);
  const baris = findUserRow_(sheet, username);
  if (!baris) return { status: 'error', message: 'Akun tidak ditemukan.' };
  let kolom = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('No_WA') + 1;
  if (!kolom) { kolom = sheet.getLastColumn() + 1; sheet.getRange(1, kolom).setValue('No_WA'); }
  sheet.getRange(baris, kolom).setNumberFormat('@').setValue(wa);
  SpreadsheetApp.flush();
  return { status: 'success', wa: wa };
}

// Penerima tembusan yang punya akun (No. WA sama) otomatis menerima surat di aplikasinya
function gabungAkunTembusan_(data, daftarWA) {
  const akun = String(data.akunPengguna || '').split(';').filter(Boolean);
  if (String(data.jenis || '').toLowerCase() === 'keluar' && data.tembusan) {
    const nomor = String(data.tembusan).split(';').map(t => normalWA_(t.split('|')[1])).filter(Boolean);
    (daftarWA || akunBerWA_()).forEach(u => { if (nomor.indexOf(u.wa) > -1 && akun.indexOf(u.username) < 0) akun.push(u.username); });
  }
  return akun.join(';');
}

/** Daftar tembusan milik akun yang sedang login (semua peran pegawai, termasuk Pimpinan). */
function suratTembusanSaya_(sesi) {
  const saya = cariAkun_(sesi.username);
  const wa = saya ? normalWA_(saya.No_WA) : '';
  const nama = sesi.username.toLowerCase();
  const ss = getDatabaseSpreadsheet_();
  const url = urlWebApp_();
  const hasil = [];
  getAllSuratSheetNames_().forEach(n => readSheetObjects_(ss.getSheetByName(n)).forEach(r => {
    const tembusan = String(r.Tembusan || '');
    if (String(r.Jenis || '').trim().toLowerCase() !== 'keluar' || !tembusan) return;
    const untukSaya = (wa && tembusan.split(';').some(t => normalWA_(t.split('|')[1]) === wa)) ||
      String(r.Akun_Pengguna || '').toLowerCase().split(';').indexOf(nama) > -1;
    if (!untukSaya) return;
    const query = '?surat=' + encodeURIComponent(String(r.No_Agenda).trim()) + '&k=' + kunciTautan_(r);
    hasil.push({ nomor: String(r.Nomor_Surat || ''), perihal: String(r.Perihal || '').replace(/^'/, ''), dari: String(r.Unit || '').replace(/^'/, ''), query: query, url: url + query });
  }));
  return { status: 'success', punyaWA: !!wa, surat: hasil.reverse() };
}

// ===== Pengiriman otomatis lewat gateway Fonnte (token disimpan di Script Properties: FONNTE_TOKEN) =====
const ALAMAT_APLIKASI = 'https://esurat-unigha.vercel.app';

/** Jalankan sekali dari editor Apps Script untuk memberi izin akses internet. */
function izinkanKirimWA() {
  UrlFetchApp.fetch('https://api.fonnte.com', { muteHttpExceptions: true });
}

/** Simpan token Fonnte (khusus Administrator). Token tidak pernah dikirim balik ke browser. */
function aturTokenWA_(token) {
  const t = String(token || '').replace(/\s/g, '');
  if (!t) return { status: 'error', message: 'Token masih kosong. Salin token perangkat dari fonnte.com.' };
  let j;
  try {
    const res = UrlFetchApp.fetch('https://api.fonnte.com/device', {
      method: 'post', headers: { Authorization: t }, muteHttpExceptions: true
    });
    j = JSON.parse(res.getContentText());
  } catch (err) {
    return { status: 'error', message: 'Server tidak dapat memeriksa token. Jalankan izinkanKirimWA di editor Apps Script. (' + ((err && err.message) || err) + ')' };
  }
  if (j.status !== true) {
    return { status: 'error', message: 'Token ditolak Fonnte (' + (j.reason || 'tidak dikenal') + '). Salin token perangkat dari menu Device, bukan kata sandi.' };
  }
  PropertiesService.getScriptProperties().setProperty('FONNTE_TOKEN', t);
  if (j.device_status !== 'connect') {
    return { status: 'error', message: 'Token benar dan sudah disimpan, tetapi WhatsApp belum terhubung. Pindai QR di fonnte.com, lalu kirim lagi.' };
  }
  return { status: 'success' };
}

function kirimTembusanOtomatis_(noAgenda) {
  const token = String(PropertiesService.getScriptProperties().getProperty('FONNTE_TOKEN') || '').trim();
  if (!token) return { status: 'belum' };
  const t = tautanTembusan_(noAgenda);
  if (t.status !== 'success') return t;
  const hasil = t.penerima.map(p => {
    if (!p.wa) return { nama: p.nama, ok: false, alasan: 'No. WA kosong' };
    const pesan = ['*' + ('TEMBUSAN SURAT ' + t.dari.toUpperCase()).trim() + '*', '_Universitas Jabal Ghafur_', '',
      'Yth. *' + p.nama + '*', 'Nomor : ' + t.nomor, 'Perihal : ' + t.perihal, '',
      p.akun ? '\ud83d\udc49 *Klik untuk melihat tembusan:*' : '\ud83d\udc49 *Klik untuk melihat dan mengunduh surat:*',
      ALAMAT_APLIKASI + '/' + t.query + (p.akun ? '&a=1' : '')].join('\n');
    try {
      const res = UrlFetchApp.fetch('https://api.fonnte.com/send', {
        method: 'post', headers: { Authorization: token }, muteHttpExceptions: true,
        payload: { target: normalWA_(p.wa), message: pesan }
      });
      const j = JSON.parse(res.getContentText());
      return { nama: p.nama, ok: j.status === true, alasan: String(j.reason || j.detail || '') };
    } catch (err) {
      return { nama: p.nama, ok: false, alasan: 'Layanan WA tidak dapat dihubungi' };
    }
  });
  return { status: 'success', hasil: hasil };
}

function cariSuratTembusan_(noAgenda) {
  const id = String(noAgenda || '').trim().toUpperCase();
  const ss = getDatabaseSpreadsheet_();
  const names = getAllSuratSheetNames_();
  for (let i = 0; i < names.length; i++) {
    const sheet = ss.getSheetByName(names[i]);
    const r = sheet && readSheetObjects_(sheet).find(x =>
      String(x.No_Agenda || '').trim().toUpperCase() === id &&
      String(x.Jenis || '').trim().toLowerCase() === 'keluar' && String(x.Tembusan || '').trim());
    if (r) return r;
  }
  return null;
}

// Tanda tangan tautan: tidak bisa ditebak, dan tautan lama gugur bila nomor agenda dipakai ulang
function kunciTautan_(r) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(
    'surat|' + String(r.No_Agenda).trim().toUpperCase() + '|' + waktuSuratRow_(r), rahasiaSesi_())).slice(0, 24);
}

function tautanTembusan_(noAgenda) {
  const r = cariSuratTembusan_(noAgenda);
  if (!r) return { status: 'error', message: 'Surat dengan tembusan tidak ditemukan.' };
  const nomorBerakun = akunBerWA_().map(u => u.wa);
  const penerima = String(r.Tembusan).split(';').filter(Boolean).map(t => {
    const [nama, wa] = t.split('|');
    return { nama: nama.replace(/^'/, '').trim(), wa: String(wa || '').replace(/\D/g, ''), akun: nomorBerakun.indexOf(normalWA_(wa)) > -1 };
  });
  const query = '?surat=' + encodeURIComponent(String(r.No_Agenda).trim()) + '&k=' + kunciTautan_(r);
  return {
    status: 'success', penerima: penerima, query: query, dari: String(r.Unit || '').replace(/^'/, ''),
    nomor: String(r.Nomor_Surat || ''), perihal: String(r.Perihal || ''),
    url: ALAMAT_APLIKASI + '/' + query
  };
}

/** Akun yang membuka tautan tembusan: surat itu disimpan ke Surat Saya miliknya. Wajib sesi sah dan kunci tautan. */
function klaimTembusan(token, noAgenda, kunci) {
  const sesi = cekSesi_(token);
  if (!sesi) return { status: 'error', message: 'Sesi berakhir. Silakan masuk kembali.' };
  return denganKunci_(() => {
    const r = cariSuratTembusan_(noAgenda);
    if (!r || kunci !== kunciTautan_(r)) return { status: 'error', message: 'Tautan tidak berlaku atau surat sudah dihapus.' };
    const ss = getDatabaseSpreadsheet_();
    const id = String(r.No_Agenda).trim();
    const names = getAllSuratSheetNames_();
    for (let n = 0; n < names.length; n++) {
      const sheet = ss.getSheetByName(names[n]);
      if (!sheet || sheet.getLastRow() < 2) continue;
      const data = sheet.getDataRange().getValues();
      const h = data[0].map(x => String(x).trim());
      const kAgenda = h.indexOf('No_Agenda'), kJenis = h.indexOf('Jenis'), kAkun = h.indexOf('Akun_Pengguna');
      if (kAgenda < 0 || kJenis < 0 || kAkun < 0) continue;
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][kAgenda]).trim() !== id || String(data[i][kJenis]).trim().toLowerCase() !== 'keluar') continue;
        const akun = String(data[i][kAkun] || '').split(';').map(x => x.trim()).filter(Boolean);
        if (!akun.some(a => a.toLowerCase() === sesi.username.toLowerCase())) {
          akun.push(sesi.username);
          sheet.getRange(i + 1, kAkun + 1).setValue(akun.join(';'));
          SpreadsheetApp.flush();
        }
        return { status: 'success', id: id };
      }
    }
    return { status: 'error', message: 'Surat tidak ditemukan.' };
  });
}

/** Publik (tanpa login): hanya membaca satu surat, dan hanya dengan kunci tautan yang benar. */
function lihatSuratBebas(noAgenda, kunci) {
  const r = cariSuratTembusan_(noAgenda);
  if (!r || kunci !== kunciTautan_(r)) return { status: 'error', message: 'Tautan tidak berlaku atau surat sudah dihapus.' };
  const teks = v => v instanceof Date ? Utilities.formatDate(v, TIMEZONE, 'dd-MM-yyyy') : String(v || '').replace(/^'/, '');
  return {
    status: 'success',
    baris: [['Nomor', r.Nomor_Surat], ['Tanggal', r.Tanggal], ['Dari', r.Unit], ['Kepada', r.Tujuan_Unit], ['Perihal', r.Perihal]]
      .map(x => [x[0], teks(x[1])]),
    isi: teks(r.Isi_Ringkas),
    berkas: (String(r.Link_Lampiran || '').match(/https:\/\/[^\s|;"<>]+/g) || []).map(u => ({ url: u, id: extractDriveFileId_(u) || '' }))
  };
}

function halamanSuratBebas_(p) {
  const aman = v => String(v || '').replace(/^'/, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tgl = v => v instanceof Date ? Utilities.formatDate(v, TIMEZONE, 'dd-MM-yyyy') : v;
  const r = cariSuratTembusan_(p.surat);
  let isi = '<p>Tautan tidak berlaku atau surat sudah dihapus.</p>';
  if (r && p.k === kunciTautan_(r)) {
    const berkas = String(r.Link_Lampiran || '').match(/https:\/\/[^\s|;"<>]+/g) || [];
    isi = [['Nomor', r.Nomor_Surat], ['Tanggal', tgl(r.Tanggal)], ['Dari', r.Unit], ['Kepada', r.Tujuan_Unit], ['Perihal', r.Perihal]]
      .map(x => '<p><small>' + x[0] + '</small><br><b>' + aman(x[1]) + '</b></p>').join('') +
      '<p style="white-space:pre-wrap">' + aman(r.Isi_Ringkas) + '</p>' +
      (berkas.length ? berkas.map((u, i) => '<a href="' + aman(u) + '" target="_blank">Buka berkas surat' + (berkas.length > 1 ? ' ' + (i + 1) : '') + '</a>').join('')
        : '<p><small>Surat ini tidak memiliki berkas lampiran.</small></p>');
  }
  return HtmlService.createHtmlOutput(
    '<style>body{font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;color:#0f172a;overflow-wrap:anywhere}' +
    'small{color:#64748b}a{display:block;margin-top:12px;padding:14px;border-radius:12px;background:#1d4ed8;color:#fff;text-align:center;text-decoration:none}</style>' +
    '<h3>Tembusan Surat ' + (r && p.k === kunciTautan_(r) ? aman(r.Unit) : '') + '<br><small>Universitas Jabal Ghafur</small></h3>' + isi)
    .setTitle('Tembusan Surat - E-Surat UNIGHA')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

function doGet(e) {
  if (e && e.parameter && e.parameter.surat) return halamanSuratBebas_(e.parameter);
  return HtmlService.createTemplateFromFile(HTML_TEMPLATE_NAME)
    .evaluate()
    .setTitle('E-Surat UNIGHA - Sistem Informasi Persuratan Universitas Jabal Ghafur')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/**
 * ============================================================================
 * KEAMANAN: SESI LOGIN, GERBANG api() DAN LAYANAN PUBLIK
 * Fungsi berakhiran "_" bersifat privat: tidak bisa dipanggil dari browser.
 * ============================================================================
 */
const MASA_SESI_HARI = 3650; // tetap masuk sampai menekan Keluar

function rahasiaSesi_() {
  const props = PropertiesService.getScriptProperties();
  let kunci = props.getProperty('KUNCI_SESI');
  if (!kunci) {
    kunci = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('KUNCI_SESI', kunci);
  }
  return kunci;
}

// Password ikut ditandatangani: ganti password = semua sesi lama gugur
function tandaSesi_(isi, password) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(isi + '|' + password, rahasiaSesi_(), Utilities.Charset.UTF_8));
}

function cariAkun_(username) {
  const ss = getDatabaseSpreadsheet_();
  const target = String(username || '').trim().toLowerCase();
  return readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS))
    .find(u => String(u.Username || '').trim().toLowerCase() === target) || null;
}

function buatToken_(akun) {
  const isi = Utilities.base64EncodeWebSafe(
    String(akun.Username).trim() + '|' + (Date.now() + MASA_SESI_HARI * 86400000), Utilities.Charset.UTF_8);
  return isi + '.' + tandaSesi_(isi, String(akun.Password));
}

function cekSesi_(token) {
  const bagian = String(token || '').split('.');
  if (bagian.length !== 2) return null;
  const isi = Utilities.newBlob(Utilities.base64DecodeWebSafe(bagian[0])).getDataAsString('UTF-8').split('|');
  if (Number(isi[1]) < Date.now()) return null;
  const akun = cariAkun_(isi[0]);
  if (!akun || tandaSesi_(bagian[0], String(akun.Password)) !== bagian[1]) return null;
  if (String(akun.Status_Aktif || 'Aktif').trim().toLowerCase() !== 'aktif') return null;
  const peran = String(akun.Role || '').trim().toLowerCase();
  return {
    username: String(akun.Username).trim(),
    admin: peran === 'administrator',
    pimpinan: peran === 'user pimpinan',
    pengirim: peran === 'pengirim',
    nama: String(akun.Nama_Lengkap || ''),
    unit: String(akun.Jabatan_Unit || ''),
    email: emailAkun_(akun)
  };
}

// Email akun: kolom Email (H); akun pengirim lama memakai email sebagai Username
function emailAkun_(akun) {
  const e = String((akun && akun.Email) || '').trim().toLowerCase();
  if (e) return e;
  const u = String((akun && akun.Username) || '').trim().toLowerCase();
  return REGEX_EMAIL_.test(u) ? u : '';
}

/** Satu-satunya pintu untuk fungsi yang memerlukan login. */
function api(token, nama, args) {
  const sesi = cekSesi_(token);
  if (!sesi) throw new Error('SESI_HABIS: silakan login kembali.');
  if (sesi.pengirim) throw new Error('Akses ditolak: akun pengirim hanya untuk Portal Pengiriman Surat.');
  const a = args || [];
  const hanyaAdmin = () => { if (!sesi.admin) throw new Error('Akses ditolak: khusus Administrator.'); };

  // Edit Profil sendiri: boleh untuk semua role (bukan hanya Administrator)
  if (nama === 'saveUser' && a[0] && a[0].profil) {
    const tersimpan = simpanProfilSendiri_(sesi.username, a[0].name, a[0].unit);
    if (tersimpan.status === 'success') kabariPerubahan_(nama, sesi, a[0], null);
    return tersimpan;
  }

  // Akun Pimpinan: hanya boleh memakai fitur Disposisi (dan profil sendiri)
  if (sesi.pimpinan) {
    const boleh = ['getInitialData', 'addDisposisi', 'getLampiranData', 'markAllNotifRead', 'saveFotoUser', 'getDataTambahan', 'hadir', 'keluarHadir', 'waSaya', 'simpanWaSaya', 'suratTembusanSaya'];
    if (boleh.indexOf(nama) < 0) throw new Error('Akses ditolak: akun Pimpinan hanya untuk Disposisi.');
    if (nama === 'getInitialData') return getInitialDataPimpinan_(sesi);
    if (nama === 'getDataTambahan') {
      const d = getDataTambahan_(sesi.username);
      d.karyawan = [];
      return d;
    }
    if (nama === 'addDisposisi') {
      if (!a[0] || !pimpinanBolehDisposisi_(sesi, a[0].idSurat || a[0].noAgenda)) {
        throw new Error('Akses ditolak: surat ini bukan tugas disposisi Anda.');
      }
    }
  }

  const daftar = {
    hadir: () => hadir_(sesi, a[0]),
    keluarHadir: () => keluarHadir_(sesi),
    getInitialData: () => getInitialData_(),
    createSurat: () => createSurat_(a[0]),
    getDaftarAkunPengguna: () => daftarAkunPengguna_(),
    daftarKontakTembusan: () => daftarKontakTembusan_(),
    simpanKontakTembusan: () => simpanKontakTembusan_(a[0], a[1]),
    tautanTembusan: () => tautanTembusan_(a[0]),
    kirimTembusanOtomatis: () => kirimTembusanOtomatis_(a[0]),
    aturTokenWA: () => { hanyaAdmin(); return aturTokenWA_(a[0]); },
    waSaya: () => waSaya_(sesi.username),
    simpanWaSaya: () => simpanWaSaya_(sesi.username, a[0]),
    suratTembusanSaya: () => suratTembusanSaya_(sesi),
    updateSurat: () => updateSurat_(a[0]),
    deleteSurat: () => deleteSurat_(a[0], a[1], a[2]),
    addDisposisi: () => addDisposisi_(a[0]),
    getLampiranData: () => getLampiranData_(a[0]),
    markAllNotifRead: () => ({ status: 'success' }), // status dibaca disimpan di HP masing-masing akun
    saveUser: () => {
      hanyaAdmin();
      return saveUser_(a[0]);
    },
    deleteUser: () => { hanyaAdmin(); return deleteUser_(a[0]); },
    saveFotoUser: () => saveFotoUser_(sesi.username, sesi.username, a[2]),
    getDataTambahan: () => getDataTambahan_(sesi.username),
    setTahunAktif: () => { hanyaAdmin(); return setTahunAktif_(a[0]); },
    saveTahun: () => { hanyaAdmin(); return saveTahun_(a[0]); },
    deleteTahun: () => { hanyaAdmin(); return deleteTahun_(a[0]); },
    saveKaryawan: () => saveKaryawan_(a[0]),
    // Data input pertama karyawan permanen: hapus total hanya Administrator (tahun perpanjangan dihapus lewat saveKaryawan)
    deleteKaryawan: () => { hanyaAdmin(); return deleteKaryawan_(a[0]); },
    getKeuanganData: () => getKeuanganData_(),
    createDanaMasuk: () => createDanaMasuk_(a[0]),
    updateDanaMasuk: () => updateDanaMasuk_(a[0]),
    deleteDanaMasuk: () => deleteDanaMasuk_(a[0], a[1]),
    createDanaKeluar: () => createDanaKeluar_(a[0]),
    updateDanaKeluar: () => updateDanaKeluar_(a[0]),
    deleteDanaKeluar: () => deleteDanaKeluar_(a[0]),
    createKuitansi: () => createKuitansi_(a[0]),
    saveKuitansi: () => saveKuitansi_(a[0]),
    markKuitansiPrinted: () => markKuitansiPrinted_(a[0]),
    syncRekapDanaManual: () => syncRekapDanaManual_()
  };
  if (!Object.prototype.hasOwnProperty.call(daftar, nama)) throw new Error('Perintah tidak dikenali.');
  const lama = nama === 'deleteSurat' ? cariSurat_(a[0]) : null;
  const hasil = daftar[nama]();
  if (hasil && hasil.status === 'success') kabariPerubahan_(nama, sesi, a[0], lama);
  return hasil;
}

// ===== Kehadiran: akun aktif/online =====
const BATAS_ONLINE_DETIK = 150;   // tanpa sinyal selama ini = tidak online
const SIMPAN_HADIR_DETIK = 21600; // riwayat "terakhir terlihat" (maksimal CacheService: 6 jam)

function kunciHadir_(username) {
  return 'hadir_' + String(username || '').trim().toLowerCase();
}

/** Sinyal berkala dari browser. Bila mintaDaftar = true, Administrator/Operator menerima daftar akun. */
function hadir_(sesi, mintaDaftar) {
  const cache = CacheService.getScriptCache();
  const sekarang = Date.now();
  let data = null;
  try { data = JSON.parse(cache.get(kunciHadir_(sesi.username))); } catch (e) {}
  // Jeda lebih lama dari batas online = mulai masa aktif yang baru
  const lanjut = data && !data.keluar && sekarang - data.terakhir <= BATAS_ONLINE_DETIK * 1000;
  cache.put(kunciHadir_(sesi.username),
    JSON.stringify({ sejak: lanjut ? data.sejak : sekarang, terakhir: sekarang }), SIMPAN_HADIR_DETIK);
  return mintaDaftar ? daftarHadir_(sesi) : { status: 'success' };
}

function keluarHadir_(sesi) {
  const cache = CacheService.getScriptCache();
  let data = null;
  try { data = JSON.parse(cache.get(kunciHadir_(sesi.username))); } catch (e) {}
  if (data) {
    data.terakhir = Date.now();
    data.keluar = true;
    cache.put(kunciHadir_(sesi.username), JSON.stringify(data), SIMPAN_HADIR_DETIK);
  }
  return { status: 'success' };
}

function daftarHadir_(sesi) {
  const akunSesi = cariAkun_(sesi.username);
  const peranSesi = String((akunSesi && akunSesi.Role) || 'Operator').trim().toLowerCase();
  if (peranSesi !== 'administrator' && peranSesi !== 'operator') {
    throw new Error('Akses ditolak: khusus Administrator dan Operator.');
  }
  const users = readSheetObjects_(getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS))
    .filter(u => String(u.Username || '').trim());   // semua peran, termasuk Pimpinan dan Pengirim
  const simpanan = CacheService.getScriptCache().getAll(users.map(u => kunciHadir_(u.Username)));
  const sekarang = Date.now();
  return {
    status: 'success',
    sekarang: sekarang,
    akun: users.map(u => {
      let d = null;
      try { d = JSON.parse(simpanan[kunciHadir_(u.Username)]); } catch (e) {}
      return {
        username: String(u.Username).trim(),
        nama: String(u.Nama_Lengkap || u.Username),
        unit: String(u.Jabatan_Unit || ''),
        role: String(u.Role || 'Operator'),
        online: Boolean(d && !d.keluar && sekarang - d.terakhir <= BATAS_ONLINE_DETIK * 1000),
        sejak: d ? d.sejak : 0,
        terakhir: d ? d.terakhir : 0
      };
    })
  };
}

/** Sinyal online dari Portal Pengiriman (semua akun yang masuk lewat portal). */
function hadirPengirim(token, keluar) {
  const sesi = cekSesi_(token);
  if (!sesi) return { status: 'error' };
  return keluar ? keluarHadir_(sesi) : hadir_(sesi, false);
}

// Cegah teks dari pengunjung dijalankan sebagai rumus di spreadsheet
function amankanTeks_(nilai, maks) {
  const teks = String(nilai || '').trim().slice(0, maks || 300);
  return /^[=+\-@]./.test(teks) ? "'" + teks : teks;
}

// ===== Akun Pimpinan: tugas disposisi =====
const ALIAS_JABATAN_ = {
  'warek i': 'wakil rektor i', 'warek ii': 'wakil rektor ii',
  'karo. adm. umum': 'kepala biro adm. umum', 'karo. adm. akademik': 'ka. biro adm. akademik',
  'karo. kemahasiswaan': 'ka. biro kemahasiswaan', 'kepala baak': 'ka. biro adm. akademik',
  'ka. lpm': 'ketua lpm', 'ka. lppm': 'ketua lppm', 'dekan fakultas teknik': 'dekan fts',
  'kabag. ijazah dan pddikti': 'kabag. ijazah dan operator pddikti',
  'rektor universitas jabal ghafur': 'rektor', 'kepala baak unigha': 'ka. biro adm. akademik',
  'kepala biro baak unigha': 'ka. biro adm. akademik'
};

function kunciJabatan_(t) {
  const v = String(t || '').toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return ALIAS_JABATAN_[v] || v;
}

// Sama persis, atau salah satu diawali yang lain pada batas kata ("Wakil Rektor I" tidak cocok dengan "Wakil Rektor II")
function jabatanCocok_(a, b) {
  a = kunciJabatan_(a); b = kunciJabatan_(b);
  if (!a || !b) return false;
  if (a === b) return true;
  const pendek = a.length <= b.length ? a : b;
  const panjang = a.length <= b.length ? b : a;
  return panjang.indexOf(pendek) === 0 && /[^a-z0-9]/.test(panjang.charAt(pendek.length));
}

function milikPimpinan_(sesi, teks) {
  const milik = [sesi.unit, sesi.nama].filter(Boolean);
  return String(teks || '').split(';').some(t => milik.some(j => jabatanCocok_(t, j)));
}

function dariCatatanDisposisi_(catatan) {
  const m = String(catatan || '').match(/^\[Dari:\s*([^\]|]+?)\s*(?:\|[^\]]*)?\]/);
  return m ? m[1].trim() : '';
}

// Riwayat disposisi satu surat (urut dari yang pertama) dan penentuan pemegang tugas saat ini
function analisisDisposisi_(surat, semuaDisposisi) {
  const riwayat = semuaDisposisi.filter(d => d.idSurat === surat.id || d.noAgenda === surat.id);
  const selesai = riwayat.some(d => String(d.instruksi || '') === 'Selesai');
  const lanjut = riwayat.filter(d => String(d.instruksi || '') !== 'Selesai');
  const pemegang = lanjut.length ? lanjut[lanjut.length - 1].ditujukan : (surat.tujuan || 'Rektor');
  return { riwayat: riwayat, selesai: selesai, pemegang: pemegang };
}

function suratRelevanPimpinan_(sesi, surat, semuaDisposisi) {
  const an = analisisDisposisi_(surat, semuaDisposisi);
  const tugas = !an.selesai && milikPimpinan_(sesi, an.pemegang);
  const terlibat = tugas || an.riwayat.some(d => milikPimpinan_(sesi, dariCatatanDisposisi_(d.catatan)) || milikPimpinan_(sesi, d.ditujukan));
  return terlibat && (tugas || !an.selesai);
}

// Data awal akun Pimpinan: hanya surat masuk dan disposisi yang berkaitan dengannya
function getInitialDataPimpinan_(sesi) {
  const data = getBootstrapData_();
  if (!data || data.status !== 'success') return JSON.parse(JSON.stringify(data));
  const disposisiAsc = data.disposisi.slice().reverse(); // sheet: lama -> baru
  const surat = data.surat.filter(s => s.jenis === 'Masuk' && suratRelevanPimpinan_(sesi, s, disposisiAsc));
  const saya = sesi.username.toLowerCase();
  const kiriman = data.surat.filter(s => s.jenis === 'Keluar' &&
    String(s.akunPengguna || '').toLowerCase().split(';').indexOf(saya) > -1);
  const semua = surat.concat(kiriman);
  const ids = {};
  semua.forEach(s => { ids[s.id] = true; });
  const kosong = { summary: { totalDanaMasuk: 0, totalDanaKeluar: 0, saldoKasBersih: 0 }, danaMasuk: [], danaKeluar: [], rekapDana: [], kuitansi: [] };
  return JSON.parse(JSON.stringify({
    status: 'success',
    spreadsheetId: data.spreadsheetId,
    data: semua,
    surat: semua,
    bySheet: { suratMasuk: surat },
    statistik: [],
    disposisi: data.disposisi.filter(d => ids[d.idSurat] || ids[d.noAgenda]),
    users: data.users.filter(u => String(u.username).toLowerCase() === sesi.username.toLowerCase()),
    notif: data.notif.filter(n => Object.keys(ids).some(id => String(n.desc).indexOf('[' + id + ']') > -1)),

    keuangan: kosong
  }));
}

function pimpinanBolehDisposisi_(sesi, idSurat) {
  const id = String(idSurat || '').trim().toUpperCase();
  if (!id) return false;
  const ss = getDatabaseSpreadsheet_();
  const baris = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_MASUK))
    .find(r => String(r.No_Agenda || '').trim().toUpperCase() === id);
  if (!baris) return false;
  const surat = mapSuratRow_(baris, 'Masuk', '');
  const disposisi = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DISPOSISI)).map(mapDisposisiRow_);
  const an = analisisDisposisi_(surat, disposisi);
  return !an.selesai && milikPimpinan_(sesi, an.pemegang);
}

// ===== Portal publik: akun pengirim (daftar -> langsung aktif -> masuk) =====
// Pengirim mendaftar sendiri di portal; akun (Role "Pengirim") langsung aktif tanpa validasi Administrator.
// Akun berperan Pengirim hanya dapat membuka Page Pengirim Bebas (tidak bisa masuk aplikasi internal).

// URL Web App (/exec), dipakai bila diperlukan. Biasanya terbaca otomatis.
const WEBAPP_URL_MANUAL = 'https://script.google.com/macros/s/AKfycbz9cCGcDKnbvVtQCf-mjhYxHh4nOozyS5ckxpmsJAZzF04HiakBsAHbzK602KoonLBYOw/exec';
function urlWebApp_() {
  let u = String(WEBAPP_URL_MANUAL || '').trim();
  if (!u) { try { u = String(ScriptApp.getService().getUrl() || ''); } catch (e) { u = ''; } }
  return u.replace(/\/dev$/, '/exec');
}

const ROLE_PENGIRIM = 'Pengirim';
const REGEX_EMAIL_ = /^[a-z0-9][a-z0-9._%+\-]*@[a-z0-9.\-]+\.[a-z]{2,}$/i;
const PESAN_DAFTAR_OK_ = 'Pendaftaran berhasil. Akun Anda sudah aktif.';

function digestHex_(teks) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, teks, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

// Password pengirim disimpan sebagai hash bergaram ("h1$garam$hash"), bukan teks asli
function hashPassword_(password, garam) {
  let h = garam + '|' + password;
  for (let i = 0; i < 300; i++) h = digestHex_(h + garam);
  return 'h1$' + garam + '$' + h;
}

function cocokPassword_(tersimpan, input) {
  const s = String(tersimpan || '');
  const p = String(input || '');
  if (s.indexOf('h1$') !== 0) return s === p;
  const bagian = s.split('$');
  if (bagian.length !== 3) return false;
  const hitung = hashPassword_(p, bagian[1]);
  if (hitung.length !== s.length) return false;
  let beda = 0;
  for (let i = 0; i < s.length; i++) beda |= s.charCodeAt(i) ^ hitung.charCodeAt(i);
  return beda === 0;
}

// Pembatas laju sederhana (cegah spam pendaftaran dan tebak password)
function batasiLaju_(kunci, maks, detik) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get(kunci) || 0);
  if (n >= maks) return false;
  cache.put(kunci, String(n + 1), detik);
  return true;
}

/**
 * Publik: pendaftaran akun pengirim.
 * - Nama lengkap otomatis menjadi Username (kolom A) dan dipakai untuk masuk.
 * - Password: tepat 6 karakter bebas, tanpa spasi (disimpan sebagai hash).
 * - Email disimpan di kolom H (Email) dan menerima notifikasi nama akun + password.
 * Akun langsung aktif dan pengirim langsung masuk.
 */
function daftarPengirim(data) {
  const d = data || {};
  if (String(d.website || '').trim()) return { status: 'error', message: 'Pendaftaran tidak dapat diproses.' }; // kolom jebakan bot
  // Nama = username: buang karakter pemisah token/kontrol, rapikan spasi
  const nama = String(d.nama || '').replace(/[|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  const instansi = amankanTeks_(d.instansi, 120);
  const email = String(d.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(d.password || '');
  if (nama.length < 3 || !/^\p{L}/u.test(nama)) {
    return { status: 'error', message: 'Nama lengkap wajib diisi (minimal 3 karakter, diawali huruf). Nama ini menjadi nama akun Anda.' };
  }
  if (!instansi) return { status: 'error', message: 'Instansi/asal wajib diisi.' };
  if (!REGEX_EMAIL_.test(email)) return { status: 'error', message: 'Format email tidak valid.' };
  if (password.length !== 6 || /\s/.test(password)) return { status: 'error', message: 'Password harus tepat 6 karakter (huruf, angka, atau simbol; tanpa spasi).' };
  if (!batasiLaju_('daftar_jam_' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMddHH'), 60, 4000)) {
    return { status: 'error', message: 'Terlalu banyak pendaftaran saat ini. Coba lagi beberapa saat.' };
  }

  const hasil = denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
    if (findUserRow_(sheet, nama)) {
      return { status: 'error', message: 'Nama akun "' + nama + '" sudah terdaftar. Silakan masuk, atau tambahkan nama belakang/inisial agar berbeda.' };
    }
    if (findUserRowByEmail_(sheet, email)) {
      return { status: 'error', message: 'Email ini sudah terdaftar. Silakan masuk.' };
    }
    const baris = buildRow_(getHeaderNames_(sheet), {
      Username: nama,
      Password: hashPassword_(password, Utilities.getUuid().replace(/-/g, '')),
      Nama_Lengkap: nama,
      Jabatan_Unit: instansi,
      Role: ROLE_PENGIRIM,
      Status_Aktif: 'Aktif',
      Email: email
    });
    sheet.appendRow(baris);
    SpreadsheetApp.flush();
    return { status: 'success', message: PESAN_DAFTAR_OK_, pengirim: pengirimDariAkun_(cariAkun_(nama)) };
  });

  // Kirim email di luar kunci agar pendaftar lain tidak menunggu. Gagal kirim tidak membatalkan pendaftaran.
  if (hasil.status === 'success') hasil.emailTerkirim = kirimEmailAkunBaru_(email, nama, password);
  return hasil;
}

/** Data akun pengirim yang dikirim ke browser setelah daftar/masuk. */
function pengirimDariAkun_(akun) {
  return {
    username: String(akun.Username).trim(),
    email: emailAkun_(akun),
    nama: String(akun.Nama_Lengkap || '').replace(/^'/, ''),
    unit: String(akun.Jabatan_Unit || '').replace(/^'/, ''),
    token: buatToken_(akun),
    berlakuHari: MASA_SESI_HARI
  };
}

function escHtml_(t) {
  return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Kirim notifikasi nama akun dan password ke email pendaftar. Mengembalikan true bila terkirim. */
function kirimEmailAkunBaru_(email, nama, password) {
  try {
    const url = urlWebApp_();
    const link = url ? url + (url.indexOf('?') >= 0 ? '&' : '?') + 'mode=pengirim' : '';
    const teks = 'Selamat, akun Anda di Sistem E-Surat UNIGHA sudah terdaftar dan aktif.\n\n' +
      'Nama akun : ' + nama + '\n' +
      'Password  : ' + password + '\n\n' +
      (link ? 'Masuk di: ' + link + '\n\n' : '') +
      'Simpan email ini dengan aman dan jangan bagikan password Anda kepada siapa pun.\n' +
      'Universitas Jabal Ghafur (UNIGHA)';
    const html =
      '<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:auto;border:1px solid #dbe4f3;border-radius:14px;overflow:hidden">' +
      '<div style="background:#1e3a8a;color:#fff;padding:18px 22px"><b style="font-size:16px">Sistem E-Surat UNIGHA</b></div>' +
      '<div style="padding:22px;color:#1e293b;font-size:14px;line-height:1.6">' +
      '<p style="margin:0 0 12px"><b>Selamat!</b> Akun Anda sudah terdaftar dan aktif. Anda sudah bisa mengirimkan surat melalui Sistem E-Surat UNIGHA.</p>' +
      '<table style="border-collapse:collapse;width:100%;background:#f1f5fd;border-radius:10px">' +
      '<tr><td style="padding:10px 14px;color:#64748b;width:110px">Nama akun</td><td style="padding:10px 14px"><b>' + escHtml_(nama) + '</b></td></tr>' +
      '<tr><td style="padding:10px 14px;color:#64748b">Password</td><td style="padding:10px 14px;font-family:Consolas,monospace;letter-spacing:2px"><b>' + escHtml_(password) + '</b></td></tr>' +
      '</table>' +
      (link ? '<p style="margin:18px 0"><a href="' + escHtml_(link) + '" style="background:#1e3a8a;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;display:inline-block">Masuk &amp; Kirim Surat</a></p>' : '') +
      '<p style="margin:0;color:#64748b;font-size:12px">Simpan email ini dengan aman dan jangan bagikan password Anda kepada siapa pun.</p>' +
      '</div></div>';
    MailApp.sendEmail({ to: email, subject: 'Akun E-Surat UNIGHA Anda sudah terdaftar', body: teks, htmlBody: html, name: 'E-Surat UNIGHA' });
    return true;
  } catch (err) {
    Logger.log('Gagal mengirim email akun baru ke ' + email + ': ' + err);
    return false;
  }
}

/** Cari akun untuk masuk portal: berdasarkan nama akun (Username), cadangan: Email. */
function cariAkunPengirim_(kunci) {
  const t = String(kunci || '').trim().toLowerCase();
  const ss = getDatabaseSpreadsheet_();
  const semua = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS));
  return semua.find(u => String(u.Username || '').trim().toLowerCase() === t)
    || semua.find(u => String(u.Email || '').trim().toLowerCase() === t)
    || null;
}

/** Publik: masuk ke portal dengan nama akun (nama lengkap) dan password. */
function masukPengirim(namaAkun, password) {
  const id = String(namaAkun || '').trim().slice(0, 120);
  const pw = String(password || '');
  if (!id || !pw) return { status: 'error', message: 'Nama akun dan password wajib diisi.' };
  const cache = CacheService.getScriptCache();
  const kunciGagal = 'gagal_masuk_' + digestHex_(id.toLowerCase()).slice(0, 24);
  if (Number(cache.get(kunciGagal) || 0) >= 5) {
    return { status: 'error', message: 'Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit.' };
  }
  const akun = cariAkunPengirim_(id);
  const peran = akun ? String(akun.Role || '').trim().toLowerCase() : '';
  // Semua peran (Administrator, Operator, Keuangan, User Pimpinan, Pengirim) boleh masuk portal bila akunnya ada di sheet Users
  if (!akun || !peran || !cocokPassword_(akun.Password, pw)) {
    cache.put(kunciGagal, String(Number(cache.get(kunciGagal) || 0) + 1), 600);
    return { status: 'error', message: 'Nama akun atau password salah.' };
  }
  const status = String(akun.Status_Aktif || '').trim().toLowerCase();
  if (status !== 'aktif') return { status: 'error', message: 'Akun Anda berstatus non-aktif. Hubungi Administrator.' };
  cache.remove(kunciGagal);
  return { status: 'success', pengirim: pengirimDariAkun_(akun) };
}

/** Portal publik: hanya boleh menambah Surat Masuk baru, oleh akun pengirim yang sudah masuk. */
function kirimSuratPublik(data) {
  const d = data || {};
  let sesi = null;
  try { sesi = cekSesi_(d.token); } catch (err) { sesi = null; }
  if (!sesi) {
    return { status: 'error', sesiHabis: true, message: 'Sesi berakhir atau akun belum aktif. Silakan masuk kembali.' };
  }
  const akunGoogle = { email: String(sesi.email || sesi.username).trim().toLowerCase() };
  const pengirim = amankanTeks_(d.pengirim, 150);
  const perihal = amankanTeks_(d.perihal, 300);
  if (!pengirim || !perihal) return { status: 'error', message: 'Nama pengirim dan perihal wajib diisi.' };
  const hariIni = formatDateISO_(new Date());
  const tanggalSurat = /^\d{4}-\d{2}-\d{2}$/.test(String(d.tanggal || '')) ? d.tanggal : hariIni;
  return createSurat_({
    jenis: 'Masuk', kodeSurat: '', nomor: amankanTeks_(d.nomor, 100) || '-',
    tanggal: tanggalSurat, tglDiterima: hariIni, unit: 'Portal Publik',
    pengirim: pengirim, kontak: kontakDenganEmail_(d.kontak, akunGoogle.email), tujuan: amankanTeks_(d.tujuan, 100),
    perihal: perihal, isi: amankanTeks_(d.isi || d.perihal, 3000), sifat: ['Biasa', 'Penting', 'Segera', 'Rahasia'].indexOf(String(d.sifat)) >= 0 ? String(d.sifat) : 'Biasa',
    templates: d.templates,
    lampiran: amankanTeks_(d.lampiran, 150), lampiranDataUrl: String(d.lampiranDataUrl || ''),
    status: 'Menunggu Disposisi', inputBy: 'Pengirim Bebas (' + pengirim.replace(/^'/, '') + ') <' + akunGoogle.email + '>',
    akunPengguna: String(sesi.username).trim()   // disimpan ke kolom Q (Akun_Pengguna)
  });
}

// Kontak selalu memuat email akun pengirim yang sudah divalidasi
function kontakDenganEmail_(kontak, email) {
  const k = amankanTeks_(kontak, 120).replace(/^'/, '');
  if (k.toLowerCase().indexOf(email) >= 0) return k;
  return (k && k !== '-') ? k + ' (' + email + ')' : email;
}

/** Nama akun (Username) yang sah untuk kolom Akun_Pengguna: '' bila kosong, null bila tidak ada / bukan akun pengguna. */
function akunPenggunaValid_(nama) {
  const hasil = [];
  const daftar = String(nama || '').split(';').map(x => x.trim()).filter(Boolean);
  for (let i = 0; i < daftar.length; i++) {
    const akun = cariAkunPengirim_(daftar[i]);
    if (!akun || String(akun.Status_Aktif || 'Aktif').trim().toLowerCase() !== 'aktif') return null;
    hasil.push(String(akun.Username).trim());
  }
  return hasil.join(';');
}

/** Daftar akun pengguna terdaftar (aktif) untuk pilihan "Kirim ke Akun Pengguna" di aplikasi internal. */
function daftarAkunPengguna_() {
  const ss = getDatabaseSpreadsheet_();
  return readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS))
    .filter(u => String(u.Role || '').trim() &&
                 String(u.Status_Aktif || 'Aktif').trim().toLowerCase() === 'aktif')
    .map(u => ({
      username: String(u.Username || '').trim(),
      nama: String(u.Nama_Lengkap || u.Username || '').replace(/^'/, ''),
      unit: String(u.Jabatan_Unit || '').replace(/^'/, '')
    }))
    .filter(u => u.username)
    .sort((x, y) => x.nama.localeCompare(y.nama));
}

/** Surat milik akun: kolom Akun_Pengguna (nama akun/email), atau email pengirim yang dicatat di Input_Oleh. */
function pemilikSurat_(r, sesi) {
  const kecil = v => String(v || '').trim().toLowerCase();
  const nama = kecil(sesi.username), email = kecil(sesi.email), akun = kecil(r.Akun_Pengguna);
  if (akun.split(';').some(a => a && (a === nama || a === email))) return true;
  // Surat lama atau nama akun sudah diganti: cocokkan "<email>" di akhir catatan portal
  const catatan = kecil(r.Input_Oleh);
  return kecil(r.Jenis) === 'masuk' && catatan.indexOf('pengirim bebas') === 0 && catatan.endsWith('<' + (email || nama) + '>');
}

function waktuSuratRow_(r) {
  const t = r.Timestamp;
  return t instanceof Date ? Utilities.formatDate(t, TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : String(t || '');
}

/**
 * Portal publik: data akun pengirim yang sedang masuk (dicocokkan lewat kolom Akun_Pengguna):
 *  - masuk : surat dari UNIGHA yang dikirimkan ke akun ini (Surat Keluar, MoU, SPPD, SPT, SPK, S-Kep)
 *  - surat : surat yang dikirim akun ini ke UNIGHA (Surat Masuk) beserta perkembangan disposisinya
 * Dipanggil berkala oleh portal untuk menampilkan daftar dan memicu notifikasi suara.
 */
function suratSayaPengirim(token) {
  let sesi = null;
  try { sesi = cekSesi_(token); } catch (err) { sesi = null; }
  if (!sesi) {
    return { status: 'error', sesiHabis: true, message: 'Sesi berakhir. Silakan masuk kembali.' };
  }
  const akun = String(sesi.username || '').trim().toLowerCase();
  const cocok = r => pemilikSurat_(r, sesi);
  const ss = getDatabaseSpreadsheet_();

  // 1) Surat dari UNIGHA untuk akun ini
  const masuk = [];
  getAllSuratSheetNames_().filter(n => n !== SHEET_NAMES.SURAT_MASUK).forEach(n => {
    readSheetObjects_(ss.getSheetByName(n)).filter(cocok).forEach(r => {
      const id = String(r.No_Agenda || '').trim();
      if (!id) return;
      masuk.push({
        id: id,
        nomor: String(r.Nomor_Surat || '-'),
        kode: String(r.Kode_Surat || ''),
        tanggal: formatDateISO_(r.Tanggal),
        perihal: String(r.Perihal || ''),
        dari: String(r.Pengirim || ''),
        sifat: String(r.Sifat_Surat || 'Biasa'),
        adaBerkas: !!extractDriveFileId_(r.Link_Lampiran),
        berkasNama: String(r.Nama_Lampiran || ''),
        _ts: waktuSuratRow_(r)
      });
    });
  });
  masuk.sort((x, y) => y._ts.localeCompare(x._ts));
  masuk.splice(200);
  masuk.forEach(m => { delete m._ts; });

  // 2) Surat yang dikirim akun ini + perkembangan disposisi
  const milik = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_MASUK)).filter(cocok);
  let surat = [];
  if (milik.length) {
    const perAgenda = {};
    milik.forEach(r => { perAgenda[String(r.No_Agenda || '').trim().toUpperCase()] = []; });
    readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DISPOSISI)).forEach(d => {
      const k = String(d.No_Agenda || '').trim().toUpperCase();
      if (perAgenda[k]) perAgenda[k].push(d);   // urutan sheet: lama -> baru
    });
    surat = milik.map(r => {
      const id = String(r.No_Agenda || '').trim();
      const rahasia = String(r.Sifat_Surat || '').trim().toLowerCase() === 'rahasia';
      const riwayat = perAgenda[id.toUpperCase()] || [];
      const selesai = riwayat.some(d => String(d.Instruksi || '') === 'Selesai') || /selesai$/i.test(String(r.Status || ''));
      const lanjut = riwayat.filter(d => String(d.Instruksi || '') !== 'Selesai');
      const posisi = (!selesai && !rahasia && lanjut.length) ? String(lanjut[lanjut.length - 1].Ditujukan || '') : '';
      const status = selesai ? 'Selesai' : (riwayat.length ? 'Diproses' : 'Menunggu Disposisi');
      return {
        id: id,
        nomor: String(r.Nomor_Surat || '-'),
        tglDiterima: formatDateISO_(r.Tanggal_Diterima),
        perihal: String(r.Perihal || ''),
        tujuan: String(r.Tujuan_Unit || ''),
        status: status,
        posisi: posisi,
        adaBerkas: !!extractDriveFileId_(r.Link_Lampiran),
        tanda: status + '|' + riwayat.length + '|' + posisi   // berubah bila ada perkembangan baru
      };
    }).filter(s => s.id).reverse().slice(0, 200);   // terbaru di atas
  }

  return { status: 'success', masuk: masuk, surat: surat };
}

/** Portal publik: unduh berkas surat milik akun yang sedang masuk (hanya surat atas akun tersebut). */
function ambilTemplateSurat(token, noAgenda, urutan) {
  let sesi = null;
  try { sesi = cekSesi_(token); } catch (err) { sesi = null; }
  if (!sesi) return { status: 'error', message: 'Sesi berakhir. Silakan masuk kembali.' };
  if (sesi.pengirim || sesi.pimpinan) return { status: 'error', message: 'Hanya Admin/Operator yang dapat mengunduh template.' };
  const id = String(noAgenda || '').trim().toUpperCase();
  const ss = getDatabaseSpreadsheet_();
  const names = getAllSuratSheetNames_();
  for (let i = 0; i < names.length; i++) {
    const r = readSheetObjects_(ss.getSheetByName(names[i])).find(x => String(x.No_Agenda || '').trim().toUpperCase() === id);
    if (!r) continue;
    const baris = String(r.Lampiran_Template || '').split('\n').filter(Boolean)[Number(urutan)];
    const fileId = extractDriveFileId_(String(baris || '').split('|')[1]);
    if (!fileId) return { status: 'error', message: 'Template tidak ditemukan.' };
    return getLampiranData_(fileId);
  }
  return { status: 'error', message: 'Surat tidak ditemukan.' };
}

function ambilLampiranSaya(token, noAgenda) {
  let sesi = null;
  try { sesi = cekSesi_(token); } catch (err) { sesi = null; }
  if (!sesi) return { status: 'error', message: 'Sesi berakhir. Silakan masuk kembali.' };
  const id = String(noAgenda || '').trim().toUpperCase();
  if (!id) return { status: 'error', message: 'No. Agenda tidak valid.' };
  const ss = getDatabaseSpreadsheet_();
  const names = getAllSuratSheetNames_();
  for (let i = 0; i < names.length; i++) {
    const r = readSheetObjects_(ss.getSheetByName(names[i])).find(x =>
      String(x.No_Agenda || '').trim().toUpperCase() === id &&
      ((!sesi.pengirim && !sesi.pimpinan) || pemilikSurat_(x, sesi)));
    if (!r) continue;
    const fileId = extractDriveFileId_(r.Link_Lampiran);
    if (!fileId) return { status: 'error', message: 'Surat ini tidak memiliki berkas.' };
    return getLampiranData_(fileId);
  }
  return { status: 'error', message: 'Surat tidak ditemukan pada akun Anda.' };
}

/** Portal publik: status dan alur disposisi satu surat berdasarkan No. Agenda. */
function cekStatusPublik(kode) {
  const cari = String(kode || '').trim().toUpperCase();
  if (!cari || cari.length > 30) return null;
  const ss = getDatabaseSpreadsheet_();
  const surat = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_MASUK))
    .find(r => String(r.No_Agenda || '').trim().toUpperCase() === cari);
  if (!surat) return null;
  const rahasia = String(surat.Sifat_Surat || '').trim().toLowerCase() === 'rahasia';
  let sebelumnya = 'Pimpinan';
  const alur = rahasia ? [] : readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DISPOSISI))
    .filter(r => String(r.No_Agenda || '').trim().toUpperCase() === cari)
    .map(r => {
      const m = String(r.Catatan || '').match(/^\[Dari:\s*([^\]]+)\]\s*([\s\S]*)$/);
      const item = {
        dari: m ? m[1].trim() : sebelumnya,
        kepada: String(r.Ditujukan || ''),
        instruksi: String(r.Instruksi || ''),
        arahan: m ? m[2] : String(r.Catatan || '')
      };
      sebelumnya = item.kepada || sebelumnya;
      return item;
    });
  return {
    id: String(surat.No_Agenda),
    pengirim: String(surat.Pengirim || ''),
    perihal: rahasia ? '(rahasia)' : String(surat.Perihal || ''),
    status: String(surat.Status || ''),
    tanggalTerima: formatDateISO_(surat.Tanggal_Diterima),
    alur: alur
  };
}

/** Portal publik: informasi umum. */
function getInfoPublik() {
  return {
    tahunAktif: tahunAktifServer_(),
    versi: '2026-12-26'
  };
}

// Fungsi perawatan: hanya untuk dijalankan pemilik dari editor Apps Script
function pastikanPemilik_() {
  const aktif = Session.getActiveUser().getEmail();
  if (!aktif || aktif !== Session.getEffectiveUser().getEmail()) {
    throw new Error('Fungsi ini hanya untuk pemilik proyek.');
  }
}

/**
 * ============================================================================
 * MODUL PERSURATAN, DISPOSISI & PENGGUNA
 * ============================================================================
 */

function resolveSuratSheetName_(jenis, kodeSurat) {
  const j = String(jenis || '').trim().toLowerCase();
  const k = String(kodeSurat || '').trim().toLowerCase();

  if (k === 'mou' || j === 'mou') return SHEET_NAMES.MOU;
  if (k === 'sppd' || j === 'sppd') return SHEET_NAMES.SPPD;
  if (k === 'spt' || j === 'spt') return SHEET_NAMES.SPT;
  if (k === 'spk' || j === 'spk') return SHEET_NAMES.SPK;
  if (['s-kep', 'skep', 's_kep'].includes(k) || ['s-kep', 'skep'].includes(j)) {
    return SHEET_NAMES.S_KEP;
  }
  if (j === 'keluar' || j === 'surat keluar') return SHEET_NAMES.SURAT_KELUAR;
  return SHEET_NAMES.SURAT_MASUK;
}

function getAllSuratSheetNames_() {
  return [
    SHEET_NAMES.SURAT_MASUK,
    SHEET_NAMES.SURAT_KELUAR,
    SHEET_NAMES.MOU,
    SHEET_NAMES.SPPD,
    SHEET_NAMES.SPT,
    SHEET_NAMES.SPK,
    SHEET_NAMES.S_KEP
  ];
}

/** Awalan No. Agenda: SM- (Surat Masuk), SK- (Surat Keluar & kategori lainnya). */
function getAgendaPrefix_(jenis) {
  return String(jenis || '').toLowerCase().indexOf('masuk') > -1 ? 'SM-' : 'SK-';
}

/** No. Agenda berikutnya = nomor terakhir di semua sheet surat + 1 (contoh: SM-0001). */
function generateNoAgenda_(ss, jenis) {
  const prefix = getAgendaPrefix_(jenis);
  // 4-5 digit saja, agar ID acak 6 digit dari versi lama tidak ikut dihitung
  const pattern = new RegExp('^' + prefix + '(\\d{4,5})$', 'i');
  let max = 0;
  // Sheet Disposisi ikut dihitung agar nomor surat yang sudah dihapus tidak mewarisi disposisi lama
  getAllSuratSheetNames_().concat(SHEET_NAMES.DISPOSISI).forEach(name => {
    readSheetObjects_(ss.getSheetByName(name)).forEach(r => {
      const m = String(r.No_Agenda || '').trim().match(pattern);
      if (m) max = Math.max(max, Number(m[1]));
    });
  });
  return prefix + String(max + 1).padStart(4, '0');
}

/**
 * Migrasi sekali jalan: ID_Surat -> No_Agenda, hapus kolom Kode_Resi,
 * "SM - 0001" -> "SM-0001". Sheet asli dicadangkan lebih dulu.
 */
function migrateSuratSheet_(ss, sheet) {
  if (sheet.getLastRow() === 0) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
  if (headers[0] !== 'ID_Surat' && headers.indexOf('Kode_Resi') === -1) return;

  const backupName = 'Backup ' + sheet.getName() + ' ' + Date.now();
  sheet.copyTo(ss).setName(backupName);

  const resiCol = headers.indexOf('Kode_Resi');
  if (resiCol > -1) sheet.deleteColumn(resiCol + 1);
  sheet.getRange(1, 1).setValue('No_Agenda');

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  const clean = v => String(v).replace(/^(S[MK])\s*-\s*(\d+)$/i, '$1-$2');
  [1, 4].forEach(col => { // No_Agenda & Nomor_Surat
    const range = sheet.getRange(2, col, lastRow - 1, 1);
    range.setValues(range.getValues().map(r => [typeof r[0] === 'string' ? clean(r[0]) : r[0]]));
  });
}

function mapSuratRow_(r, fallbackJenis, fallbackKode) {
  return {
    id: String(r.No_Agenda || ''),
    noAgenda: String(r.No_Agenda || ''),
    jenis: String(r.Jenis || fallbackJenis || 'Masuk'),
    kodeSurat: String(r.Jenis || fallbackJenis) === 'Masuk' ? '' : String(r.Kode_Surat || fallbackKode || 'Unigha-T'),
    nomor: String(r.Nomor_Surat || '-'),
    tanggal: formatDateISO_(r.Tanggal),
    tglDiterima: formatDateISO_(r.Tanggal_Diterima),
    unit: String(r.Unit || ''),
    pengirim: String(r.Pengirim || ''),
    nidn: String(r.NIDN || ''),
    template: String(r.Lampiran_Template || ''),
    kontak: String(r.Kontak_Pengirim || ''),
    tujuan: String(r.Tujuan_Unit || ''),
    perihal: String(r.Perihal || ''),
    isi: String(r.Isi_Ringkas || ''),
    sifat: String(r.Sifat_Surat || 'Biasa'),
    lampiran: String(r.Link_Lampiran || ''),
    lampiranNama: String(r.Nama_Lampiran || ''),
    akunPengguna: String(r.Akun_Pengguna || ''),
    tembusan: String(r.Tembusan || ''),
    catatanKirim: String(r.Catatan_Kirim || ''),
    lampiranId: extractDriveFileId_(r.Link_Lampiran),
    disposisiKe: String(r.Disposisi_Ke || ''),
    status: String(r.Status || ''),
    inputBy: String(r.Input_Oleh || ''),
    timestamp: String(r.Timestamp || '')
  };
}

function mapDisposisiRow_(r) {
  const noAgenda = String(r.No_Agenda || '');
  const tanggalTerima = formatDateISO_(r.Tanggal_Terima);
  const noSurat = String(r.No_Surat || '');
  const ditujukan = String(r.Ditujukan || '');

  return {
    noAgenda: noAgenda,
    tanggalTerima: tanggalTerima,
    sifat: String(r.Sifat || 'Biasa'),
    noSurat: noSurat,
    tanggalSurat: formatDateISO_(r.Tanggal_Surat),
    asalSurat: String(r['Asal Surat'] || ''),
    perihal: String(r.Perihal || ''),
    ditujukan: ditujukan,
    instruksi: String(r.Instruksi || ''),
    catatan: String(r.Catatan || ''),
    idDisposisi: noAgenda,
    idSurat: noAgenda,
    kepada: ditujukan,
    waktu: tanggalTerima
  };
}

function authenticateUser(username, password) {
  if (!username || !password) {
    return { status: 'error', message: 'Username dan password wajib diisi.' };
  }

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const users = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS));

  const targetUser = String(username).trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const kunciGagal = 'gagal_login_' + digestHex_(targetUser).slice(0, 24);
  const gagal = Number(cache.get(kunciGagal) || 0);
  if (gagal >= 5) {
    return { status: 'error', message: 'Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit.' };
  }

  const found = users.find(u =>
    String(u.Username || '').trim().toLowerCase() === targetUser &&
    cocokPassword_(u.Password, password)
  );

  if (!found) {
    cache.put(kunciGagal, String(gagal + 1), 600);
    return { status: 'error', message: 'Username atau password salah.' };
  }

  if (String(found.Role || '').trim().toLowerCase() === 'pengirim') {
    return { status: 'error', message: 'Akun pengirim masuk melalui Portal Pengiriman Surat (link Pengirim Bebas).' };
  }

  if (String(found.Status_Aktif || 'Aktif').trim().toLowerCase() !== 'aktif') {
    return { status: 'error', message: 'Akun Anda berstatus non-aktif. Hubungi Administrator.' };
  }

  cache.remove(kunciGagal);
  return {
    status: 'success',
    user: {
      username: String(found.Username || ''),
      name: String(found.Nama_Lengkap || ''),
      unit: String(found.Jabatan_Unit || ''),
      role: String(found.Role || 'Operator'),
      status: String(found.Status_Aktif || 'Aktif'),
      photo: String(found.Foto || ''),
      token: buatToken_(found)
    }
  };
}

function getBootstrapData_() {
  try {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);

    const suratMasukList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_MASUK))
      .map(r => mapSuratRow_(r, 'Masuk', 'Unigha-T')).reverse();

    const suratKeluarList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_KELUAR))
      .map(r => mapSuratRow_(r, 'Keluar', 'Unigha-T')).reverse();

    const mouList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.MOU))
      .map(r => mapSuratRow_(r, 'Keluar', 'MoU')).reverse();

    const sppdList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SPPD))
      .map(r => mapSuratRow_(r, 'Keluar', 'SPPD')).reverse();

    const sptList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SPT))
      .map(r => mapSuratRow_(r, 'Keluar', 'SPT')).reverse();

    const spkList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SPK))
      .map(r => mapSuratRow_(r, 'Keluar', 'SPK')).reverse();

    const sKepList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.S_KEP))
      .map(r => mapSuratRow_(r, 'Keluar', 'S-Kep')).reverse();

    const allSurat = [].concat(
      suratMasukList,
      suratKeluarList,
      mouList,
      sppdList,
      sptList,
      spkList,
      sKepList
    );

    // Tembusan masuk ke akun ber-No. WA sama, termasuk surat lama atau nomor yang baru diisi
    const daftarWA = akunBerWA_();
    allSurat.forEach(s => {
      if (s.jenis === 'Keluar' && s.tembusan) {
        s.akunPengguna = gabungAkunTembusan_({ jenis: s.jenis, tembusan: s.tembusan, akunPengguna: s.akunPengguna }, daftarWA);
      }
    });

    const disposisiList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DISPOSISI))
      .map(mapDisposisiRow_)
      .reverse();

    const usersList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS)).map(r => ({
      username: String(r.Username || ''),
      name: String(r.Nama_Lengkap || ''),
      unit: String(r.Jabatan_Unit || ''),
      role: String(r.Role || 'Operator'),
      status: String(r.Status_Aktif || 'Aktif')
    }));

    const notifList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.NOTIF)).map(r => ({
      id: String(r.ID_Notif || ''),
      title: String(r.Title || ''),
      desc: String(r.Desc || ''),
      time: String(r.Time || ''),
      read: String(r.Read).toLowerCase() === 'true'
    })).reverse();

    const statistikList = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.STATISTIK));
    const keuangan = buildKeuanganPayload_(ss);

    return {
      status: 'success',
      spreadsheetId: SPREADSHEET_ID,
      data: allSurat,
      surat: allSurat,
      bySheet: {
        suratMasuk: suratMasukList,
        suratKeluar: suratKeluarList,
        mou: mouList,
        sppd: sppdList,
        spt: sptList,
        spk: spkList,
        sKep: sKepList
      },
      statistik: statistikList,
      disposisi: disposisiList,
      users: usersList,
      notif: notifList,
      keuangan: keuangan
    };
  } catch (err) {
    return {
      status: 'error',
      message: extractErrorMessage_(err)
    };
  }
}

function createSurat_(data) {
  if (!data) return { status: 'error', message: 'Data surat kosong.' };

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);

  const jenis = String(data.jenis || 'Keluar').trim();
  const kodeSurat = String(data.kodeSurat || (jenis.toLowerCase() === 'masuk' ? '' : 'Unigha-T')).trim();
  let nomor = String(data.nomor || '').trim();
  // Nomor sementara dari form Surat Masuk diganti No. Agenda resmi dari server
  const autoNomor = getAgendaPrefix_(jenis) === 'SM-' && /^(SM\s*-\s*\d+|-)?$/i.test(nomor);
  const tanggal = formatDateISO_(data.tanggal);

  const targetSheetName = resolveSuratSheetName_(jenis, kodeSurat);
  const sheet = ss.getSheetByName(targetSheetName);

  // Akun Pengguna (opsional): Surat Masuk = akun pengirim, Surat Keluar = akun tujuan
  data.akunPengguna = gabungAkunTembusan_(data);
  const akunPengguna = akunPenggunaValid_(data.akunPengguna);
  if (akunPengguna === null) {
    return { status: 'error', message: 'Akun Pengguna "' + String(data.akunPengguna) + '" tidak ditemukan atau bukan akun pengguna terdaftar.' };
  }

  // Tahun yang dikunci pada sheet "Tahun Aktif" tidak menerima surat baru
  const tahunInput = String(formatDateISO_(data.tglDiterima || tanggal)).slice(0, 4);
  if (tahunTerkunci_(ss, tahunInput)) {
    return { status: 'error', message: 'Akses input tahun ' + tahunInput + ' terkunci. Hubungi Administrator.' };
  }

  if (!autoNomor && nomor && nomor !== '-') {
    const allExisting = getAllSuratSheetNames_().reduce((acc, sName) => {
      return acc.concat(readSheetObjects_(ss.getSheetByName(sName)));
    }, []);

    const isDuplicate = allExisting.some(r =>
      String(r.Jenis || '').trim().toLowerCase() === jenis.toLowerCase() &&
      String(r.Nomor_Surat || '').trim().toLowerCase() === nomor.toLowerCase() &&
      formatDateISO_(r.Tanggal) === tanggal
    );

    if (isDuplicate) {
      return {
        status: 'error',
        message: 'Nomor surat, tanggal surat, dan jenis surat ini sudah terdaftar di database.'
      };
    }
  }

  // Berkas diunggah setelah No. Agenda resmi terbentuk (nama file = No_Agenda + nama asli)
  const lampiranNamaAsli = String(data.lampiran || '').trim();
  const adaFileBaru = !!(data.lampiranDataUrl && String(data.lampiranDataUrl).startsWith('data:'));
  // Link_Lampiran hanya boleh berisi URL, bukan nama berkas
  let lampiranValue = /^https?:\/\//i.test(lampiranNamaAsli) ? lampiranNamaAsli : '';
  let lampiranId = '';
  let lampiranWarning = '';

  const nowStr = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  // Kunci agar dua pengirim tidak mendapat nomor yang sama.
  // routeAction biasanya sudah memegang kunci; jangan diambil/dilepas dua kali.
  const lock = LockService.getScriptLock();
  const kunciBaru = !lock.hasLock();
  if (kunciBaru) lock.waitLock(15000);
  const noAgenda = generateNoAgenda_(ss, jenis);
  if (autoNomor) nomor = noAgenda;

  if (adaFileBaru) {
    const up = saveLampiranToDrive_(data.lampiranDataUrl, lampiranNamaAsli, noAgenda);
    if (up.ok) {
      lampiranValue = up.url;
      lampiranId = up.id;
    } else {
      lampiranWarning = up.error;
    }
  } else if (lampiranNamaAsli && !lampiranValue) {
    lampiranWarning = 'Isi berkas tidak diterima server, sehingga belum tersimpan di Drive.';
  }

  const templateValue = (Array.isArray(data.templates) ? data.templates : []).slice(0, 5).map((t, i) => {
    const nama = String(t.nama || 'template').replace(/[|\r\n]/g, ' ').slice(0, 120);
    const up = saveLampiranToDrive_(String(t.dataUrl || ''), 'Template' + (i + 1) + '-' + nama, noAgenda);
    if (!up.ok) lampiranWarning = up.error;
    return up.ok ? nama + '|' + up.url : '';
  }).filter(String).join('\n');

  ensureSuratExtraColumns_(sheet);   // pastikan kolom Isi_Ringkas ada
  const newRow = buildRow_(getHeaderNames_(sheet), {
    No_Agenda: noAgenda,
    Jenis: jenis,
    Kode_Surat: kodeSurat,
    Nomor_Surat: nomor,
    Tanggal: tanggal,
    Tanggal_Diterima: formatDateISO_(data.tglDiterima || tanggal),
    Unit: String(data.unit || ''),
    Pengirim: String(data.pengirim || ''),
    NIDN: data.nidn ? "'" + String(data.nidn).slice(0, 30) : '',
    Lampiran_Template: templateValue,
    Kontak_Pengirim: String(data.kontak || ''),
    Tujuan_Unit: String(data.tujuan || ''),
    Perihal: String(data.perihal || ''),
    Isi_Ringkas: String(data.isi || ''),
    Sifat_Surat: String(data.sifat || 'Biasa'),
    Link_Lampiran: lampiranValue,
    Disposisi_Ke: String(data.disposisiKe || ''),
    Status: String(data.status || (jenis.toLowerCase() === 'masuk' ? 'Menunggu Disposisi' : 'Terkirim')),
    Input_Oleh: String(data.inputBy || 'Sistem'),
    Timestamp: nowStr,
    Nama_Lampiran: lampiranNamaAsli,
    Akun_Pengguna: akunPengguna,
    Tembusan: String(data.tembusan || ''),
    Catatan_Kirim: String(data.catatanKirim || '').slice(0, 500)
  });

  sheet.appendRow(newRow);
  SpreadsheetApp.flush();
  if (kunciBaru) lock.releaseLock();
  syncStatistikSheet_(ss);

  const notifTitle = jenis.toLowerCase() === 'masuk'
    ? 'Surat Masuk Baru'
    : ('Surat Keluar Baru (' + kodeSurat + ')');
  const notifDesc = '[' + noAgenda + '] ' + nomor + ' - ' + (data.perihal || '') + ' [' + targetSheetName + '] (Oleh: ' + (data.inputBy || 'Sistem') + ')';
  appendNotification_(ss, notifTitle, notifDesc);
  const masuk = jenis.toLowerCase() === 'masuk';
  if (masuk || akunPengguna) {
    pushSuratMasuk_(ss, { sifat: data.sifat, tujuan: masuk ? data.tujuan : '', akun: masuk ? '' : akunPengguna, hanyaAkun: !masuk, perihal: data.perihal, dari: masuk ? data.pengirim : 'Universitas Jabal Ghafur', agenda: noAgenda });
  }

  return {
    status: 'success',
    message: 'Surat (' + noAgenda + ') berhasil disimpan ke tab "' + targetSheetName + '" di Google Sheets.',
    sheetName: targetSheetName,
    id: noAgenda,
    noAgenda: noAgenda,
    nomor: nomor,
    lampiran: lampiranValue,
    lampiranId: lampiranId,
    lampiranNama: lampiranNamaAsli,
    lampiranWarning: lampiranWarning,
    template: templateValue
  };
}

function updateSurat_(data) {
  if (!data || !data.id) {
    return { status: 'error', message: 'No. Agenda tidak valid.' };
  }

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);

  const adaFileBaru = !!(data.lampiranDataUrl && String(data.lampiranDataUrl).startsWith('data:'));

  // undefined = akun tidak diubah; '' = akun dikosongkan
  let akunBaru;
  if (data.akunPengguna !== undefined) {
    akunBaru = akunPenggunaValid_(data.akunPengguna);
    if (akunBaru === null) {
      return { status: 'error', message: 'Akun Pengguna "' + String(data.akunPengguna) + '" tidak ditemukan atau bukan akun pengguna terdaftar.' };
    }
  }

  const sheetNames = getAllSuratSheetNames_();
  for (let s = 0; s < sheetNames.length; s++) {
    const currentSheetName = sheetNames[s];
    const sheet = ss.getSheetByName(currentSheetName);
    const lastRow = sheet ? sheet.getLastRow() : 0;
    if (lastRow <= 1) continue;

    ensureSuratExtraColumns_(sheet);
    const headers = getHeaderNames_(sheet);
    const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const lama = rowToObject_(headers, values[i]);
      if (String(lama.No_Agenda).trim() !== String(data.id).trim()) continue;

      const nextJenis = String(data.jenis || lama.Jenis);
      const nextKode = String(data.kodeSurat || lama.Kode_Surat || '');
      const targetSheetName = resolveSuratSheetName_(nextJenis, nextKode || currentSheetName);

      let lampiranValue = /^https?:\/\//i.test(String(data.lampiran || '')) ? String(data.lampiran) : '';
      let lampiranNama = '';
      let lampiranWarning = '';
      if (adaFileBaru) {
        const namaAsli = String(data.lampiran || '').trim();
        const up = saveLampiranToDrive_(data.lampiranDataUrl, namaAsli, String(lama.No_Agenda));
        if (up.ok) {
          trashLampiran_(lama.Link_Lampiran); // berkas lama diganti
          lampiranValue = up.url;
          lampiranNama = namaAsli;
        } else {
          lampiranWarning = up.error;
        }
      }

      const ubah = (nilai, asal) => String(nilai !== undefined ? nilai : (asal || ''));
      const baru = Object.assign({}, lama, {
        Jenis: nextJenis,
        Kode_Surat: nextKode,
        Nomor_Surat: ubah(data.nomor, lama.Nomor_Surat),
        Tanggal: formatDateISO_(data.tanggal || lama.Tanggal),
        Tanggal_Diterima: formatDateISO_(data.tglDiterima || lama.Tanggal_Diterima),
        Unit: ubah(data.unit, lama.Unit),
        Pengirim: ubah(data.pengirim, lama.Pengirim),
        NIDN: ubah(data.nidn, lama.NIDN) ? "'" + ubah(data.nidn, lama.NIDN) : '',
        Kontak_Pengirim: ubah(data.kontak, lama.Kontak_Pengirim),
        Tujuan_Unit: ubah(data.tujuan, lama.Tujuan_Unit),
        Perihal: ubah(data.perihal, lama.Perihal),
        Isi_Ringkas: ubah(data.isi, lama.Isi_Ringkas),
        Sifat_Surat: ubah(data.sifat, lama.Sifat_Surat),
        Link_Lampiran: lampiranValue || String(lama.Link_Lampiran || ''),
        Disposisi_Ke: ubah(data.disposisiKe, lama.Disposisi_Ke),
        Status: ubah(data.status, lama.Status),
        Nama_Lampiran: lampiranNama || String(lama.Nama_Lampiran || ''),
        Akun_Pengguna: akunBaru !== undefined ? akunBaru : String(lama.Akun_Pengguna || ''),
        Tembusan: String(lama.Tembusan || ''),
        Catatan_Kirim: String(lama.Catatan_Kirim || '')
      });

      if (targetSheetName === currentSheetName) {
        sheet.getRange(i + 2, 1, 1, headers.length).setValues([buildRow_(headers, baru)]);
      } else {
        const target = ss.getSheetByName(targetSheetName);
        target.appendRow(buildRow_(getHeaderNames_(target), baru));
        sheet.deleteRow(i + 2);
      }

      syncStatistikSheet_(ss);
      return {
        status: 'success',
        message: 'Data surat berhasil diperbarui pada tab "' + targetSheetName + '".',
        sheetName: targetSheetName,
        lampiran: baru.Link_Lampiran,
        lampiranId: extractDriveFileId_(baru.Link_Lampiran),
        lampiranNama: baru.Nama_Lampiran,
        lampiranWarning: lampiranWarning
      };
    }
  }

  return { status: 'error', message: 'No. Agenda tidak ditemukan di database.' };
}

function deleteSurat_(idSurat, jenis, kodeSurat) {
  if (!idSurat) return { status: 'error', message: 'No. Agenda wajib diisi.' };

  const ss = getDatabaseSpreadsheet_();
  const preferredSheet = (jenis || kodeSurat) ? resolveSuratSheetName_(jenis, kodeSurat) : null;
  const searchOrder = preferredSheet
    ? [preferredSheet].concat(getAllSuratSheetNames_().filter(n => n !== preferredSheet))
    : getAllSuratSheetNames_();

  for (let s = 0; s < searchOrder.length; s++) {
    const sheet = ss.getSheetByName(searchOrder[s]);
    const lastRow = sheet ? sheet.getLastRow() : 0;
    if (lastRow <= 1) continue;

    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === String(idSurat).trim()) {
        const kolomLink = getHeaderNames_(sheet).indexOf('Link_Lampiran');
        const linkLampiran = kolomLink > -1 ? sheet.getRange(i + 2, kolomLink + 1).getValue() : '';
        const kolomTpl = getHeaderNames_(sheet).indexOf('Lampiran_Template');
        const tpl = kolomTpl > -1 ? String(sheet.getRange(i + 2, kolomTpl + 1).getValue()) : '';
        sheet.deleteRow(i + 2);
        tpl.split('\n').filter(String).forEach(b => trashLampiran_(b.split('|')[1]));
        if (/^SM-/i.test(String(idSurat).trim())) {
          arsipkanDisposisi_(ss, d => String(d.No_Agenda || '').trim() === String(idSurat).trim());
        }
        trashLampiran_(linkLampiran); // dipindah ke Trash Drive (masih bisa dipulihkan 30 hari)
        syncStatistikSheet_(ss);
        return { status: 'success', message: 'Data surat berhasil dihapus.' };
      }
    }
  }

  return { status: 'error', message: 'No. Agenda tidak ditemukan.' };
}

/** Pindahkan baris Disposisi yang cocok ke tab "Disposisi_Arsip" (tidak dihapus permanen). */
function arsipkanDisposisi_(ss, cocok) {
  const sheet = ss.getSheetByName(SHEET_NAMES.DISPOSISI);
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  const headers = getHeaderNames_(sheet);
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  let arsip = ss.getSheetByName('Disposisi_Arsip');
  let jumlah = 0;
  for (let i = values.length - 1; i >= 0; i--) {
    if (!cocok(rowToObject_(headers, values[i]))) continue;
    if (!arsip) { arsip = ss.insertSheet('Disposisi_Arsip'); arsip.appendRow(headers); }
    arsip.appendRow(values[i]);
    sheet.deleteRow(i + 2);
    jumlah++;
  }
  return jumlah;
}

/** Jalankan SEKALI dari editor: arsipkan disposisi sisa surat lama yang memakai No. Agenda sama. */
function rapikanDisposisiLama() {
  const ss = getDatabaseSpreadsheet_();
  const surat = {};
  readSheetObjects_(ss.getSheetByName(SHEET_NAMES.SURAT_MASUK))
    .forEach(r => { surat[String(r.No_Agenda || '').trim()] = r; });
  const beda = (a, b) => !!a && !!b && String(a).trim().toLowerCase() !== String(b).trim().toLowerCase();
  const jumlah = arsipkanDisposisi_(ss, d => {
    const s = surat[String(d.No_Agenda || '').trim()];
    if (!s) return false;
    const tgl = (String(d.Catatan || '').match(/Tgl:\s*(\d{4}-\d{2}-\d{2})/) || [])[1];
    const terima = s.Tanggal_Diterima ? String(formatDateISO_(s.Tanggal_Diterima)) : '';
    if (tgl && /^\d{4}-\d{2}-\d{2}$/.test(terima) && tgl < terima) return true;
    return beda(d.No_Surat, s.Nomor_Surat) && beda(d.Perihal, s.Perihal);
  });
  Logger.log(jumlah + ' baris dipindahkan ke Disposisi_Arsip.');
}

function addDisposisi_(disp) {
  if (!disp || (!disp.idSurat && !disp.noSurat && !disp.perihal)) {
    return { status: 'error', message: 'Data disposisi tidak lengkap.' };
  }

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheetDisp = ss.getSheetByName(SHEET_NAMES.DISPOSISI);

  let matchedSurat = null;
  const sheetNames = getAllSuratSheetNames_();
  for (let s = 0; s < sheetNames.length; s++) {
    const sheetSurat = ss.getSheetByName(sheetNames[s]);
    const lastRow = sheetSurat ? sheetSurat.getLastRow() : 0;
    if (lastRow <= 1) continue;

    const headers = getHeaderNames_(sheetSurat);
    const values = sheetSurat.getRange(2, 1, lastRow - 1, headers.length).getValues();
    for (let i = 0; i < values.length; i++) {
      const baris = rowToObject_(headers, values[i]);
      if (
        (disp.idSurat && String(baris.No_Agenda).trim() === String(disp.idSurat).trim()) ||
        (!disp.idSurat && disp.noSurat && String(baris.Nomor_Surat).trim().toLowerCase() === String(disp.noSurat).trim().toLowerCase())
      ) {
        matchedSurat = { sheet: sheetSurat, rowIndex: i + 2, headers: headers, data: baris };
        break;
      }
    }
    if (matchedSurat) break;
  }

  const todayISO = formatDateISO_(new Date());
  const noAgenda = String(
    (matchedSurat ? matchedSurat.data.No_Agenda : '') ||
    disp.noAgenda ||
    ('AGD-' + Date.now().toString().slice(-5))
  ).trim();
  const tanggalTerima = formatDateISO_(
    disp.tanggalTerima || disp.waktu || (matchedSurat ? matchedSurat.data.Tanggal_Diterima : '') || todayISO
  );
  const sifat = String(disp.sifat || (matchedSurat ? matchedSurat.data.Sifat_Surat : '') || 'Biasa').trim();
  const noSurat = String(disp.noSurat || (matchedSurat ? matchedSurat.data.Nomor_Surat : '') || disp.idSurat || '').trim();
  const tanggalSurat = formatDateISO_(
    disp.tanggalSurat || (matchedSurat ? matchedSurat.data.Tanggal : '') || todayISO
  );
  const asalSurat = String(disp.asalSurat || disp.pengirim || (matchedSurat ? matchedSurat.data.Pengirim : '') || '').trim();
  const perihal = String(disp.perihal || (matchedSurat ? matchedSurat.data.Perihal : '') || noSurat).trim();
  const ditujukan = String(disp.ditujukan || disp.kepada || '').trim();
  const instruksi = String(disp.instruksi || '').trim();
  const catatan = String(disp.catatan || '').trim();

  sheetDisp.appendRow([
    noAgenda,
    tanggalTerima,
    sifat,
    noSurat,
    tanggalSurat,
    asalSurat,
    perihal,
    ditujukan,
    instruksi,
    catatan
  ]);

  const statusBaru = String(disp.status || (instruksi === 'Selesai' ? 'Selesai' : 'Didisposisikan ke ' + ditujukan));
  if (matchedSurat) {
    [['Disposisi_Ke', ditujukan], ['Status', statusBaru]].forEach(pasangan => {
      const kolom = matchedSurat.headers.indexOf(pasangan[0]) + 1;
      if (kolom) matchedSurat.sheet.getRange(matchedSurat.rowIndex, kolom).setValue(pasangan[1]);
    });
  }

  pushSuratMasuk_(ss, { sifat: sifat, tujuan: ditujukan, disposisi: true, perihal: perihal, dari: asalSurat, agenda: noAgenda });
  appendNotification_(ss, 'Disposisi Diteruskan', '[' + noAgenda + '] Surat "' + perihal + '" diteruskan ke ' + ditujukan + '.');

  return {
    status: 'success',
    message: 'Disposisi berhasil disimpan ke tab "Disposisi" dan status surat diperbarui.'
  };
}

/** Hanya mengubah Nama dan Jabatan milik akun yang sedang login. Role, status, dan password tidak disentuh. */
function simpanProfilSendiri_(username, nama, unit) {
  const namaBaru = amankanTeks_(nama, 100);
  const unitBaru = amankanTeks_(unit, 120);
  if (!namaBaru || !unitBaru) return { status: 'error', message: 'Nama dan Jabatan/Unit wajib diisi.' };

  const sheet = getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS);
  const baris = findUserRow_(sheet, username);
  if (!baris) return { status: 'error', message: 'Akun tidak ditemukan.' };

  // Nama dipakai untuk masuk portal, jadi tidak boleh sama dengan akun lain
  const rapi = t => String(t || '').replace(/^'/, '').trim().toLowerCase();
  const bentrok = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues()
    .some((r, i) => i + 2 !== baris && (rapi(r[0]) === rapi(namaBaru) || rapi(r[2]) === rapi(namaBaru)));
  if (bentrok) return { status: 'error', message: 'Nama tersebut sudah dipakai akun lain.' };

  sheet.getRange(baris, 3, 1, 2).setValues([[namaBaru, unitBaru]]);
  SpreadsheetApp.flush();
  return { status: 'success', message: 'Profil berhasil disimpan.' };
}

function saveUser_(user) {
  if (!user || !user.username) {
    return { status: 'error', message: 'Username wajib diisi.' };
  }

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  const lastRow = sheet.getLastRow();
  const targetUsername = String(user.username).trim();
  const waBaru = String(user.wa || '').trim(); // kosong = nomor lama tidak diubah
  if (waBaru && !/^62\d{8,13}$/.test(normalWA_(waBaru))) {
    return { status: 'error', message: 'Nomor WhatsApp tidak valid. Contoh: 081234567890' };
  }

  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, 6).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === targetUsername.toLowerCase()) {
        const finalPass = String(user.pass || user.password || '').trim() || String(rows[i][1]);
        sheet.getRange(i + 2, 1, 1, 6).setValues([[
          targetUsername,
          finalPass,
          String(user.name || rows[i][2]),
          String(user.unit || rows[i][3]),
          String(user.role || rows[i][4]),
          String(user.status || rows[i][5])
        ]]);
        if (waBaru) simpanWaSaya_(targetUsername, waBaru);
        return { status: 'success', message: 'Data akun berhasil diperbarui.' };
      }
    }
  }

  const newPass = String(user.pass || user.password || '').trim();
  if (!newPass) {
    return { status: 'error', message: 'Password wajib diisi untuk akun baru.' };
  }

  sheet.appendRow([
    targetUsername,
    newPass,
    String(user.name || ''),
    String(user.unit || ''),
    String(user.role || 'Operator'),
    String(user.status || 'Aktif')
  ]);
  if (waBaru) simpanWaSaya_(targetUsername, waBaru);

  return { status: 'success', message: 'Akun baru berhasil ditambahkan ke sheet Users.' };
}

function deleteUser_(username) {
  if (!username) return { status: 'error', message: 'Username tidak valid.' };

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  const lastRow = sheet.getLastRow();

  if (lastRow <= 2) {
    return { status: 'error', message: 'Minimal harus tersisa 1 akun aktif di sistem.' };
  }

  const targetUser = String(username).trim().toLowerCase();
  const usernames = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < usernames.length; i++) {
    if (String(usernames[i][0]).trim().toLowerCase() === targetUser) {
      sheet.deleteRow(i + 2);
      return { status: 'success', message: 'Akun berhasil dihapus.' };
    }
  }

  return { status: 'error', message: 'Username tidak ditemukan.' };
}

function markAllNotifReadServer_() {
  const ss = getDatabaseSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.NOTIF);
  if (!sheet) return { status: 'success' };

  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const range = sheet.getRange(2, 5, lastRow - 1, 1);
    const vals = range.getValues().map(() => [true]);
    range.setValues(vals);
  }
  return { status: 'success' };
}

/* Nama fungsi yang dipanggil Index.html lewat google.script.run */
function getInitialData_() {
  return JSON.parse(JSON.stringify(getBootstrapData_()));
}
function markAllNotifRead_() {
  return markAllNotifReadServer_();
}
function saveKuitansi_(data) {
  return createKuitansi_(data);
}

/**
 * ============================================================================
 * MODUL KEUANGAN: DANA MASUK, DANA KELUAR, REKAP DANA & KUITANSI
 * ============================================================================
 */

function getKeuanganData_() {
  try {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    return {
      status: 'success',
      keuangan: buildKeuanganPayload_(ss)
    };
  } catch (err) {
    return {
      status: 'error',
      message: extractErrorMessage_(err)
    };
  }
}

function buildKeuanganPayload_(ss) {
  const masukRaw = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DANA_MASUK));
  const keluarRaw = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DANA_KELUAR));
  const rekapRaw = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.REKAP_DANA));
  const kuitansiRaw = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.KUITANSI));

  // Tiga penandatangan (nama + jabatan) dibaca dengan cara yang sama di semua sheet
  const penanda = r => ({
    yangMenyerahkan: String(r['Yang Menyerahkan'] || ''),
    jabatanMenyerahkan: String(r['Jabatan Yang Menyerahkan'] || ''),
    yangMenerima: String(r['Yang Menerima'] || ''),
    jabatanMenerima: String(r['Jabatan Yang Menerima'] || ''),
    mengetahui: String(r['Mengetahui'] || ''),
    jabatanMengetahui: String(r['Jabatan Mengetahui'] || '')
  });

  let runningMasukSaldo = 0;
  const danaMasuk = masukRaw.map((r, idx) => {
    const jumlah = parseNumberSafe_(r['Jumlah Dana']);
    runningMasukSaldo += jumlah;
    const saldoKolom = (r['Saldo Dana'] !== '' && r['Saldo Dana'] !== null && r['Saldo Dana'] !== undefined)
      ? parseNumberSafe_(r['Saldo Dana'])
      : runningMasukSaldo;
    const no = r.No || (idx + 1);

    return Object.assign({
      rowIndex: idx + 2,
      no: no,
      tanggal: formatDateISO_(r.Tanggal),
      noBukti: String(r['No. Bukti'] || '') || formatNomor_(AWALAN_BUKTI_MASUK, no),
      sumberDana: String(r['Sumber Dana'] || ''),
      jumlahDana: jumlah,
      saldoDana: saldoKolom
    }, penanda(r));
  });

  const danaKeluar = keluarRaw.map((r, idx) => {
    const no = r.No || (idx + 1);
    return Object.assign({
      rowIndex: idx + 2,
      no: no,
      tanggal: formatDateISO_(r.Tanggal),
      noBukti: String(r['No. Bukti'] || '') || formatNomor_(AWALAN_BUKTI_KELUAR, no),
      kebutuhan: String(r.Kebutuhan || ''),
      jumlahDana: parseNumberSafe_(r['Jumlah Dana'])
    }, penanda(r));
  });

  const totalDanaMasuk = danaMasuk.reduce((acc, item) => acc + item.jumlahDana, 0);
  const totalDanaKeluar = danaKeluar.reduce((acc, item) => acc + item.jumlahDana, 0);
  const saldoKasBersih = totalDanaMasuk - totalDanaKeluar;

  const kuitansi = kuitansiRaw.map(r => Object.assign({
    noKuitansi: String(r['No. Kuitansi'] || ''),
    jenisTransaksi: String(r['Jenis Transaksi'] || ''),
    tanggal: formatDateISO_(r.Tanggal),
    noBukti: String(r.No_Bukti || ''),
    uraianKebutuhan: String(r['Uraian Kebutuhan'] || ''),
    jumlahDana: parseNumberSafe_(r['Jumlah Dana']),
    terbilang: String(r.Terbilang || ''),
    statusCetak: String(r['Status Cetak'] || 'Belum Cetak'),
    timestamp: String(r.Timestamp || '')
  }, penanda(r))).reverse();

  const rekapDana = rekapRaw.map(r => ({
    no: r.No || '',
    uraian: String(r['Uraian / Kategori'] || ''),
    totalDanaMasuk: parseNumberSafe_(r['Total Dana Masuk']),
    totalDanaKeluar: parseNumberSafe_(r['Total Dana Keluar']),
    saldoAkhir: parseNumberSafe_(r['Saldo Akhir']),
    terakhirUpdate: String(r['Terakhir Update'] || '')
  }));

  return {
    summary: {
      totalDanaMasuk: totalDanaMasuk,
      totalDanaKeluar: totalDanaKeluar,
      saldoKasBersih: saldoKasBersih,
      jumlahTransaksiMasuk: danaMasuk.length,
      jumlahTransaksiKeluar: danaKeluar.length,
      jumlahKuitansi: kuitansi.length
    },
    danaMasuk: danaMasuk,
    danaKeluar: danaKeluar,
    rekapDana: rekapDana,
    kuitansi: kuitansi
  };
}

// Ambil teks bersih dari input; boleh memakai nilai cadangan bila kosong
function teksKeu_(nilai, cadangan, maks) {
  const v = (nilai !== undefined && nilai !== null && String(nilai).trim() !== '') ? nilai : cadangan;
  return amankanTeks_(v, maks || 200);
}

// Tiga penandatangan dari input (nama + jabatan); `lama` = nilai baris yang sudah ada (untuk ubah data)
function ambilPenanda_(d, lama) {
  const l = lama || {};
  const pilih = (k, jenisLama) => d[k] !== undefined ? teksKeu_(d[k]) : String(l[jenisLama] || '');
  return {
    yangMenyerahkan: pilih('yangMenyerahkan', 'yangMenyerahkan'),
    jabatanMenyerahkan: pilih('jabatanMenyerahkan', 'jabatanMenyerahkan'),
    yangMenerima: pilih('yangMenerima', 'yangMenerima'),
    jabatanMenerima: pilih('jabatanMenerima', 'jabatanMenerima'),
    mengetahui: pilih('mengetahui', 'mengetahui'),
    jabatanMengetahui: pilih('jabatanMengetahui', 'jabatanMengetahui')
  };
}

/** Nomor dengan awalan dan tiga digit: BKM-001 */
function formatNomor_(awalan, n) {
  return awalan + '-' + String(n).padStart(3, '0');
}

/** Nomor urut berikutnya (mulai 1) dari kolom `kolom`, hanya membaca nomor berformat AWALAN-angka. */
function nomorBerikut_(sheet, kolom, awalan) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 1;
  const re = new RegExp('^' + awalan + '-(\\d+)$', 'i');
  let maks = 0;
  sheet.getRange(2, kolom, lastRow - 1, 1).getValues().forEach(v => {
    const m = String(v[0]).trim().match(re);
    if (m) maks = Math.max(maks, Number(m[1]));
  });
  return maks + 1;
}

/** Cegah dua orang menyimpan bersamaan dan mendapat nomor yang sama. */
function denganKunci_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function createDanaMasuk_(data) {
  if (!data) return { status: 'error', message: 'Data Dana Masuk kosong.' };
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);

    const sheet = ss.getSheetByName(SHEET_NAMES.DANA_MASUK);
    const tanggal = formatDateISO_(data.tanggal || new Date());
    const sumberDana = teksKeu_(data.sumberDana);
    const p = ambilPenanda_(data);
    const jumlahDana = parseNumberSafe_(data.jumlahDana);

    if (!sumberDana || !p.yangMenyerahkan || !p.yangMenerima || jumlahDana <= 0) {
      return { status: 'error', message: 'Sumber Dana, Yang Menyerahkan, Yang Menerima, dan Jumlah Dana wajib diisi dengan benar.' };
    }

    const nextNo = getNextSequentialNumber_(sheet);
    const kolomBukti = DANA_MASUK_HEADERS.indexOf('No. Bukti') + 1;
    const finalNoBukti = String(data.noBukti || '').trim() ||
      formatNomor_(AWALAN_BUKTI_MASUK, nomorBerikut_(sheet, kolomBukti, AWALAN_BUKTI_MASUK));

    // Urutan = DANA_MASUK_HEADERS
    sheet.appendRow([
      nextNo, tanggal, finalNoBukti, sumberDana,
      p.yangMenyerahkan, p.jabatanMenyerahkan,
      p.yangMenerima, p.jabatanMenerima,
      p.mengetahui, p.jabatanMengetahui,
      jumlahDana, 0
    ]);

    recalculateDanaMasukSaldo_(ss);
    syncRekapDanaSheet_(ss);

    let kuitansiResult = null;
    if (data.autoKuitansi !== false) {
      kuitansiResult = createKuitansi_(Object.assign({
        jenisTransaksi: 'Dana Masuk',
        tanggal: tanggal,
        noBukti: finalNoBukti,
        uraianKebutuhan: 'Penerimaan Dana Masuk (' + sumberDana + ')',
        jumlahDana: jumlahDana
      }, p), true);
    }

    appendNotification_(
      ss,
      'Dana Masuk Tercatat',
      finalNoBukti + ' - ' + sumberDana + ' (' + formatRupiah_(jumlahDana) + ')'
    );

    return {
      status: 'success',
      message: 'Data Dana Masuk berhasil disimpan ke tab "Dana Masuk" dan Rekap Dana diperbarui.',
      no: nextNo,
      noBukti: finalNoBukti,
      kuitansi: kuitansiResult && kuitansiResult.kuitansi ? kuitansiResult.kuitansi : null
    };
  });
}

function updateDanaMasuk_(data) {
  if (!data || !data.rowIndex) {
    return { status: 'error', message: 'Baris data Dana Masuk tidak valid.' };
  }
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const sheet = ss.getSheetByName(SHEET_NAMES.DANA_MASUK);
    const rowIdx = Number(data.rowIndex);

    if (rowIdx < 2 || rowIdx > sheet.getLastRow()) {
      return { status: 'error', message: 'Indeks baris Dana Masuk tidak ditemukan.' };
    }

    const H = DANA_MASUK_HEADERS;
    const row = sheet.getRange(rowIdx, 1, 1, H.length).getValues()[0];
    const lama = {};
    H.forEach((h, i) => { lama[h] = row[i]; });
    const oldNoBukti = String(lama['No. Bukti']).trim();

    const tanggal = formatDateISO_(data.tanggal || lama['Tanggal']);
    const noBukti = String(data.noBukti !== undefined ? data.noBukti : lama['No. Bukti']).trim();
    const sumberDana = teksKeu_(data.sumberDana, lama['Sumber Dana']);
    const p = ambilPenanda_(data, {
      yangMenyerahkan: lama['Yang Menyerahkan'], jabatanMenyerahkan: lama['Jabatan Yang Menyerahkan'],
      yangMenerima: lama['Yang Menerima'], jabatanMenerima: lama['Jabatan Yang Menerima'],
      mengetahui: lama['Mengetahui'], jabatanMengetahui: lama['Jabatan Mengetahui']
    });
    const jumlahDana = data.jumlahDana !== undefined ? parseNumberSafe_(data.jumlahDana) : parseNumberSafe_(lama['Jumlah Dana']);

    // Kolom Tanggal sampai Jumlah Dana (Saldo di kolom terakhir berisi rumus)
    sheet.getRange(rowIdx, 2, 1, H.indexOf('Jumlah Dana')).setValues([[
      tanggal, noBukti, sumberDana,
      p.yangMenyerahkan, p.jabatanMenyerahkan,
      p.yangMenerima, p.jabatanMenerima,
      p.mengetahui, p.jabatanMengetahui,
      jumlahDana
    ]]);

    syncKuitansiByNoBukti_(ss, oldNoBukti, Object.assign({
      tanggal: tanggal,
      noBukti: noBukti,
      uraianKebutuhan: 'Penerimaan Dana Masuk (' + sumberDana + ')',
      jumlahDana: jumlahDana
    }, p));

    recalculateDanaMasukSaldo_(ss);
    syncRekapDanaSheet_(ss);

    return { status: 'success', message: 'Data Dana Masuk berhasil diperbarui.' };
  });
}

function deleteDanaMasuk_(rowIndex, noBukti) {
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.DANA_MASUK);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { status: 'error', message: 'Tidak ada data Dana Masuk untuk dihapus.' };

  let targetRow = Number(rowIndex || 0);
  if (!(targetRow >= 2 && targetRow <= lastRow) && noBukti) {
    const vals = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
    for (let i = 0; i < vals.length; i++) {
      if (String(vals[i][0]).trim() === String(noBukti).trim()) {
        targetRow = i + 2;
        break;
      }
    }
  }

  if (targetRow < 2 || targetRow > lastRow) {
    return { status: 'error', message: 'Data Dana Masuk tidak ditemukan.' };
  }

  sheet.deleteRow(targetRow);
  renumberSheetColumnA_(sheet);
  recalculateDanaMasukSaldo_(ss);
  syncRekapDanaSheet_(ss);

  return {
    status: 'success',
    message: 'Data Dana Masuk berhasil dihapus dan saldo/rekap diperbarui.'
  };
}

function createDanaKeluar_(data) {
  if (!data) return { status: 'error', message: 'Data Dana Keluar kosong.' };
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);

    const sheet = ss.getSheetByName(SHEET_NAMES.DANA_KELUAR);
    const tanggal = formatDateISO_(data.tanggal || new Date());
    const kebutuhan = teksKeu_(data.kebutuhan, '', 300);
    const p = ambilPenanda_(data);
    const jumlahDana = parseNumberSafe_(data.jumlahDana);

    if (!kebutuhan || !p.yangMenyerahkan || !p.yangMenerima || jumlahDana <= 0) {
      return { status: 'error', message: 'Kebutuhan, Yang Menyerahkan, Yang Menerima, dan Jumlah Dana wajib diisi dengan benar.' };
    }

    const nextNo = getNextSequentialNumber_(sheet);
    const kolomBukti = DANA_KELUAR_HEADERS.indexOf('No. Bukti') + 1;
    const noBukti = String(data.noBukti || '').trim() ||
      formatNomor_(AWALAN_BUKTI_KELUAR, nomorBerikut_(sheet, kolomBukti, AWALAN_BUKTI_KELUAR));

    // Urutan = DANA_KELUAR_HEADERS
    sheet.appendRow([
      nextNo, tanggal, noBukti, kebutuhan,
      p.yangMenyerahkan, p.jabatanMenyerahkan,
      p.yangMenerima, p.jabatanMenerima,
      p.mengetahui, p.jabatanMengetahui,
      jumlahDana
    ]);

    syncRekapDanaSheet_(ss);

    let kuitansiResult = null;
    if (data.autoKuitansi !== false) {
      kuitansiResult = createKuitansi_(Object.assign({
        jenisTransaksi: 'Dana Keluar',
        tanggal: tanggal,
        noBukti: noBukti,
        uraianKebutuhan: kebutuhan,
        jumlahDana: jumlahDana
      }, p), true);
    }

    appendNotification_(
      ss,
      'Dana Keluar Tercatat',
      noBukti + ' - ' + kebutuhan + ' untuk ' + p.yangMenerima + ' (' + formatRupiah_(jumlahDana) + ')'
    );

    return {
      status: 'success',
      message: 'Data Dana Keluar berhasil disimpan ke tab "Dana Keluar", Kuitansi dibuat, dan Rekap Dana diperbarui.',
      no: nextNo,
      noBukti: noBukti,
      kuitansi: kuitansiResult && kuitansiResult.kuitansi ? kuitansiResult.kuitansi : null
    };
  });
}

function updateDanaKeluar_(data) {
  if (!data || !data.rowIndex) {
    return { status: 'error', message: 'Baris data Dana Keluar tidak valid.' };
  }
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const sheet = ss.getSheetByName(SHEET_NAMES.DANA_KELUAR);
    const rowIdx = Number(data.rowIndex);

    if (rowIdx < 2 || rowIdx > sheet.getLastRow()) {
      return { status: 'error', message: 'Indeks baris Dana Keluar tidak ditemukan.' };
    }

    const H = DANA_KELUAR_HEADERS;
    const row = sheet.getRange(rowIdx, 1, 1, H.length).getValues()[0];
    const lama = {};
    H.forEach((h, i) => { lama[h] = row[i]; });
    const oldNoBukti = String(lama['No. Bukti']).trim();

    const tanggal = formatDateISO_(data.tanggal || lama['Tanggal']);
    const noBukti = String(data.noBukti !== undefined ? data.noBukti : lama['No. Bukti']).trim();
    const kebutuhan = teksKeu_(data.kebutuhan, lama['Kebutuhan'], 300);
    const p = ambilPenanda_(data, {
      yangMenyerahkan: lama['Yang Menyerahkan'], jabatanMenyerahkan: lama['Jabatan Yang Menyerahkan'],
      yangMenerima: lama['Yang Menerima'], jabatanMenerima: lama['Jabatan Yang Menerima'],
      mengetahui: lama['Mengetahui'], jabatanMengetahui: lama['Jabatan Mengetahui']
    });
    const jumlahDana = data.jumlahDana !== undefined ? parseNumberSafe_(data.jumlahDana) : parseNumberSafe_(lama['Jumlah Dana']);

    sheet.getRange(rowIdx, 2, 1, H.length - 1).setValues([[
      tanggal, noBukti, kebutuhan,
      p.yangMenyerahkan, p.jabatanMenyerahkan,
      p.yangMenerima, p.jabatanMenerima,
      p.mengetahui, p.jabatanMengetahui,
      jumlahDana
    ]]);

    syncKuitansiByNoBukti_(ss, oldNoBukti, Object.assign({
      tanggal: tanggal,
      noBukti: noBukti,
      uraianKebutuhan: kebutuhan,
      jumlahDana: jumlahDana
    }, p));

    syncRekapDanaSheet_(ss);

    return { status: 'success', message: 'Data Dana Keluar berhasil diperbarui.' };
  });
}

function deleteDanaKeluar_(rowIndex) {
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.DANA_KELUAR);
  const lastRow = sheet.getLastRow();
  const targetRow = Number(rowIndex || 0);

  if (targetRow < 2 || targetRow > lastRow) {
    return { status: 'error', message: 'Data Dana Keluar tidak ditemukan.' };
  }

  sheet.deleteRow(targetRow);
  renumberSheetColumnA_(sheet);
  syncRekapDanaSheet_(ss);

  return {
    status: 'success',
    message: 'Data Dana Keluar berhasil dihapus dan Rekap Dana diperbarui.'
  };
}

/**
 * Buat kuitansi baru. `sudahTerkunci` = true bila dipanggil dari fungsi lain yang sudah memegang kunci.
 * Nomor otomatis: KWT-001, KWT-002, ... (urut, mulai 001).
 */
function createKuitansi_(data, sudahTerkunci) {
  if (!data) return { status: 'error', message: 'Data kuitansi kosong.' };
  return sudahTerkunci ? buatKuitansi_(data) : denganKunci_(() => buatKuitansi_(data));
}

function buatKuitansi_(data) {
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.KUITANSI);

  const now = new Date();
  const nowStr = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  const tanggal = formatDateISO_(data.tanggal || now);
  const jumlahDana = parseNumberSafe_(data.jumlahDana);
  const terbilang = String(data.terbilang || '').trim() || (terbilangRupiah_(jumlahDana) + ' Rupiah');
  const kolomNo = KUITANSI_HEADERS.indexOf('No. Kuitansi') + 1;
  const noKuitansi = String(data.noKuitansi || '').trim() ||
    formatNomor_(AWALAN_KUITANSI, nomorBerikut_(sheet, kolomNo, AWALAN_KUITANSI));

  const p = ambilPenanda_(data);
  const kuitansiObj = Object.assign({
    noKuitansi: noKuitansi,
    jenisTransaksi: String(data.jenisTransaksi || 'Dana Keluar'),
    tanggal: tanggal,
    noBukti: String(data.noBukti || '-'),
    uraianKebutuhan: String(data.uraianKebutuhan || '-'),
    jumlahDana: jumlahDana,
    terbilang: terbilang,
    statusCetak: String(data.statusCetak || 'Siap Cetak'),
    timestamp: nowStr
  }, p);

  // Urutan = KUITANSI_HEADERS
  sheet.appendRow([
    kuitansiObj.noKuitansi,
    kuitansiObj.jenisTransaksi,
    kuitansiObj.tanggal,
    kuitansiObj.noBukti,
    p.yangMenyerahkan, p.jabatanMenyerahkan,
    p.yangMenerima, p.jabatanMenerima,
    p.mengetahui, p.jabatanMengetahui,
    kuitansiObj.uraianKebutuhan,
    kuitansiObj.jumlahDana,
    kuitansiObj.terbilang,
    kuitansiObj.statusCetak,
    kuitansiObj.timestamp
  ]);

  return {
    status: 'success',
    message: 'Kuitansi ' + noKuitansi + ' berhasil dibuat.',
    kuitansi: kuitansiObj
  };
}

function syncKuitansiByNoBukti_(ss, oldNoBukti, f) {
  if (!oldNoBukti) return;
  const sheet = ss.getSheetByName(SHEET_NAMES.KUITANSI);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const colBukti = KUITANSI_HEADERS.indexOf('No_Bukti');
  const lastRow = sheet.getLastRow();
  const rows = sheet.getRange(2, 1, lastRow - 1, KUITANSI_HEADERS.length).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][colBukti]).trim() === oldNoBukti) {
      // Dari kolom Tanggal sampai Terbilang
      const mulai = KUITANSI_HEADERS.indexOf('Tanggal') + 1;
      const jumlahKolom = KUITANSI_HEADERS.indexOf('Terbilang') + 1 - mulai + 1;
      sheet.getRange(i + 2, mulai, 1, jumlahKolom).setValues([[
        f.tanggal, f.noBukti,
        f.yangMenyerahkan, f.jabatanMenyerahkan,
        f.yangMenerima, f.jabatanMenerima,
        f.mengetahui, f.jabatanMengetahui,
        f.uraianKebutuhan,
        f.jumlahDana,
        terbilangRupiah_(f.jumlahDana) + ' Rupiah'
      ]]);
      break;
    }
  }
}

function markKuitansiPrinted_(noKuitansi) {
  if (!noKuitansi) return { status: 'error', message: 'Nomor kuitansi wajib diisi.' };

  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.KUITANSI);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { status: 'error', message: 'Data kuitansi kosong.' };

  const colStatus = KUITANSI_HEADERS.indexOf('Status Cetak') + 1;
  const vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === String(noKuitansi).trim()) {
      sheet.getRange(i + 2, colStatus).setValue('Sudah Dicetak');
      return { status: 'success', message: 'Status cetak kuitansi diperbarui.' };
    }
  }

  return { status: 'error', message: 'Nomor kuitansi tidak ditemukan.' };
}

function syncRekapDanaManual_() {
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  recalculateDanaMasukSaldo_(ss);
  syncRekapDanaSheet_(ss);
  return {
    status: 'success',
    message: 'Rekapitulasi Dana berhasil disinkronkan.',
    keuangan: buildKeuanganPayload_(ss)
  };
}

// Nomor kolom -> huruf (1 = A, 11 = K, 27 = AA)
function hurufKolom_(n) {
  let h = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    h = String.fromCharCode(65 + m) + h;
    n = Math.floor((n - 1) / 26);
  }
  return h;
}

function recalculateDanaMasukSaldo_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.DANA_MASUK);
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  const kJumlah = DANA_MASUK_HEADERS.indexOf('Jumlah Dana') + 1;
  const kSaldo = DANA_MASUK_HEADERS.indexOf('Saldo Dana') + 1;
  const hJumlah = hurufKolom_(kJumlah);
  const hSaldo = hurufKolom_(kSaldo);

  const formulas = [];
  for (let r = 2; r <= lastRow; r++) {
    formulas.push([r === 2 ? '=' + hJumlah + '2' : '=' + hSaldo + (r - 1) + '+' + hJumlah + r]);
  }
  sheet.getRange(2, kSaldo, formulas.length, 1).setFormulas(formulas);
}

function renumberSheetColumnA_(sheet) {
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  const nums = [];
  for (let r = 2; r <= lastRow; r++) {
    nums.push([r - 1]);
  }
  sheet.getRange(2, 1, nums.length, 1).setValues(nums);
}

function syncRekapDanaSheet_(ss) {
  const sheetRekap = ss.getSheetByName(SHEET_NAMES.REKAP_DANA);
  if (!sheetRekap) return;

  const masukRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DANA_MASUK));
  const keluarRows = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.DANA_KELUAR));

  const totalMasuk = masukRows.reduce((sum, r) => sum + parseNumberSafe_(r['Jumlah Dana']), 0);
  const totalKeluar = keluarRows.reduce((sum, r) => sum + parseNumberSafe_(r['Jumlah Dana']), 0);
  const saldoAkhir = totalMasuk - totalKeluar;
  const nowStr = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');

  const monthMap = {};
  masukRows.forEach(r => {
    const ym = formatDateISO_(r.Tanggal).slice(0, 7) || 'Tanpa Tanggal';
    if (!monthMap[ym]) monthMap[ym] = { masuk: 0, keluar: 0 };
    monthMap[ym].masuk += parseNumberSafe_(r['Jumlah Dana']);
  });
  keluarRows.forEach(r => {
    const ym = formatDateISO_(r.Tanggal).slice(0, 7) || 'Tanpa Tanggal';
    if (!monthMap[ym]) monthMap[ym] = { masuk: 0, keluar: 0 };
    monthMap[ym].keluar += parseNumberSafe_(r['Jumlah Dana']);
  });

  const rows = [
    [1, 'TOTAL KESELURUHAN KAS / DANA', totalMasuk, totalKeluar, saldoAkhir, nowStr]
  ];

  const sortedMonths = Object.keys(monthMap).sort();
  let runningSaldo = 0;
  sortedMonths.forEach((ym, idx) => {
    const m = monthMap[ym];
    runningSaldo += (m.masuk - m.keluar);
    rows.push([
      idx + 2,
      'Periode Bulan ' + ym,
      m.masuk,
      m.keluar,
      runningSaldo,
      nowStr
    ]);
  });

  if (sheetRekap.getLastRow() > 1) {
    sheetRekap.getRange(2, 1, sheetRekap.getLastRow() - 1, REKAP_DANA_HEADERS.length).clearContent();
  }
  if (rows.length > 0) {
    sheetRekap.getRange(2, 1, rows.length, REKAP_DANA_HEADERS.length).setValues(rows);
  }
}

/**
 * ============================================================================
 * HELPER FUNCTIONS (STRUKTUR SHEET, STATISTIK, DRIVE UPLOAD, FORMATTER)
 * ============================================================================
 */

/**
 * ============================================================================
 * LINK PENGIRIM BEBAS, FOTO PROFIL, TAHUN AKTIF & KEPEGAWAIAN
 * ============================================================================
 */

function getWebAppUrl() {
  return ScriptApp.getService().getUrl();
}

/** Nomor baris user (mulai dari 2), atau 0 bila tidak ditemukan. */
function findUserRow_(sheet, username) {
  const target = String(username || '').trim().toLowerCase();
  const col = getHeaderNames_(sheet).indexOf('Username');
  if (!target || col === -1 || sheet.getLastRow() < 2) return 0;
  const values = sheet.getRange(2, col + 1, sheet.getLastRow() - 1, 1).getValues();
  const i = values.findIndex(r => String(r[0]).trim().toLowerCase() === target);
  return i === -1 ? 0 : i + 2;
}

function saveFotoUser_(oldUsername, username, dataUrl) {
  // Satu sel spreadsheet menampung maksimal 50.000 karakter
  if (!/^data:image\/jpeg;base64,/.test(dataUrl) || dataUrl.length > 49000) {
    throw new Error('Foto tidak valid atau terlalu besar.');
  }
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  const row = findUserRow_(sheet, username) || findUserRow_(sheet, oldUsername);
  if (!row) throw new Error('User tidak ditemukan.');
  sheet.getRange(row, ensureUserFotoColumn_(sheet)).setValue(dataUrl);
  return true;
}

function getDataTambahan_(username) {
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  const users = ss.getSheetByName(SHEET_NAMES.USERS);
  const row = findUserRow_(users, username);
  const sheetKaryawan = ss.getSheetByName(SHEET_NAMES.KARYAWAN);
  ensureKaryawanRiwayatColumn_(sheetKaryawan);
  isiMasaKerjaSheet_(sheetKaryawan);
  const karyawan = sheetKaryawan
    .getDataRange().getDisplayValues().slice(1)
    .filter(r => r[0])
    .map(r => ({ id: r[0], nama: r[1], jabatan: r[2], masa: r[3], tmt: r[4], unit: r[5], riwayat: parseRiwayat_(r[6]), perpanjang: r[7] || '' }));

  return {
    karyawan: karyawan,
    tahunAktif: tahunAktifServer_(),
    tahunMeta: bacaTahun_(ss),
    foto: row ? String(users.getRange(row, ensureUserFotoColumn_(users)).getValue()) : ''
  };
}

/**
 * ============================================================================
 * SHEET "TAHUN AKTIF"  (A: Tahun | B: Keterangan | C: Periode | D: Status | E: Akses Input)
 *  - Status      : Aktif / Arsip   (hanya satu tahun Aktif; tidak ada baris Aktif = mode Semua Tahun)
 *  - Akses Input : Terbuka / Tertutup (tahun Aktif selalu Terbuka; saat tahun diaktifkan, tahun lain otomatis Tertutup)
 * Halaman Setting Tahun Aktif membaca dan menulis langsung ke sheet ini.
 * ============================================================================
 */
function bacaTahun_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.TAHUN_AKTIF);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues()
    .map(r => ({
      tahun: String(r[0]).trim(),
      keterangan: String(r[1]).trim(),
      periode: String(r[2]).trim(),
      status: /^aktif$/i.test(String(r[3]).trim()) ? 'Aktif' : 'Arsip',
      akses: /^(terkunci|tertutup|tutup)$/i.test(String(r[4]).trim()) ? 'Tertutup' : 'Terbuka'
    }))
    .filter(r => /^\d{4}$/.test(r.tahun));
}

function tahunAktifServer_() {
  const ss = getDatabaseSpreadsheet_();
  const baris = bacaTahun_(ss);
  if (!baris.length) return PropertiesService.getScriptProperties().getProperty('TAHUN_AKTIF') || 'ALL';
  const aktif = baris.find(r => r.status === 'Aktif');
  return aktif ? aktif.tahun : 'ALL';
}

function tahunTerkunci_(ss, tahun) {
  const r = bacaTahun_(ss).find(x => x.tahun === String(tahun));
  return !!r && r.akses === 'Tertutup' && r.status !== 'Aktif';
}

function periodeBawaan_(tahun) {
  return 'Januari - Desember ' + tahun;
}

/** Isi awal sheet "Tahun Aktif" dari tahun yang sudah ada di data surat (hanya bila sheet masih kosong). */
function siapkanTahunSheet_(ss) {
  const sheet = ss.getSheetByName(SHEET_NAMES.TAHUN_AKTIF);
  if (!sheet || sheet.getLastRow() > 1) return;
  const tahun = {};
  tahun[Utilities.formatDate(new Date(), TIMEZONE, 'yyyy')] = true;
  const prop = PropertiesService.getScriptProperties().getProperty('TAHUN_AKTIF') || 'ALL';
  if (/^\d{4}$/.test(prop)) tahun[prop] = true;
  getAllSuratSheetNames_().forEach(n => {
    readSheetObjects_(ss.getSheetByName(n)).forEach(r => {
      const y = String(formatDateISO_(r.Tanggal_Diterima || r.Tanggal)).slice(0, 4);
      if (/^\d{4}$/.test(y)) tahun[y] = true;
    });
  });
  const baris = Object.keys(tahun).sort().reverse().map(y => [
    y,
    y === prop ? 'Periode Persuratan E-Surat Unigha Tahun ' + y : 'Arsip Surat Masuk & Keluar Tahun ' + y,
    periodeBawaan_(y),
    y === prop ? 'Aktif' : 'Arsip',
    (y === prop || !/^\d{4}$/.test(prop)) ? 'Terbuka' : 'Tertutup'
  ]);
  sheet.getRange(2, 1, baris.length, 5).setNumberFormat('@').setValues(baris);
}

function tulisBarisTahun_(ss, r) {
  const sheet = ss.getSheetByName(SHEET_NAMES.TAHUN_AKTIF);
  const nilai = [[r.tahun, r.keterangan, r.periode, r.status, r.akses]];
  const last = sheet.getLastRow();
  let baris = 0;
  if (last > 1) {
    const kolomA = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
    const i = kolomA.findIndex(x => String(x[0]).trim() === r.tahun);
    if (i > -1) baris = i + 2;
  }
  if (!baris) baris = last + 1;
  sheet.getRange(baris, 1, 1, 5).setNumberFormat('@').setValues(nilai);
}

function setTahunAktif_(tahun) {
  tahun = String(tahun || '');
  if (!/^(ALL|\d{4})$/.test(tahun)) throw new Error('Tahun tidak valid.');
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const baris = bacaTahun_(ss);
    if (tahun !== 'ALL' && !baris.some(r => r.tahun === tahun)) {
      baris.push({ tahun: tahun, keterangan: 'Periode Persuratan E-Surat Unigha Tahun ' + tahun, periode: periodeBawaan_(tahun), status: 'Arsip', akses: 'Tertutup' });
    }
    baris.forEach(r => {
      r.status = (r.tahun === tahun) ? 'Aktif' : 'Arsip';
      // Tahun diaktifkan = Terbuka; semua tahun lain otomatis Tertutup (mode Semua Tahun: tidak diubah)
      if (r.status === 'Aktif') r.akses = 'Terbuka';
      else if (tahun !== 'ALL') r.akses = 'Tertutup';
      tulisBarisTahun_(ss, r);
    });
    PropertiesService.getScriptProperties().setProperty('TAHUN_AKTIF', tahun);
    SpreadsheetApp.flush();
    return { status: 'success', tahunAktif: tahun, tahunMeta: bacaTahun_(ss) };
  });
}

/** Tambah / ubah satu baris tahun. d = { tahun, keterangan, periode, akses } */
function saveTahun_(d) {
  d = d || {};
  const tahun = String(d.tahun || '').trim();
  if (!/^\d{4}$/.test(tahun) || +tahun < 2000 || +tahun > 2100) return { status: 'error', message: 'Isi tahun 4 digit antara 2000 dan 2100.' };
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const lama = bacaTahun_(ss).find(r => r.tahun === tahun);
    if (d.mode === 'tambah' && lama) return { status: 'error', message: 'Tahun ' + tahun + ' sudah terdaftar.' };
    const aktif = !!lama && lama.status === 'Aktif';
    tulisBarisTahun_(ss, {
      tahun: tahun,
      keterangan: amankanTeks_(d.keterangan, 200) || (lama ? lama.keterangan : '') ||
        (aktif ? 'Periode Persuratan E-Surat Unigha Tahun ' + tahun : 'Arsip Surat Masuk & Keluar Tahun ' + tahun),
      periode: amankanTeks_(d.periode, 100) || (lama ? lama.periode : '') || periodeBawaan_(tahun),
      status: lama ? lama.status : 'Arsip',
      akses: aktif ? 'Terbuka' : (/^(terkunci|tertutup|tutup)$/i.test(String(d.akses || '')) ? 'Tertutup' : 'Terbuka')
    });
    SpreadsheetApp.flush();
    return { status: 'success', tahunMeta: bacaTahun_(ss) };
  });
}

function deleteTahun_(tahun) {
  tahun = String(tahun || '').trim();
  return denganKunci_(() => {
    const ss = getDatabaseSpreadsheet_();
    const r = bacaTahun_(ss).find(x => x.tahun === tahun);
    if (!r) return { status: 'error', message: 'Tahun tidak ditemukan.' };
    if (r.status === 'Aktif') return { status: 'error', message: 'Tahun aktif tidak dapat dihapus.' };
    const jumlah = getAllSuratSheetNames_().reduce((n, nama) => n + readSheetObjects_(ss.getSheetByName(nama))
      .filter(x => String(formatDateISO_(x.Tanggal_Diterima || x.Tanggal)).slice(0, 4) === tahun).length, 0);
    if (jumlah > 0) return { status: 'error', message: 'Tahun ' + tahun + ' masih memiliki ' + jumlah + ' surat, sehingga tidak dapat dihapus.' };
    const sheet = ss.getSheetByName(SHEET_NAMES.TAHUN_AKTIF);
    const kolomA = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    const i = kolomA.findIndex(x => String(x[0]).trim() === tahun);
    if (i > -1) sheet.deleteRow(i + 2);
    return { status: 'success', tahunMeta: bacaTahun_(ss) };
  });
}

/** Masa kerja: TMT sampai hari ini (Asia/Jakarta), contoh "17 tahun 3 bulan". */
function hitungMasaKerja_(tmt, hariIni) {
  const t = String(tmt || '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), y, bln, tgl;
  if (m) { y = +m[1]; bln = +m[2]; tgl = +m[3]; }
  else {
    m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (!m) return '';
    y = +m[3]; bln = +m[2]; tgl = +m[1];
  }
  const n = String(hariIni).split('-').map(Number);
  let total = (n[0] - y) * 12 + (n[1] - bln);
  if (n[2] < tgl) total--;
  if (total < 0) return '';
  const th = Math.floor(total / 12), bl = total % 12;
  return [th ? th + ' tahun' : '', (bl || !th) ? bl + ' bulan' : ''].filter(String).join(' ');
}

/** Kolom I diisi teks masa kerja (dihitung ulang setiap data disimpan atau dimuat). */
function isiMasaKerjaSheet_(sheet) {
  const kolom = KARYAWAN_HEADERS.length;
  const jumlah = sheet.getLastRow() - 1;
  if (jumlah < 1) return;
  const hariIni = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  const tmt = sheet.getRange(2, 5, jumlah, 1).getDisplayValues();
  const baru = tmt.map(r => [hitungMasaKerja_(r[0], hariIni)]);
  const rentang = sheet.getRange(2, kolom, jumlah, 1);
  const lama = rentang.getDisplayValues();
  if (lama.every((r, i) => r[0] === baru[i][0])) return;
  rentang.setNumberFormat('@');
  rentang.setValues(baru);
}

/** Riwayat jabatan disimpan sebagai teks JSON pada kolom ke-7 sheet Karyawan. */
function parseRiwayat_(teks) {
  try {
    const arr = JSON.parse(String(teks || '[]'));
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function bersihkanRiwayat_(arr) {
  return (Array.isArray(arr) ? arr : []).slice(0, 50).map(r => ({
    jabatan: amankanTeks_(r && r.jabatan, 150),
    unit: amankanTeks_(r && r.unit, 150),
    mulai: /^\d{4}$/.test(String(r && r.mulai)) ? String(r.mulai) : '',
    keluar: /^\d{4}$/.test(String(r && r.keluar)) ? String(r.keluar) : '',
    alasan: amankanTeks_(r && r.alasan, 200)
  }));
}

function ensureKaryawanRiwayatColumn_(sheet) {
  for (let kolom = 7; kolom <= KARYAWAN_HEADERS.length; kolom++) ensureKaryawanKolom_(sheet, kolom);
}

function ensureKaryawanKolom_(sheet, kolom) {
  if (sheet.getMaxColumns() < kolom) sheet.insertColumnsAfter(sheet.getMaxColumns(), kolom - sheet.getMaxColumns());
  if (!String(sheet.getRange(1, kolom).getValue() || '').trim()) {
    sheet.getRange(1, kolom).setValue(KARYAWAN_HEADERS[kolom - 1])
      .setBackground('#1e3a8a').setFontColor('#ffffff').setFontWeight('bold');
  }
}

function saveKaryawan_(data) {
  if (!data || !data.id || !data.nama) throw new Error('Nama karyawan wajib diisi.');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ss = getDatabaseSpreadsheet_();
    ensureDatabaseStructure_(ss);
    const sheet = ss.getSheetByName(SHEET_NAMES.KARYAWAN);
    ensureKaryawanRiwayatColumn_(sheet);
    const i = sheet.getDataRange().getDisplayValues().findIndex(r => r[0] === data.id);
    const row = i > 0 ? i + 1 : sheet.getLastRow() + 1;
    const range = sheet.getRange(row, 1, 1, 8);
    range.setNumberFormat('@'); // simpan sebagai teks, bukan rumus
    range.setValues([[data.id, data.nama, data.jabatan, data.masa, data.tmt, data.unit, JSON.stringify(bersihkanRiwayat_(data.riwayat)), amankanTeks_(data.perpanjang, 60)]]);
    isiMasaKerjaSheet_(sheet);
  } finally {
    lock.releaseLock();
  }
  return true;
}

function deleteKaryawan_(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.KARYAWAN);
    if (!sheet) return false;
    const i = sheet.getDataRange().getDisplayValues().findIndex(r => r[0] === id);
    if (i > 0) sheet.deleteRow(i + 1);
  } finally {
    lock.releaseLock();
  }
  return true;
}

function getDatabaseSpreadsheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function ensureDatabaseStructure_(ss) {
  // Pemeriksaan struktur sheet itu berat: cukup sekali tiap 10 menit
  const cache = CacheService.getScriptCache();
  const kunci = 'struktur_ok_' + ss.getId();
  if (cache.get(kunci)) return;
  periksaStruktur_(ss);
  cache.put(kunci, '1', 600);
}

function periksaStruktur_(ss) {
  const existingSheets = {};
  ss.getSheets().forEach(s => {
    existingSheets[s.getName()] = s;
  });

  getAllSuratSheetNames_().forEach(name => {
    if (existingSheets[name]) {
      migrateSuratSheet_(ss, existingSheets[name]);
      ensureSuratExtraColumns_(existingSheets[name]);
    }
  });

  Object.keys(SHEET_NAMES).forEach(key => {
    const name = SHEET_NAMES[key];
    const headers = HEADERS[key];
    let sheet = existingSheets[name];

    if (!sheet) {
      sheet = ss.insertSheet(name);
    }

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      formatHeaderRow_(sheet, headers.length, name);
    } else {
      const firstRow = sheet.getRange(1, 1, 1, Math.min(headers.length, sheet.getMaxColumns())).getValues()[0];
      const isEmptyHeader = firstRow.every(c => String(c || '').trim() === '');
      if (isEmptyHeader) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        formatHeaderRow_(sheet, headers.length, name);
      }
    }
  });

  migrateKeuanganSheets_(ss);
  ensureUserFotoColumn_(ss.getSheetByName(SHEET_NAMES.USERS));
  ensureUserEmailColumn_(ss.getSheetByName(SHEET_NAMES.USERS));   // kolom H (Email), setelah G (Foto)
  siapkanTahunSheet_(ss);
}

/**
 * Samakan judul & urutan kolom Dana Masuk, Dana Keluar dan Kuitansi dengan
 * struktur baru (Yang Menyerahkan / Yang Menerima / Mengetahui).
 * - Judul sudah sama persis  -> tidak melakukan apa pun (cepat).
 * - Judul lama / salah ketik -> data dipetakan per nama kolom lalu ditulis ulang.
 * Aman dijalankan berulang kali.
 */
function migrateKeuanganSheets_(ss) {
  [
    [SHEET_NAMES.DANA_MASUK, DANA_MASUK_HEADERS],
    [SHEET_NAMES.DANA_KELUAR, DANA_KELUAR_HEADERS],
    [SHEET_NAMES.KUITANSI, KUITANSI_HEADERS]
  ].forEach(pair => migrateKeuanganSheet_(ss.getSheetByName(pair[0]), pair[1], pair[0]));
}

// Kunci pembanding judul kolom: huruf kecil tanpa spasi/titik/garis bawah, nama lama dipetakan ke nama baku
function kunciJudul_(h) {
  const k = String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const baku = KEUANGAN_ALIAS[k];
  return baku ? baku.toLowerCase().replace(/[^a-z0-9]/g, '') : k;
}

function migrateKeuanganSheet_(sheet, target, namaSheet) {
  if (!sheet || sheet.getLastRow() === 0) return;
  const lastCol = Math.max(sheet.getLastColumn(), target.length);
  const lastRow = sheet.getLastRow();
  const semua = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headerLama = semua[0].map(h => String(h).trim());

  // Sudah sesuai target (kolom lain di kanan harus kosong)
  const sama = target.every((h, i) => headerLama[i] === h) &&
    headerLama.slice(target.length).every(h => h === '');
  if (sama) return;

  // Peta: judul baku -> indeks kolom lama
  const peta = {};
  headerLama.forEach((h, i) => {
    const k = kunciJudul_(h);
    if (k && peta[k] === undefined) peta[k] = i;
  });
  const idxJenis = peta[kunciJudul_('Jenis Transaksi')];
  const idxPihakLama = headerLama.findIndex(h => /^pihak[_ ]?terkait$/i.test(h));

  const baris = [];
  for (let r = 1; r < semua.length; r++) {
    const src = semua[r];
    if (src.every(c => c === '' || c === null)) continue;
    const row = target.map(h => (peta[kunciJudul_(h)] !== undefined ? src[peta[kunciJudul_(h)]] : ''));
    // Kuitansi lama hanya punya "Pihak_Terkait": isi ke kolom yang sesuai jenis transaksinya
    if (namaSheet === SHEET_NAMES.KUITANSI && idxPihakLama !== -1 && src[idxPihakLama] !== '') {
      const masuk = idxJenis !== undefined && String(src[idxJenis]).trim() === 'Dana Masuk';
      const kolom = target.indexOf(masuk ? 'Yang Menyerahkan' : 'Yang Menerima');
      if (!row[kolom]) row[kolom] = src[idxPihakLama];
    }
    baris.push(row);
  }

  // Data lama tanpa No. Bukti diberi nomor urut (BKM-001 / BKK-001) mengikuti kolom No
  const awalanBukti = namaSheet === SHEET_NAMES.DANA_MASUK ? AWALAN_BUKTI_MASUK
    : (namaSheet === SHEET_NAMES.DANA_KELUAR ? AWALAN_BUKTI_KELUAR : '');
  if (awalanBukti) {
    const kBukti = target.indexOf('No. Bukti');
    const kNo = target.indexOf('No');
    baris.forEach((row, i) => {
      if (!String(row[kBukti] || '').trim()) row[kBukti] = formatNomor_(awalanBukti, Number(row[kNo]) || (i + 1));
    });
  }

  // Tulis ulang: bersihkan area lama, lalu judul + data baru
  sheet.getRange(1, 1, Math.max(lastRow, 2), lastCol).clearContent();
  sheet.getRange(1, 1, 1, target.length).setValues([target]);
  if (baris.length) sheet.getRange(2, 1, baris.length, target.length).setValues(baris);
  formatHeaderRow_(sheet, target.length, namaSheet);
  if (namaSheet === SHEET_NAMES.DANA_MASUK) recalculateDanaMasukSaldo_(sheet.getParent());
  Logger.log('Struktur kolom "' + namaSheet + '" diperbarui (' + baris.length + ' baris dipertahankan).');
}

/** Jalankan SEKALI dari editor Apps Script bila ingin memperbarui kolom keuangan tanpa membuka aplikasi. */
function migrasiKolomKeuangan() {
  pastikanPemilik_();
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  recalculateDanaMasukSaldo_(ss);
  syncRekapDanaSheet_(ss);
  Logger.log('Kolom Dana Masuk, Dana Keluar & Kuitansi sudah sesuai struktur baru.');
}

/** Nomor kolom "Foto" di sheet Users; ditambahkan di ujung kanan bila belum ada. */
function ensureUserFotoColumn_(sheet) {
  const headers = getHeaderNames_(sheet);
  const idx = headers.indexOf('Foto');
  if (idx !== -1) return idx + 1;
  const col = headers.length + 1;
  if (sheet.getMaxColumns() < col) sheet.insertColumnAfter(sheet.getMaxColumns());
  sheet.getRange(1, col).setValue('Foto')
    .setBackground('#1e3a8a')
    .setFontColor('#ffffff')
    .setFontWeight('bold');
  return col;
}

/** Nomor kolom "Email" di sheet Users (kolom H, setelah Foto); ditambahkan bila belum ada. */
function ensureUserEmailColumn_(sheet) {
  ensureUserFotoColumn_(sheet);   // pastikan Foto (G) ada lebih dulu
  const headers = getHeaderNames_(sheet);
  const idx = headers.indexOf('Email');
  if (idx !== -1) return idx + 1;
  const col = headers.length + 1;
  if (sheet.getMaxColumns() < col) sheet.insertColumnAfter(sheet.getMaxColumns());
  sheet.getRange(1, col).setValue('Email')
    .setBackground('#1e3a8a')
    .setFontColor('#ffffff')
    .setFontWeight('bold');
  return col;
}

/** Nomor baris user berdasarkan kolom Email (mulai dari 2), atau 0 bila tidak ditemukan. */
function findUserRowByEmail_(sheet, email) {
  const target = String(email || '').trim().toLowerCase();
  const col = getHeaderNames_(sheet).indexOf('Email');
  if (!target || col === -1 || sheet.getLastRow() < 2) return 0;
  const values = sheet.getRange(2, col + 1, sheet.getLastRow() - 1, 1).getValues();
  const i = values.findIndex(r => String(r[0]).trim().toLowerCase() === target);
  return i === -1 ? 0 : i + 2;
}

/** Tambahkan di ujung kanan hanya kolom wajib yang belum ada (dicari berdasarkan nama). */
/** Ganti kolom lama Email_Pengguna menjadi Akun_Pengguna; isi lama (email) diubah menjadi nama akun. */
function migrasiAkunPenggunaSheet_(sheet) {
  if (!sheet || sheet.getLastRow() === 0) return;
  const headers = getHeaderNames_(sheet);
  const idx = headers.indexOf('Email_Pengguna');
  if (idx === -1 || headers.indexOf('Akun_Pengguna') !== -1) return;
  sheet.getRange(1, idx + 1).setValue('Akun_Pengguna');
  const last = sheet.getLastRow();
  if (last < 2) return;
  const petaEmail = {};
  readSheetObjects_(sheet.getParent().getSheetByName(SHEET_NAMES.USERS)).forEach(u => {
    const nama = String(u.Username || '').trim();
    if (!nama) return;
    petaEmail[nama.toLowerCase()] = nama;
    const em = String(u.Email || '').trim().toLowerCase();
    if (em) petaEmail[em] = nama;
  });
  const rng = sheet.getRange(2, idx + 1, last - 1, 1);
  rng.setValues(rng.getValues().map(r => {
    const v = String(r[0] || '').trim();
    return [v ? (petaEmail[v.toLowerCase()] || v) : ''];
  }));
}

function ensureSuratExtraColumns_(sheet) {
  if (!sheet || sheet.getLastRow() === 0) return;
  migrasiAkunPenggunaSheet_(sheet);
  const headers = getHeaderNames_(sheet);
  const missing = SURAT_HEADERS.filter(h => SURAT_OPTIONAL.indexOf(h) === -1 && headers.indexOf(h) === -1);
  if (!missing.length) return;

  const last = headers.length;
  const need = last + missing.length;
  if (sheet.getMaxColumns() < need) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), need - sheet.getMaxColumns());
  }
  sheet.getRange(1, last + 1, 1, missing.length).setValues([missing])
    .setBackground('#1e3a8a')
    .setFontColor('#ffffff')
    .setFontWeight('bold');
}

function getHeaderNames_(sheet) {
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
}

/** Susun nilai satu baris sesuai urutan kolom yang ada di sheet. */
function buildRow_(headers, obj) {
  return headers.map(h => (h && obj[h] !== undefined) ? obj[h] : '');
}

function rowToObject_(headers, row) {
  const obj = {};
  headers.forEach((h, i) => {
    if (obj[h] === undefined || obj[h] === '') obj[h] = row[i];
  });
  return obj;
}

/** Jalankan SEKALI dari editor: rapikan kolom ganda dan data Surat Masuk lama. */
function rapikanSheetSurat() {
  pastikanPemilik_();
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);

  getAllSuratSheetNames_().forEach(name => {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() <= 1) return;
    sheet.copyTo(ss).setName('Backup ' + name + ' ' + Date.now());

    // 1. Gabungkan kolom dengan judul sama (mis. Nama_Lampiran dua kali)
    let headers = getHeaderNames_(sheet);
    for (let j = headers.length - 1; j > 0; j--) {
      const awal = headers.indexOf(headers[j]);
      if (!headers[j] || awal === j) continue;
      for (let r = 2; r <= sheet.getLastRow(); r++) {
        const nilai = sheet.getRange(r, j + 1).getValue();
        if (nilai !== '' && sheet.getRange(r, awal + 1).getValue() === '') {
          sheet.getRange(r, awal + 1).setValue(nilai);
        }
      }
      sheet.deleteColumn(j + 1);
    }

    // 2. Unit = nama akun penginput; Link_Lampiran = URL Drive
    headers = getHeaderNames_(sheet);
    const kolom = h => headers.indexOf(h) + 1;
    for (let r = 2; r <= sheet.getLastRow(); r++) {
      const d = rowToObject_(headers, sheet.getRange(r, 1, 1, headers.length).getValues()[0]);
      if (String(d.Unit) === 'Surat Masuk' && d.Input_Oleh) {
        sheet.getRange(r, kolom('Unit')).setValue(d.Input_Oleh);
      }
      const link = String(d.Link_Lampiran || '').trim();
      if (link && !/^https?:\/\//i.test(link)) {
        if (!d.Nama_Lampiran) sheet.getRange(r, kolom('Nama_Lampiran')).setValue(link);
        const url = cariUrlLampiran_(sanitizeFileName_(d.No_Agenda) + '_' + sanitizeFileName_(link));
        sheet.getRange(r, kolom('Link_Lampiran')).setValue(url);
        if (!url) Logger.log(name + ' baris ' + r + ': berkas "' + link + '" tidak ada di Drive, unggah ulang.');
      }
    }
  });
}

function cariUrlLampiran_(namaFile) {
  const files = getUploadFolder_().getFilesByName(namaFile);
  return files.hasNext() ? files.next().getUrl() : '';
}

/** Jalankan dari editor untuk memberi izin Drive dan memeriksa folder unggahan. */
function tesUnggahDrive() {
  pastikanPemilik_();
  const folder = getUploadFolder_();
  folder.createFile('tes-unggah.txt', 'ok').setTrashed(true);
  Logger.log('Unggah berhasil ke folder: ' + folder.getName() + ' (' + folder.getUrl() + ')');
}

function syncStatistikSheet_(ss) {
  const sheetStat = ss.getSheetByName(SHEET_NAMES.STATISTIK);
  if (!sheetStat) return;

  const allDocs = getAllSuratSheetNames_().reduce((acc, sName) => {
    return acc.concat(readSheetObjects_(ss.getSheetByName(sName)));
  }, []);

  const codes = [
    'Unigha-A', 'Unigha-B', 'Unigha-C', 'Unigha-R',
    'Unigha-Q', 'Unigha-T', 'MoU', 'SPPD', 'SPT', 'SPK', 'S-Kep'
  ];

  const nowStr = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');

  const statRows = codes.map(code => {
    const cLower = code.toLowerCase();
    let jMasuk = 0;
    let jKeluar = 0;

    allDocs.forEach(d => {
      if (String(d.Kode_Surat || '').trim().toLowerCase() === cLower) {
        if (String(d.Jenis || '').trim().toLowerCase() === 'masuk') {
          jMasuk++;
        } else {
          jKeluar++;
        }
      }
    });

    return [code, code, jMasuk, jKeluar, jMasuk + jKeluar, nowStr];
  });

  if (sheetStat.getLastRow() > 1) {
    sheetStat.getRange(2, 1, sheetStat.getLastRow() - 1, HEADERS.STATISTIK.length).clearContent();
  }
  if (statRows.length > 0) {
    sheetStat.getRange(2, 1, statRows.length, HEADERS.STATISTIK.length).setValues(statRows);
  }
}

function formatHeaderRow_(sheet, colCount, sheetName) {
  const isDanaSheet = (sheetName === SHEET_NAMES.DANA_MASUK || sheetName === SHEET_NAMES.DANA_KELUAR || sheetName === SHEET_NAMES.KUITANSI);
  const bgColor = isDanaSheet ? '#00ff00' : '#1e3a8a';
  const fontColor = isDanaSheet ? '#000000' : '#ffffff';

  sheet.getRange(1, 1, 1, colCount)
    .setBackground(bgColor)
    .setFontColor(fontColor)
    .setFontWeight('bold');
  sheet.setFrozenRows(1);
}

function readSheetObjects_(sheet) {
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) return [];

  const data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = data[0].map(h => String(h).trim());
  const rows = [];

  for (let i = 1; i < data.length; i++) {
    const obj = {};
    let hasContent = false;
    for (let j = 0; j < headers.length; j++) {
      // Judul ganda: jangan timpa nilai terisi dengan sel kosong
      if (obj[headers[j]] === undefined || obj[headers[j]] === '') obj[headers[j]] = data[i][j];
      if (data[i][j] !== '' && data[i][j] !== null) hasContent = true;
    }
    if (hasContent) rows.push(obj);
  }
  return rows;
}

function appendNotification_(ss, title, desc) {
  const sheet = ss.getSheetByName(SHEET_NAMES.NOTIF);
  if (!sheet) return;
  const now = new Date();
  const timeWib = Utilities.formatDate(now, TIMEZONE, 'HH:mm') + ' WIB';
  const ts = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  sheet.appendRow(['NTF-' + Date.now().toString().slice(-5), title, desc, timeWib, false, ts]);
}

/**
 * ============================================================================
 * MODUL BERKAS / FOTO LAMPIRAN (Google Drive)
 * Folder tujuan  :  ROOT_FOLDER_ID (e-Surat Unigha > Dokumen)
 * Nama berkas    :  <No_Agenda>_<nama asli>   contoh: SM-0007_Surat-Undangan.pdf
 * ============================================================================
 */

/**
 * Bersihkan nama berkas agar aman untuk Drive: buang path, karakter terlarang,
 * spasi menjadi "-", batasi panjang (ekstensi dipertahankan).
 */
function sanitizeFileName_(name) {
  let s = String(name === undefined || name === null ? '' : name);
  s = s.split(/[\\\/]/).pop();
  s = s.replace(/[\u0000-\u001f\u007f]/g, '')
       .replace(/[<>:"|?*#%&'`~^{}\[\]]/g, '')
       .replace(/\s+/g, '-')
       .replace(/-{2,}/g, '-')
       .replace(/^[.\-_]+/, '')
       .trim();

  const MAX = 120;
  if (s.length > MAX) {
    const m = s.match(/\.([A-Za-z0-9]{1,5})$/);
    const ext = m ? '.' + m[1] : '';
    s = s.slice(0, MAX - ext.length).replace(/\.[A-Za-z0-9]{1,5}$/, '') + ext;
  }
  return s;
}

/** Satu-satunya folder tujuan lampiran: ROOT_FOLDER_ID (e-Surat Unigha > Dokumen). */
function getUploadFolder_() {
  let folder;
  try {
    folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
    folder.getName(); // memastikan folder benar-benar bisa diakses
  } catch (e) {
    throw new Error('Folder Drive (ROOT_FOLDER_ID) tidak dapat diakses: ' + extractErrorMessage_(e));
  }
  if (folder.isTrashed()) {
    throw new Error('Folder Dokumen berada di Sampah Drive. Pulihkan folder tersebut.');
  }
  return folder;
}

/**
 * Simpan berkas base64 (data URL) ke Drive.
 * Mengembalikan { ok, url, id, name, mime, size } atau { ok:false, error }.
 */
function saveLampiranToDrive_(dataUrl, originalName, noAgenda) {
  try {
    const raw = String(dataUrl || '');
    const comma = raw.indexOf(',');
    if (!/^data:/i.test(raw) || comma < 0) {
      return { ok: false, error: 'Format berkas tidak valid.' };
    }

    const header = raw.slice(0, comma);
    const base64 = raw.slice(comma + 1).replace(/\s+/g, '');
    if (!base64) return { ok: false, error: 'Isi berkas kosong.' };

    // Jenis berkas: dari mime; jika tidak dikenal, dari ekstensi nama file
    const mimeMatch = header.match(/^data:([^;,]*)/i);
    let mimeType = mimeMatch ? mimeMatch[1].trim().toLowerCase() : '';
    const MIME_ALIAS = { 'image/jpg': 'image/jpeg', 'image/pjpeg': 'image/jpeg', 'application/x-pdf': 'application/pdf' };
    mimeType = MIME_ALIAS[mimeType] || mimeType;

    let baseName = sanitizeFileName_(originalName) || 'Lampiran';
    const extMatch = baseName.match(/\.([A-Za-z0-9]+)$/);
    const extFromName = extMatch ? extMatch[1].toLowerCase() : '';
    if (!UPLOAD_EXT_BY_MIME[mimeType]) {
      mimeType = UPLOAD_MIME_BY_EXT[extFromName] || '';
    }
    if (!mimeType) {
      return { ok: false, error: 'Jenis berkas tidak didukung. Gunakan PDF, DOC/DOCX, JPG, PNG, WEBP, atau GIF.' };
    }

    // Pastikan ekstensi sesuai isi berkas
    const properExt = UPLOAD_EXT_BY_MIME[mimeType];
    const sameKind = extFromName && UPLOAD_MIME_BY_EXT[extFromName] === mimeType;
    if (!sameKind) {
      baseName = baseName.replace(/\.[A-Za-z0-9]+$/, '') + '.' + properExt;
    }

    // Cek ukuran dari panjang base64 sebelum didecode (hemat memori)
    const perkiraanBytes = Math.floor(base64.length * 3 / 4);
    if (perkiraanBytes > MAX_UPLOAD_BYTES) {
      return { ok: false, error: 'Ukuran berkas melebihi ' + Math.round(MAX_UPLOAD_BYTES / 1048576) + ' MB.' };
    }

    let bytes;
    try {
      bytes = Utilities.base64Decode(base64);
    } catch (decodeErr) {
      bytes = Utilities.base64DecodeWebSafe(base64);
    }
    if (!bytes || bytes.length === 0) return { ok: false, error: 'Isi berkas kosong.' };
    if (bytes.length > MAX_UPLOAD_BYTES) {
      return { ok: false, error: 'Ukuran berkas melebihi ' + Math.round(MAX_UPLOAD_BYTES / 1048576) + ' MB.' };
    }

    const prefix = sanitizeFileName_(noAgenda) || ('Lampiran-' + Date.now());
    const finalName = prefix + '_' + baseName;
    const blob = Utilities.newBlob(bytes, mimeType, finalName);

    let file;
    try {
      file = getUploadFolder_().createFile(blob);
    } catch (driveErr) {
      Logger.log('createFile gagal: ' + driveErr);
      return {
        ok: false,
        error: 'Berkas gagal disimpan ke folder Dokumen: ' + extractErrorMessage_(driveErr) +
          ' (pastikan Web App dideploy dengan "Execute as: Me", pemilik folder punya akses Editor, ' +
          'dan izin Drive sudah diberikan lewat menjalankan tesUnggahDrive).'
      };
    }

    // Berbagi hanya pelengkap: kegagalan di sini tidak boleh membatalkan unggahan
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Kebijakan Workspace bisa melarang berbagi publik -> batasi ke domain
      try {
        file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (shareErr2) {
        Logger.log('Gagal mengatur berbagi berkas: ' + shareErr2);
      }
    }

    return {
      ok: true,
      url: file.getUrl(),
      id: file.getId(),
      name: finalName,
      mime: mimeType,
      size: bytes.length
    };
  } catch (e) {
    Logger.log('Gagal unggah lampiran ke Drive: ' + e);
    return { ok: false, error: 'Berkas gagal disimpan ke Google Drive: ' + extractErrorMessage_(e) };
  }
}

/** Ambil ID berkas dari URL Drive (drive.google.com/file/d/ID/..., ?id=ID, docs.google.com/.../d/ID). */
function extractDriveFileId_(url) {
  const m = String(url || '').match(/(?:\/d\/|[?&]id=)([-\w]{20,})/);
  return m ? m[1] : '';
}

/** Aman: hanya berkas yang berada di dalam folder penyimpanan E-Surat yang boleh dibaca/dihapus lewat sistem. */
function isInsideUploadFolder_(file) {
  const rootIds = [getUploadFolder_().getId()];
  let level = [];
  const first = file.getParents();
  while (first.hasNext()) level.push(first.next());
  for (let depth = 0; depth < 5 && level.length; depth++) {
    const next = [];
    for (let i = 0; i < level.length; i++) {
      if (rootIds.indexOf(level[i].getId()) > -1) return true;
      const up = level[i].getParents();
      while (up.hasNext()) next.push(up.next());
    }
    level = next;
  }
  return false;
}

/** Fallback tampil: kirim isi berkas (base64) ke browser jika tautan Drive tidak bisa dibuka langsung. */
function getLampiranData_(fileId) {
  try {
    const id = String(fileId || '').trim();
    if (!/^[-\w]{20,}$/.test(id)) return { status: 'error', message: 'ID berkas tidak valid.' };

    const file = DriveApp.getFileById(id);
    if (!isInsideUploadFolder_(file)) {
      return { status: 'error', message: 'Berkas bukan bagian dari folder E-Surat.' };
    }
    if (file.getSize() > MAX_INLINE_VIEW_BYTES) {
      return { status: 'error', url: file.getUrl(), message: 'Berkas terlalu besar untuk ditampilkan langsung. Gunakan tombol Buka di Drive.' };
    }

    const blob = file.getBlob();
    const mime = blob.getContentType();
    return {
      status: 'success',
      name: file.getName(),
      url: file.getUrl(),
      mime: mime,
      dataUrl: 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    return { status: 'error', message: extractErrorMessage_(e) };
  }
}

/** Pindahkan berkas lampiran ke Trash (hanya jika berada di folder E-Surat). */
function trashLampiran_(url) {
  try {
    const id = extractDriveFileId_(url);
    if (!id) return false;
    const file = DriveApp.getFileById(id);
    if (!isInsideUploadFolder_(file)) return false;
    file.setTrashed(true);
    return true;
  } catch (e) {
    Logger.log('Gagal memindahkan lampiran ke Trash: ' + e);
    return false;
  }
}

/**
 * Jalankan sekali manual (opsional): mengisi kolom Nama_Lampiran untuk surat lama
 * yang lampirannya sudah berupa tautan Drive.
 */
function isiNamaLampiranLama() {
  pastikanPemilik_();
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  let terisi = 0;
  getAllSuratSheetNames_().forEach(name => {
    const sheet = ss.getSheetByName(name);
    const lastRow = sheet ? sheet.getLastRow() : 0;
    if (lastRow <= 1) return;
    const headers = getHeaderNames_(sheet);
    const kolomNama = headers.indexOf('Nama_Lampiran') + 1;
    const links = sheet.getRange(2, headers.indexOf('Link_Lampiran') + 1, lastRow - 1, 1).getValues();
    const names = sheet.getRange(2, kolomNama, lastRow - 1, 1).getValues();
    links.forEach((row, i) => {
      const id = extractDriveFileId_(row[0]);
      if (id && !String(names[i][0] || '').trim()) {
        try {
          names[i][0] = DriveApp.getFileById(id).getName();
          terisi++;
        } catch (e) {
          Logger.log('Lewati ' + name + ' baris ' + (i + 2) + ': ' + e);
        }
      }
    });
    sheet.getRange(2, kolomNama, names.length, 1).setValues(names);
  });
  Logger.log('Nama_Lampiran terisi: ' + terisi);
}

function formatDateISO_(val) {
  if (!val) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return dmyMatch[3] + '-' + dmyMatch[2].padStart(2, '0') + '-' + dmyMatch[1].padStart(2, '0');
  }
  return str;
}

function parseNumberSafe_(val) {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (!val) return 0;

  let str = String(val).replace(/Rp|\s/gi, '').trim();
  if (/^\-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(str)) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else {
    str = str.replace(/[^0-9.-]+/g, '');
  }

  const num = Number(str);
  return isNaN(num) ? 0 : num;
}

function formatRupiah_(num) {
  const n = parseNumberSafe_(num);
  return 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function terbilangRupiah_(nilai) {
  const angka = Math.floor(Math.abs(parseNumberSafe_(nilai)));
  if (angka === 0) return 'Nol';

  const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  function sebut(n) {
    n = Math.floor(n);
    if (n < 12) return satuan[n];
    if (n < 20) return sebut(n - 10) + ' Belas';
    if (n < 100) return sebut(Math.floor(n / 10)) + ' Puluh' + (n % 10 ? ' ' + sebut(n % 10) : '');
    if (n < 200) return 'Seratus' + (n % 100 ? ' ' + sebut(n % 100) : '');
    if (n < 1000) return sebut(Math.floor(n / 100)) + ' Ratus' + (n % 100 ? ' ' + sebut(n % 100) : '');
    if (n < 2000) return 'Seribu' + (n % 1000 ? ' ' + sebut(n % 1000) : '');
    if (n < 1000000) return sebut(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 ? ' ' + sebut(n % 1000) : '');
    if (n < 1000000000) return sebut(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 ? ' ' + sebut(n % 1000000) : '');
    if (n < 1000000000000) return sebut(Math.floor(n / 1000000000)) + ' Miliar' + (n % 1000000000 ? ' ' + sebut(n % 1000000000) : '');
    return sebut(Math.floor(n / 1000000000000)) + ' Triliun' + (n % 1000000000000 ? ' ' + sebut(n % 1000000000000) : '');
  }

  return sebut(angka).replace(/\s+/g, ' ').trim();
}

function getNextSequentialNumber_(sheet) {
  if (!sheet) return 1;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 1;
  const nums = sheet.getRange(2, 1, lastRow - 1, 1).getValues()
    .map(r => parseNumberSafe_(r[0]))
    .filter(n => n > 0);
  if (nums.length === 0) return lastRow;
  return Math.max.apply(null, nums) + 1;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function extractErrorMessage_(err) {
  return err && err.message ? err.message : String(err);
}

/**
 * Jalankan fungsi ini sekali secara manual di editor Apps Script untuk sinkronisasi sheet, keuangan & statistik awal
 */
function setupDatabaseAwal() {
  pastikanPemilik_();
  const ss = getDatabaseSpreadsheet_();
  ensureDatabaseStructure_(ss);
  recalculateDanaMasukSaldo_(ss);
  syncRekapDanaSheet_(ss);
  syncStatistikSheet_(ss);
  Logger.log('Sinkronisasi struktur database, keuangan & statistik E-Surat UNIGHA selesai: ' + ss.getName());
}

/** ===== Lupa kata sandi: kode 6 angka dikirim ke email akun (berlaku 10 menit) ===== */
function mintaKodeSandi(id) {
  const pesan = { status: 'success', message: 'Jika akun terdaftar dan punya email, kode sudah dikirim.' };
  const kunci = String(id || '').trim().toLowerCase();
  if (!kunci || !batasiLaju_('minta_' + digestHex_(kunci).slice(0, 20), 3, 600)) return pesan;
  const akun = cariAkunPengirim_(kunci);
  const email = akun ? emailAkun_(akun) : '';
  if (!email) return pesan;
  const kode = String(parseInt(digestHex_(Utilities.getUuid()).slice(0, 8), 16) % 1000000).padStart(6, '0');
  CacheService.getScriptCache().put('otp_' + digestHex_(kunci), JSON.stringify({ kode: kode, user: String(akun.Username), coba: 0 }), 600);
  MailApp.sendEmail(email, 'Kode ubah kata sandi E-Surat UNIGHA', 'Kode Anda: ' + kode + '\nBerlaku 10 menit. Abaikan bila Anda tidak memintanya.');
  return pesan;
}

function gantiSandi(id, kode, baru) {
  return denganKunci_(() => {
    const cache = CacheService.getScriptCache();
    const k = 'otp_' + digestHex_(String(id || '').trim().toLowerCase());
    const salah = { status: 'error', message: 'Kode salah atau kedaluwarsa.' };
    const d = JSON.parse(cache.get(k) || 'null');
    if (!d || d.coba >= 5) return salah;
    if (d.kode !== String(kode || '').trim()) { d.coba++; cache.put(k, JSON.stringify(d), 600); return salah; }
    const akun = cariAkun_(d.user);
    const pw = String(baru || '');
    const pengirim = String(akun.Role).trim().toLowerCase() === 'pengirim';
    if (/\s/.test(pw) || (pengirim ? pw.length !== 6 : pw.length < 6)) {
      return { status: 'error', message: pengirim ? 'Kata sandi harus tepat 6 karakter.' : 'Kata sandi minimal 6 karakter, tanpa spasi.' };
    }
    const sheet = getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS);
    sheet.getRange(findUserRow_(sheet, d.user), 2).setValue(hashPassword_(pw, Utilities.getUuid().replace(/-/g, '')));
    cache.remove(k);
    return { status: 'success', message: 'Kata sandi diperbarui. Silakan masuk.' };
  });
}

/** Keterangan surat untuk pratinjau dan barcode. Akun pengirim hanya bisa membuka suratnya sendiri. */
function ketSurat(token, noAgenda) {
  const sesi = cekSesi_(token);
  if (!sesi) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  const ss = getDatabaseSpreadsheet_();
  const sama = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  let r = null;
  getAllSuratSheetNames_().some(n => (r = readSheetObjects_(ss.getSheetByName(n)).find(x => sama(x.No_Agenda, noAgenda))));
  if (!r || (sesi.pengirim && !pemilikSurat_(r, sesi))) throw new Error('Surat tidak ditemukan.');
  const users = readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS));
  const masuk = sama(r.Jenis, 'Masuk');
  const akun = users.find(u => masuk ? sama(u.Username, String(r.Akun_Pengguna || sesi.username).split(';')[0])
    : (sama(u.Username, r.Input_Oleh) || sama(u.Nama_Lengkap, r.Input_Oleh)));
  // Surat selain Masuk: penandatangan diambil dari data surat, bukan dari akun penginput
  const lamaTtd = String(r.Pengirim || '').match(/^(.*?)\s*\((.*)\)$/);
  const penginput = String((akun && akun.Nama_Lengkap) || r.Input_Oleh || '-');
  return {
    jenis: String(r.Jenis || ''), inputOleh: masuk ? String(r.Input_Oleh || '') : penginput,
    waktuInput: waktuSuratRow_(r), nidn: masuk ? '' : String(r.NIDN || ''),
    tujuan: String(r.Tujuan_Unit || ''), sifat: String(r.Sifat_Surat || 'Biasa'), adaBerkas: !!extractDriveFileId_(r.Link_Lampiran),
    resi: String(r.No_Agenda), nomor: String(r.Nomor_Surat || '-'),
    tanggalSurat: formatDateISO_(r.Tanggal), tanggalKirim: String(waktuSuratRow_(r) || formatDateISO_(r.Tanggal_Diterima)).slice(0, 10),
    perihal: String(r.Perihal || ''), isi: String(r.Isi_Ringkas || r['Isi Ringkas'] || r.Isi_Surat || r['Isi Surat'] || ''),
    oleh: String(masuk ? ((akun && akun.Nama_Lengkap) || r.Pengirim || '-') : (lamaTtd ? lamaTtd[2] : r.Pengirim || '-')),
    jabatan: String(masuk ? ((akun && akun.Jabatan_Unit) || '-') : (lamaTtd ? lamaTtd[1] : r.Unit || '-'))
  };
}

/** Profil akun di portal: baca, atau simpan jabatan/instansi dan foto. */
function profilPengirim(token, data) {
  const sesi = cekSesi_(token);
  if (!sesi) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  const sheet = getDatabaseSpreadsheet_().getSheetByName(SHEET_NAMES.USERS);
  const baris = findUserRow_(sheet, sesi.username);
  if (data) {
    const hasil = simpanProfilSendiri_(sesi.username, data.nama, data.unit);
    if (hasil.status !== 'success') throw new Error(hasil.message);
    if (data.foto) saveFotoUser_(sesi.username, sesi.username, data.foto);
    SpreadsheetApp.flush();
  }
  const a = cariAkun_(sesi.username);
  return { nama: String(a.Nama_Lengkap), unit: String(a.Jabatan_Unit), email: sesi.email, foto: String(a.Foto || '') };
}

// ===== Notifikasi HP (Firebase Cloud Messaging), hanya untuk akun terdaftar =====
// Script Properties: FCM_CONFIG (isi firebaseConfig), FCM_VAPID, FCM_SERVICE_ACCOUNT (isi file JSON)
function infoPush() {
  const p = PropertiesService.getScriptProperties();
  const teks = p.getProperty('FCM_CONFIG') || '', config = {};
  teks.replace(/["']?(apiKey|projectId|messagingSenderId|appId)["']?\s*:\s*["']([^"']+)["']/g, (m, k, v) => { config[k] = v; });
  const vapid = String(p.getProperty('FCM_VAPID') || '').trim();
  return config.appId && vapid ? { config: config, vapid: vapid } : null;
}

/** Mengikat HP ke akun yang sedang login (atau melepasnya saat logout). */
function daftarPerangkat(token, fcmToken, lepas) {
  const sesi = cekSesi_(token);
  const t = String(fcmToken || '');
  if (!sesi || t.length < 20 || t.length > 500) return false;
  const p = PropertiesService.getScriptProperties();
  const kunci = 'HP_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t));
  if (lepas) p.deleteProperty(kunci);
  else p.setProperty(kunci, JSON.stringify({ u: sesi.username.toLowerCase(), t: t }));
  return true;
}

function aksesFcm_(sa) {
  const cache = CacheService.getScriptCache();
  const lama = cache.get('FCM_AKSES');
  if (lama) return lama;
  const b64 = o => Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, '');
  const now = Math.floor(Date.now() / 1000);
  const isi = b64({ alg: 'RS256', typ: 'JWT' }) + '.' + b64({ iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const ttd = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(isi, sa.private_key)).replace(/=+$/, '');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: isi + '.' + ttd } });
  const akses = JSON.parse(r.getContentText()).access_token;
  cache.put('FCM_AKSES', akses, 3300);
  return akses;
}

/**
 * Surat masuk: Administrator, Operator, dan Pimpinan yang dituju. Disposisi: Pimpinan yang dituju.
 * Surat keluar: akun tujuan. Kegagalan notifikasi tidak membatalkan penyimpanan surat.
 */
function pushSuratMasuk_(ss, s) {
  try {
    const p = PropertiesService.getScriptProperties();
    const sa = JSON.parse(p.getProperty('FCM_SERVICE_ACCOUNT') || 'null');
    if (!sa) return;
    const akun = {};
    readSheetObjects_(ss.getSheetByName(SHEET_NAMES.USERS)).forEach(u => {
      if (String(u.Status_Aktif || 'Aktif').trim().toLowerCase() !== 'aktif') return;
      const nama = String(u.Username || '').trim().toLowerCase();
      const peran = String(u.Role || '').trim().toLowerCase();
      let kirim;
      const pemilik = String(s.akun || '').toLowerCase().split(';').map(x => x.trim()).filter(Boolean);
      if (nama === String(s.kecuali || '').toLowerCase()) return;
      if (pemilik.indexOf(nama) > -1 || pemilik.indexOf(emailAkun_(u)) > -1) kirim = true;
      else if (s.hanyaAkun) kirim = false;
      else if (peran === 'user pimpinan') kirim = milikPimpinan_({ unit: String(u.Jabatan_Unit || ''), nama: String(u.Nama_Lengkap || '') }, s.tujuan);
      else kirim = !s.disposisi && (peran === 'administrator' || peran === 'operator');
      if (kirim) akun[nama] = true;
    });
    const rahasia = String(s.sifat || '').trim().toLowerCase() === 'rahasia';
    const isi = rahasia ? 'Surat bersifat rahasia. Ketuk untuk membuka.'
      : String((s.dari || '') + ': ' + (s.perihal || '')).slice(0, 180);
    const semua = p.getProperties();
    const tujuan = Object.keys(semua).filter(k => k.indexOf('HP_') === 0)
      .map(k => ({ kunci: k, data: JSON.parse(semua[k]) })).filter(x => akun[x.data.u]);
    if (!tujuan.length) return;
    const akses = aksesFcm_(sa);
    const hasil = UrlFetchApp.fetchAll(tujuan.map(x => ({
      url: 'https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send',
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + akses },
      payload: JSON.stringify({ message: { token: x.data.t, webpush: { headers: { Urgency: 'high' } },
        data: { judul: s.judul || 'Anda menerima surat \u2709\uFE0F', isi: isi, agenda: String(s.agenda) } } })
    })));
    hasil.forEach((r, i) => { if (r.getResponseCode() === 404) p.deleteProperty(tujuan[i].kunci); });
  } catch (e) {
    console.warn('Notifikasi HP dilewati: ' + e.message);
  }
}

function cariSurat_(id) {
  const ss = getDatabaseSpreadsheet_();
  const nama = getAllSuratSheetNames_();
  for (let i = 0; i < nama.length; i++) {
    const r = readSheetObjects_(ss.getSheetByName(nama[i])).find(x => String(x.No_Agenda).trim() === String(id || '').trim());
    if (r) return r;
  }
  return null;
}

/** Lonceng dan notifikasi HP saat surat diubah, dihapus, atau didisposisikan. */
function kabariPerubahan_(aksi, sesi, data, lama) {
  try {
    if (['updateSurat', 'deleteSurat', 'addDisposisi'].indexOf(aksi) < 0) return;
    const id = aksi === 'deleteSurat' ? data : (data.id || data.idSurat || data.noAgenda);
    const r = lama || cariSurat_(id);
    if (!r) return;
    const ss = getDatabaseSpreadsheet_();
    const judul = aksi === 'deleteSurat' ? 'Surat Dihapus' : aksi === 'updateSurat' ? 'Surat Diperbarui' : 'Status Surat Anda Diperbarui';
    const pesan = { judul: judul, agenda: r.No_Agenda, perihal: r.Perihal, dari: r.Pengirim, sifat: r.Sifat_Surat,
      akun: r.Akun_Pengguna, tujuan: [r.Tujuan_Unit, r.Disposisi_Ke].join(';'), kecuali: sesi.username };
    if (aksi === 'addDisposisi') {
      pesan.hanyaAkun = true; // Pimpinan yang dituju sudah diberi tahu oleh addDisposisi_
    } else {
      appendNotification_(ss, judul, '[' + r.No_Agenda + '] ' + r.Perihal + ' (Oleh: ' + (sesi.nama || sesi.username) + ')');
    }
    pushSuratMasuk_(ss, pesan);
  } catch (e) {
    console.warn('Kabar perubahan dilewati: ' + e.message);
  }
}
