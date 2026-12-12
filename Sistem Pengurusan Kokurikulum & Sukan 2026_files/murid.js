'use strict';
/* Pengurusan Murid */
function muridForm(m, after) {
  const isNew = !m;
  formModal({
    title: isNew ? '<i class="bi bi-person-plus"></i> Tambah Murid' : '<i class="bi bi-pencil-square"></i> Kemaskini Murid',
    values: m || {}, after,
    fields: [
      { name: 'nama', label: 'Nama Penuh', required: true, upper: true, col: 8 },
      { name: 'ic', label: 'No. Kad Pengenalan', required: true, readonly: !isNew, col: 4, maxlength: 12, hint: isNew ? '12 digit tanpa sengkang' : 'IC tidak boleh diubah' },
      { name: 'kelas', label: 'Kelas', type: 'list', options: Store.kelasList(), required: true, upper: true, col: 4, hint: 'Contoh: 3 AMANAH atau PPKI 2 NILAM' },
      { name: 'rumah', label: 'Rumah Sukan', type: 'list', options: Store.options('rumah'), upper: true, col: 4 },
      { name: 'badan', label: 'Badan Beruniform', type: 'list', options: Store.options('badan'), upper: true, col: 4 },
      { name: 'kelab', label: 'Kelab & Persatuan', type: 'list', options: Store.options('kelab'), upper: true, col: 6 },
      { name: 'sukan', label: 'Sukan & Permainan', type: 'list', options: Store.options('sukan'), upper: true, col: 6 },
      { name: 'catatan', label: 'Catatan', type: 'textarea' }
    ],
    async onSave(v) {
      v.ic = normIc(v.ic);
      if (!/^\d{12}$/.test(v.ic)) return 'No. KP mesti 12 digit.';
      if (isNew && Store.byIc(v.ic)) return 'No. KP ini sudah wujud (' + Store.byIc(v.ic).nama + ').';
      await Store.put('murid', { ...(m || {}), ...v, tingkatan: tingkatanOf(v.kelas), jantina: jantinaOf(v.ic) });
      toast(isNew ? 'Murid ditambah' : 'Maklumat murid dikemaskini'); App.refresh();
    }
  });
}
async function muridDelete(m) {
  const n = Store.penOf(m.ic).length;
  if (await confirmBox(`Padam murid <b>${esc(m.nama)}</b>?${n ? `<br><small class="text-danger">${n} rekod penyertaan kejohanan murid ini turut dipadam.</small>` : ''}`)) {
    await Store.delMurid(m.ic); toast('Murid dipadam'); App.refresh();
  }
}
function muridProfile(m) {
  const pen = Store.penFull().filter(p => p.ic === m.ic), aw = Store.d.anugerah.filter(a => a.ic === m.ic);
  openModal({
    title: `<i class="bi bi-person-badge"></i> Profil Murid`, size: 'lg',
    body: `<div class="row g-3 mb-3">
      <div class="col-md-8"><div class="text-muted small">Nama</div><div class="fw-bold fs-5">${esc(m.nama)}</div></div>
      <div class="col-md-4"><div class="text-muted small">No. KP</div><div class="fw-semibold">${esc(m.ic)}</div></div>
      <div class="col-md-3"><div class="text-muted small">Kelas</div><span class="chip">${esc(m.kelas)}</span></div>
      <div class="col-md-3"><div class="text-muted small">Jantina</div>${m.jantina === 'L' ? 'Lelaki' : m.jantina === 'P' ? 'Perempuan' : '-'}</div>
      <div class="col-md-3"><div class="text-muted small">Rumah Sukan</div>${esc(m.rumah) || '-'}</div>
      <div class="col-md-3"><div class="text-muted small">Badan Beruniform</div>${esc(m.badan) || '-'}</div>
      <div class="col-md-6"><div class="text-muted small">Kelab & Persatuan</div>${esc(m.kelab) || '-'}</div>
      <div class="col-md-6"><div class="text-muted small">Sukan & Permainan</div>${esc(m.sukan) || '-'}</div>
      ${m.catatan ? `<div class="col-12"><div class="text-muted small">Catatan</div>${esc(m.catatan)}</div>` : ''}</div>
      <h6 class="fw-bold text-primary"><i class="bi bi-trophy"></i> Penyertaan Kejohanan (${pen.length})</h6>
      ${pen.length ? `<table class="table table-sm"><thead><tr><th>Kejohanan</th><th>Peringkat</th><th>Pencapaian</th><th>Catatan</th></tr></thead><tbody>${pen.map(p => `<tr><td>${esc(p.kj.nama)}</td><td>${esc(p.kj.peringkat)}</td><td>${badgeP(p.pencapaian)}</td><td>${esc(p.catatan)}</td></tr>`).join('')}</tbody></table>` : '<div class="text-muted mb-2">Tiada rekod.</div>'}
      <h6 class="fw-bold text-primary mt-3"><i class="bi bi-award"></i> Anugerah (${aw.length})</h6>
      ${aw.length ? `<ul class="mb-0">${aw.map(a => `<li>${esc(a.anugerah)}</li>`).join('')}</ul>` : '<div class="text-muted">Tiada rekod.</div>'}`
  });
}

Pages.murid = {
  render(host) {
    host.innerHTML = `<div class="panel"><div class="panel-h"><i class="bi bi-people-fill"></i> Senarai Murid <span class="ms-2 chip g">${Store.d.murid.length} murid</span></div><div class="panel-b" id="tbl"></div></div>`;
    dataTable($('#tbl', host), {
      id: 'murid', pageSize: 25,
      rows: () => Store.d.murid,
      search: m => [m.nama, m.ic, m.kelas, m.rumah, m.badan, m.kelab, m.sukan].join(' '),
      filters: [
        { id: 'ting', label: 'Tahun', values: Store.tingkatanList, get: m => m.tingkatan },
        { id: 'kelas', label: 'Kelas', values: Store.kelasList, get: m => m.kelas },
        { id: 'rumah', label: 'Rumah', values: () => Store.options('rumah'), get: m => m.rumah },
        { id: 'badan', label: 'Badan Beruniform', values: () => Store.options('badan'), get: m => m.badan },
        { id: 'kelab', label: 'Kelab', values: () => Store.options('kelab'), get: m => m.kelab },
        { id: 'sukan', label: 'Sukan', values: () => Store.options('sukan'), get: m => m.sukan }
      ],
      extra: '<button class="btn btn-gold" id="addM"><i class="bi bi-plus-lg"></i> Tambah Murid</button>',
      cols: [
        { h: 'Nama', f: m => `<b>${esc(m.nama)}</b>`, sort: m => m.nama },
        { h: 'No. KP', f: m => esc(m.ic) },
        { h: 'Kelas', f: m => `<span class="chip">${esc(m.kelas)}</span>`, sort: m => kelasRank(m.kelas) },
        { h: 'JT', f: m => esc(m.jantina), cls: 'text-center' },
        { h: 'Rumah', f: m => esc(m.rumah), sort: m => m.rumah },
        { h: 'Badan Beruniform', f: m => esc(m.badan), sort: m => m.badan },
        { h: 'Kelab', f: m => esc(m.kelab), sort: m => m.kelab },
        { h: 'Sukan', f: m => esc(m.sukan), sort: m => m.sukan }
      ],
      actions: [
        { icon: 'eye', title: 'Profil', fn: muridProfile },
        { icon: 'pencil', title: 'Edit', fn: m => muridForm(m) },
        { icon: 'trash', title: 'Padam', cls: 'del', fn: muridDelete }
      ]
    });
    $('#addM', host).onclick = () => muridForm(null);
  }
};
