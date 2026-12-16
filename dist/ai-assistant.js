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
  .ai-row{display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:12px}
  .ai-row label{display:flex;flex-direction:column;font-size:12px;gap:2px}
  .ai-row input{padding:6px;border:1px solid #bbb;border-radius:6px}
  .ai-box button{padding:8px 14px;border:0;border-radius:6px;background:#1f6feb;color:#fff;font-weight:600;cursor:pointer}
  .ai-box button.ghost{background:#e5e7eb;color:#111}
  .ai-box button:disabled{opacity:.5;cursor:default}
  .ai-out{white-space:pre-wrap;border:1px solid #ddd;border-radius:8px;padding:10px;min-height:60px}
  .ai-out.err{color:#b42318;border-color:#f0b4ae;background:#fef3f2}
  .ai-meta{font-size:12px;color:#555;margin-top:6px}`;
  document.head.appendChild(style);

  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); kids.forEach(k => n.append(k)); return n; };
  const today = () => new Date().toLocaleDateString('sv-SE');
  const monthStart = () => { const d = new Date(); d.setDate(1); return d.toLocaleDateString('sv-SE'); };

  const from = el('input', { type: 'date', value: monthStart() });
  const to = el('input', { type: 'date', value: today() });
  const run = el('button', { textContent: 'Ringkas' });
  const close = el('button', { textContent: 'Tutup', className: 'ghost' });
  const out = el('div', { className: 'ai-out', textContent: 'Pilih periode lalu klik Ringkas.' });
  const meta = el('div', { className: 'ai-meta' });
  const box = el('div', { className: 'ai-box' }, [
    el('h2', { textContent: 'Ringkas Laporan Pekerjaan (AI)' }),
    el('div', { className: 'ai-row' }, [el('label', { textContent: 'Dari' }, [from]), el('label', { textContent: 'Sampai' }, [to]), run, close]),
    out, meta
  ]);
  const overlay = el('div', { className: 'ai-overlay' }, [box]);
  const fab = el('button', { className: 'ai-fab', textContent: '✨ Ringkas AI' });
  document.body.append(fab, overlay);

  const show = (message, isError) => { out.textContent = message; out.className = 'ai-out' + (isError ? ' err' : ''); };

  async function readJson(response) {
    try { return await response.json(); }
    catch { throw new Error('Respons tidak dikenali. Muat ulang halaman; sesi login Cloudflare mungkin berakhir.'); }
  }

  fab.addEventListener('click', async () => {
    overlay.classList.add('open');
    try {
      const status = await readJson(await fetch('/api/ai/status', { cache: 'no-store' }));
      run.disabled = !status.configured;
      if (!status.configured) show(status.message || 'Asisten AI belum dikonfigurasi.', true);
    } catch (error) { run.disabled = true; show(error.message, true); }
  });
  close.addEventListener('click', () => overlay.classList.remove('open'));
  overlay.addEventListener('click', event => { if (event.target === overlay) overlay.classList.remove('open'); });

  run.addEventListener('click', async () => {
    run.disabled = true; meta.textContent = ''; show('AI sedang menyusun ringkasan… (bisa sampai 1 menit)', false);
    try {
      const response = await fetch('/api/ai/summarize-work', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: from.value, to: to.value }),
        signal: AbortSignal.timeout(95000)
      });
      const result = await readJson(response);
      if (!response.ok || !result.ok) throw new Error(result.error || `Gagal (HTTP ${response.status}).`);
      show(result.summary, false);
      meta.textContent = result.count ? `${result.count} laporan${result.truncated ? ` (${result.used} pertama dikirim ke AI)` : ''} • model ${result.model}` : '';
    } catch (error) {
      show(error.name === 'TimeoutError' ? 'AI terlalu lama menjawab. Coba lagi.' : `${error.message} Laporan tetap bisa dipakai seperti biasa.`, true);
    } finally { run.disabled = false; }
  });
})();