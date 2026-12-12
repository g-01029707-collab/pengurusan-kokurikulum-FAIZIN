'use strict';
/* Anugerah */
function anugerahForm(a) {
  const isNew = !a;
  const kats = [...new Set(Store.d.anugerah.map(x => x.kategori))], aws = [...new Set(Store.d.anugerah.map(x => x.anugerah))];
  formModal({
    title: isNew ? '<i class="bi bi-award"></i> Tambah Penerima Anugerah' : '<i class="bi bi-pencil-square"></i> Kemaskini Anugerah',
    values: a || {},
    fields: [
      { name: 'kategori', label: 'Kategori', type: 'list', options: kats, required: true, col: 5 },
      { name: 'anugerah', label: 'Nama Anugerah', type: 'list', options: aws, required: true, col: 7 },
      { name: 'ic', label: 'Pilih Murid (jika penerima ialah murid)', type: 'picker', hint: 'Pilihan. Nama dan kelas akan diisi automatik.' },
      { name: 'penerima', label: 'Nama Penerima', upper: true, col: 8, hint: 'Boleh murid, guru atau pasukan' },
      { name: 'kelas', label: 'Kelas / Program', upper: true, col: 4 },
      { name: 'catatan', label: 'Catatan / Pencapaian', type: 'textarea', rows: 3 }
    ],
    async onSave(v) {
      const m = Store.byIc(v.ic);
      if (m) { v.penerima = v.penerima || m.nama; v.kelas = v.kelas || m.kelas; }
      if (!v.penerima) return 'Nama penerima diperlukan (taip atau pilih murid).';
      await Store.put('anugerah', { ...(a || {}), ...v }); toast(isNew ? 'Penerima ditambah' : 'Anugerah dikemaskini'); App.refresh();
    }
  });
}

Pages.anugerah = {
  render(host) {
    const D = Store.d.anugerah, byKat = countBy(D, a => a.kategori);
    host.innerHTML = `<div class="d-flex flex-wrap gap-2 mb-3">${[...byKat].map(([k, n], i) => `<span class="chip fs-6" style="background:${PAL[i]}22;color:${PAL[i]}">${esc(k)}: ${n}</span>`).join('')}</div>
      <div class="panel"><div class="panel-h"><i class="bi bi-award-fill"></i> Senarai Penerima Anugerah <span class="ms-2 chip g">${D.length}</span></div><div class="panel-b" id="tbl"></div></div>`;
    dataTable($('#tbl', host), {
      id: 'anugerah', pageSize: 20, rows: () => Store.d.anugerah,
      search: a => [a.kategori, a.anugerah, a.penerima, a.kelas, a.catatan].join(' '),
      filters: [{ id: 'kat', label: 'Kategori', values: () => [...new Set(Store.d.anugerah.map(x => x.kategori))], get: a => a.kategori }, { id: 'aw', label: 'Anugerah', values: () => [...new Set(Store.d.anugerah.map(x => x.anugerah))], get: a => a.anugerah }],
      extra: '<button class="btn btn-gold" id="addA"><i class="bi bi-plus-lg"></i> Tambah Penerima</button>',
      cols: [
        { h: 'Kategori', f: a => `<span class="chip g">${esc(a.kategori)}</span>`, sort: a => a.kategori },
        { h: 'Anugerah', f: a => esc(a.anugerah), sort: a => a.anugerah },
        { h: 'Penerima', f: a => `<b>${esc(a.penerima)}</b>`, sort: a => a.penerima },
        { h: 'Kelas / Program', f: a => esc(a.kelas) },
        { h: 'Catatan', f: a => `<small>${esc(a.catatan)}</small>` }
      ],
      actions: [
        { icon: 'pencil', title: 'Edit', fn: a => anugerahForm(a) },
        { icon: 'trash', title: 'Padam', cls: 'del', fn: async a => { if (await confirmBox(`Padam anugerah <b>${esc(a.anugerah)}</b> untuk <b>${esc(a.penerima)}</b>?`)) { await Store.del('anugerah', a.id); toast('Rekod dipadam'); App.refresh(); } } }
      ]
    });
    $('#addA', host).onclick = () => anugerahForm(null);
  }
};
