'use strict';
/* Tetapan: maklumat sekolah/pengguna, logo, export/import, reset */
async function resizeLogo(file) {
  const url = await readFileAs(file);
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
    };
    img.onerror = () => rej(new Error('Fail imej tidak sah')); img.src = url;
  });
}

Pages.tetapan = {
  render(host) {
    if (Store.viewYear) {
      host.innerHTML = `<div class="setting-card"><h5><i class="bi bi-lock-fill"></i> Arkib ${Store.viewYear}</h5><p>Tetapan tidak boleh diubah semasa melihat arkib. Kembali ke tahun semasa untuk mengurus tetapan, export dan import.</p><button class="btn btn-gold" id="backCur"><i class="bi bi-arrow-return-left"></i> Kembali ke ${Store.years().current}</button></div>`;
      $('#backCur', host).onclick = () => App.switchYear(Store.years().current); return;
    }
    const yr = Store.years(), nextY = String(+yr.current + 1), okYear = /^\d{4}$/.test(yr.current);
    const S = k => esc(Store.setting(k)), D = Store.d;
    host.innerHTML = `<div class="row g-3">
      <div class="col-lg-7">
        <div class="setting-card"><h5><i class="bi bi-person-gear"></i> Maklumat Sekolah &amp; Pengguna</h5>
          <form id="setForm" class="row g-3">
            <div class="col-12"><label class="form-label">Tajuk Sistem</label><input class="form-control" name="tajuk" value="${S('tajuk')}"></div>
            <div class="col-md-8"><label class="form-label">Nama Sekolah</label><input class="form-control" name="namaSekolah" value="${S('namaSekolah')}"></div>
            <div class="col-md-4"><label class="form-label">Tahun</label><input class="form-control" name="tahun" value="${S('tahun')}"></div>
            <div class="col-md-5"><label class="form-label">Lokasi</label><input class="form-control" name="lokasi" value="${S('lokasi')}"></div>
            <div class="col-md-7"><label class="form-label">Alamat</label><input class="form-control" name="alamat" value="${S('alamat')}"></div>
            <div class="col-md-6"><label class="form-label">Nama Pengguna</label><input class="form-control" name="namaPengguna" value="${S('namaPengguna')}"></div>
            <div class="col-md-6"><label class="form-label">Jawatan</label><input class="form-control" name="jawatan" value="${S('jawatan')}"></div>
            <div class="col-12"><button class="btn btn-blue"><i class="bi bi-check2-circle"></i> Simpan Tetapan</button></div>
          </form></div>
        <div class="setting-card"><h5><i class="bi bi-calendar-plus"></i> Tahun Baharu</h5>
          <p class="small mb-2">Tahun semasa: <b>${esc(yr.current)}</b>${okYear ? ` &rarr; tahun baharu: <b>${nextY}</b>` : ''}</p>
          <ul class="small text-muted ps-3 mb-3">
            <li>Data tahun ${esc(yr.current)} disimpan sebagai <b>arkib</b> (boleh dilihat melalui pemilih tahun di penjuru atas, baca sahaja).</li>
            <li>Murid naik tahun. Murid Tahun 6 dikeluarkan. PPKI kekal. Nama kelas dikekalkan (contoh 3 AMANAH menjadi 4 AMANAH); tukar nama kelas melalui halaman Murid atau Export/Import jika berbeza.</li>
            <li>Kejohanan, penyertaan dan anugerah dikosongkan. Murid baharu Tahun 1 ditambah melalui Murid atau Import.</li>
            <li>Rumah, badan beruniform, kelab, sukan dan tetapan (logo, nama sekolah) dikekalkan.</li></ul>
          <button class="btn btn-gold" id="btnYear" ${okYear ? '' : 'disabled'}><i class="bi bi-calendar-plus"></i> Mulakan Tahun ${okYear ? nextY : 'Baharu'}</button>
          ${yr.archived.length ? `<hr><div class="fw-semibold small mb-1">Arkib tersimpan</div>${yr.archived.map(a => `<div class="d-flex align-items-center gap-2 py-1"><span class="chip g">Arkib ${esc(a)}</span><button class="btn btn-sm btn-light ms-auto" data-view="${esc(a)}"><i class="bi bi-eye"></i> Lihat</button><button class="btn btn-sm btn-outline-danger" data-delarc="${esc(a)}"><i class="bi bi-trash"></i></button></div>`).join('')}` : ''}</div>
        <div class="setting-card"><h5><i class="bi bi-image"></i> Logo Sekolah</h5>
          <div class="d-flex align-items-center gap-3 flex-wrap"><div class="logo-prev" id="logoPrev">${logoHtml()}</div>
            <div><input type="file" id="logoFile" accept="image/*" class="d-none">
              <button class="btn btn-gold" id="logoBtn"><i class="bi bi-upload"></i> Muat Naik Logo</button>
              <button class="btn btn-light" id="logoDel" ${Store.d.tetapan.logo ? '' : 'disabled'}><i class="bi bi-x-lg"></i> Guna Logo Asal</button>
              <div class="form-text">PNG / JPG. Logo dipaparkan di sidebar dan pada laporan cetak.</div></div></div></div>
      </div>
      <div class="col-lg-5">
        <div class="setting-card"><h5><i class="bi bi-file-earmark-excel"></i> Export &amp; Import Excel</h5>
          <p class="small text-muted">Export memuat turun semua data teks dalam fail <b>.xlsx</b> (sheet Murid, Kejohanan, Penyertaan, Anugerah, Tetapan) — senang diisi di Excel. Import memerlukan format fail yang sama dan akan <b>menimpa semua data teks</b>.</p>
          <div class="d-grid gap-2"><button class="btn btn-blue" id="btnExp"><i class="bi bi-download"></i> Export ke Excel (.xlsx)</button>
            <input type="file" id="impFile" accept=".xlsx" class="d-none">
            <button class="btn btn-gold" id="btnImp"><i class="bi bi-upload"></i> Import daripada Excel (.xlsx)</button></div></div>
        <div class="setting-card"><h5><i class="bi bi-database"></i> Data Dalam Pelayar</h5>
          <div class="sum-list"><div><span>Murid</span><b>${D.murid.length}</b></div><div><span>Kejohanan</span><b>${D.kejohanan.length}</b></div><div><span>Rekod penyertaan</span><b>${D.penyertaan.length}</b></div><div><span>Rekod anugerah</span><b>${D.anugerah.length}</b></div></div>
          <p class="small text-muted mt-3 mb-2">Data disimpan dalam IndexedDB pelayar Chrome ini. Kosongkan data tapak (clear site data) akan memadam data — Export secara berkala sebagai sandaran.</p>
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-blue" id="btnLoadExamples"><i class="bi bi-download"></i> Muatkan Data Contoh</button>
            <button class="btn btn-outline-danger" id="btnClearExamples"><i class="bi bi-trash"></i> Kosongkan Data Contoh</button>
          </div></div>
      </div></div>`;

    $('#btnYear', host).onclick = async () => {
      const c = Store.rolloverPreview();
      if (!await confirmBox(`Mulakan tahun <b>${nextY}</b>?<ul class="mt-2 mb-2"><li>Data ${esc(yr.current)} diarkibkan.</li><li>${c.naik} murid naik tahun, ${c.ppki} PPKI kekal.</li><li>${c.keluar} murid Tahun 6 dikeluarkan.</li><li>Kejohanan, penyertaan dan anugerah dikosongkan.</li></ul><small class="text-muted">Tindakan ini tidak boleh dibatalkan, tetapi data ${esc(yr.current)} kekal dalam arkib.</small>`, `Ya, mulakan ${nextY}`, 'btn-blue')) return;
      try { const ny = await Store.rollover(); App.resetUi(); App.chrome(); toast(`Tahun ${ny} dimulakan. Data ${yr.current} disimpan dalam arkib.`); this.render(host); } catch (x) { toast('Gagal: ' + x.message, 'err'); }
    };
    $$('[data-view]', host).forEach(b => b.onclick = async () => { await App.switchYear(b.dataset.view); location.hash = '#/dashboard'; });
    $$('[data-delarc]', host).forEach(b => b.onclick = async () => {
      if (await confirmBox(`Padam <b>arkib ${esc(b.dataset.delarc)}</b> secara kekal?`)) { await Store.delArkib(b.dataset.delarc); App.chrome(); toast('Arkib dipadam'); this.render(host); }
    });
    $('#setForm', host).onsubmit = async e => {
      e.preventDefault();
      for (const [k, v] of new FormData(e.target)) await Store.setSetting(k, v.trim());
      App.chrome(); toast('Tetapan disimpan'); this.render(host);
    };
    $('#logoBtn', host).onclick = () => $('#logoFile', host).click();
    $('#logoFile', host).onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { await Store.setSetting('logo', await resizeLogo(f)); App.chrome(); toast('Logo dikemaskini'); this.render(host); } catch (x) { toast(x.message, 'err'); }
    };
    $('#logoDel', host).onclick = async () => { await Store.delSetting('logo'); App.chrome(); toast('Logo asal dipulihkan'); this.render(host); };
    $('#btnExp', host).onclick = () => { try { xlsExport(); toast('Fail Excel sedang dimuat turun'); } catch (x) { toast('Export gagal: ' + x.message, 'err'); } };
    $('#btnImp', host).onclick = () => $('#impFile', host).click();
    $('#impFile', host).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) xlsImportFile(f); };
    const loadExamples = $('#btnLoadExamples', host);
    const clearExamples = $('#btnClearExamples', host);
    const changeExamples = async load => {
      loadExamples.disabled = clearExamples.disabled = true;
      try {
        if (!load && !await confirmBox(
          'Buang rekod contoh yang ditanda dalam tahun semasa? Rekod lama yang tidak ditanda dan rekod contoh yang masih dirujuk oleh rekod pengguna akan dikekalkan.',
          'Ya, kosongkan data contoh'
        )) return;
        const count = await Store.changeExamples(load);
        App.resetUi();
        App.chrome();
        toast(load
          ? (count ? `${count} rekod contoh dimuatkan` : 'Tiada rekod contoh baharu untuk dimuatkan')
          : (count ? `${count} rekod contoh dibuang` : 'Tiada rekod contoh yang boleh dibuang'));
        this.render(host);
      } catch (x) {
        toast('Gagal: ' + x.message, 'err');
      } finally {
        loadExamples.disabled = clearExamples.disabled = false;
      }
    };
    loadExamples.onclick = () => changeExamples(true);
    clearExamples.onclick = () => changeExamples(false);
  }
};
