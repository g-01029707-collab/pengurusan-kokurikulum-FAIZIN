'use strict';
/* No. KP contoh mempunyai tarikh 000000 dan mengekalkan pariti jantina. */
function replaceStudentIdentities(records, reserved = []) {
  const identities = new Map();
  const names = new Map();
  const used = new Set(reserved.map(m => m.ic));
  const isDemo = ic => /^000000\d{6}$/.test(ic);
  let serial = 1;

  for (const { murid } of records) {
    for (const m of murid) {
      if (isDemo(m.ic)) used.add(m.ic);
    }
  }

  function identity(ic, gender) {
    if (!ic || isDemo(ic)) return { ic };
    if (!identities.has(ic)) {
      const male = gender === 'L' || (gender !== 'P' && Number(String(ic).slice(-1)) % 2 === 1);
      let exampleIc;
      do {
        const number = serial++ * 2 + Number(male);
        if (number > 999999) throw new Error('No. KP contoh tidak mencukupi');
        exampleIc = `000000${String(number).padStart(6, '0')}`;
      } while (used.has(exampleIc));
      used.add(exampleIc);
      const firstNames = male ? ['ADAM', 'HAKIM', 'IRFAN', 'DANISH'] : ['AISYAH', 'HANA', 'SOFIA', 'ZARA'];
      const firstName = firstNames[serial % firstNames.length];
      identities.set(ic, { ic: exampleIc, nama: `${firstName} CONTOH ${exampleIc.slice(-6)}` });
    }
    return identities.get(ic);
  }

  const nameKey = name => String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
  for (const { murid } of records) {
    for (const m of murid) {
      const example = identity(m.ic, m.jantina);
      if (m.nama) names.set(nameKey(m.nama), example.nama || m.nama);
    }
  }

  // Anugerah lama boleh menyimpan nama murid yang sudah tiada dalam senarai.
  const awardNames = new Map();
  return records.map(record => ({
    ...record,
    murid: record.murid.map(m => ({ ...m, ...identity(m.ic) })),
    penyertaan: record.penyertaan.map(p => ({ ...p, ic: identity(p.ic).ic })),
    anugerah: record.anugerah.map(a => {
      const example = identity(a.ic);
      const key = nameKey(a.penerima);
      let recipient = example.nama || names.get(key);
      if (!recipient && key && a.kelas && !isDemo(a.ic)) {
        if (!awardNames.has(key)) awardNames.set(key, `MURID CONTOH ANUGERAH ${awardNames.size + 1}`);
        recipient = awardNames.get(key);
      }
      return { ...a, ic: example.ic, penerima: recipient || a.penerima };
    })
  }));
}

/* Lapisan IndexedDB + cache dalam memori.
   Stor: murid(ic) · kejohanan(id) · penyertaan(id; ic + kejohananId) · anugerah(id) · tetapan(key) */
const Store = (() => {
  const DB_NAME = 'kokurikulum_rendah_2026';
  const AUTO = ['kejohanan', 'penyertaan', 'anugerah'];
  const DEFAULTS = {
    tajuk: 'Sistem Pengurusan Kokurikulum & Sukan 2026',
    namaSekolah: 'SK Contoh',
    lokasi: 'Daerah Contoh',
    alamat: 'Alamat Sekolah, Negeri',
    namaPengguna: 'Nama Pengguna',
    jawatan: 'Penolong Kanan Kokurikulum',
    tahun: '2026'
  };
  let db;
  const d = { murid: [], kejohanan: [], penyertaan: [], anugerah: [], tetapan: {} };
  let mIdx = new Map(), kIdx = new Map();
  let viewYear = null, liveSet = {}, archYears = [];
  const rw = () => { if (viewYear) { toast(`Arkib ${viewYear} adalah baca sahaja. Kembali ke tahun semasa untuk mengubah data.`, 'err'); throw new Error('Arkib baca sahaja'); } };

  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 2);
    r.onupgradeneeded = e => {
      const x = e.target.result;
      if (e.oldVersion < 1) {
        x.createObjectStore('murid', { keyPath: 'ic' });
        AUTO.forEach(n => x.createObjectStore(n, { keyPath: 'id', autoIncrement: true }));
        x.createObjectStore('tetapan', { keyPath: 'key' });
      }
      if (e.oldVersion < 2) x.createObjectStore('arkib', { keyPath: 'year' }); // arkib tahun lepas
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const done = t => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function load() {
    const names = ['murid', 'kejohanan', 'penyertaan', 'anugerah', 'tetapan', 'arkib'];
    const t = db.transaction(names);
    const all = await Promise.all(names.map(n => req(n === 'arkib' ? t.objectStore(n).getAllKeys() : t.objectStore(n).getAll())));
    ['murid', 'kejohanan', 'penyertaan', 'anugerah'].forEach((n, i) => { d[n] = all[i]; });
    d.tetapan = Object.fromEntries(all[4].map(x => [x.key, x.value]));
    liveSet = d.tetapan; archYears = all[5].map(String).sort().reverse();
    sortAll();
  }
  function sortAll() {
    d.murid.sort((a, b) => cmp(kelasRank(a.kelas), kelasRank(b.kelas)) || cmp(a.nama, b.nama));
    d.kejohanan.sort((a, b) => (PERINGKAT.indexOf(a.peringkat) - PERINGKAT.indexOf(b.peringkat)) || cmp(a.nama, b.nama));
    index();
  }
  function index() { mIdx = new Map(d.murid.map(m => [m.ic, m])); kIdx = new Map(d.kejohanan.map(k => [k.id, k])); }

  /* Tulis semula semua data. data: {murid,kejohanan,penyertaan(kejohanan=nama),anugerah,tetapan(obj)} */
  async function writeAll(data, { keepLogo = true } = {}) {
    rw();
    const logo = keepLogo ? d.tetapan.logo : undefined;
    const t = db.transaction(['murid', 'kejohanan', 'penyertaan', 'anugerah', 'tetapan'], 'readwrite');
    ['murid', 'kejohanan', 'penyertaan', 'anugerah', 'tetapan'].forEach(n => t.objectStore(n).clear());
    const kid = new Map();
    data.murid.forEach(m => t.objectStore('murid').put({ ...m, tingkatan: tingkatanOf(m.kelas), jantina: jantinaOf(m.ic) }));
    data.kejohanan.forEach((k, i) => { kid.set(k.nama, i + 1); t.objectStore('kejohanan').put({ ...k, id: i + 1 }); });
    data.penyertaan.forEach((p, i) => t.objectStore('penyertaan').put({ id: i + 1, ic: p.ic, kejohananId: kid.get(p.kejohanan), pencapaian: p.pencapaian || 'PENYERTAAN', catatan: p.catatan || '' }));
    data.anugerah.forEach((a, i) => t.objectStore('anugerah').put({ ...a, id: i + 1 }));
    const set = { ...DEFAULTS, ...(data.tetapan || {}) };
    Object.entries(set).forEach(([k, v]) => t.objectStore('tetapan').put({ key: k, value: v }));
    if (logo) t.objectStore('tetapan').put({ key: 'logo', value: logo });
    t.objectStore('tetapan').put({ key: '_seeded', value: true });
    t.objectStore('tetapan').put({ key: '_studentExamples', value: true });
    await done(t); await load();
  }

  async function migrateStudentIdentities() {
    const names = ['murid', 'penyertaan', 'anugerah', 'arkib', 'tetapan'];
    const t = db.transaction(names, 'readwrite');
    const completion = done(t);
    try {
      const [seeded, migrated] = await Promise.all([
        req(t.objectStore('tetapan').get('_seeded')),
        req(t.objectStore('tetapan').get('_studentExamples'))
      ]);
      if (seeded?.value && !migrated?.value) {
        const [students, entries, awards, archives] = await Promise.all(
          names.slice(0, 4).map(name => req(t.objectStore(name).getAll()))
        );
        const [current, ...updatedArchives] = replaceStudentIdentities(
          [{ murid: students, penyertaan: entries, anugerah: awards }, ...archives],
          window.APP_DATA.murid
        );
        for (const name of names.slice(0, 3)) {
          const store = t.objectStore(name);
          if (name === 'murid') store.clear();
          current[name].forEach(record => store.put(record));
        }
        updatedArchives.forEach(record => t.objectStore('arkib').put(record));
        t.objectStore('tetapan').put({ key: '_studentExamples', value: true });
      }
    } catch (error) {
      try { t.abort(); } catch { /* Transaksi mungkin sudah dibatalkan. */ }
      await completion.catch(() => {});
      throw error;
    }
    await completion;
  }

  async function init() {
    db = await open();
    await migrateStudentIdentities();
    await load();
  }

  async function changeExamples(loadExamples) {
    rw();
    const names = ['murid', ...AUTO];
    const t = db.transaction(names, 'readwrite');
    const completion = done(t);
    let count = 0;
    try {
      const [students, events, entries, awards] = await Promise.all(
        names.map(name => req(t.objectStore(name).getAll()))
      );
      function add(name, record, index) {
        count++;
        return req(t.objectStore(name).add({ ...record, _example: index }));
      }
      function remove(name, key) {
        count++;
        t.objectStore(name).delete(key);
      }
      if (loadExamples) {
        const seed = window.APP_DATA;
        const studentKeys = new Set(students.map(m => m.ic));
        const eventIds = new Map(events.map(k => [k.nama, k.id]));
        const entryKeys = new Set(entries.map(p => `${p.ic}:${p.kejohananId}`));
        const awardExamples = new Set(awards.map(a => a._example));
        const additions = [];
        seed.murid.forEach((m, i) => {
          if (!studentKeys.has(m.ic)) {
            studentKeys.add(m.ic);
            additions.push(add('murid', { ...m, tingkatan: tingkatanOf(m.kelas), jantina: jantinaOf(m.ic) }, i));
          }
        });
        seed.kejohanan.forEach((k, i) => {
          if (!eventIds.has(k.nama)) {
            additions.push(add('kejohanan', k, i).then(id => eventIds.set(k.nama, id)));
          }
        });
        await Promise.all(additions);
        additions.length = 0;
        seed.penyertaan.forEach((p, i) => {
          const kejohananId = eventIds.get(p.kejohanan);
          const key = `${p.ic}:${kejohananId}`;
          if (kejohananId == null || !studentKeys.has(p.ic) || entryKeys.has(key)) return;
          entryKeys.add(key);
          additions.push(add('penyertaan', { ic: p.ic, kejohananId, pencapaian: p.pencapaian || 'PENYERTAAN', catatan: p.catatan || '' }, i));
        });
        seed.anugerah.forEach((a, i) => {
          if (awardExamples.has(i) || awards.some(existing =>
            Object.keys(a).every(key => (existing[key] ?? '') === (a[key] ?? ''))
          )) return;
          additions.push(add('anugerah', a, i));
        });
        await Promise.all(additions);
      } else {
        // Rekod pengguna mungkin merujuk kepada murid atau kejohanan contoh.
        const usedStudents = new Set();
        const usedEvents = new Set();
        for (const p of entries) {
          if (p._example != null) remove('penyertaan', p.id);
          else { usedStudents.add(p.ic); usedEvents.add(p.kejohananId); }
        }
        for (const a of awards) {
          if (a._example != null) remove('anugerah', a.id);
          else usedStudents.add(a.ic);
        }
        for (const m of students) {
          if (m._example != null && !usedStudents.has(m.ic)) remove('murid', m.ic);
        }
        for (const k of events) {
          if (k._example != null && !usedEvents.has(k.id)) remove('kejohanan', k.id);
        }
      }
      await completion;
    } catch (error) {
      try { t.abort(); } catch { /* Transaksi mungkin sudah dibatalkan. */ }
      await completion.catch(() => {});
      throw error;
    }
    if (!viewYear) await load();
    return count;
  }

  /* ---------- Tahun baharu & arkib ---------- */
  const curYear = () => String(liveSet.tahun || DEFAULTS.tahun);
  function promote(m) { // null = keluar (Tahun 6)
    const t = tingkatanOf(m.kelas), n = parseInt(t, 10);
    if (t === 'PPKI' || !n) return { ...m };
    if (n >= 6) return null;
    // Tahun N → N+1, nama kelas dikekalkan
    return { ...m, kelas: m.kelas.replace(/^\d+/, n + 1) };
  }
  function rolloverPreview() {
    const c = { naik: 0, keluar: 0, ppki: 0 };
    d.murid.forEach(m => { const x = promote(m); if (!x) c.keluar++; else if (tingkatanOf(m.kelas) === 'PPKI') c.ppki++; else c.naik++; });
    return c;
  }
  async function rollover() {
    rw();
    const year = curYear(), ny = String(+year + 1);
    if (!/^\d{4}$/.test(year)) throw new Error('Tahun semasa tidak sah');
    const t = db.transaction('arkib', 'readwrite');
    t.objectStore('arkib').put({ year, murid: d.murid, kejohanan: d.kejohanan, penyertaan: d.penyertaan, anugerah: d.anugerah, savedAt: new Date().toISOString() });
    await done(t);
    const set = { ...liveSet }; delete set.logo; delete set._seeded;
    set.tahun = ny; set.tajuk = String(set.tajuk || DEFAULTS.tajuk).split(year).join(ny);
    await writeAll({ murid: d.murid.map(promote).filter(Boolean), kejohanan: [], penyertaan: [], anugerah: [], tetapan: set });
    return ny;
  }
  async function viewArchive(year) {
    const rec = await req(db.transaction('arkib').objectStore('arkib').get(String(year)));
    if (!rec) throw new Error('Arkib tidak dijumpai');
    const cy = curYear();
    viewYear = String(year);
    Object.assign(d, { murid: rec.murid, kejohanan: rec.kejohanan, penyertaan: rec.penyertaan, anugerah: rec.anugerah });
    d.tetapan = { ...liveSet, tahun: viewYear, tajuk: String(liveSet.tajuk || DEFAULTS.tajuk).split(cy).join(viewYear) };
    sortAll();
  }
  async function backToCurrent() { viewYear = null; await load(); }
  async function delArkib(year) {
    rw(); const t = db.transaction('arkib', 'readwrite'); t.objectStore('arkib').delete(String(year)); await done(t); await load();
  }

  async function put(name, rec) {
    rw();
    const t = db.transaction(name, 'readwrite');
    const key = await req(t.objectStore(name).put(rec));
    await done(t);
    if (AUTO.includes(name) && rec.id == null) rec.id = key;
    await reloadStore(name); return rec;
  }
  async function del(name, key) {
    rw();
    const t = db.transaction(name, 'readwrite'); t.objectStore(name).delete(key); await done(t); await reloadStore(name);
  }
  async function reloadStore(name) { await load(); }
  async function setSetting(key, value) {
    rw();
    const t = db.transaction('tetapan', 'readwrite'); t.objectStore('tetapan').put({ key, value }); await done(t); d.tetapan[key] = value;
  }
  async function delSetting(key) {
    rw();
    const t = db.transaction('tetapan', 'readwrite'); t.objectStore('tetapan').delete(key); await done(t); delete d.tetapan[key];
  }
  async function delMurid(ic) {
    rw();
    const t = db.transaction(['murid', 'penyertaan'], 'readwrite');
    t.objectStore('murid').delete(ic);
    d.penyertaan.filter(p => p.ic === ic).forEach(p => t.objectStore('penyertaan').delete(p.id));
    await done(t); await load();
  }
  async function delKejohanan(id) {
    rw();
    const t = db.transaction(['kejohanan', 'penyertaan'], 'readwrite');
    t.objectStore('kejohanan').delete(id);
    d.penyertaan.filter(p => p.kejohananId === id).forEach(p => t.objectStore('penyertaan').delete(p.id));
    await done(t); await load();
  }
  /* Tukar nilai kumpulan (rumah/badan/kelab/sukan) bagi banyak murid sekali gus */
  async function bulkMurid(ics, patch) {
    rw();
    const t = db.transaction('murid', 'readwrite');
    ics.forEach(ic => { const m = mIdx.get(ic); if (m) t.objectStore('murid').put({ ...m, ...patch }); });
    await done(t); await load();
  }
  const options = f => [...new Set(d.murid.map(m => m[f]).filter(Boolean))].sort(cmp);
  const kelasList = () => [...new Set(d.murid.map(m => m.kelas))].sort((a, b) => cmp(kelasRank(a), kelasRank(b)));
  const tingkatanList = () => [...new Set(d.murid.map(m => m.tingkatan))].sort((a, b) => cmp(a === 'PPKI' ? 9 : a, b === 'PPKI' ? 9 : b));

  return {
    d, init, changeExamples, rollover, rolloverPreview, viewArchive, backToCurrent, delArkib,
    get viewYear() { return viewYear; },
    years: () => ({ current: curYear(), archived: archYears.filter(a => a !== curYear()) }), writeAll, put, del, delMurid, delKejohanan, bulkMurid, setSetting, delSetting, options, kelasList, tingkatanList, DEFAULTS,
    byIc: ic => mIdx.get(ic), kj: id => kIdx.get(id),
    setting: k => d.tetapan[k] ?? DEFAULTS[k] ?? '',
    penOf: ic => d.penyertaan.filter(p => p.ic === ic),
    penFull: () => d.penyertaan.map(p => ({ ...p, murid: mIdx.get(p.ic), kj: kIdx.get(p.kejohananId) })).filter(p => p.murid && p.kj)
  };
})();
