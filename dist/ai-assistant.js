(() => {
  'use strict';
  if (window.__opsAi) return;
  window.__opsAi = true;

  const style = document.createElement('style');
  style.textContent = `
  .ai-fab{position:fixed;right:16px;bottom:16px;z-index:9998;padding:10px 16px;border:0;border-radius:999px;background:#1f6feb;color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer}
  .ai-overlay{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);padding:12px}
  .ai-overlay.open{display:flex}
  .ai-box{width:min(680px,100%);max-height:90vh;overflow:auto;background:#fff;color:#111;border-radius:12px;padding:18px;font:14px/1.5 system-ui,sans-serif}
  .ai-box h2{margin:0 0 12px;font-size:17px}
  .ai-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
  .ai-heading h2{margin:0}
  .ai-box h3{font-size:14px;margin:0 0 8px}
  .ai-row{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:12px}
  .ai-row label{display:flex;flex-direction:column;font-size:12px;gap:2px}
  .ai-row input{padding:6px;border:1px solid #bbb;border-radius:6px}
  .ai-box button{padding:8px 14px;border:0;border-radius:6px;background:#1f6feb;color:#fff;font-weight:600;cursor:pointer}
  .ai-box button.ghost{background:#e5e7eb;color:#111}
  .ai-box button:disabled{opacity:.5;cursor:default}
  .ai-diagnosis{border-top:1px solid #dce5f0;margin-top:16px;padding-top:12px}
  .ai-diagnosis[hidden]{display:none}
  .ai-diagnosis summary{cursor:pointer;color:#194c91;font-weight:700}
  .ai-diagnosis .ai-row{margin-top:10px}
  .ai-diagnosis [hidden]{display:none!important}
  .ai-diagnosis select,.ai-diagnosis input[type="file"]{max-width:100%}
  .ai-out{white-space:pre-wrap;border:1px solid #ddd;border-radius:8px;padding:10px;min-height:60px}
  .ai-out.err{color:#b42318;border-color:#f0b4ae;background:#fef3f2}
  .ai-meta{font-size:12px;color:#555;margin-top:6px}`;
  document.head.appendChild(style);

  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); kids.forEach(k => n.append(k)); return n; };
  const modules = {
    attendance: ['Absensi', '#attendanceRows', '[data-period-month="attendance"]'],
    server: ['Suhu Server', '#serverRows', '[data-period-month="server"]'],
    work: ['Laporan Pekerjaan', '#workRows', '#workFilterPeriod'],
    internet: ['Internet', '#internetRows', '#internetPeriod']
  };
  const lastOperation = new Map();
  window.addEventListener('ops:diagnosis', ({detail}) => lastOperation.set(detail.module, detail));

  const moduleSelect = el('select', { id: 'diagnosticModule' }, Object.entries(modules).map(([key,[label]]) =>
    el('option', {value:key,textContent:label})));
  const check = el('button', { id:'diagnosticCheck', textContent:'Periksa' });
  const explain = el('button', { id:'diagnosticExplain', textContent:'Jelaskan dengan AI', className:'ghost' });
  const filter = el('button', { textContent:'Buka filter', className:'ghost' });
  const preview = el('input', { id:'diagnosticPreview', type:'file', multiple:true, accept:'.xls,.xlsx,.csv' });
  const previewField = el('label', {textContent:'Pratinjau file Absensi'}, [preview]);
  const finding = el('div', {id:'diagnosticFinding',className:'ai-out',textContent:'Pilih modul lalu klik Periksa.'});
  finding.setAttribute('role','status');
  const advice = el('div', {id:'diagnosticAdvice',className:'ai-meta'});
  advice.setAttribute('aria-live','polite');
  const diagnosis = el('details', {className:'ai-diagnosis'}, [
    el('summary', {textContent:'Bantu Diagnosa'}),
    el('div', {className:'ai-row'}, [el('label', {textContent:'Modul'}, [moduleSelect]), check, explain, filter]),
    el('div', {className:'ai-row'}, [previewField]), finding, advice
  ]);
  let previewResult = null, diagnosticRequest = 0;
  let diagnosticAbort, panelAbort;

  function screenContext(module) {
    const [,body,periodSelector] = modules[module];
    const control = document.querySelector(periodSelector);
    let period = control?.value;
    if (module === 'server' || module === 'attendance') {
      const year = document.querySelector(`[data-period-year="${module}"]`)?.value;
      period = year && control ? year + '-' + String(Number(period) + 1).padStart(2,'0') : null;
    }
    const active = document.getElementById(module)?.classList.contains('active-page');
    const visible = active ? [...document.querySelectorAll(body + ' tr')].filter(row => {
      if (row.cells.length <= 1 || row.getClientRects().length === 0) return false;
      return module !== 'attendance' || Boolean(row.querySelector('[data-edit]'));
    }).length : null;
    return {...lastOperation.get(module), ...(module === 'attendance' ? previewResult : null), period, visible};
  }

  function showDiagnosis(facts) {
    const { period, archiveRows, periodRows, rowsOnScreen, stage, parsed, withSeconds, changes, configured, lastSyncAt } = facts;
    const lines = [];
    if (archiveRows == null) lines.push('Arsip server belum dapat diverifikasi.');
    else lines.push(`Arsip server ${archiveRows} baris.`);
    if (periodRows != null) lines.push(`Periode ${period} berisi ${periodRows} baris di arsip.`);
    if (rowsOnScreen != null) lines.push(`Halaman tabel aktif menampilkan ${rowsOnScreen} baris data.`);
    if (rowsOnScreen === 0 && periodRows > 0) lines.push('Arsip periode ini ada. Periksa filter nama, kategori, ruangan, atau jenis laporan yang aktif.');
    if (rowsOnScreen === 0 && periodRows === 0 && archiveRows > 0) lines.push('Arsip ada di periode lain. Coba pilih periode yang sesuai.');
    if (configured === false) lines.push('Koneksi spreadsheet belum lengkap. Periksa pengaturannya pada modul terkait.');
    if (lastSyncAt) lines.push(`Waktu sinkron terakhir yang tercatat ${new Date(lastSyncAt).toLocaleString('id-ID')}.`);
    if (facts.lastSyncError) lines.push('Server mencatat kendala pada sinkronisasi spreadsheet.');
    if (parsed != null) lines.push(`Operasi terakhir melaporkan ${parsed} baris.`);
    const status = {
      saved:'Operasi terakhir selesai dan penyimpanan terkonfirmasi.',
      partial:'Sinkronisasi hanya berhasil untuk sebagian sumber. Periksa status tiap sumber.',
      failed:'Sinkronisasi belum terkonfirmasi selesai. Periksa status Tarik Data sebelum mencoba lagi.',
      config_failed:'Pengaturan koneksi belum berhasil digunakan. Periksa konfigurasi pada modul terkait.',
      invalid_file:'File belum bisa diimpor. Periksa format, ukuran, dan jumlah file.',
      reader_unavailable:'Pembaca Excel belum tersedia. Periksa koneksi lalu coba lagi.',
      database_unavailable:'Koneksi arsip gagal sebelum file dibaca. Periksa koneksi data lalu coba kembali.',
      read_failed:'File belum berhasil dibaca. Periksa header, kolom tanggal, dan isi file.',
      save_unconfirmed:'Baris sudah terbaca, tetapi penyimpanannya belum terkonfirmasi. Periksa indikator simpan.',
      reading:'Impor masih membaca file.',
      saving:'Impor masih menunggu penyimpanan.',
      syncing:'Sinkronisasi sedang berlangsung.',
      preview:`Pratinjau menemukan ${withSeconds} baris dengan detik di kedua jam dan ${changes} perubahan yang diperkirakan. Gunakan Impor Absensi setelah diperiksa.`
    }[stage];
    if (status) lines.push(status);
    finding.textContent = lines.join('\n');
  }

  async function diagnose(useAi = false) {
    if (diagnosis.hidden || !moduleSelect.value) return;
    diagnosticAbort?.abort();
    diagnosticAbort = new AbortController();
    const request = ++diagnosticRequest;
    const module = moduleSelect.value, context = screenContext(module);
    showDiagnosis({...context, rowsOnScreen:context.visible});
    advice.textContent = useAi ? 'Meminta penjelasan AI…' : 'Memeriksa arsip server…';
    check.disabled = explain.disabled = true;
    try {
      const response = await fetch('/api/ai/diagnose', {
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({module,context,explain:useAi}),
        signal:AbortSignal.any([diagnosticAbort.signal,AbortSignal.timeout(useAi ? 10000 : 3500)])
      });
      const result = await readJson(response);
      if (!response.ok || !result.ok) throw new Error('Pemeriksaan server gagal.');
      if (request !== diagnosticRequest) return;
      showDiagnosis(result.facts);
      advice.textContent = result.explanation
        ? `Saran AI · ${result.explanation}`
        : useAi ? 'AI belum tersedia. Temuan pemeriksaan tetap bisa digunakan.' : '';
    } catch {
      if (request === diagnosticRequest) advice.textContent = 'Server tidak merespons. Hasil di atas berasal dari sesi browser ini.';
    } finally {
      if (request === diagnosticRequest) check.disabled = explain.disabled = false;
    }
  }

  function resetDiagnosis() {
    diagnosticRequest++;
    diagnosticAbort?.abort();
    previewResult = null;
    preview.value = '';
    previewField.hidden = moduleSelect.value !== 'attendance';
    check.disabled = explain.disabled = false;
    finding.textContent = 'Klik Periksa untuk melihat kondisi modul.';
    advice.textContent = '';
  }
  moduleSelect.addEventListener('change', resetDiagnosis);
  diagnosis.addEventListener('toggle', () => {
    if (diagnosis.open && overlay.classList.contains('open')) diagnose();
  });
  check.addEventListener('click', () => diagnose());
  explain.addEventListener('click', () => diagnose(true));
  filter.addEventListener('click', () => {
    window.show(moduleSelect.value);
    const control = document.querySelector(modules[moduleSelect.value][2]);
    closePanel(false);
    control?.scrollIntoView({block:'center'});
    control?.focus({preventScroll:true});
  });
  preview.addEventListener('change', async () => {
    if (!preview.files.length) return;
    const request = ++diagnosticRequest;
    diagnosticAbort?.abort();
    previewResult = null;
    advice.textContent = 'Membaca file untuk pratinjau…';
    preview.disabled = check.disabled = explain.disabled = true;
    try {
      const result = await window.opsPreviewAttendance([...preview.files]);
      if (request !== diagnosticRequest) return;
      previewResult = result;
      await diagnose();
    } catch (error) {
      if (request === diagnosticRequest) advice.textContent = `Pratinjau gagal. ${error.message}`;
    } finally {
      preview.disabled = false;
      if (request === diagnosticRequest) check.disabled = explain.disabled = false;
      preview.value = '';
    }
  });
  const today = () => new Date().toLocaleDateString('sv-SE');
  const monthStart = () => { const d = new Date(); d.setDate(1); return d.toLocaleDateString('sv-SE'); };

  const from = el('input', { type: 'date', value: monthStart() });
  const to = el('input', { type: 'date', value: today() });
  const run = el('button', { textContent: 'Ringkas', disabled:true });
  const close = el('button', { textContent: 'Tutup', className: 'ghost' });
  const out = el('div', { className: 'ai-out', textContent: 'Pilih periode lalu klik Ringkas.' });
  const meta = el('div', { className: 'ai-meta' });
  const box = el('div', { className: 'ai-box' }, [
    el('div', { className:'ai-heading' }, [el('h2', {id:'opsAiTitle',textContent:'Asisten OPS Report'}), close]),
    el('h3', {textContent:'Ringkas laporan pekerjaan'}),
    el('div', { className: 'ai-row' }, [el('label', { textContent: 'Dari' }, [from]), el('label', { textContent: 'Sampai' }, [to]), run]),
    out, meta, diagnosis
  ]);
  const overlay = el('div', { className: 'ai-overlay' }, [box]);
  const fab = el('button', { className: 'ai-fab', textContent: '✨ Ringkas AI' });
  box.id = 'opsAiDialog';
  box.setAttribute('role','dialog');
  box.setAttribute('aria-modal','true');
  box.setAttribute('aria-labelledby','opsAiTitle');
  fab.setAttribute('aria-haspopup','dialog');
  fab.setAttribute('aria-controls',box.id);
  out.setAttribute('aria-live','polite');
  document.body.append(fab, overlay);

  const show = (message, isError) => { out.textContent = message; out.className = 'ai-out' + (isError ? ' err' : ''); };

  async function readJson(response) {
    try { return await response.json(); }
    catch { throw new Error('Respons tidak dikenali. Muat ulang halaman; sesi login Cloudflare mungkin berakhir.'); }
  }

  fab.addEventListener('click', async () => {
    panelAbort?.abort();
    panelAbort = new AbortController();
    const {signal} = panelAbort;
    const module = document.querySelector('.page.active-page')?.id;
    const allowed = Object.keys(modules).filter(key => !window.opsCanOpenPage || window.opsCanOpenPage(key));
    moduleSelect.replaceChildren(...allowed.map(key => el('option',{value:key,textContent:modules[key][0]})));
    diagnosis.hidden = allowed.length === 0;
    if (allowed.includes(module)) moduleSelect.value = module;
    resetDiagnosis();
    if (!diagnosis.hidden && diagnosis.open) diagnose();
    overlay.classList.add('open');
    close.focus();
    run.disabled = true;
    meta.textContent = '';
    show('Memeriksa kesiapan AI…',false);
    if (!allowed.includes('work')) {
      show('Ringkasan pekerjaan tersedia untuk akun yang memiliki akses Laporan Pekerjaan.',false);
      return;
    }
    try {
      const response = await fetch('/api/ai/status', { cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(3500)]) });
      const status = await readJson(response);
      if (signal.aborted) return;
      if (!response.ok) throw new Error('Status AI belum dapat diperiksa.');
      run.disabled = !status.configured;
      show(status.configured ? 'Pilih periode lalu klik Ringkas.' : status.message || 'Asisten AI belum dikonfigurasi.',!status.configured);
    } catch {
      if (!signal.aborted) show('Status AI belum dapat diperiksa. Bantu Diagnosa tetap bisa digunakan.',true);
    }
  });
  function closePanel(restoreFocus = true) {
    diagnosticRequest++;
    diagnosticAbort?.abort();
    panelAbort?.abort();
    overlay.classList.remove('open');
    if (restoreFocus) fab.focus();
  }
  close.addEventListener('click', () => closePanel());
  overlay.addEventListener('click', event => { if (event.target === overlay) closePanel(); });
  window.addEventListener('ops:logout', () => {
    closePanel(false);
    lastOperation.clear();
  });
  box.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closePanel(); return; }
    if (event.key !== 'Tab') return;
    const controls = [...box.querySelectorAll('button,input,select,summary')]
      .filter(node => !node.disabled && node.checkVisibility({contentVisibilityAuto:true}));
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });

  run.addEventListener('click', async () => {
    const signal = panelAbort?.signal;
    if (!signal || signal.aborted) return;
    run.disabled = true; meta.textContent = ''; show('AI sedang menyusun ringkasan… (bisa sampai 1 menit)', false);
    try {
      const response = await fetch('/api/ai/summarize-work', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: from.value, to: to.value }),
        signal: AbortSignal.any([signal,AbortSignal.timeout(95000)])
      });
      const result = await readJson(response);
      if (signal.aborted) return;
      if (!response.ok || !result.ok) throw new Error(result.error || `Gagal (HTTP ${response.status}).`);
      show(result.summary, false);
      meta.textContent = result.count ? `${result.count} laporan${result.truncated ? ` (${result.used} pertama dikirim ke AI)` : ''} • model ${result.model}` : '';
    } catch (error) {
      if (signal.aborted) return;
      show(error.name === 'TimeoutError' ? 'AI terlalu lama menjawab. Coba lagi.' : `${error.message} Laporan tetap bisa dipakai seperti biasa.`, true);
    } finally { if (!signal.aborted) run.disabled = false; }
  });
})();
