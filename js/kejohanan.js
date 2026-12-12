'use strict';
/* Kejohanan & Pencapaian (penyertaan murid dalam kejohanan) */
function kejohananForm(k, after) {
  const isNew = !k;
  formModal({
    title: isNew ? '<i class="bi bi-trophy"></i> Tambah Kejohanan' : '<i class="bi bi-pencil-square"></i> Kemaskini Kejohanan',
    values: k || { peringkat: 'SEKOLAH' }, after,
    fields: [
      { name: 'nama', label: 'Nama Kejohanan / Program', required: true, upper: true },
      { name: 'peringkat', label: 'Peringkat', type: 'select', options: PERINGKAT, required: true, col: 4 },
      { name: 'tarikh', label: 'Tarikh', type: 'date', col: 4 },
      { name: 'tempat', label: 'Tempat', col: 4 },
      { name: 'catatan', label: 'Catatan', type: 'textarea' }
    ],
    async onSave(v) {
      if (Store.d.kejohanan.some(x => x.nama === v.nama && (!k || x.id !== k.id))) return 'Nama kejohanan ini sudah wujud.';
      await Store.put('kejohanan', { ...(k || {}), ...v }); toast(isNew ? 'Kejohanan ditambah' : 'Kejohanan dikemaskini'); App.refresh();
    }
  });
}

/* Borang penyertaan. kjId tetap jika dibuka dari modal peserta */
function penyertaanForm(p, { kjId, after } = {}) {
  const isNew = !p || !p.id;
  const vals = p ? { ic: p.ic, kejohananId: String(p.kejohananId), pencapaian: p.pencapaian, catatan: p.catatan } : { kejohananId: kjId ? String(kjId) : '', pencapaian: 'PENYERTAAN' };
  formModal({
    title: isNew ? '<i class="bi bi-plus-circle"></i> Tambah Penyertaan' : '<i class="bi bi-pencil-square"></i> Kemaskini Penyertaan',
    values: vals, after,
    fields: [
      { name: 'ic', label: 'Murid', type: 'picker', required: true, readonly: !isNew && false },
      { name: 'kejohananId', label: 'Kejohanan', type: 'select', required: true, readonly: !!kjId, blank: true, options: Store.d.kejohanan.map(k => ({ v: String(k.id), l: `${k.nama} [${k.peringkat}]` })) },
      { name: 'pencapaian', label: 'Pencapaian', type: 'select', options: PENCAPAIAN, col: 5 },
      { name: 'catatan', label: 'Catatan (cth: acara / kategori)', col: 7 }
    ],
    async onSave(v) {
      const rec = { ...(p || {}), ic: v.ic, kejohananId: +(kjId || v.kejohananId), pencapaian: v.pencapaian, catatan: v.catatan };
      if (!Store.byIc(rec.ic)) return 'Murid tidak dijumpai.';
      await Store.put('penyertaan', rec); toast(isNew ? 'Penyertaan ditambah' : 'Penyertaan dikemaskini'); App.refresh();
    }
  });
}
async function penyertaanDelete(p, after) {
  if (await confirmBox(`Padam rekod penyertaan <b>${esc(p.murid?.nama || '')}</b>?`)) { await Store.del('penyertaan', p.id); toast('Rekod dipadam'); App.refresh(); after && after(); }
}

function pesertaModal(k) {
  const open = () => pesertaModal(Store.kj(k.id));
  const rows = Store.penFull().filter(p => p.kejohananId === k.id).sort((a, b) => cmp(kelasRank(a.murid.kelas), kelasRank(b.murid.kelas)) || cmp(a.murid.nama, b.murid.nama));
  const m = openModal({
    title: `<i class="bi bi-people"></i> Peserta: ${esc(k.nama)}`, size: 'xl',
    body: `<div class="mb-2 d-flex gap-2 align-items-center"><span class="chip">${esc(k.peringkat)}</span><span class="chip g">${rows.length} penyertaan</span><button class="btn btn-gold btn-sm ms-auto" id="pAdd"><i class="bi bi-plus-lg"></i> Tambah Peserta</button></div>
      <table class="table dt"><thead><tr><th>Bil</th><th>Nama</th><th>Kelas</th><th>Pencapaian</th><th>Catatan</th><th></th></tr></thead><tbody>
      ${rows.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.murid.nama)}</td><td><span class="chip">${esc(p.murid.kelas)}</span></td><td>${badgeP(p.pencapaian)}</td><td>${esc(p.catatan)}</td>
        <td class="text-nowrap text-end"><button class="act" data-e="${p.id}"><i class="bi bi-pencil"></i></button><button class="act del" data-d="${p.id}"><i class="bi bi-trash"></i></button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum ada peserta</td></tr>'}</tbody></table>`
  });
  $('#pAdd', m.el).onclick = () => { m.close(); setTimeout(() => penyertaanForm(null, { kjId: k.id, after: open }), 300); };
  m.body.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = rows.find(x => x.id === +(b.dataset.e || b.dataset.d)); if (!p) return;
    m.close();
    setTimeout(() => b.dataset.e ? penyertaanForm(p, { kjId: k.id, after: open }) : penyertaanDelete(p, open), 300);
  };
}

Pages.kejohanan = {
  render(host) {
    host.innerHTML = `<div class="panel"><div class="panel-h"><i class="bi bi-trophy-fill"></i> Senarai Kejohanan <span class="ms-2 chip g">${Store.d.kejohanan.length}</span></div><div class="panel-b" id="tbl"></div></div>`;
    const cnt = id => Store.d.penyertaan.filter(p => p.kejohananId === id);
    dataTable($('#tbl', host), {
      id: 'kejohanan', pageSize: 20, rows: () => Store.d.kejohanan,
      search: k => [k.nama, k.peringkat, k.tempat].join(' '),
      filters: [{ id: 'per', label: 'Peringkat', values: () => PERINGKAT, get: k => k.peringkat }],
      extra: '<button class="btn btn-gold" id="addK"><i class="bi bi-plus-lg"></i> Tambah Kejohanan</button>',
      cols: [
        { h: 'Nama Kejohanan', f: k => `<b>${esc(k.nama)}</b>`, sort: k => k.nama },
        { h: 'Peringkat', f: k => esc(k.peringkat), sort: k => PERINGKAT.indexOf(k.peringkat) },
        { h: 'Tarikh', f: k => fmtDate(k.tarikh) || '<span class="text-muted">-</span>', sort: k => k.tarikh || '' },
        { h: 'Tempat', f: k => esc(k.tempat) },
        { h: 'Peserta', f: k => `<span class="chip">${cnt(k.id).length}</span>`, sort: k => cnt(k.id).length },
        { h: 'Johan / Naib / Ketiga', f: k => { const l = cnt(k.id).map(p => p.pencapaian); return `<span class="badge-p bp-JOHAN">${l.filter(x => x === 'JOHAN').length}</span> <span class="badge-p bp-NAIB">${l.filter(x => x === 'NAIB JOHAN').length}</span> <span class="badge-p bp-KETIGA">${l.filter(x => x === 'KETIGA').length}</span>`; } }
      ],
      actions: [
        { icon: 'people', title: 'Peserta', cls: 'gold', fn: pesertaModal },
        { icon: 'pencil', title: 'Edit', fn: k => kejohananForm(k) },
        { icon: 'trash', title: 'Padam', cls: 'del', fn: async k => { const n = cnt(k.id).length; if (await confirmBox(`Padam kejohanan <b>${esc(k.nama)}</b>?${n ? `<br><small class="text-danger">${n} rekod penyertaan turut dipadam.</small>` : ''}`)) { await Store.delKejohanan(k.id); toast('Kejohanan dipadam'); App.refresh(); } } }
      ]
    });
    $('#addK', host).onclick = () => kejohananForm(null);
  }
};

Pages.pencapaian = {
  render(host) {
    const all = Store.penFull();
    const c = countBy(all, p => pencapaianGroup(p.pencapaian));
    const card = (cl, ic, l) => `<div class="kpi" style="--c:${cl}"><div class="ic"><i class="bi bi-${ic}"></i></div><div><div class="n">${c.get(l) || 0}</div><div class="t">${l}</div></div></div>`;
    host.innerHTML = `<div class="kpis" style="grid-template-columns:repeat(5,1fr)">${card('#d4a017', 'trophy-fill', 'JOHAN')}${card('#1e63d6', 'award-fill', 'NAIB JOHAN')}${card('#22a35a', 'patch-check-fill', 'KETIGA')}${card('#6c757d', 'hash', 'LAIN-LAIN')}${card('#8e44ad', 'person-check-fill', 'PENYERTAAN')}</div>
      <div class="panel"><div class="panel-h"><i class="bi bi-bar-chart-steps"></i> Rekod Pencapaian <span class="ms-2 chip g">${all.length}</span></div><div class="panel-b" id="tbl"></div></div>`;
    dataTable($('#tbl', host), {
      id: 'pencapaian', pageSize: 25, rows: () => Store.penFull(),
      search: p => [p.murid.nama, p.murid.kelas, p.kj.nama, p.pencapaian, p.catatan].join(' '),
      filters: [
        { id: 'pc', label: 'Pencapaian', values: () => PENCAPAIAN, get: p => p.pencapaian },
        { id: 'per', label: 'Peringkat', values: () => PERINGKAT, get: p => p.kj.peringkat },
        { id: 'ting', label: 'Tahun', values: Store.tingkatanList, get: p => p.murid.tingkatan },
        { id: 'kelas', label: 'Kelas', values: Store.kelasList, get: p => p.murid.kelas },
        { id: 'kj', label: 'Kejohanan', values: () => Store.d.kejohanan.map(k => k.nama), get: p => p.kj.nama }
      ],
      extra: '<button class="btn btn-gold" id="addP"><i class="bi bi-plus-lg"></i> Tambah Pencapaian</button>',
      cols: [
        { h: 'Nama Murid', f: p => `<b>${esc(p.murid.nama)}</b>`, sort: p => p.murid.nama },
        { h: 'Kelas', f: p => `<span class="chip">${esc(p.murid.kelas)}</span>`, sort: p => kelasRank(p.murid.kelas) },
        { h: 'Kejohanan', f: p => esc(p.kj.nama), sort: p => p.kj.nama },
        { h: 'Peringkat', f: p => esc(p.kj.peringkat), sort: p => PERINGKAT.indexOf(p.kj.peringkat) },
        { h: 'Pencapaian', f: p => badgeP(p.pencapaian), sort: p => PENCAPAIAN.indexOf(p.pencapaian) },
        { h: 'Catatan', f: p => esc(p.catatan) }
      ],
      actions: [
        { icon: 'pencil', title: 'Edit', fn: p => penyertaanForm(p) },
        { icon: 'trash', title: 'Padam', cls: 'del', fn: p => penyertaanDelete(p) }
      ]
    });
    $('#addP', host).onclick = () => penyertaanForm(null);
  }
};
