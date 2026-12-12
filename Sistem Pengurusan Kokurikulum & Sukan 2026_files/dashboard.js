'use strict';
/* Dashboard */
const Pages = {};
const _charts = [];

const valueLabels = {
  id: 'valueLabels',
  afterDatasetsDraw(c) {
    const ctx = c.ctx, horiz = c.options.indexAxis === 'y';
    c.data.datasets.forEach((ds, i) => c.getDatasetMeta(i).data.forEach((el, j) => {
      ctx.save(); ctx.fillStyle = '#0a2a63'; ctx.font = '600 11px Poppins'; ctx.textBaseline = 'middle';
      if (horiz) { ctx.textAlign = 'left'; ctx.fillText(ds.data[j], el.x + 6, el.y); }
      else { ctx.textAlign = 'center'; ctx.fillText(ds.data[j], el.x, el.y - 9); }
      ctx.restore();
    }));
  }
};
const centerText = {
  id: 'centerText',
  afterDraw(c, _a, o) {
    const m = c.getDatasetMeta(0).data[0]; if (!m) return;
    const ctx = c.ctx; ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#0a2a63';
    ctx.font = '800 24px Poppins'; ctx.fillText(o.value, m.x, m.y - 2);
    ctx.font = '500 11px Poppins'; ctx.fillStyle = '#6b7694'; ctx.fillText(o.label, m.x, m.y + 16); ctx.restore();
  }
};

function barChart(id, labels, data, { horiz = false, colors } = {}) {
  const c = new Chart($('#' + id), {
    type: 'bar', plugins: [valueLabels],
    data: { labels, datasets: [{ data, backgroundColor: colors || '#1e63d6', borderRadius: 5, maxBarThickness: horiz ? 18 : 34 }] },
    options: {
      indexAxis: horiz ? 'y' : 'x', responsive: true, maintainAspectRatio: false,
      layout: { padding: { top: 16, right: horiz ? 30 : 4 } },
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: { x: { grid: { display: horiz }, ticks: { font: { size: 10 } } }, y: { grid: { color: '#eef1f8' }, beginAtZero: true, ticks: { font: { size: 10 }, precision: 0 } } }
    }
  });
  _charts.push(c); return c;
}
function donut(id, labels, data, colors, label) {
  const c = new Chart($('#' + id), {
    type: 'doughnut', plugins: [centerText],
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { display: false }, centerText: { value: data.reduce((a, b) => a + b, 0), label } } }
  });
  _charts.push(c); return c;
}
function legend(labels, data, colors) {
  const t = data.reduce((a, b) => a + b, 0) || 1;
  return `<div class="legend">${labels.map((l, i) => `<div><i style="background:${colors[i]}"></i>${esc(l)}<b>${data[i]} <small class="text-muted fw-normal">(${(data[i] * 100 / t).toFixed(1)}%)</small></b></div>`).join('')}</div>`;
}
const panel = (icon, title, body, more = '') => `<div class="panel"><div class="panel-h"><i class="bi bi-${icon}"></i>${title}${more}</div><div class="panel-b">${body}</div></div>`;
const sortedMap = m => [...m.entries()].sort((a, b) => b[1] - a[1]);

Pages.dashboard = {
  st: { ting: '', kelas: '', peringkat: '' },
  render(host) {
    const st = this.st;
    _charts.splice(0).forEach(c => c.destroy());
    const D = Store.d;
    let murid = D.murid.filter(m => (!st.ting || m.tingkatan === st.ting) && (!st.kelas || m.kelas === st.kelas));
    const set = new Set(murid.map(m => m.ic)), filteredByMurid = !!(st.ting || st.kelas);
    const pen = Store.penFull().filter(p => set.has(p.ic) && (!st.peringkat || p.kj.peringkat === st.peringkat));
    const kjIds = new Set(pen.map(p => p.kejohananId));
    const kjList = filteredByMurid ? D.kejohanan.filter(k => kjIds.has(k.id)) : D.kejohanan.filter(k => !st.peringkat || k.peringkat === st.peringkat);
    const anug = D.anugerah.filter(a => !filteredByMurid || (a.ic && set.has(a.ic)));
    const kelasOpts = Store.kelasList().filter(k => !st.ting || tingkatanOf(k) === st.ting);

    const cTing = countBy(murid, m => m.tingkatan), cRumah = countBy(murid, m => m.rumah), cBadan = countBy(murid, m => m.badan),
      cKelab = countBy(murid, m => m.kelab), cSukan = countBy(murid, m => m.sukan);
    const tings = Store.tingkatanList().filter(t => cTing.has(t));
    const pk = countBy(kjList, k => k.peringkat), pcMap = countBy(pen, p => pencapaianGroup(p.pencapaian));
    const pcLabels = ['JOHAN', 'NAIB JOHAN', 'KETIGA', 'PENYERTAAN', 'LAIN-LAIN'].filter(l => pcMap.has(l));
    const pcCol = { 'JOHAN': '#e4b11f', 'NAIB JOHAN': '#1e63d6', 'KETIGA': '#22a35a', 'PENYERTAAN': '#8e44ad', 'LAIN-LAIN': '#6c757d' };
    const bertanding = new Set(pen.map(p => p.ic)).size;
    const rumahC = { 'BIRU': '#1e63d6', 'MERAH': '#e5484d', 'HIJAU': '#22a35a', 'KUNING': '#e4b11f' };
    const rumahL = sortedMap(cRumah).map(x => x[0]);

    const kpi = (c, ic, n, t) => `<div class="kpi" style="--c:${c}"><div class="ic"><i class="bi bi-${ic}"></i></div><div><div class="n">${n}</div><div class="t">${t}</div></div></div>`;
    const sel = (id, opts, val, all) => `<select class="form-select" id="${id}"><option value="">${all}</option>${opts.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;

    const terkini = [...kjList].sort((a, b) => (b.tarikh || '').localeCompare(a.tarikh || '') || b.id - a.id).slice(0, 5);
    const best = id => { const l = pen.filter(p => p.kejohananId === id).map(p => p.pencapaian); return ['JOHAN', 'NAIB JOHAN', 'KETIGA'].find(x => l.includes(x)) || (l.length ? 'PENYERTAAN' : ''); };

    host.innerHTML = `
    <div class="filters"><span class="lbl"><i class="bi bi-funnel"></i> Tapis Data :</span>
      ${sel('fTing', Store.tingkatanList(), st.ting, 'Semua Tahun')}
      ${sel('fKelas', kelasOpts, st.kelas, 'Semua Kelas')}
      ${sel('fPer', PERINGKAT, st.peringkat, 'Semua Peringkat')}
      <button class="btn btn-light ms-auto" id="fReset"><i class="bi bi-arrow-counterclockwise"></i> Set semula</button></div>
    <div class="kpis">
      ${kpi('#0a3d8f', 'people-fill', murid.length, 'Murid')}
      ${kpi('#1e63d6', 'mortarboard-fill', new Set(murid.map(m => m.kelas)).size, 'Kelas')}
      ${kpi('#d4a017', 'shield-check', cBadan.size, 'Badan<br>Beruniform')}
      ${kpi('#22a35a', 'people', cKelab.size, 'Kelab &amp;<br>Persatuan')}
      ${kpi('#8e44ad', 'activity', cSukan.size, 'Sukan &amp;<br>Permainan')}
      ${kpi('#e5484d', 'trophy-fill', kjList.length, 'Kejohanan')}
      ${kpi('#f08a24', 'award-fill', anug.length, 'Anugerah')}
    </div>
    <div class="grid4">
      ${panel('bar-chart-fill', 'Taburan Murid Mengikut Tahun', '<div class="chart-box"><canvas id="cTing"></canvas></div>')}
      ${panel('house-heart-fill', `Rumah Sukan (${murid.length} Murid)`, `<div class="donut-wrap"><div class="chart-box"><canvas id="cRumah"></canvas></div>${legend(rumahL, rumahL.map(l => cRumah.get(l)), rumahL.map((l, i) => rumahC[l] || PAL[i]))}</div>`)}
      ${panel('shield-fill-check', `Badan Beruniform (${[...cBadan.values()].reduce((a, b) => a + b, 0)} Ahli)`, '<div class="chart-box"><canvas id="cBadan"></canvas></div>')}
      ${panel('people-fill', `Kelab &amp; Persatuan (${[...cKelab.values()].reduce((a, b) => a + b, 0)} Ahli)`, '<div class="chart-box"><canvas id="cKelab"></canvas></div>')}
    </div>
    <div class="grid4">
      ${panel('activity', `Sukan &amp; Permainan (${[...cSukan.values()].reduce((a, b) => a + b, 0)} Penyertaan)`, '<div class="chart-box"><canvas id="cSukan"></canvas></div>')}
      ${panel('trophy-fill', `Kejohanan Mengikut Peringkat (${kjList.length})`, `<div class="donut-wrap"><div class="chart-box"><canvas id="cPK"></canvas></div><div id="lgPK"></div></div>`)}
      ${panel('bar-chart-steps', `Pencapaian Keseluruhan (${pen.length})`, `<div class="donut-wrap"><div class="chart-box"><canvas id="cPC"></canvas></div><div id="lgPC"></div></div>`)}
      ${panel('clipboard-data-fill', `Ringkasan Keseluruhan ${Store.setting('tahun')}`, `<div class="sum-list">
        <div><span><i class="bi bi-trophy"></i>Kejohanan Peringkat Sekolah</span><b>${pk.get('SEKOLAH') || 0}</b></div>
        <div><span><i class="bi bi-trophy"></i>Kejohanan Luar (Daerah/Negeri/…)</span><b>${kjList.length - (pk.get('SEKOLAH') || 0)}</b></div>
        <div><span><i class="bi bi-award"></i>Jumlah Rekod Pencapaian</span><b>${pen.length}</b></div>
        <div><span><i class="bi bi-people"></i>Murid Bertanding</span><b>${bertanding}</b></div>
        <div><span><i class="bi bi-star"></i>Penerima Anugerah</span><b>${anug.length}</b></div>
        <div><span><i class="bi bi-bullseye"></i>Kadar Murid Bertanding</span><b>${murid.length ? (bertanding * 100 / murid.length).toFixed(1) : 0}%</b></div></div>`)}
    </div>
    <div class="grid2">
      ${panel('trophy', `Kejohanan Terkini (${Store.setting('tahun')})`, `<div class="table-responsive"><table class="table dt mb-0"><thead><tr><th>Bil</th><th>Nama Kejohanan</th><th>Peringkat</th><th>Tarikh</th><th>Peserta</th><th>Pencapaian</th></tr></thead><tbody>
        ${terkini.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.nama)}</td><td>${esc(k.peringkat)}</td><td>${fmtDate(k.tarikh) || '-'}</td><td>${new Set(pen.filter(p => p.kejohananId === k.id).map(p => p.ic)).size} murid</td><td>${best(k.id) ? badgeP(best(k.id)) : '-'}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Tiada rekod</td></tr>'}
        </tbody></table></div>`, '<a class="more" href="#/kejohanan">Lihat Semua <i class="bi bi-arrow-right"></i></a>')}
      ${panel('award', `Penerima Anugerah (${Store.setting('tahun')})`, `<div class="table-responsive"><table class="table dt mb-0"><thead><tr><th>Bil</th><th>Anugerah</th><th>Penerima</th><th>Kelas</th></tr></thead><tbody>
        ${anug.slice(0, 5).map((a, i) => `<tr><td>${i + 1}</td><td>${esc(a.anugerah)}</td><td>${esc(a.penerima)}</td><td>${esc(a.kelas)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Tiada rekod</td></tr>'}
        </tbody></table></div>`, '<a class="more" href="#/anugerah">Lihat Semua <i class="bi bi-arrow-right"></i></a>')}
    </div>`;

    $('#fTing').onchange = e => { st.ting = e.target.value; st.kelas = ''; this.render(host); };
    $('#fKelas').onchange = e => { st.kelas = e.target.value; this.render(host); };
    $('#fPer').onchange = e => { st.peringkat = e.target.value; this.render(host); };
    $('#fReset').onclick = () => { st.ting = st.kelas = st.peringkat = ''; this.render(host); };

    barChart('cTing', tings.map(t => t === 'PPKI' ? 'PPKI' : 'Thn ' + t), tings.map(t => cTing.get(t)), { colors: tings.map(t => t === 'PPKI' ? '#d4a017' : '#1e63d6') });
    donut('cRumah', rumahL, rumahL.map(l => cRumah.get(l)), rumahL.map((l, i) => rumahC[l] || PAL[i]), 'Murid');
    const top = (m, n = 8) => sortedMap(m).slice(0, n);
    barChart('cBadan', top(cBadan).map(x => x[0]), top(cBadan).map(x => x[1]), { horiz: true });
    barChart('cKelab', top(cKelab).map(x => x[0]), top(cKelab).map(x => x[1]), { horiz: true, colors: top(cKelab).map((_, i) => PAL[i % PAL.length]) });
    barChart('cSukan', top(cSukan).map(x => x[0]), top(cSukan).map(x => x[1]), { colors: top(cSukan).map((_, i) => PAL[i % PAL.length]) });
    const pkL = PERINGKAT.filter(p => pk.has(p)), pkCol = ['#1e63d6', '#e4b11f', '#22a35a', '#8e44ad'];
    donut('cPK', pkL, pkL.map(l => pk.get(l)), pkL.map(l => pkCol[PERINGKAT.indexOf(l)]), 'Kejohanan');
    $('#lgPK').innerHTML = legend(pkL, pkL.map(l => pk.get(l)), pkL.map(l => pkCol[PERINGKAT.indexOf(l)]));
    donut('cPC', pcLabels, pcLabels.map(l => pcMap.get(l)), pcLabels.map(l => pcCol[l]), 'Pencapaian');
    $('#lgPC').innerHTML = legend(pcLabels, pcLabels.map(l => pcMap.get(l)), pcLabels.map(l => pcCol[l]));
  }
};
