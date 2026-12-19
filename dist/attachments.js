/* Originals live on the server; browser metadata is only a convenience cache. */
(() => {
  const escape = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function request(url, options) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || 'Lampiran belum tersimpan.');
    return result;
  }
  async function refresh(module) {
    if(module==='attendance')return; // Attendance imports appear as records in the table.
    const section = document.getElementById(module);
    if (!section) return;
    let panel = section.querySelector('.attachment-archive');
    if (!panel) {
      panel = document.createElement('details'); panel.className = 'attachment-archive';
      panel.innerHTML = '<summary>Lampiran tersimpan</summary><div class="attachment-list"></div>';
      section.querySelector('.section-title')?.after(panel);
    }
    const { items } = await request(`/api/attachments?module=${encodeURIComponent(module)}`);
    panel.querySelector('summary').textContent = `Lampiran tersimpan (${items.length})`;
    panel.querySelector('.attachment-list').innerHTML = items.length ? items.map(item=>`<a href="/api/attachments/${encodeURIComponent(item.id)}" download><strong>${escape(item.name)}</strong><small>${Math.ceil(item.size/1024)} KB · ${escape(new Date(item.uploadedAt).toLocaleDateString('id-ID'))}</small></a>`).join('') : '<p>Belum ada lampiran di server.</p>';
  }
  const encode = file => new Promise((resolve,reject)=>{
    const reader = new FileReader(); reader.onerror=()=>reject(new Error(`${file.name}: file tidak dapat dibaca.`));
    reader.onload=()=>resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(file);
  });
  window.opsArchiveFiles = async (module,files) => {
    if (files.some(file=>file.size>5*1024*1024)) throw new Error('Batas lampiran 5 MB per file.');
    let saved=0;
    try {
      for(const file of files){
        await request('/api/attachments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({module,name:file.name,content:await encode(file)})});
        saved++;
      }
    } catch(error) {
      throw new Error(`${saved}/${files.length} lampiran tersimpan. ${error.message}`);
    } finally { await refresh(module).catch(()=>{}); }
  };
  document.addEventListener('click',event=>{
    const module=event.target.closest('[data-page]')?.dataset.page;
    if (!['employees','attendance','overtime','work','server','reimburse','request','monthly'].includes(module)) return;
    refresh(module).catch(()=>{});
  });
})();
