'use strict';
/* Alat bantu umum: DOM, modal, borang, jadual data */
const $ = (s, e = document) => e.querySelector(s);
const $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAL = ['#1e63d6', '#e4b11f', '#e5484d', '#22a35a', '#8e44ad', '#f08a24', '#14b8c4', '#d63384', '#6c757d', '#0a3d8f'];
const PERINGKAT = ['SEKOLAH', 'DAERAH (MSSD)', 'NEGERI (MSSN)', 'KEBANGSAAN (MSSM)'];
const PENCAPAIAN = ['JOHAN', 'NAIB JOHAN', 'KETIGA', 'PENYERTAAN', ...Array.from({ length: 12 }, (_, i) => 'KE ' + (i + 4))];
const JENIS_KUMPULAN = { rumah: 'Rumah Sukan', badan: 'Badan Beruniform', kelab: 'Kelab & Persatuan', sukan: 'Sukan & Permainan' };

function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = 'toast-i ' + type; t.textContent = msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), type === 'err' ? 6000 : 3000);
}

function fmtDate(iso) {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
const normIc = v => { const d = String(v ?? '').replace(/\D/g, ''); return d ? d.padStart(12, '0') : ''; };
const tingkatanOf = kelas => /^PPKI/i.test(kelas) ? 'PPKI' : String(kelas || '').trim().split(/\s+/)[0] || '';
const jantinaOf = ic => ic && /\d$/.test(ic) ? (parseInt(ic.slice(-1), 10) % 2 ? 'L' : 'P') : '';
const kelasRank = k => { const t = tingkatanOf(k); return (t === 'PPKI' ? 9 : parseInt(t, 10) || 8) + ' ' + k; };
const cmp = (a, b) => String(a).localeCompare(String(b), 'ms', { numeric: true });
const countBy = (arr, fn) => { const m = new Map(); arr.forEach(x => { const k = fn(x); if (k) m.set(k, (m.get(k) || 0) + 1); }); return m; };

function badgeP(p) {
  p = String(p || '').toUpperCase();
  const c = p === 'JOHAN' ? 'JOHAN' : p === 'NAIB JOHAN' ? 'NAIB' : p === 'KETIGA' ? 'KETIGA' : p === 'PENYERTAAN' ? 'PENYERTAAN' : 'LAIN';
  return `<span class="badge-p bp-${c}">${esc(p || '-')}</span>`;
}
const pencapaianGroup = p => ['JOHAN', 'NAIB JOHAN', 'KETIGA', 'PENYERTAAN'].includes(p) ? p : 'LAIN-LAIN';

const DEFAULT_LOGO = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e63d6"/><stop offset="1" stop-color="#061f55"/></linearGradient></defs><path d="M50 6 88 20v30c0 22-15 38-38 45C27 88 12 72 12 50V20z" fill="url(#lg)" stroke="#d4a017" stroke-width="4"/><path d="M26 38c8-3 17-2 24 3 7-5 16-6 24-3v28c-8-3-17-2-24 3-7-5-16-6-24-3z" fill="#fff"/><path d="M50 41v28" stroke="#d4a017" stroke-width="3"/><circle cx="50" cy="26" r="5" fill="#f6dc84"/></svg>`;
function logoHtml() {
  const l = Store.setting('logo');
  return l ? `<img src="${l}" alt="Logo">` : DEFAULT_LOGO;
}

/* ---------- Modal ---------- */
function openModal({ title, body = '', footer = '', size = 'lg', onHidden }) {
  const el = document.createElement('div');
  el.className = 'modal fade'; el.tabIndex = -1;
  el.innerHTML = `<div class="modal-dialog modal-${size} modal-dialog-scrollable"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title">${title}</h5><button class="btn-close" data-bs-dismiss="modal"></button></div>
    <div class="modal-body"></div><div class="modal-footer"></div></div></div>`;
  const b = $('.modal-body', el), f = $('.modal-footer', el);
  if (typeof body === 'string') b.innerHTML = body; else b.append(body);
  if (typeof footer === 'string') f.innerHTML = footer; else f.append(footer);
  if (!footer || (typeof footer === 'string' && !footer.trim())) f.remove();
  document.body.append(el);
  const m = new bootstrap.Modal(el, { backdrop: 'static' });
  el.addEventListener('hidden.bs.modal', () => { el.remove(); onHidden && onHidden(); });
  m.show();
  return { el, body: b, foot: f, close: () => m.hide() };
}

function confirmBox(msg, ok = 'Padam', cls = 'btn-danger') {
  return new Promise(res => {
    let val = false;
    const m = openModal({
      title: 'Pengesahan', size: 'md', body: `<div>${msg}</div>`,
      footer: `<button class="btn btn-light" data-bs-dismiss="modal">Batal</button><button class="btn ${cls}" id="cbOk">${ok}</button>`,
      onHidden: () => res(val)
    });
    $('#cbOk', m.el).onclick = () => { val = true; m.close(); };
  });
}

/* ---------- Borang modal generik ----------
 fields: {name,label,type(text|number|date|textarea|select|list|picker),options,required,readonly,col,upper,hint,blank} */
function muridLabel(m) { return `${m.nama} (${m.ic})`; }
function formModal({ title, fields, values = {}, onSave, after, size = 'lg', saveLabel = 'Simpan' }) {
  const html = fields.map(f => {
    let v = values[f.name] ?? '';
    const id = 'f_' + f.name, ro = f.readonly ? 'readonly' : '';
    let inp;
    if (f.type === 'textarea') inp = `<textarea class="form-control" id="${id}" rows="${f.rows || 2}" ${ro}>${esc(v)}</textarea>`;
    else if (f.type === 'select') {
      const opts = (f.options || []).map(o => { const ov = typeof o === 'object' ? o.v : o, ol = typeof o === 'object' ? o.l : o; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('');
      inp = `<select class="form-select" id="${id}" ${f.readonly ? 'disabled' : ''}>${f.blank ? '<option value="">— Pilih —</option>' : ''}${opts}</select>`;
    } else if (f.type === 'list' || f.type === 'picker') {
      let opts;
      if (f.type === 'picker') { const m = Store.byIc(v); v = m ? muridLabel(m) : ''; opts = Store.d.murid.map(m => `<option value="${esc(muridLabel(m))}">${esc(m.kelas)}</option>`).join(''); }
      else opts = (f.options || []).map(o => `<option value="${esc(o)}">`).join('');
      inp = `<input class="form-control" id="${id}" list="dl_${f.name}" value="${esc(v)}" ${ro} ${f.type === 'picker' ? 'placeholder="Taip nama atau IC untuk cari…"' : ''}><datalist id="dl_${f.name}">${opts}</datalist>`;
    } else inp = `<input type="${f.type || 'text'}" class="form-control" id="${id}" value="${esc(v)}" ${ro} ${f.maxlength ? `maxlength="${f.maxlength}"` : ''}>`;
    return `<div class="col-md-${f.col || 12}"><label class="form-label" for="${id}">${esc(f.label)}${f.required ? ' <span class="text-danger">*</span>' : ''}</label>${inp}${f.hint ? `<div class="form-text">${esc(f.hint)}</div>` : ''}</div>`;
  }).join('');
  const m = openModal({
    title, size, onHidden: after,
    body: `<div class="alert alert-danger py-2 d-none" id="fmErr"></div><form class="row g-3" id="fmForm" autocomplete="off">${html}</form>`,
    footer: `<button class="btn btn-light" data-bs-dismiss="modal">Batal</button><button class="btn btn-blue" id="fmSave"><i class="bi bi-check2-circle"></i> ${saveLabel}</button>`
  });
  const collect = () => {
    const out = {};
    fields.forEach(f => {
      let val = $('#f_' + f.name, m.el).value.trim();
      if (f.type === 'picker') { const x = /\((\d{12})\)\s*$/.exec(val) || (/^\d{12}$/.test(val) ? [0, val] : null); val = x ? x[1] : ''; }
      if (f.upper) val = val.toUpperCase();
      out[f.name] = val;
    });
    return out;
  };
  const save = async () => {
    const vals = collect();
    for (const f of fields) if (f.required && !vals[f.name]) { const e = $('#fmErr', m.el); e.textContent = `${f.label} diperlukan` + (f.type === 'picker' ? ' (pilih daripada senarai)' : '.'); e.classList.remove('d-none'); return; }
    const err = await onSave(vals);
    if (err) { const e = $('#fmErr', m.el); e.textContent = err; e.classList.remove('d-none'); return; }
    m.close();
  };
  $('#fmSave', m.el).onclick = save;
  $('#fmForm', m.el).onsubmit = e => { e.preventDefault(); save(); };
  setTimeout(() => { const i = $('input:not([readonly]),textarea', m.el); i && i.focus(); }, 350);
  return m;
}

/* ---------- Jadual data (carian, tapis, isih, halaman) ----------
 o: {id, cols:[{h,f(row,i),sort(row),cls}], rows:()=>[], search(row), filters:[{id,label,values(),get(row)}], actions:[{icon,title,cls,fn(row),show(row)}], extra(html), pageSize} */
const _dtState = {};
function dataTable(host, o) {
  const st = _dtState[o.id] || (_dtState[o.id] = { q: '', f: {}, page: 1, sort: -1, dir: 1 });
  const pageSize = o.pageSize || 20;
  const filtersHtml = (o.filters || []).map(f => `<select class="form-select" data-f="${f.id}"><option value="">${esc(f.label)}: Semua</option>${f.values().map(v => `<option value="${esc(v)}" ${st.f[f.id] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`).join('');
  host.innerHTML = `<div class="dt-bar"><div class="search"><i class="bi bi-search"></i><input class="form-control" placeholder="Cari…" value="${esc(st.q)}"></div>${filtersHtml}<div class="ms-auto d-flex gap-2">${o.extra || ''}</div></div>
    <div class="table-responsive"><table class="table dt mb-0"><thead><tr><th>Bil</th>${o.cols.map((c, i) => `<th class="${c.sort ? 'sortable' : ''}" data-s="${i}">${c.h}</th>`).join('')}${o.actions ? '<th></th>' : ''}</tr></thead><tbody></tbody></table></div><div class="dt-foot"></div>`;
  const tb = $('tbody', host), foot = $('.dt-foot', host);
  let cur = [];
  function filtered() {
    let rows = o.rows();
    const q = st.q.trim().toLowerCase();
    if (q) rows = rows.filter(r => o.search(r).toLowerCase().includes(q));
    (o.filters || []).forEach(f => { if (st.f[f.id]) rows = rows.filter(r => f.get(r) === st.f[f.id]); });
    if (st.sort >= 0 && o.cols[st.sort].sort) { const g = o.cols[st.sort].sort; rows = [...rows].sort((a, b) => cmp(g(a), g(b)) * st.dir); }
    return rows;
  }
  function draw() {
    const rows = filtered(), pages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (st.page > pages) st.page = pages;
    const start = (st.page - 1) * pageSize; cur = rows.slice(start, start + pageSize);
    tb.innerHTML = cur.length ? cur.map((r, i) => `<tr><td>${start + i + 1}</td>${o.cols.map(c => `<td class="${c.cls || ''}">${c.f(r, start + i)}</td>`).join('')}${o.actions ? `<td class="text-nowrap text-end">${o.actions.map((a, j) => (!a.show || a.show(r)) ? `<button class="act ${a.cls || ''}" title="${a.title}" data-a="${j}" data-r="${i}"><i class="bi bi-${a.icon}"></i></button>` : '').join('')}</td>` : ''}</tr>`).join('')
      : `<tr><td colspan="${o.cols.length + 2}" class="empty"><i class="bi bi-inbox fs-3 d-block"></i>Tiada rekod</td></tr>`;
    const btn = (p, l, d, on) => `<button data-p="${p}" ${d ? 'disabled' : ''} class="${on ? 'on' : ''}">${l}</button>`;
    let pg = btn(st.page - 1, '‹', st.page === 1);
    const lo = Math.max(1, st.page - 2), hi = Math.min(pages, lo + 4);
    for (let p = lo; p <= hi; p++) pg += btn(p, p, false, p === st.page);
    pg += btn(st.page + 1, '›', st.page === pages);
    foot.innerHTML = `<div>${rows.length} rekod${rows.length ? ` · paparan ${start + 1}–${start + cur.length}` : ''}</div><div class="pager">${pages > 1 ? pg : ''}</div>`;
  }
  $('.search input', host).oninput = e => { st.q = e.target.value; st.page = 1; draw(); };
  $$('select[data-f]', host).forEach(s => s.onchange = () => { st.f[s.dataset.f] = s.value; st.page = 1; draw(); });
  $$('th.sortable', host).forEach(th => th.onclick = () => { const i = +th.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); });
  foot.onclick = e => { const b = e.target.closest('button[data-p]'); if (b) { st.page = +b.dataset.p; draw(); } };
  tb.onclick = e => { const b = e.target.closest('button[data-a]'); if (b) o.actions[+b.dataset.a].fn(cur[+b.dataset.r]); };
  draw();
  return { draw, rows: filtered };
}

function readFileAs(file, how = 'dataurl') {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); how === 'buffer' ? r.readAsArrayBuffer(file) : r.readAsDataURL(file); });
}
