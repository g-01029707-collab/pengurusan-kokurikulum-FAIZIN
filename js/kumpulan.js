'use strict';
/* Modul kumpulan: Rumah Sukan, Badan Beruniform, Kelab & Persatuan, Sukan & Permainan
   Kumpulan diterbitkan daripada medan pada rekod murid. */
const KUMPULAN = {
  rumah: { title: 'Rumah Sukan', icon: 'house-heart-fill' },
  badan: { title: 'Badan Beruniform', icon: 'shield-fill-check' },
  kelab: { title: 'Kelab & Persatuan', icon: 'people-fill' },
  sukan: { title: 'Sukan & Permainan', icon: 'activity' }
};
const _kSel = {};

function addMembersModal(field, group, after) {
  const cand = Store.d.murid.filter(m => m[field] !== group);
  const m = openModal({
    title: `<i class="bi bi-person-plus"></i> Tambah Ahli: ${esc(group)}`, size: 'lg', onHidden: after,
    body: `<input class="form-control mb-2" id="amQ" placeholder="Cari nama / kelas…"><div class="small text-muted mb-2">Murid yang dipilih akan dipindahkan ke kumpulan ini (menggantikan kumpulan sedia ada).</div>
      <div id="amList" style="max-height:340px;overflow:auto;border:1px solid var(--line);border-radius:10px"></div>`,
    footer: `<span class="me-auto small text-muted" id="amCnt">0 dipilih</span><button class="btn btn-light" data-bs-dismiss="modal">Batal</button><button class="btn btn-blue" id="amOk">Tambah</button>`
  });
  const picked = new Set();
  const draw = () => {
    const q = $('#amQ', m.el).value.toLowerCase();
    const rows = cand.filter(x => !q || (x.nama + ' ' + x.kelas).toLowerCase().includes(q)).slice(0, 80);
    $('#amList', m.el).innerHTML = rows.map(x => `<label class="d-flex gap-2 align-items-center px-3 py-2 border-bottom" style="cursor:pointer"><input type="checkbox" class="form-check-input mt-0" value="${x.ic}" ${picked.has(x.ic) ? 'checked' : ''}><span class="flex-grow-1">${esc(x.nama)}</span><span class="chip">${esc(x.kelas)}</span><small class="text-muted">${esc(x[field]) || '-'}</small></label>`).join('') || '<div class="empty">Tiada padanan</div>';
  };
  $('#amQ', m.el).oninput = draw;
  $('#amList', m.el).onchange = e => { e.target.checked ? picked.add(e.target.value) : picked.delete(e.target.value); $('#amCnt', m.el).textContent = picked.size + ' dipilih'; };
  $('#amOk', m.el).onclick = async () => {
    if (!picked.size) return toast('Pilih sekurang-kurangnya seorang murid', 'warn');
    await Store.bulkMurid([...picked], { [field]: group }); toast(picked.size + ' ahli ditambah'); m.close();
  };
  draw();
}

function makeKumpulanPage(field) {
  const cfg = KUMPULAN[field];
  return {
    render(host) {
      const members = Store.d.murid, groups = new Map();
      members.forEach(m => { if (m[field]) { if (!groups.has(m[field])) groups.set(m[field], []); groups.get(m[field]).push(m); } });
      const names = [...groups.keys()].sort((a, b) => groups.get(b).length - groups.get(a).length || cmp(a, b));
      const none = members.filter(m => !m[field]).length;
      let sel = _kSel[field]; if (sel !== '__all' && !groups.has(sel)) sel = _kSel[field] = '__all';
      host.innerHTML = `
        <div class="d-flex flex-wrap gap-2 mb-3 align-items-center"><span class="chip g fs-6">${names.length} kumpulan · ${members.length - none} ahli</span>
          ${none ? `<span class="chip">${none} murid belum ada kumpulan</span>` : ''}
          <button class="btn btn-gold ms-auto" id="newG"><i class="bi bi-plus-lg"></i> Kumpulan Baharu</button></div>
        <div class="gcards">${names.map((n, i) => {
          const g = groups.get(n), l = g.filter(x => x.jantina === 'L').length;
          return `<div class="gcard ${sel === n ? 'on' : ''}" data-g="${esc(n)}" style="--c:${PAL[i % PAL.length]}"><div class="gn">${esc(n)}</div><div class="gc">${g.length}</div><div class="gs">L: ${l} · P: ${g.length - l}</div></div>`;
        }).join('')}</div>
        <div class="panel"><div class="panel-h"><i class="bi bi-${cfg.icon}"></i><span id="gTitle"></span></div><div class="panel-b" id="gTbl"></div></div>`;
      $('#gTitle', host).textContent = sel === '__all' ? `Semua ${cfg.title}` : `${cfg.title}: ${sel}`;
      $$('.gcard', host).forEach(c => c.onclick = () => { _kSel[field] = _kSel[field] === c.dataset.g ? '__all' : c.dataset.g; this.render(host); });
      $('#newG', host).onclick = () => formModal({
        title: `Kumpulan Baharu: ${cfg.title}`, size: 'md', fields: [{ name: 'nama', label: 'Nama kumpulan', required: true, upper: true }],
        saveLabel: 'Seterusnya',
        onSave: v => { if (groups.has(v.nama)) return 'Kumpulan ini sudah wujud.'; _kSel[field] = v.nama; setTimeout(() => addMembersModal(field, v.nama, () => App.refresh()), 400); }
      });
      const extra = sel === '__all' ? '' : `<button class="btn btn-blue" id="gAdd"><i class="bi bi-person-plus"></i> Tambah Ahli</button>
        <button class="btn btn-light" id="gRen"><i class="bi bi-pencil"></i> Tukar Nama</button>
        <button class="btn btn-outline-danger" id="gDel"><i class="bi bi-trash"></i> Bubar</button>`;
      dataTable($('#gTbl', host), {
        id: 'k_' + field, pageSize: 25, extra,
        rows: () => Store.d.murid.filter(m => sel === '__all' ? true : m[field] === sel),
        search: m => [m.nama, m.ic, m.kelas, m[field]].join(' '),
        filters: [{ id: 'ting', label: 'Tahun', values: Store.tingkatanList, get: m => m.tingkatan }, { id: 'kelas', label: 'Kelas', values: Store.kelasList, get: m => m.kelas }],
        cols: [
          { h: 'Nama', f: m => `<b>${esc(m.nama)}</b>`, sort: m => m.nama },
          { h: 'Kelas', f: m => `<span class="chip">${esc(m.kelas)}</span>`, sort: m => kelasRank(m.kelas) },
          { h: 'JT', f: m => esc(m.jantina), cls: 'text-center' },
          { h: cfg.title, f: m => esc(m[field]) || '<span class="text-muted">-</span>', sort: m => m[field] }
        ],
        actions: [
          { icon: 'pencil', title: 'Edit murid', fn: m => muridForm(m) },
          { icon: 'x-lg', title: 'Keluarkan dari kumpulan', cls: 'del', show: m => !!m[field], fn: async m => { if (await confirmBox(`Keluarkan <b>${esc(m.nama)}</b> daripada <b>${esc(m[field])}</b>?`, 'Keluarkan')) { await Store.bulkMurid([m.ic], { [field]: '' }); toast('Ahli dikeluarkan'); App.refresh(); } } }
        ]
      });
      if (sel !== '__all') {
        $('#gAdd', host).onclick = () => addMembersModal(field, sel, () => App.refresh());
        $('#gRen', host).onclick = () => formModal({
          title: 'Tukar Nama Kumpulan', size: 'md', values: { nama: sel }, fields: [{ name: 'nama', label: 'Nama baharu', required: true, upper: true }],
          async onSave(v) { if (v.nama !== sel && groups.has(v.nama)) return 'Nama sudah digunakan.'; await Store.bulkMurid(groups.get(sel).map(m => m.ic), { [field]: v.nama }); _kSel[field] = v.nama; toast('Nama dikemaskini'); App.refresh(); }
        });
        $('#gDel', host).onclick = async () => {
          if (await confirmBox(`Bubar kumpulan <b>${esc(sel)}</b>? ${groups.get(sel).length} ahli akan menjadi tanpa kumpulan (murid tidak dipadam).`, 'Bubar')) {
            await Store.bulkMurid(groups.get(sel).map(m => m.ic), { [field]: '' }); _kSel[field] = '__all'; toast('Kumpulan dibubarkan'); App.refresh();
          }
        };
      }
    }
  };
}
['rumah', 'badan', 'kelab', 'sukan'].forEach(f => Pages[f] = makeKumpulanPage(f));
