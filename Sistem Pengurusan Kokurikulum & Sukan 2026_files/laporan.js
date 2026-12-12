'use strict';
/* Laporan (cetak sahaja) */
const REPORTS = {
  murid: { t: 'Senarai Murid Mengikut Kelas', icon: 'people' },
  kumpulan: { t: 'Senarai Keahlian Kumpulan', icon: 'diagram-3' },
  kejohanan: { t: 'Rekod Penyertaan Kejohanan', icon: 'trophy' },
  pencapaian: { t: 'Rumusan Pencapaian', icon: 'bar-chart-steps' },
  anugerah: { t: 'Senarai Penerima Anugerah', icon: 'award' },
  rumusan: { t: 'Rumusan Keseluruhan Kokurikulum', icon: 'clipboard-data' }
};
const _rp = { type: 'murid', p: {} };

const rHead = title => `<div class="r-head"><div class="lg">${logoHtml()}</div><div><div class="sn">${esc(Store.setting('namaSekolah'))}</div><div class="ad">${esc(Store.setting('alamat'))}</div></div></div>
  <div class="r-title">${esc(title)}</div>`;
const rFoot = () => `<div class="sign"><div><div class="ln"></div>Disediakan oleh:<br><b>${esc(Store.setting('namaPengguna'))}</b><br>${esc(Store.setting('jawatan'))}</div><div><div class="ln"></div>Disahkan oleh:<br>Guru Besar / Penolong Kanan<br>Tarikh:</div></div>
  <div class="r-foot">Dicetak pada ${new Date().toLocaleDateString('ms-MY', { day: '2-digit', month: 'long', year: 'numeric' })} · ${esc(Store.setting('tajuk'))}</div>`;
const tbl = (heads, rows, cls = []) => `<table class="rt"><thead><tr><th style="width:34px">Bil</th>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr><td class="c">${i + 1}</td>${r.map((c, j) => `<td class="${cls[j] || ''}">${c === '' ? '' : esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${heads.length + 1}" class="c">Tiada rekod</td></tr>`}</tbody></table>`;
const rawTbl = (heads, rows) => `<table class="rt"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

const REPORT_BUILD = {
  murid(p) {
    const kelas = p.kelas ? [p.kelas] : Store.kelasList();
    const sec = kelas.map(k => {
      const l = Store.d.murid.filter(m => m.kelas === k);
      const lk = l.filter(m => m.jantina === 'L').length;
      return `<div class="rt-sec pb"><h3>Kelas: ${esc(k)} <small>(Jumlah ${l.length} · L ${lk} · P ${l.length - lk})</small></h3>
        ${tbl(['Nama Murid', 'No. KP', 'JT', 'Rumah Sukan', 'Badan Beruniform', 'Kelab / Persatuan', 'Sukan / Permainan'], l.map(m => [m.nama, m.ic, m.jantina, m.rumah, m.badan, m.kelab, m.sukan]), ['', '', 'c'])}</div>`;
    }).join('');
    return rHead('Senarai Murid Mengikut Kelas ' + Store.setting('tahun')) + `<div class="r-sub">${p.kelas ? 'Kelas ' + esc(p.kelas) : 'Semua kelas'} · Jumlah murid: ${kelas.reduce((a, k) => a + Store.d.murid.filter(m => m.kelas === k).length, 0)}</div>` + sec + rFoot();
  },
  kumpulan(p) {
    const f = p.jenis || 'rumah', title = JENIS_KUMPULAN[f];
    const names = p.kumpulan ? [p.kumpulan] : Store.options(f);
    const sec = names.map(n => {
      const l = Store.d.murid.filter(m => m[f] === n);
      return `<div class="rt-sec ${names.length > 1 ? 'pb' : ''}"><h3>${esc(title)}: ${esc(n)} <small>(${l.length} ahli)</small></h3>${tbl(['Nama Murid', 'No. KP', 'Kelas', 'JT'], l.map(m => [m.nama, m.ic, m.kelas, m.jantina]), ['', '', '', 'c'])}</div>`;
    }).join('');
    return rHead(`Senarai Keahlian ${title} ${Store.setting('tahun')}`) + sec + rFoot();
  },
  kejohanan(p) {
    const all = Store.penFull();
    const kjs = Store.d.kejohanan.filter(k => (!p.kj || String(k.id) === p.kj) && (!p.peringkat || k.peringkat === p.peringkat));
    const sec = kjs.map(k => {
      const l = all.filter(x => x.kejohananId === k.id).sort((a, b) => cmp(a.murid.kelas, b.murid.kelas) || cmp(a.murid.nama, b.murid.nama));
      return `<div class="rt-sec ${kjs.length > 1 ? 'pb' : ''}"><h3>${esc(k.nama)}</h3><div style="font-size:12px;margin-bottom:5px">Peringkat: <b>${esc(k.peringkat)}</b>${k.tarikh ? ' · Tarikh: <b>' + fmtDate(k.tarikh) + '</b>' : ''}${k.tempat ? ' · Tempat: <b>' + esc(k.tempat) + '</b>' : ''} · Peserta: <b>${l.length}</b></div>
        ${tbl(['Nama Murid', 'Kelas', 'Pencapaian', 'Catatan'], l.map(x => [x.murid.nama, x.murid.kelas, x.pencapaian, x.catatan]), ['', '', 'c'])}</div>`;
    }).join('');
    return rHead('Rekod Penyertaan Kejohanan ' + Store.setting('tahun')) + (sec || '<div class="r-sub">Tiada kejohanan dipilih.</div>') + rFoot();
  },
  pencapaian() {
    const all = Store.penFull(), cols = ['JOHAN', 'NAIB JOHAN', 'KETIGA', 'LAIN-LAIN', 'PENYERTAAN'];
    const matrix = (keyFn, keys) => rawTbl(['Bil', 'Kategori', ...cols.map(c => c), 'Jumlah'], keys.map((k, i) => {
      const l = all.filter(p => keyFn(p) === k), c = countBy(l, p => pencapaianGroup(p.pencapaian));
      return `<tr><td class="c">${i + 1}</td><td>${esc(k)}</td>${cols.map(x => `<td class="c">${c.get(x) || 0}</td>`).join('')}<td class="c"><b>${l.length}</b></td></tr>`;
    }).concat([`<tr><th colspan="2">JUMLAH</th>${cols.map(x => `<th>${all.filter(p => keyFn(p) && keys.includes(keyFn(p)) && pencapaianGroup(p.pencapaian) === x).length}</th>`).join('')}<th>${all.filter(p => keys.includes(keyFn(p))).length}</th></tr>`]));
    return rHead('Rumusan Pencapaian Kejohanan ' + Store.setting('tahun')) +
      `<div class="rt-sec"><h3>Mengikut Peringkat</h3>${matrix(p => p.kj.peringkat, PERINGKAT)}</div>
       <div class="rt-sec"><h3>Mengikut Tahun</h3>${matrix(p => p.murid.tingkatan, Store.tingkatanList())}</div>
       <div class="rt-sec"><h3>Mengikut Rumah Sukan</h3>${matrix(p => p.murid.rumah, Store.options('rumah'))}</div>
       <div class="rt-sec"><h3>Mengikut Kejohanan</h3>${matrix(p => p.kj.nama, Store.d.kejohanan.map(k => k.nama))}</div>` + rFoot();
  },
  anugerah(p) {
    const D = Store.d.anugerah.filter(a => !p.kategori || a.kategori === p.kategori);
    const kats = [...new Set(D.map(a => a.kategori))];
    const sec = kats.map(k => {
      const l = D.filter(a => a.kategori === k);
      return `<div class="rt-sec"><h3>${esc(k)} <small>(${l.length})</small></h3>${tbl(['Anugerah', 'Nama Penerima', 'Kelas / Program', 'Catatan'], l.map(a => [a.anugerah, a.penerima, a.kelas, a.catatan]))}</div>`;
    }).join('');
    return rHead('Senarai Penerima Anugerah Kokurikulum ' + Store.setting('tahun')) + sec + rFoot();
  },
  rumusan() {
    const M = Store.d.murid;
    const cnt = (f, keys) => rawTbl(['Bil', 'Nama', 'Lelaki', 'Perempuan', 'Jumlah'], keys.map((k, i) => { const l = M.filter(m => m[f] === k), lk = l.filter(m => m.jantina === 'L').length; return `<tr><td class="c">${i + 1}</td><td>${esc(k)}</td><td class="c">${lk}</td><td class="c">${l.length - lk}</td><td class="c"><b>${l.length}</b></td></tr>`; }));
    const pen = Store.penFull(), kj = Store.d.kejohanan;
    return rHead('Rumusan Keseluruhan Kokurikulum & Sukan ' + Store.setting('tahun')) +
      `<div class="rt-sec"><h3>Ringkasan</h3>${rawTbl(['Perkara', 'Jumlah'], [['Jumlah murid', M.length], ['Jumlah kelas', Store.kelasList().length], ['Badan beruniform', Store.options('badan').length], ['Kelab & persatuan', Store.options('kelab').length], ['Sukan & permainan', Store.options('sukan').length], ['Jumlah kejohanan', kj.length], ['Jumlah rekod pencapaian', pen.length], ['Murid yang bertanding', new Set(pen.map(p => p.ic)).size], ['Penerima anugerah', Store.d.anugerah.length]].map(r => `<tr><td>${r[0]}</td><td class="c"><b>${r[1]}</b></td></tr>`))}</div>
       <div class="rt-sec"><h3>Murid Mengikut Tahun</h3>${cnt('tingkatan', Store.tingkatanList())}</div>
       <div class="rt-sec"><h3>Rumah Sukan</h3>${cnt('rumah', Store.options('rumah'))}</div>
       <div class="rt-sec"><h3>Badan Beruniform</h3>${cnt('badan', Store.options('badan'))}</div>
       <div class="rt-sec"><h3>Kelab &amp; Persatuan</h3>${cnt('kelab', Store.options('kelab'))}</div>
       <div class="rt-sec"><h3>Sukan &amp; Permainan</h3>${cnt('sukan', Store.options('sukan'))}</div>` + rFoot();
  }
};

Pages.laporan = {
  render(host) {
    const t = _rp.type, p = _rp.p;
    const sel = (id, label, opts, val, blank) => `<div><label class="form-label">${label}</label><select class="form-select" id="${id}">${blank ? `<option value="">${blank}</option>` : ''}${opts.map(o => { const v = typeof o === 'object' ? o.v : o, l = typeof o === 'object' ? o.l : o; return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select></div>`;
    let params = '';
    if (t === 'murid') params = sel('pKelas', 'Kelas', Store.kelasList(), p.kelas, 'Semua kelas');
    if (t === 'kumpulan') params = sel('pJenis', 'Jenis kumpulan', Object.entries(JENIS_KUMPULAN).map(([v, l]) => ({ v, l })), p.jenis || 'rumah') + sel('pKump', 'Kumpulan', Store.options(p.jenis || 'rumah'), p.kumpulan, 'Semua kumpulan');
    if (t === 'kejohanan') params = sel('pPer', 'Peringkat', PERINGKAT, p.peringkat, 'Semua peringkat') + sel('pKj', 'Kejohanan', Store.d.kejohanan.filter(k => !p.peringkat || k.peringkat === p.peringkat).map(k => ({ v: k.id, l: k.nama })), p.kj, 'Semua kejohanan');
    if (t === 'anugerah') params = sel('pKat', 'Kategori', [...new Set(Store.d.anugerah.map(a => a.kategori))], p.kategori, 'Semua kategori');
    host.innerHTML = `<div class="no-print"><div class="rtabs">${Object.entries(REPORTS).map(([k, r]) => `<button data-t="${k}" class="${k === t ? 'on' : ''}"><i class="bi bi-${r.icon}"></i> ${r.t}</button>`).join('')}</div>
      <div class="filters">${params ? `<div class="d-flex gap-3 flex-wrap align-items-end">${params}</div>` : '<span class="text-muted">Laporan ini tiada pilihan tapisan.</span>'}
      <button class="btn btn-blue ms-auto" id="doPrint"><i class="bi bi-printer-fill"></i> Cetak Laporan</button></div></div>
      <div class="paper" id="paper">${REPORT_BUILD[t](p)}</div>`;
    $$('.rtabs button', host).forEach(b => b.onclick = () => { _rp.type = b.dataset.t; _rp.p = {}; this.render(host); });
    const bind = (id, key, extra) => { const e = $('#' + id, host); if (e) e.onchange = () => { p[key] = e.value; extra && extra(); this.render(host); }; };
    bind('pKelas', 'kelas'); bind('pJenis', 'jenis', () => delete p.kumpulan); bind('pKump', 'kumpulan');
    bind('pPer', 'peringkat', () => delete p.kj); bind('pKj', 'kj'); bind('pKat', 'kategori');
    $('#doPrint', host).onclick = () => window.print();
  }
};
