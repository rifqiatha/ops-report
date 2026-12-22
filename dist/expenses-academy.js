/* Catatan Pengeluaran dan katalog Oracle Academy: dimuat secara lazy. */
(()=>{
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],main=$('main'),nav=$('.sidebar nav');
  if(!window.data||!main||!nav)return;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=v=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(v)||0);
  const id=()=>crypto.randomUUID?.().replace(/-/g,'')||`e${Date.now()}${Math.random().toString(36).slice(2)}`;
  const dateKey=v=>String(v||'').match(/^(\d{4}-\d{2})/)?.[1]||'';
  const human=v=>new Date(`${v}T00:00:00`).toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'});
  const flush=()=>{persist();window.dispatchEvent(new Event('ops:database-flush'));};
  const url=file=>`/api/academy/file?path=${encodeURIComponent(file.path)}`;
  const name=v=>String(v||'').replace(/&quot;?/gi,'"').replace(/&amp;/gi,'&');
  data.expenses=Array.isArray(data.expenses)?data.expenses:[];
  /* The legacy script reorganises its original buttons into folders. Keep
     these workspaces in an explicit group so they cannot vanish below it. */
  if(!nav.querySelector('[data-page="expenses"]')){
    const extra=document.createElement('section');
    extra.className='sidebar-extra-menu';
    extra.setAttribute('aria-label','Menu pribadi');
    extra.innerHTML='<p class="sidebar-extra-label">MENU PRIBADI</p><button class="nav" data-page="expenses"><i>Rp</i><span>Catatan pengeluaran</span></button><button class="nav" data-page="academy"><i>▣</i><span>Oracle Academy</span></button>';
    nav.append(extra);
  }
  main.insertAdjacentHTML('beforeend',`<section id="expenses" class="page report-page"><div class="section-title"><div><h3>Catatan pengeluaran</h3><p>Catat transaksi pribadi beserta foto struk atau bukti transfer.</p></div><div class="expense-page-actions"><div class="expense-bulk-actions"><button class="delete-row" id="expenseDeleteAll">Hapus semua catatan</button><button class="outline" id="expenseDeleteProofs">Hapus semua bukti</button></div><button class="primary" id="expenseAdd">+ Catat pengeluaran</button></div></div><div id="expenseSummary" class="expense-summary"></div><div id="expenseBreakdown" class="expense-breakdown"></div><div class="expense-filter"><div class="expense-range-buttons" role="group" aria-label="Rentang pengeluaran"><button type="button" class="active" data-expense-range="all">Semua</button><button type="button" data-expense-range="today">Hari ini</button><button type="button" data-expense-range="week">Minggu ini</button><button type="button" data-expense-range="month">Bulan ini</button></div><label>Tanggal mulai<input id="expenseDateStart" type="date"></label><label>Tanggal akhir<input id="expenseDateEnd" type="date"></label><label>Bulan<select id="expenseMonth"></select></label><input id="expenseSearch" class="search" placeholder="Cari kategori, keterangan, atau toko"></div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Tempat</th><th>Nominal</th><th>Bukti</th><th>Aksi</th></tr></thead><tbody id="expenseRows"></tbody></table></div></section><section id="academy" class="page report-page"><div class="section-title"><div><h3>Oracle Academy</h3><p>Perpustakaan materi lokal yang tersusun per program dan section.</p></div><button class="outline" id="academyReload">Muat ulang katalog</button></div><div id="academyWorkspace" class="academy-empty">Katalog materi belum dimuat.</div></section>`);
  const week=v=>{const d=new Date(`${v}T00:00:00`);d.setDate(d.getDate()+3-(d.getDay()+6)%7);const y=new Date(d.getFullYear(),0,4);return `${d.getFullYear()}-${Math.round((d-y)/604800000)}`;};
  const todayKey=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const shiftDate=(value,days)=>{const d=new Date(`${value}T00:00:00`);d.setDate(d.getDate()+days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  let expenseRange='all';
  const rangeBounds=()=>{const today=todayKey();if(expenseRange==='today')return[today,today];if(expenseRange==='week'){const d=new Date(`${today}T00:00:00`),offset=(d.getDay()+6)%7;return[shiftDate(today,-offset),shiftDate(today,6-offset)];}if(expenseRange==='month')return[`${today.slice(0,7)}-01`,`${today.slice(0,7)}-31`];return[$('#expenseDateStart')?.value||'',$('#expenseDateEnd')?.value||''];};
  const filtered=()=>{const month=$('#expenseMonth').value,query=$('#expenseSearch').value.toLowerCase(),bounds=rangeBounds();return data.expenses.filter(r=>{const day=String(r[1]||'');return(!month||dateKey(day)===month)&&(!bounds[0]||day>=bounds[0])&&(!bounds[1]||day<=bounds[1])&&(!query||r.slice(2,6).join(' ').toLowerCase().includes(query));});};
  const drawExpenses=()=>{
    const select=$('#expenseMonth'),keys=[...new Set(data.expenses.map(r=>dateKey(r[1])).filter(Boolean))].sort().reverse(),active=select.dataset.ready?select.value:keys[0]||'';
    if(keys.length)select.dataset.ready='1';
    select.innerHTML='<option value="">Semua bulan</option>'+keys.map(k=>'<option value="'+k+'" '+(k===active?'selected':'')+'>'+new Date(k+'-01T00:00:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'})+'</option>').join('');
    const rows=filtered().sort((a,b)=>String(b[1]).localeCompare(String(a[1]))),sum=test=>rows.filter(test).reduce((n,r)=>n+(Number(r[5])||0),0),today=new Date().toISOString().slice(0,10);
    $('#expenseSummary').innerHTML='<article><small>Total periode tampil</small><strong>'+money(sum(()=>true))+'</strong></article><article><small>Total bulan dipilih</small><strong>'+money(sum(r=>!active||dateKey(r[1])===active))+'</strong></article><article><small>Transaksi tercatat</small><strong>'+rows.length+'</strong></article>';
    $('#expenseBreakdown').innerHTML='<article><small>Total hari ini</small><strong>'+money(sum(r=>r[1]===today))+'</strong></article><article><small>Total minggu ini</small><strong>'+money(sum(r=>week(r[1])===week(today)))+'</strong></article><article><small>Total bulan ini</small><strong>'+money(sum(r=>dateKey(r[1])===dateKey(today)))+'</strong></article>';
    opsTableSort.bind('expenseRows',drawExpenses);
    const displayed=opsTableSort.ordered('expenseRows',rows,[r=>opsTableSort.date(r[1]),r=>r[2],r=>r[3],r=>r[4],r=>opsTableSort.number(r[5])]);
    $('#expenseRows').innerHTML=displayed.map(r=>{const proof=r[6]?'<a class="expense-proof" href="/api/expenses/'+encodeURIComponent(r[0])+'/receipt" target="_blank">Lihat bukti</a>':'—';return '<tr><td>'+esc(human(r[1]))+'</td><td>'+esc(r[2])+'</td><td>'+esc(r[3])+'</td><td>'+esc(r[4]||'—')+'</td><td><b>'+money(r[5])+'</b></td><td>'+proof+'</td><td><button class="edit-row" data-edit-expense="'+r[0]+'">Edit</button><button class="delete-row" data-delete-expense="'+r[0]+'">Hapus</button></td></tr>';}).join('')||'<tr><td colspan="7">Belum ada pengeluaran pada periode ini.</td></tr>';
  };
  window.addEventListener('ops:state-loaded',()=>{
    if($('#expenses').classList.contains('active-page'))drawExpenses();
  });
  const deleteExpenseProof=async endpoint=>{
    const response=await fetch(endpoint,{method:'DELETE'});
    const result=await response.json().catch(()=>null);
    if(!response.ok||!result?.ok)throw new Error('Penghapusan bukti pengeluaran gagal. Periksa koneksi lalu coba kembali.');
  };
  const modalExpense=old=>{const r=old||[id(),new Date().toISOString().slice(0,10),'Makanan','','','',false],node=document.createElement('div');node.className='modal';node.dataset.expenseMode=old?'edit':'new';node.innerHTML=`<div class="modal-card"><button class="close">×</button><p class="eyebrow">CATATAN KEUANGAN</p><h3>${old?'Ubah':'Tambah'} pengeluaran</h3><div class="expense-form"><label>Tanggal<input id="exDate" type="date" value="${esc(r[1])}"></label><label>Kategori<select id="exCategory">${['Makanan','Transportasi','Belanja','Tagihan','Kesehatan','Pendidikan','Lainnya'].map(x=>`<option ${x===r[2]?'selected':''}>${x}</option>`).join('')}</select></label><label class="full">Keterangan<textarea id="exDesc">${esc(r[3])}</textarea></label><label>Tempat / penerima<input id="exMerchant" value="${esc(r[4])}"></label><label>Nominal (Rp)<input id="exAmount" type="number" value="${esc(r[5])}"></label><label class="full">Foto struk atau screenshot bukti transfer<input id="exProof" type="file" accept="image/jpeg,image/png,image/webp" capture="environment"><small>Maks. 2 MB. Foto dapat diambil langsung dari kamera.</small></label></div><div class="expense-actions"><button class="primary" id="exSave">Simpan pengeluaran</button>${r[6]?'<button class="outline" id="exDeleteProof">Hapus bukti</button>':''}</div></div>`;document.body.append(node);const close=()=>{releaseReceiptPreview(node.querySelector('#exProof'));node.remove();};node.querySelector('.close').onclick=close;const saveButton=node.querySelector('#exSave');saveButton.onclick=async()=>{const next=[r[0],node.querySelector('#exDate').value,node.querySelector('#exCategory').value,node.querySelector('#exDesc').value.trim(),node.querySelector('#exMerchant').value.trim(),Number(node.querySelector('#exAmount').value)||0,r[6]];if(!next[1]||!next[3]||!next[5])return toast('Tanggal, keterangan, dan nominal wajib diisi.');saveButton.disabled=true;try{const file=node.querySelector('#exProof').files[0];if(file){if(file.size>2097152)throw new Error('Ukuran bukti maksimal 2 MB.');const source=await new Promise((ok,no)=>{const x=new FileReader();x.onload=()=>ok(x.result);x.onerror=no;x.readAsDataURL(file);}),result=await fetch('/api/expenses/receipt',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:r[0],filename:file.name,mimeType:file.type,data:source})}).then(x=>x.json());if(!result.ok)throw new Error(result.error||'Bukti gagal disimpan.');next[6]=true;}const i=data.expenses.findIndex(x=>x[0]===r[0]);i<0?data.expenses.unshift(next):data.expenses[i]=next;persist();await window.opsSaveState();drawExpenses();close();toast('Pengeluaran tersimpan di database server.');}catch(e){drawExpenses();toast(e.message||'Pengeluaran gagal disimpan.');}finally{saveButton.disabled=false;}};const proofButton=node.querySelector('#exDeleteProof');
    proofButton?.addEventListener('click',async()=>{
      proofButton.disabled=true;
      try{
        await deleteExpenseProof('/api/expenses/'+encodeURIComponent(r[0])+'/receipt');
        r[6]=false;
        persist();
        await window.opsSaveState();
        drawExpenses();
        close();
      }catch(error){drawExpenses();toast(error.message);}
      finally{proofButton.disabled=false;}
    });
  };
  // OCR is intentionally loaded only after a receipt is selected: normal page loads stay light.
  const receiptStatus=(input,html)=>{const label=input.closest('label'),modal=input.closest('.modal');if(!label||!modal)return;let el=modal.querySelector('.expense-ocr-result');if(!el){el=document.createElement('div');el.className='expense-ocr-result';label.after(el);}el.innerHTML=html;};
  const loadReceiptOcr=()=>{if(window.Tesseract)return Promise.resolve(window.Tesseract);if(window.__receiptOcr)return window.__receiptOcr;window.__receiptOcr=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';script.async=true;script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('Mesin OCR tidak tersedia.'));script.onerror=()=>reject(new Error('OCR tidak dapat dimuat. Periksa koneksi internet lalu coba lagi.'));document.head.append(script);});return window.__receiptOcr;};
  const compactReceipt=async file=>{if(!/^image\/(jpeg|png|webp)$/i.test(file.type))throw new Error('Gunakan foto JPG, PNG, atau WebP.');if(file.size<=1700000)return file;const image=await new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('Foto tidak dapat dibaca.'));};img.src=url;});const scale=Math.min(1,1600/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d',{alpha:false}).drawImage(image,0,0,canvas.width,canvas.height);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));if(!blob||blob.size>2097152)throw new Error('Foto masih lebih dari 2 MB. Potong foto agar hanya bagian struk.');return new File([blob],`${file.name.replace(/\.[^.]+$/,'')||'struk'}.jpg`,{type:'image/jpeg'});};
  const receiptDate=text=>{let m=text.match(/\b([0-3]?\d)[\/.\-]([01]?\d)[\/.\-]((?:20)?\d{2})\b/);if(m)return `${m[3].length===2?'20'+m[3]:m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;const mon={jan:0,januari:0,feb:1,februari:1,mar:2,maret:2,apr:3,april:3,mei:4,may:4,jun:5,juni:5,jul:6,juli:6,agu:7,agustus:7,aug:7,sep:8,september:8,okt:9,oktober:9,oct:9,nov:10,november:10,des:11,desember:11,dec:11};m=text.toLowerCase().match(/\b([0-3]?\d)\s+(jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|may|jun(?:i)?|jul(?:i)?|agu(?:stus)?|aug|sep(?:tember)?|okt(?:ober)?|oct|nov(?:ember)?|des(?:ember)?|dec)\s+(20\d{2})\b/);return m&&mon[m[2]]!==undefined?`${m[3]}-${String(mon[m[2]]+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';};
  const receiptCategory=text=>{const s=text.toLowerCase();if(/makan|resto|restaurant|warung|kopi|cafe|café|bakery|ice|choco|snack|minum|drink/.test(s))return'Makanan';if(/grab|gojek|gocar|goride|spbu|pertamina|parkir|tol|transport/.test(s))return'Transportasi';if(/pln|pdam|indihome|listrik|pulsa|token|tagihan/.test(s))return'Tagihan';if(/apotek|klinik|rumah sakit|dokter/.test(s))return'Kesehatan';if(/buku|kursus|sekolah|kampus|pendidikan/.test(s))return'Pendidikan';if(/indomaret|alfamart|supermarket|minimarket|store|market|belanja/.test(s))return'Belanja';return'Lainnya';};
  const moneyOnLine=line=>{const values=[...String(line||'').matchAll(/(?:rp\.?\s*)?(\d{1,3}(?:[., ]\d{3})+|\d{4,})/gi)].map(m=>Number(m[1].replace(/[^\d]/g,''))).filter(v=>v>=100);return values.at(-1)||0;};
  const parseReceipt=text=>{const lines=text.split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),flat=lines.join('\n'),totalPattern=/\b(?:grand\s*total|total\s*paid|total\s*(?:belanja|bayar|akhir)?|jumlah\s*bayar|tagihan)\b/i,bad=/total|subtotal|diskon|pajak|ppn|kasir|cashier|tunai|kembali|change|invoice|struk|receipt|tanggal|date|jam|telp|www|http|npwp|pos\s*id|rci\s*no/i;const totalLine=[...lines].reverse().find(line=>totalPattern.test(line)),amount=moneyOnLine(totalLine)||[...lines].reverse().filter(line=>/\brp\.?\s*/i.test(line)).map(moneyOnLine).find(Boolean)||0;const named=lines.find(line=>/(?:^|\b)(?:store|toko|outlet|merchant|cabang)\s*[:\-]/i.test(line)),recipient=lines.find(line=>/(?:penerima|transfer ke|beneficiary)\s*[:\-]/i.test(line));let merchant=(recipient||named||'').replace(/^.*?(?:store|toko|outlet|merchant|cabang|penerima|transfer ke|beneficiary)\s*[:\-]?\s*/i,'').replace(/[|_~].*$/,'').trim();if(!merchant)merchant=lines.slice(0,10).find(line=>line.length>=3&&line.length<=45&&/[a-z]/i.test(line)&&!bad.test(line)&&!/\d{3,}/.test(line))||'';const productIndex=lines.findIndex(line=>/sales\s*receipt|detail\s*belanja|daftar\s*belanja/i.test(line)),product=lines.slice(Math.max(productIndex+1,0),productIndex>=0?productIndex+7:lines.length).find(line=>line.length>=4&&/[a-z]/i.test(line)&&!bad.test(line)&&!/(store|pos\s*id|cashier|bca|debit|kartu)/i.test(line)&&!/^\d[\d., x]+$/i.test(line))||'',description=product?`Pembelian ${product}${merchant?` di ${merchant}`:''}`:merchant?`Transaksi di ${merchant}`:'Transaksi dari hasil scan struk';return{amount,date:receiptDate(flat),merchant,category:receiptCategory(`${merchant}\n${product}\n${flat}`),description};};
  const receiptOcrImage=async file=>{const image=await new Promise((resolve,reject)=>{const img=new Image(),src=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(src);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error('Foto tidak dapat diproses untuk OCR.'));};img.src=src;});const scale=Math.min(1,2000/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.filter='grayscale(1) contrast(1.7) brightness(1.12)';ctx.drawImage(image,0,0,canvas.width,canvas.height);return await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));};
  const receiptScans=new WeakMap();
  function releaseReceiptPreview(input){
    const scan=receiptScans.get(input);
    if(scan?.photo)URL.revokeObjectURL(scan.photo);
    receiptScans.delete(input);
  }
  document.addEventListener('change',async event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||input.id!=='exProof'||!input.files?.[0])return;
    releaseReceiptPreview(input);
    const scan={};
    receiptScans.set(input,scan);
    const isCurrent=()=>input.isConnected&&receiptScans.get(input)===scan;
    const modal=input.closest('.modal'), value=selector=>modal.querySelector(selector).value;
    const initialDate=value('#exDate'),initialCategory=value('#exCategory');
    const updating=modal.dataset.expenseMode==='edit';
    let file;
    try{
      file=await compactReceipt(input.files[0]);
      if(!isCurrent())return;
      const files=new DataTransfer();
      files.items.add(file);
      input.files=files.files;
    }catch(error){
      if(isCurrent())receiptStatus(input,`<strong>Foto belum diproses</strong><span>${esc(error.message)}</span>`);
      return;
    }
    scan.photo=URL.createObjectURL(file);
    const status=(title,message,details='')=>receiptStatus(input,`<div class="expense-ocr-preview"><img src="${scan.photo}" alt="Pratinjau bukti pengeluaran"><div><strong>${esc(title)}</strong><span>${esc(message)}</span></div></div>${details}`);
    status('Memindai struk','Periksa saran sebelum menyimpan.');
    try{
      const OCR=await loadReceiptOcr();
      if(!isCurrent())return;
      const result=await OCR.recognize(await receiptOcrImage(file),'eng+ind',{tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
      if(!isCurrent())return;
      const raw=(result?.data?.text||'').trim();
      if(!raw){status('Foto siap disimpan','Teks tidak terbaca. Isi rincian secara manual.');return;}
      const found=parseReceipt(raw);
      const fill=(selector,suggestion)=>{
        const field=modal.querySelector(selector);
        if(suggestion&&!field.value.trim())field.value=suggestion;
      };
      fill('#exMerchant',found.merchant);
      fill('#exDesc',found.description);
      fill('#exAmount',found.amount);
      if(!updating&&found.date&&value('#exDate')===initialDate)modal.querySelector('#exDate').value=found.date;
      if(!updating&&found.category&&value('#exCategory')===initialCategory)modal.querySelector('#exCategory').value=found.category;
      status('Hasil pembacaan struk','Periksa saran sebelum menyimpan.',`<details><summary>Lihat teks hasil OCR</summary><pre>${esc(raw)}</pre></details>`);
    }catch(error){
      if(isCurrent())status('Foto siap disimpan',`OCR gagal. ${error.message} Isi rincian secara manual.`);
    }
  });
  $('#expenseAdd').onclick=()=>modalExpense();$('#expenseMonth').onchange=()=>{expenseRange='all';$$('[data-expense-range]').forEach(x=>x.classList.toggle('active',x.dataset.expenseRange==='all'));drawExpenses();};$('#expenseSearch').oninput=drawExpenses;['expenseDateStart','expenseDateEnd'].forEach(id=>$('#'+id).onchange=()=>{expenseRange='custom';$$('[data-expense-range]').forEach(x=>x.classList.remove('active'));drawExpenses();});$$('[data-expense-range]').forEach(button=>button.onclick=()=>{expenseRange=button.dataset.expenseRange;$('#expenseDateStart').value='';$('#expenseDateEnd').value='';$$('[data-expense-range]').forEach(x=>x.classList.toggle('active',x===button));drawExpenses();});
  document.addEventListener('click',async event=>{
    const edit=event.target.closest('[data-edit-expense]');
    if(edit){
      const record=data.expenses.find(row=>row[0]===edit.dataset.editExpense);
      if(record)modalExpense(record);
      return;
    }
    const button=event.target.closest('[data-delete-expense],#expenseDeleteProofs,#expenseDeleteAll');
    if(!button||button.disabled)return;
    const recordId=button.dataset.deleteExpense;
    const removeProofsOnly=button.id==='expenseDeleteProofs';
    const question=recordId?'Hapus catatan ini?':removeProofsOnly?'Hapus seluruh bukti transfer?':'Hapus seluruh catatan dan bukti?';
    if(!confirm(question))return;
    button.disabled=true;
    try{
      if(removeProofsOnly){
        await deleteExpenseProof('/api/expenses/receipts');
        data.expenses.forEach(row=>row[6]=false);
      }else{
        data.expenses=recordId?data.expenses.filter(row=>row[0]!==recordId):[];
      }
      persist();
      await window.opsSaveState();
      if(!removeProofsOnly){
        const endpoint=recordId?'/api/expenses/'+encodeURIComponent(recordId)+'/receipt':'/api/expenses/receipts';
        await deleteExpenseProof(endpoint);
      }
      toast(removeProofsOnly?'Bukti pengeluaran dihapus.':'Catatan pengeluaran dihapus.');
    }catch(error){toast(error.message||'Penghapusan pengeluaran gagal.');}
    finally{button.disabled=false;drawExpenses();}
  });

  let files=[],ready=false,program='',section='',active=null;
  const programOf=f=>f.path.split('/')[0]||'Materi umum',sectionOf=f=>f.path.split('/').slice(1,-1).join(' / ')||'Materi umum',aux=f=>['vtt','srt'].includes(f.type)||/\.(?:id|en)\.(?:md|txt)$/i.test(f.name),materials=()=>files.filter(f=>!aux(f)),programs=()=>[...new Set(materials().map(programOf))].sort(),course=()=>materials().filter(f=>programOf(f)===program),sections=()=>[...new Set(course().map(sectionOf))].sort();
  const renderAcademy=()=>{const holder=$('#academyWorkspace');if(!files.length){holder.className='academy-empty';holder.innerHTML='<div><b>Folder materi di server masih kosong.</b><p>Salin Oracle Academy ke server, pasang sebagai <code>OPS_ACADEMY_PATH</code>, lalu muat ulang katalog.</p></div>';return;}if(!program){holder.className='academy-library';holder.innerHTML=`<div class="academy-library-hero"><p class="eyebrow">PERPUSTAKAAN PEMBELAJARAN</p><h4>Pilih program pembelajaran</h4><p>Materi ditampilkan bertahap agar dashboard tetap ringan.</p></div><div class="academy-program-grid">${programs().map(p=>{const rows=materials().filter(f=>programOf(f)===p);return `<button class="academy-program-card" data-program="${esc(p)}"><span>Program</span><b>${esc(name(p))}</b><small>${new Set(rows.map(sectionOf)).size} section · ${rows.length} materi</small></button>`;}).join('')}</div>`;holder.querySelectorAll('[data-program]').forEach(b=>b.onclick=()=>{program=b.dataset.program;section='';active=null;renderAcademy();});return;}const ss=sections();if(!section)section=ss[0];holder.className='academy-course';holder.innerHTML=`<aside class="academy-course-nav"><button class="academy-back" id="academyBack">← Semua program</button><div class="academy-course-title"><small>PROGRAM TERPILIH</small><b>${esc(name(program))}</b></div>${ss.map(s=>{const rows=course().filter(f=>sectionOf(f)===s),open=s===section;return `<section class="academy-section-group"><button class="academy-section-toggle ${open?'active':''}" data-section="${esc(s)}"><span>${esc(name(s))}</span><small>${rows.length} materi</small></button>${open?`<div class="academy-material-list">${rows.map(f=>`<button class="${active?.path===f.path?'active':''}" data-file="${esc(f.path)}"><b>${esc(name(f.name))}</b><small>${String(f.type).toUpperCase()} · ${(f.size/1048576).toFixed(1)} MB</small></button>`).join('')}</div>`:''}</section>`;}).join('')}</aside><article class="academy-reader" id="academyReader"></article>`;holder.querySelector('#academyBack').onclick=()=>{program='';section='';active=null;renderAcademy();};holder.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{section=b.dataset.section;active=null;renderAcademy();});holder.querySelectorAll('[data-file]').forEach(b=>b.onclick=()=>{active=course().find(f=>f.path===b.dataset.file);renderAcademy();});reader();};
  const reader=()=>{const node=$('#academyReader');if(!node)return;if(!active){const rows=course().filter(f=>sectionOf(f)===section),video=rows.filter(f=>['mp4','webm'].includes(f.type)).length;node.innerHTML=`<div class="academy-section-overview"><p class="eyebrow">${esc(name(section))}</p><h4>${esc(name(program))}</h4><p>${esc(`${program} memiliki ${rows.length} materi pada section ini, terdiri dari ${rows.length-video} dokumen dan ${video} video. Pilih materi di panel kiri untuk membukanya di halaman ini.`)}</p><div class="academy-stat-grid"><span><b>${rows.length}</b> materi</span><span><b>${rows.length-video}</b> dokumen</span><span><b>${video}</b> video</span></div><p class="academy-reader-hint">Nama file dan struktur section dipertahankan agar materi asli mudah ditemukan.</p></div>`;return;}const f=active,t=f.type,video=['mp4','webm'].includes(t),pdf=t==='pdf',text=['txt','md','csv','json'].includes(t),stem=f.path.replace(/(?:[-_. ](?:144|240|360|480|720|1080)p)?\.[^.]+$/i,''),variants=materials().filter(x=>['mp4','webm'].includes(x.type)&&x.path.replace(/(?:[-_. ](?:144|240|360|480|720|1080)p)?\.[^.]+$/i,'')===stem),tracks=files.filter(x=>['vtt','srt'].includes(x.type)&&x.path.startsWith(stem));node.innerHTML=`<header class="academy-reader-head"><div><p class="eyebrow">${esc(name(sectionOf(f)))}</p><h4>${esc(name(f.name))}</h4><p>${String(t).toUpperCase()} · ${(f.size/1048576).toFixed(1)} MB</p></div></header><div class="academy-explanation"><div class="academy-language"><button class="active" data-lang="id">Bahasa Indonesia</button><button data-lang="en">English</button></div><p id="academyExplain">“${esc(name(f.name))}” adalah materi ${String(t).toUpperCase()} pada section ${esc(name(sectionOf(f)))}.</p><small>Terjemahan isi hanya ditampilkan jika subtitle atau ringkasan pendamping tersedia, agar tidak menghasilkan terjemahan yang keliru.</small></div>${video?`<video class="academy-player" controls preload="metadata"><source src="${url(f)}" type="video/${t}">${tracks.map(x=>`<track kind="subtitles" srclang="${/\.id\./i.test(x.path)?'id':'en'}" label="${/\.id\./i.test(x.path)?'Bahasa Indonesia':'English'}" src="${url(x)}">`).join('')}</video><div class="academy-tools"><label>Resolusi <select id="academyQuality" ${variants.length>1?'':'disabled'}>${variants.map(x=>`<option value="${esc(x.path)}" ${x.path===f.path?'selected':''}>${x.path.match(/(?:144|240|360|480|720|1080)p/i)?.[0]?.toUpperCase()||'Auto'}</option>`).join('')}</select></label><span>${tracks.length?'CC tersedia pada pemutar video.':'CC belum tersedia.'}</span></div>`:pdf?`<iframe class="academy-pdf" title="${esc(name(f.name))}" src="${url(f)}#toolbar=1&navpanes=0"></iframe>`:text?'<pre id="academyText" class="academy-text">Memuat teks…</pre>':`<div class="academy-unsupported"><b>Pratinjau ${String(t).toUpperCase()} belum tersedia.</b><p>File tetap berada di server dan dapat diunduh.</p><a class="outline" href="${url(f)}" download>Unduh materi</a></div>`}`;node.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{node.querySelectorAll('[data-lang]').forEach(x=>x.classList.toggle('active',x===b));$('#academyExplain').textContent=b.dataset.lang==='en'?`“${name(f.name)}” is a ${String(t).toUpperCase()} resource in the ${name(sectionOf(f))} section.`:`“${name(f.name)}” adalah materi ${String(t).toUpperCase()} pada section ${name(sectionOf(f))}.`;});node.querySelector('#academyQuality')?.addEventListener('change',e=>{active=variants.find(x=>x.path===e.target.value)||f;renderAcademy();});if(text)fetch(url(f)).then(x=>x.text()).then(v=>$('#academyText').textContent=v.slice(0,250000)).catch(()=>$('#academyText').textContent='Teks tidak dapat dimuat.');};
  const load=async(force=false)=>{if(ready&&!force)return renderAcademy();const holder=$('#academyWorkspace');holder.className='academy-empty';holder.textContent='Memuat katalog materi…';try{const out=await fetch(`/api/academy/catalog${force?'?refresh=1':''}`,{cache:'no-store'}).then(x=>x.json());if(!out.ok||!out.available){holder.textContent=out.reason||'Materi belum tersedia.';return;}files=Array.isArray(out.files)?out.files:[];ready=true;renderAcademy();}catch{holder.textContent='Katalog materi tidak dapat dimuat.';}};
  /* Preview enhancement is separate from catalogue loading: binary types
     detected by the server (even files without an extension) are supported. */
  const enrichPreview=()=>{const node=$('#academyReader'),f=active;if(!node||!f)return;const type=String(f.type||'').toLowerCase(),unsupported=node.querySelector('.academy-unsupported');if(unsupported&&['png','jpg','webp','gif'].includes(type)){unsupported.outerHTML=`<img class="academy-image" alt="${esc(name(f.name))}" src="${url(f)}">`;return;}const text=node.querySelector('#academyText');if(!text||node.querySelector('#academyTranslate'))return;const tools=document.createElement('div');tools.className='academy-translate-tools';tools.innerHTML='<button class="outline" id="academyTranslate">Terjemahkan preview ke Bahasa Indonesia</button><small id="academyTranslateStatus"></small>';text.before(tools);tools.querySelector('button').onclick=async()=>{const button=tools.querySelector('button'),status=tools.querySelector('small');button.disabled=true;status.textContent='Menerjemahkan preview…';try{const source=await fetch(url(f)).then(x=>x.text()),out=await fetch('/api/academy/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:source.slice(0,5000),source:'auto',target:'id'})}).then(x=>x.json());if(!out.ok)throw new Error(out.error||'Terjemahan tidak tersedia.');text.textContent=out.translatedText;status.textContent=`Diterjemahkan dengan ${out.provider}.`;button.textContent='Tampilkan teks asli';button.disabled=false;button.onclick=()=>renderAcademy();}catch(error){status.textContent=error.message||'Terjemahan tidak tersedia.';button.disabled=false;}};};
  new MutationObserver(()=>queueMicrotask(enrichPreview)).observe($('#academyWorkspace'),{childList:true,subtree:true});
  $('#academyReload').onclick=()=>{ready=false;load(true);};
  const oldShow=show;show=p=>{if(!['expenses','academy'].includes(p))return oldShow(p);$$('.page').forEach(x=>x.classList.toggle('active-page',x.id===p));$$('.nav[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===p));$('#crumb').textContent=p==='expenses'?'KEUANGAN':'PEMBELAJARAN';$('#pageTitle').textContent=p==='expenses'?'Catatan pengeluaran':'Oracle Academy';scrollTo(0,0);p==='expenses'?drawExpenses():load();};
  nav.querySelector('[data-page="expenses"]').onclick=()=>show('expenses');nav.querySelector('[data-page="academy"]').onclick=()=>show('academy');setTimeout(()=>$('#workPrintColorNote')?.remove(),0);
})();

/* Make the two capture paths explicit. The saved file always remains in
   #exProof so the existing compression, OCR and database upload path is one
   reliable path for desktop uploads and the phone camera alike. */
(()=>{
  const enhance=modal=>{
    const input=modal?.querySelector('#exProof');
    if(!input||input.dataset.photoButtons)return;
    input.dataset.photoButtons='1';
    const field=input.closest('label');if(!field)return;
    const hint=field.querySelector('small');
    const controls=document.createElement('div');controls.className='expense-photo-actions';
    const upload=document.createElement('label');upload.className='outline';upload.textContent='Unggah foto';
    input.removeAttribute('capture');input.hidden=true;upload.append(input);
    const camera=document.createElement('input');camera.type='file';camera.id='exProofCamera';camera.accept='image/jpeg,image/png,image/webp';camera.setAttribute('capture','environment');camera.hidden=true;
    const take=document.createElement('label');take.className='outline';take.textContent='Foto kamera';take.append(camera);
    controls.append(upload,take);field.insertBefore(controls,hint);
    camera.addEventListener('change',()=>{const file=camera.files?.[0];if(!file)return;const files=new DataTransfer();files.items.add(file);input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  };
  new MutationObserver(()=>document.querySelectorAll('.modal').forEach(enhance)).observe(document.body,{childList:true,subtree:true});
  document.querySelectorAll('.modal').forEach(enhance);
})();

/* PDF files cannot be rewritten safely in a browser.  Instead, extract their
   selectable text only when requested, translate it through the configured
   server provider, and show the Indonesian reading view beside the original. */
(()=>{
  const neatSection=value=>{const parts=String(value||'').split('/').map(x=>x.trim()).filter(Boolean),section=parts.find(x=>/^section\s*\d+$/i.test(x))||parts.find(x=>/^sec\s*\d+$/i.test(x)),language=parts.find(x=>/^(english|inggris|indonesia|bahasa indonesia)$/i.test(x));if(section)return `${section.replace(/^sec(?:tion)?\s*/i,'Section ')}${language?` - ${/^(english|inggris)$/i.test(language)?'English':'Indonesia'}`:''}`;return String(value||'').replace(/^materi\s*\/\s*/i,'');};
  const compactNames=root=>{root?.querySelectorAll('[data-section]').forEach(button=>{const text=button.querySelector('span'),next=neatSection(button.dataset.section);if(text&&text.textContent!==next)text.textContent=next;});root?.querySelectorAll('.academy-reader .eyebrow').forEach(node=>{const next=neatSection(node.textContent);if(/section/i.test(node.textContent)&&node.textContent!==next)node.textContent=next;});};
  const pdfJs=async()=>{const library=await (window.__academyPdfJs||(window.__academyPdfJs=import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs')));if(!library.GlobalWorkerOptions.workerSrc)library.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';return library;};
  const chunks=text=>{const out=[];let rest=String(text||'').replace(/\s+\n/g,'\n').trim();while(rest){let at=Math.min(rest.length,4400);if(at<rest.length){const cut=Math.max(rest.lastIndexOf('\n',at),rest.lastIndexOf('. ',at),rest.lastIndexOf(' ',at));if(cut>1000)at=cut+1;}out.push(rest.slice(0,at).trim());rest=rest.slice(at).trim();}return out.filter(Boolean);};
  const translatePdf=async(card,iframe)=>{const button=card.querySelector('[data-academy-pdf-translate]'),status=card.querySelector('.academy-pdf-status'),output=card.querySelector('.academy-pdf-translation');button.disabled=true;output.hidden=false;output.textContent='Menyiapkan teks PDF…';try{const source=iframe.src.replace(/#.*/,''),buffer=await fetch(source,{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('PDF tidak dapat diambil.');return r.arrayBuffer();}),pdf=await (await pdfJs()).getDocument({data:new Uint8Array(buffer),disableWorker:true}).promise;let text='';for(let index=1;index<=pdf.numPages;index++){status.textContent=`Membaca halaman ${index} dari ${pdf.numPages}…`;const page=await pdf.getPage(index),content=await page.getTextContent();text+=`\n\n${content.items.map(item=>item.str).join(' ')}`;}const parts=chunks(text);if(!parts.length)throw new Error('PDF ini berupa hasil pindai tanpa teks yang dapat diekstrak.');let translated=[];for(let index=0;index<parts.length;index++){status.textContent=`Menerjemahkan bagian ${index+1} dari ${parts.length}…`;const result=await fetch('/api/academy/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:parts[index],source:'en',target:'id'})}).then(async response=>{const body=await response.json();if(!response.ok||!body.ok)throw new Error(body.error||'Penerjemahan tidak tersedia.');return body;});translated.push(result.translatedText);}output.textContent=translated.join('\n\n');status.textContent='Terjemahan Bahasa Indonesia siap. Terjemahan dapat berbeda sedikit dari tata letak PDF asli.';button.textContent='Terjemahkan ulang';}catch(error){output.textContent='';output.hidden=true;status.textContent=`Tidak dapat menerjemahkan PDF: ${error.message}`;}finally{button.disabled=false;}};
  const enhancePdf=root=>{compactNames(root);root?.querySelectorAll('.academy-pdf').forEach(iframe=>{if(iframe.dataset.translateReady)return;iframe.dataset.translateReady='1';const card=document.createElement('section');card.className='academy-pdf-translate';card.innerHTML='<div><b>Terjemahan materi</b><small>Ekstrak teks PDF dan tampilkan Bahasa Indonesia tanpa mengubah file asli.</small></div><button type="button" class="outline" data-academy-pdf-translate>Terjemahkan ke Bahasa Indonesia</button><p class="academy-pdf-status"></p><div class="academy-pdf-translation" hidden></div>';iframe.after(card);card.querySelector('button').onclick=()=>translatePdf(card,iframe);});};
  const workspace=document.querySelector('#academyWorkspace');if(workspace)new MutationObserver(()=>queueMicrotask(()=>enhancePdf(workspace))).observe(workspace,{childList:true,subtree:true});
  enhancePdf(workspace);
})();

/* Upgrade the PDF language control after the reader has been rendered. */
(()=>{
  const neatSection=value=>{
    const parts=String(value||'').split('/').map(x=>x.trim()).filter(Boolean);
    const section=parts.find(x=>/^section\s*\d+$/i.test(x))||parts.find(x=>/^sec\s*\d+$/i.test(x));
    const language=parts.find(x=>/^(english|inggris|indonesia|bahasa indonesia)$/i.test(x));
    return section ? `${section.replace(/^sec(?:tion)?\s*/i,'Section ')}${language?` - ${/^(english|inggris)$/i.test(language)?'English':'Indonesia'}`:''}` : String(value||'').replace(/^materi\s*\/\s*/i,'');
  };
  const compactNames=root=>{
    root?.querySelectorAll('[data-section]').forEach(button=>{
      const label=button.querySelector('span');
      const next=neatSection(button.dataset.section); if(label&&label.textContent!==next) label.textContent=next;
    });
    root?.querySelectorAll('.academy-reader .eyebrow').forEach(node=>{
      const next=neatSection(node.textContent); if(/section/i.test(node.textContent)&&node.textContent!==next) node.textContent=next;
    });
  };
  const pdfJs=async()=>{const library=await (window.__academyPdfJs||(window.__academyPdfJs=import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs')));if(!library.GlobalWorkerOptions.workerSrc)library.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';return library;};
  const splitText=(text,limit=850)=>{
    const list=[]; let remaining=String(text||'').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
    while(remaining){
      let end=Math.min(remaining.length,limit);
      if(end<remaining.length){
        const cut=Math.max(remaining.lastIndexOf('\n',end),remaining.lastIndexOf('. ',end),remaining.lastIndexOf('? ',end),remaining.lastIndexOf('! ',end),remaining.lastIndexOf(' ',end));
        if(cut>Math.min(180,Math.floor(limit*.35))) end=cut+1;
      }
      list.push(remaining.slice(0,end).trim()); remaining=remaining.slice(end).trim();
    }
    return list.filter(Boolean);
  };
  const textFromPage=content=>{
    const lines=[]; let words=[], lastY=null;
    for(const item of content.items||[]){
      const value=String(item?.str||'').trim(); if(!value) continue;
      const y=Math.round(Number(item?.transform?.[5]||0));
      if(words.length&&lastY!==null&&Math.abs(y-lastY)>3){ lines.push(words.join(' ')); words=[]; }
      words.push(value); lastY=y;
    }
    if(words.length) lines.push(words.join(' '));
    return lines.join('\n').replace(/[ \t]+\n/g,'\n').trim();
  };
  const pause=milliseconds=>new Promise(resolve=>setTimeout(resolve,milliseconds));
  const requestTranslation=async(text,attempt=0)=>{
    try{
      const response=await fetch('/api/academy/translate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text,source:'en',target:'id'})});
      const body=await response.json().catch(()=>({}));
      if(!response.ok||!body.ok) throw new Error(body.error||'Penerjemahan tidak tersedia.');
      return body.translatedText;
    }catch(error){
      if(attempt<1&&/timeout|aborted|network|fetch/i.test(String(error?.message||''))){ await pause(1800); return requestTranslation(text,attempt+1); }
      throw error;
    }
  };
  const renderTranslation=(output,translated)=>{
    output.replaceChildren();
    let currentPage=0, section=null;
    for(const entry of translated){
      if(entry.page!==currentPage){
        currentPage=entry.page; section=document.createElement('section'); section.className='academy-translation-page';
        const heading=document.createElement('h4'); heading.textContent=`Halaman ${currentPage}`; section.append(heading); output.append(section);
      }
      const paragraph=document.createElement('p'); paragraph.textContent=entry.text; section.append(paragraph);
    }
  };
  const translate=async(card,iframe)=>{
    const button=card.querySelector('[data-academy-pdf-translate]');
    const status=card.querySelector('.academy-pdf-status');
    const output=card.querySelector('.academy-pdf-translation');
    button.disabled=true; output.hidden=false; output.textContent='Menyiapkan teks PDF...';
    try{
      const settings=await fetch('/api/academy/translate/status',{cache:'no-store'}).then(response=>response.json());
      if(!settings.configured) throw new Error(settings.message||'Penerjemah belum dikonfigurasi oleh administrator.');
      const response=await fetch(iframe.src.replace(/#.*/,''),{cache:'no-store'});
      if(!response.ok) throw new Error('PDF tidak dapat diambil.');
      const pdf=await (await pdfJs()).getDocument({data:new Uint8Array(await response.arrayBuffer()),disableWorker:true}).promise;
      const entries=[];
      for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber++){
        status.textContent=`Membaca halaman ${pageNumber} dari ${pdf.numPages}...`;
        const page=await pdf.getPage(pageNumber), content=await page.getTextContent();
        const pageText=textFromPage(content);
        splitText(pageText).forEach((text,part)=>entries.push({page:pageNumber,part:part+1,text}));
        await pause(0);
      }
      if(!entries.length) throw new Error('PDF ini berupa hasil pindai tanpa teks yang dapat diekstrak.');
      const translated=[];
      for(let index=0;index<entries.length;index++){
        const entry=entries[index];
        status.textContent=`Menerjemahkan halaman ${entry.page}, bagian ${entry.part} (${index+1}/${entries.length})...`;
        translated.push({page:entry.page,text:await requestTranslation(entry.text)});
        await pause(120);
      }
      renderTranslation(output,translated);
      status.textContent='Terjemahan Bahasa Indonesia siap. File PDF asli tidak diubah.';
      button.textContent='Terjemahkan ulang';
    }catch(error){ output.textContent=''; output.hidden=true; status.textContent=`Tidak dapat menerjemahkan PDF: ${error.message}`; }
    finally{ button.disabled=false; }
  };
  const install=root=>{
    compactNames(root);
    root?.querySelectorAll('.academy-pdf').forEach(iframe=>{
      if(iframe.dataset.indonesianReady) return;
      const card=iframe.nextElementSibling;
      if(!card?.classList.contains('academy-pdf-translate')) return;
      iframe.dataset.indonesianReady='1';
      const reader=iframe.closest('.academy-reader')||root;
      const hint=reader.querySelector('.academy-explanation small');
      if(hint) hint.textContent='Klik Bahasa Indonesia untuk menerjemahkan teks PDF. File asli tidak diubah.';
      iframe.before(card);
      const button=card.querySelector('[data-academy-pdf-translate]');
      button.onclick=()=>translate(card,iframe);
      const oldIdButton=reader.querySelector('[data-lang="id"]');
      const englishButton=reader.querySelector('[data-lang="en"]');
      englishButton?.classList.add('active');
      oldIdButton?.classList.remove('active');
      if(oldIdButton){
        const idButton=oldIdButton.cloneNode(true);
        oldIdButton.replaceWith(idButton);
        idButton.addEventListener('click',()=>{
          reader.querySelectorAll('[data-lang]').forEach(item=>item.classList.toggle('active',item===idButton));
          translate(card,iframe);
        });
      }
    });
  };
  const workspace=document.querySelector('#academyWorkspace');
  if(workspace) new MutationObserver(()=>queueMicrotask(()=>install(workspace))).observe(workspace,{childList:true,subtree:true});
  install(workspace);
})();
