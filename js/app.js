'use strict';
/* Router, sidebar, permulaan */
const NAV = [
  ['dashboard', 'Dashboard', 'house-door-fill'],
  ['murid', 'Pengurusan Murid', 'people-fill'],
  ['rumah', 'Rumah Sukan', 'house-heart-fill'],
  ['badan', 'Badan Beruniform', 'shield-fill-check'],
  ['kelab', 'Kelab & Persatuan', 'people'],
  ['sukan', 'Sukan & Permainan', 'activity'],
  ['kejohanan', 'Kejohanan', 'trophy-fill'],
  ['pencapaian', 'Pencapaian', 'bar-chart-fill'],
  ['anugerah', 'Anugerah', 'award-fill'],
  ['laporan', 'Laporan', 'printer-fill'],
  ['tetapan', 'Tetapan', 'gear-fill']
];

const App = {
  route() { const r = (location.hash.replace(/^#\/?/, '') || 'dashboard'); return Pages[r] ? r : 'dashboard'; },
  refresh() {
    const r = this.route(), n = NAV.find(x => x[0] === r);
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.r === r));
    $('#appSub').textContent = r === 'dashboard' ? `${Store.setting('namaSekolah')}  |  Modul Bersepadu: Keahlian • Kejohanan • Pencapaian • Anugerah` : `${Store.setting('namaSekolah')}  |  ${n[1]}`;
    const v = $('#view'); v.scrollTop = 0;
    try { Pages[r].render(v); } catch (e) { console.error(e); v.innerHTML = `<div class="alert alert-danger">Ralat memaparkan halaman: ${esc(e.message)}</div>`; }
  },
  chrome() {
    $('#brand').innerHTML = `<div class="logo">${logoHtml()}</div><div><div class="b-name">${esc(Store.setting('namaSekolah'))}</div><div class="b-loc">${esc(Store.setting('lokasi'))}</div></div>`;
    $('#appTitle').textContent = Store.setting('tajuk');
    $('#userName').textContent = Store.setting('namaPengguna');
    $('#userRole').textContent = Store.setting('jawatan');
    document.title = Store.setting('tajuk');
    const y = Store.years(), cur = y.current, vy = Store.viewYear;
    $('#yearSel').innerHTML = `<option value="${cur}">${cur} (semasa)</option>` + y.archived.map(a => `<option value="${a}">${a} (arkib)</option>`).join('');
    $('#yearSel').value = vy || cur;
    const b = $('#roBanner');
    b.classList.toggle('d-none', !vy);
    b.innerHTML = vy ? `<i class="bi bi-lock-fill"></i> Anda sedang melihat <b>arkib ${vy}</b> (baca sahaja). <button class="btn btn-sm btn-gold" id="roBack">Kembali ke ${cur}</button>` : '';
    document.body.classList.toggle('readonly', !!vy);
  },
  resetUi() {
    Pages.dashboard.st = { ting: '', kelas: '', peringkat: '' };
    [_dtState, _kSel].forEach(o => Object.keys(o).forEach(k => { Reflect.deleteProperty(o, k); }));
    _rp.type = 'murid'; _rp.p = {};
  },
  async switchYear(v) {
    try { v === Store.years().current ? await Store.backToCurrent() : await Store.viewArchive(v); }
    catch (e) { toast(e.message, 'err'); }
    this.resetUi(); this.chrome(); this.refresh();
  },
  async start() {
    $('#nav').innerHTML = NAV.map(([k, l, i]) => `<a href="#/${k}" data-r="${k}"><i class="bi bi-${i}"></i>${l}</a>`).join('');
    try { await Store.init(); }
    catch (e) { $('#loading').innerHTML = `<div class="alert alert-danger">Gagal membuka IndexedDB: ${esc(e.message)}<br>Sila buka dalam Google Chrome.</div>`; return; }
    this.chrome();
    window.addEventListener('hashchange', () => { document.body.classList.remove('side-open'); this.refresh(); });
    $('#yearSel').onchange = e => this.switchYear(e.target.value);
    $('#roBanner').onclick = e => { if (e.target.closest('#roBack')) this.switchYear(Store.years().current); };
    $('#menuBtn').onclick = () => document.body.classList.toggle('side-open');
    $('#backdrop').onclick = () => document.body.classList.remove('side-open');
    this.refresh();
    $('#loading').remove();
  }
};
App.start();
