/**
 * PRESENSI AKUN ONLINE - E-Surat UNIGHA
 * File ini ditambahkan sebagai file script baru di proyek Apps Script.
 *
 * PEMASANGAN
 * 1. Apps Script > tombol (+) > Script > beri nama "Presensi" > tempel isi file ini.
 * 2. Buka Code.gs, cari fungsi api(token, ...). Daftarkan 'presensiOnline' dengan cara
 *    yang sama seperti fungsi lain di sana (mis. getDaftarAkunPengguna):
 *      - bila memakai daftar fungsi yang diizinkan: tambahkan 'presensiOnline';
 *      - bila memakai switch: case 'presensiOnline': return presensiOnline(args[0]);
 * 3. Deploy > Manage deployments > Edit > Version: New version > Deploy.
 */
function presensiOnline(saya) {
  var AWALAN = 'presensi:';
  var JEDA_SESI_BARU = 5 * 60 * 1000;        // lewat 5 menit tanpa kabar = sesi baru
  var SIMPAN_MAKS = 7 * 24 * 60 * 60 * 1000; // riwayat dibuang setelah 7 hari
  var props = PropertiesService.getScriptProperties();
  var kini = Date.now();

  if (saya && saya.username) {
    var kunci = AWALAN + String(saya.username).toLowerCase().slice(0, 60);
    var lama = JSON.parse(props.getProperty(kunci) || 'null');
    var lanjut = lama && !lama.keluar && kini - lama.terakhir <= JEDA_SESI_BARU;
    props.setProperty(kunci, JSON.stringify({
      username: String(saya.username).slice(0, 60),
      nama: String(saya.nama || saya.username).slice(0, 80),
      role: String(saya.role || '').slice(0, 30),
      unit: String(saya.unit || '').slice(0, 80),
      mulai: lanjut ? lama.mulai : kini,
      terakhir: kini,
      keluar: Boolean(saya.keluar)
    }));
  }

  var semua = props.getProperties();
  var akun = [];
  Object.keys(semua).forEach(function (k) {
    if (k.indexOf(AWALAN) !== 0) return;
    var a = JSON.parse(semua[k]);
    if (kini - a.terakhir > SIMPAN_MAKS) props.deleteProperty(k);
    else akun.push(a);
  });
  return { sekarang: kini, akun: akun };
}