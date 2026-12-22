// Tombol "Instal Aplikasi" untuk HP dan desktop
(function () {
  var sudah = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (sudah) return;
  var janji = null;
  var tombol = document.createElement('button');
  tombol.type = 'button';
  tombol.textContent = '⬇ Instal Aplikasi';
  tombol.style.cssText = 'position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:80;background:#1d4ed8;color:#fff;border:0;border-radius:999px;padding:12px 18px;font:700 13px sans-serif;box-shadow:0 8px 20px rgba(15,23,42,.3);cursor:pointer';
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); janji = e; });
  window.addEventListener('appinstalled', function () { tombol.remove(); });
  tombol.onclick = function () {
    if (janji) { janji.prompt(); janji = null; return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    alert(ios ? 'Buka di Safari, tekan tombol Bagikan, lalu pilih "Tambah ke Layar Utama".'
      : 'Buka menu browser (⋮ atau ⋯), lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama". Jika sudah terpasang, buka dari ikon aplikasinya.');
  };
  function pasangTombol() { document.body.appendChild(tombol); }
  if (document.body) pasangTombol(); else document.addEventListener('DOMContentLoaded', pasangTombol);
})();