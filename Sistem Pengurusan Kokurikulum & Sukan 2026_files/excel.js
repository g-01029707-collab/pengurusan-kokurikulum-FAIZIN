'use strict';
/* Export / Import Excel (.xlsx). Semua lajur teks biasa — tiada JSON.
   Penyertaan dihubungkan ke Murid melalui NO. KP dan ke Kejohanan melalui NAMA KEJOHANAN. */
const XL = {
  murid: { sheet: 'Murid', heads: ['NAMA MURID', 'NO. KP', 'KELAS', 'RUMAH SUKAN', 'BADAN BERUNIFORM', 'KELAB PERSATUAN', 'SUKAN PERMAINAN', 'CATATAN'], w: [44, 16, 18, 22, 20, 22, 20, 30] },
  kejohanan: { sheet: 'Kejohanan', heads: ['NAMA KEJOHANAN', 'PERINGKAT', 'TARIKH (YYYY-MM-DD)', 'TEMPAT', 'CATATAN'], w: [70, 20, 20, 28, 30] },
  penyertaan: { sheet: 'Penyertaan', heads: ['NO. KP', 'NAMA MURID (RUJUKAN SAHAJA)', 'NAMA KEJOHANAN', 'PENCAPAIAN', 'CATATAN'], w: [16, 44, 70, 16, 30] },
  anugerah: { sheet: 'Anugerah', heads: ['KATEGORI', 'ANUGERAH', 'NAMA PENERIMA', 'NO. KP (JIKA MURID)', 'KELAS / PROGRAM', 'CATATAN'], w: [34, 50, 44, 18, 22, 50] },
  tetapan: { sheet: 'Tetapan', heads: ['TETAPAN', 'NILAI'], w: [30, 60] }
};
const SET_ROWS = [['Tajuk Sistem', 'tajuk'], ['Nama Sekolah', 'namaSekolah'], ['Lokasi', 'lokasi'], ['Alamat', 'alamat'], ['Tahun', 'tahun'], ['Nama Pengguna', 'namaPengguna'], ['Jawatan Pengguna', 'jawatan']];

function xlsExport() {
  const D = Store.d, wb = XLSX.utils.book_new();
  const add = (spec, rows, textCols = []) => {
    const ws = XLSX.utils.aoa_to_sheet([spec.heads, ...rows]);
    ws['!cols'] = spec.w.map(w => ({ wch: w }));
    const r = XLSX.utils.decode_range(ws['!ref']);
    for (let R = 1; R <= r.e.r; R++) textCols.forEach(C => { const c = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (c) { c.t = 's'; c.z = '@'; } });
    XLSX.utils.book_append_sheet(wb, ws, spec.sheet);
  };
  add(XL.murid, D.murid.map(m => [m.nama, m.ic, m.kelas, m.rumah, m.badan, m.kelab, m.sukan, m.catatan || '']), [1]);
  add(XL.kejohanan, D.kejohanan.map(k => [k.nama, k.peringkat, k.tarikh || '', k.tempat || '', k.catatan || '']), [2]);
  add(XL.penyertaan, Store.penFull().map(p => [p.ic, p.murid.nama, p.kj.nama, p.pencapaian, p.catatan || '']), [0]);
  add(XL.anugerah, D.anugerah.map(a => [a.kategori, a.anugerah, a.penerima, a.ic || '', a.kelas || '', a.catatan || '']), [3]);
  add(XL.tetapan, SET_ROWS.map(([l, k]) => [l, Store.setting(k)]));
  const guide = [['PANDUAN KEMASKINI FAIL EXCEL'], [''],
    ['1. Isi / ubah data terus dalam sheet Murid, Kejohanan, Penyertaan, Anugerah dan Tetapan. Jangan ubah nama sheet atau tajuk lajur (baris pertama).'],
    ['2. Import akan MENIMPA semua data teks dalam sistem dengan kandungan fail ini.'],
    ['3. NO. KP mesti 12 digit dan unik dalam sheet Murid. Jika sifar di depan hilang, sistem akan lengkapkan semula.'],
    ['4. Sheet Penyertaan: NO. KP mesti wujud dalam sheet Murid; NAMA KEJOHANAN mesti sama dengan yang ada dalam sheet Kejohanan. Lajur nama murid hanya rujukan.'],
    ['5. PERINGKAT: ' + PERINGKAT.join(' / ')],
    ['6. PENCAPAIAN: JOHAN / NAIB JOHAN / KETIGA / PENYERTAAN / KE 4 … KE 15'],
    ['7. TARIKH: format YYYY-MM-DD (cth 2026-03-15) atau DD/MM/YYYY. Boleh dibiarkan kosong.'],
    ['8. Sheet Anugerah: NO. KP hanya diisi jika penerima ialah murid. Penerima boleh guru atau pasukan.'],
    ['9. Logo sekolah tidak dieksport — tetapkan melalui menu Tetapan.']];
  const g = XLSX.utils.aoa_to_sheet(guide); g['!cols'] = [{ wch: 130 }];
  XLSX.utils.book_append_sheet(wb, g, 'PANDUAN');
  const d = new Date(), p = n => String(n).padStart(2, '0');
  XLSX.writeFile(wb, `kokurikulum_${Store.setting('tahun')}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.xlsx`);
}

/* ---------- Import ---------- */
const cell = v => (v === null || v === undefined) ? '' : (typeof v === 'number' ? String(v) : String(v)).replace(/\s+/g, ' ').trim();
function toIsoDate(v) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400000)); return isNaN(d) ? '' : d.toISOString().slice(0, 10); }
  const s = String(v).trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(s))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

function xlsParse(buf) {
  const wb = XLSX.read(buf, { type: 'array' });
  const errors = [], out = { murid: [], kejohanan: [], penyertaan: [], anugerah: [], tetapan: {} };
  const err = (sheet, row, msg) => errors.push(`${sheet}${row ? ', baris ' + row : ''}: ${msg}`);
  const read = spec => {
    const ws = wb.Sheets[spec.sheet];
    if (!ws) { err(spec.sheet, 0, 'sheet tidak dijumpai. Gunakan fail yang dieksport daripada sistem ini.'); return null; }
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    const hdr = (rows[0] || []).map(h => cell(h).toUpperCase());
    const pos = spec.heads.map(h => hdr.indexOf(h));
    const miss = spec.heads.filter((_, i) => pos[i] < 0);
    if (miss.length) { err(spec.sheet, 1, 'tajuk lajur tidak sepadan, tiada: ' + miss.join(', ')); return null; }
    return rows.slice(1).map((r, i) => ({ n: i + 2, v: pos.map(p => r[p]) })).filter(x => x.v.some(c => cell(c) !== ''));
  };
  const U = s => cell(s).toUpperCase();

  const rm = read(XL.murid), rk = read(XL.kejohanan), rp = read(XL.penyertaan), ra = read(XL.anugerah), rt = read(XL.tetapan);
  const ics = new Map();
  (rm || []).forEach(({ n, v }) => {
    const nama = U(v[0]), ic = normIc(cell(v[1])), kelas = U(v[2]);
    if (!nama) return err('Murid', n, 'NAMA MURID kosong');
    if (!/^\d{12}$/.test(ic)) return err('Murid', n, `NO. KP "${cell(v[1])}" tidak sah (mesti 12 digit) — ${nama}`);
    if (!kelas) return err('Murid', n, 'KELAS kosong — ' + nama);
    if (ics.has(ic)) return err('Murid', n, `NO. KP ${ic} berulang (baris ${ics.get(ic)})`);
    ics.set(ic, n);
    out.murid.push({ ic, nama, kelas, rumah: U(v[3]), badan: U(v[4]), kelab: U(v[5]), sukan: U(v[6]), catatan: cell(v[7]) });
  });
  const kjn = new Set();
  (rk || []).forEach(({ n, v }) => {
    const nama = U(v[0]), per = U(v[1]), tarikh = toIsoDate(v[2]);
    if (!nama) return err('Kejohanan', n, 'NAMA KEJOHANAN kosong');
    if (!PERINGKAT.includes(per)) return err('Kejohanan', n, `PERINGKAT "${cell(v[1])}" tidak sah. Pilih: ${PERINGKAT.join(' / ')}`);
    if (tarikh === null) return err('Kejohanan', n, `TARIKH "${cell(v[2])}" tidak dikenali (guna YYYY-MM-DD)`);
    if (kjn.has(nama)) return err('Kejohanan', n, 'nama kejohanan berulang: ' + nama);
    kjn.add(nama);
    out.kejohanan.push({ nama, peringkat: per, tarikh, tempat: cell(v[3]), catatan: cell(v[4]) });
  });
  (rp || []).forEach(({ n, v }) => {
    const ic = normIc(cell(v[0])), kj = U(v[2]), pc = U(v[3]) || 'PENYERTAAN';
    if (!ics.has(ic)) return err('Penyertaan', n, `NO. KP "${cell(v[0])}" tiada dalam sheet Murid`);
    if (!kjn.has(kj)) return err('Penyertaan', n, `kejohanan "${cell(v[2])}" tiada dalam sheet Kejohanan`);
    if (!PENCAPAIAN.includes(pc) && !/^KE \d{1,2}$/.test(pc)) return err('Penyertaan', n, `PENCAPAIAN "${cell(v[3])}" tidak sah`);
    out.penyertaan.push({ ic, kejohanan: kj, pencapaian: pc, catatan: cell(v[4]) });
  });
  (ra || []).forEach(({ n, v }) => {
    const kategori = cell(v[0]), anugerah = cell(v[1]), penerima = cell(v[2]).toUpperCase(), ic = cell(v[3]) ? normIc(cell(v[3])) : '';
    if (!kategori || !anugerah || !penerima) return err('Anugerah', n, 'KATEGORI, ANUGERAH dan NAMA PENERIMA wajib diisi');
    if (ic && !ics.has(ic)) return err('Anugerah', n, `NO. KP "${cell(v[3])}" tiada dalam sheet Murid`);
    let kelas = U(v[4]); if (ic && !kelas) kelas = out.murid.find(m => m.ic === ic).kelas;
    out.anugerah.push({ kategori, anugerah, penerima, ic, kelas, catatan: cell(v[5]) });
  });
  (rt || []).forEach(({ v }) => { const r = SET_ROWS.find(x => x[0].toUpperCase() === cell(v[0]).toUpperCase()); if (r && cell(v[1])) out.tetapan[r[1]] = cell(v[1]); });
  if (rm && !out.murid.length && !errors.length) err('Murid', 0, 'tiada data murid');
  return { data: out, errors };
}

async function xlsImportFile(file) {
  let res;
  try { res = xlsParse(await readFileAs(file, 'buffer')); }
  catch (e) { return openModal({ title: 'Import gagal', size: 'md', body: `<div class="alert alert-danger mb-0">Fail tidak dapat dibaca sebagai Excel (.xlsx).<br><small>${esc(e.message)}</small></div>` }); }
  const { data, errors } = res;
  if (errors.length) {
    return openModal({
      title: '<i class="bi bi-exclamation-triangle"></i> Import dibatalkan', size: 'lg',
      body: `<p class="mb-2"><b>${errors.length}</b> masalah dijumpai. <b>Tiada data diubah.</b> Betulkan fail Excel dan import semula.</p>
        <div class="err-list">${errors.slice(0, 60).map(e => `<div>• ${esc(e)}</div>`).join('')}${errors.length > 60 ? `<div class="mt-1 fw-bold">… dan ${errors.length - 60} lagi</div>` : ''}</div>`
    });
  }
  const ok = await confirmBox(`<b>Semua data teks sedia ada akan ditimpa</b> dengan kandungan fail <i>${esc(file.name)}</i>:<ul class="mt-2 mb-2"><li>${data.murid.length} murid</li><li>${data.kejohanan.length} kejohanan</li><li>${data.penyertaan.length} rekod penyertaan</li><li>${data.anugerah.length} rekod anugerah</li></ul><small class="text-muted">Tindakan ini tidak boleh dibatalkan. Disyorkan Export dahulu sebagai sandaran.</small>`, 'Ya, timpa semua data', 'btn-blue');
  if (!ok) return;
  await Store.writeAll(data);
  toast('Import berjaya: data telah dikemaskini'); App.chrome(); App.refresh();
}
