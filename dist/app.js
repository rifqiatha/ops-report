const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const data={expenses:[],attendance:[['Rifqi Muhammad A','16 Nov 2026','08:03','17:12','Hadir'],['Yuna Sukmana','16 Nov 2026','07:56','17:05','Hadir'],['Andi Pratama','16 Nov 2026','08:19','—','Terlambat']],work:[['16 Nov 2026','IP-PBX','Pemeriksaan telepon ruang 102','Suara terputus saat panggilan internal','Restart ONT/router dan koneksi kembali normal'],['15 Nov 2026','Lain-lain','Instalasi driver printer','Printer laptop BTS Pajak belum terdeteksi','Instalasi driver terbaru dan uji cetak'],['14 Nov 2026','Lain-lain','Pengecekan token charger mobil','Pengisian token operasional','Pengisian berhasil, daya tercatat 103,8 kWh']],server:[['16/11/2026','Lantai 5','09:15','24°C','48%','Normal','RA'],['16/11/2026','R.610 Kaca','09:18','23°C','49%','Normal','RA'],['15/11/2026','Lantai 5','09:10','24°C','48%','Normal','RA']],reimburse:[['RB-2026-032','15 Nov 2026','Rifqi Muhammad Athallah','Galon & jilid dokumen','Rp108.000','Menunggu'],['RB-2026-031','11 Nov 2026','Andi Pratama','Perlengkapan jaringan','Rp375.000','Disetujui']],request:[['PB-2026-019','15 Nov 2026','Toner HP 85A','2 pcs','Operasional printer','Menunggu'],['PB-2026-018','10 Nov 2026','Kabel LAN Cat6','1 box','Persediaan IT','Disetujui']]};
/* Public bridge for optional modules loaded after app.js. `const data` is not
   a window property by default, so expose the same object deliberately. */
window.data=data;
let uploadedParaf='';
try{const saved=JSON.parse(localStorage.getItem('ops-report-data'));if(saved)Object.assign(data,saved)}catch(e){}
// Penyimpanan cache browser bersifat pelengkap; database lokal tetap sumber
// utama. Lampiran gambar base64 dapat melewati kuota browser, sehingga jangan
// biarkan kegagalan cache menghentikan render atau navigasi aplikasi.
let persist=()=>{try{localStorage.setItem('ops-report-data',JSON.stringify(data));}catch(error){if(error?.name==='QuotaExceededError'){document.documentElement.dataset.cacheLimited='1';return false;}return false;}return true;};
// XLSX cukup diambil ketika pengguna benar-benar mengimpor file. Satu promise
// bersama mencegah dua klik impor memuat pustaka besar secara bersamaan.
window.opsEnsureXlsx=()=>{if(window.XLSX)return Promise.resolve(window.XLSX);if(window.__opsXlsxPromise)return window.__opsXlsxPromise;window.__opsXlsxPromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.dataset.opsXlsxLoader='1';script.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';script.onload=()=>window.XLSX?resolve(window.XLSX):reject(new Error('Pustaka Excel tidak tersedia.'));script.onerror=()=>reject(new Error('Pustaka Excel tidak dapat dimuat. Periksa koneksi internet.'));document.head.append(script);});window.__opsXlsxPromise=window.__opsXlsxPromise.catch(error=>{window.__opsXlsxPromise=null;throw error;});return window.__opsXlsxPromise;};
/* Satu aturan label untuk sinkron Sheets lama, cache browser, Absensi, dan
   Lemburan. Warna baris sudah menyatakan jenis hari, sehingga prefiks kategori
   tidak boleh tercetak sebagai bagian dari alasan. */
function compactCalendarLabel(value){
  value=String(value??'').replace(/^\s*libur\s*&\s*cuti\s+bersama\s*(?:[-\u2013\u2014]\s*)?/i,'');
  return String(value??'').replace(/^\s*(?:libur\s+nasional|cuti\s+bersama)\s*(?:[—–-]\s*)?/i,'').replace(/Hari Raya Waisak\s+2570\s+BE/ig,'Hari Raya Waisak 2570').trim();
}
function sanitizeCalendarPrintMarkup(markup){
  return String(markup??'')
    .replace(/\b(?:LIBUR\s+NASIONAL|CUTI\s+BERSAMA)\s*(?:[—–-]\s*)?/gi,'')
    .replace(/Hari\s+Raya\s+Waisak\s+2570\s+BE/gi,'Hari Raya Waisak 2570');
}
function compactCalendarValue(value){
  if(Array.isArray(value))return value.map(compactCalendarValue);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,compactCalendarValue(item)]));
  return typeof value==='string'?compactCalendarLabel(value):value;
}
function normalizeStoredCalendarLabels(){
  if(Array.isArray(data.server))data.server.forEach(row=>{if(Array.isArray(row))row[5]=compactCalendarLabel(row[5]);});
  if(Array.isArray(data.attendance))data.attendance.forEach(row=>{if(Array.isArray(row))for(let index=2;index<row.length;index++)row[index]=compactCalendarLabel(row[index]);});
  ['ops-monthly-day-details','ops-attendance-day-markers','ops-report-data'].forEach(key=>{
    try{const raw=localStorage.getItem(key);if(!raw)return;const parsed=JSON.parse(raw),clean=compactCalendarValue(parsed);localStorage.setItem(key,JSON.stringify(clean));}catch{}
  });
}
normalizeStoredCalendarLabels();
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const status=s=>`<span class="status ${['Disetujui','Hadir','Normal'].includes(s)?'done':'pending'}">${esc(s)}</span>`;const paraf=v=>String(v).startsWith('data:image')?`<img class="paraf-img" src="${v}" alt="Paraf">`:esc(v);const edit=(m,i)=>`<button class="edit-row" data-edit="${m}:${i}">Edit</button>`;
function render(){
 // Beberapa modul bersifat opsional dan dapat mengganti DOM ketika halaman
 // dokumen dibuka. Jangan biarkan satu target yang tidak ada menghentikan
 // seluruh dashboard, sidebar, atau responsivitas aplikasi.
 const renderTargets=['#attendanceRows','#workRows','#serverRows','#reimburseRows','#requestRows','#monthlyTemperatureRows','#monthlyWorkRows'];
 if(renderTargets.some(selector=>!$(selector)))return;
 // Renderer awal cukup membangun halaman pertama. Paginator modul kemudian
 // menggambar hasil filter; membangun ribuan baris pada setiap render membuat
 // startup dan penyimpanan terasa sangat lambat.
 const firstPage=rows=>rows.slice(0,15);
 $('#attendanceRows').innerHTML=firstPage(data.attendance).map((r,i)=>`<tr>${r.slice(0,4).map(x=>`<td>${esc(x)}</td>`).join('')}<td>${status(r[4])}</td><td>${edit('attendance',i)}</td></tr>`).join('');
 if(window.__opsRenderFilteredWorkPage)window.__opsRenderFilteredWorkPage();else $('#workRows').innerHTML=firstPage(data.work).map((r,i)=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}<td>${edit('work',i)} <button class="text-btn print-row" data-print="work">⎙</button></td></tr>`).join('');
 $('#serverRows').innerHTML=firstPage(data.server).map((r,i)=>`<tr>${r.map((x,n)=>`<td>${n===5?status(x):n===6?paraf(x):esc(x)}</td>`).join('')}<td>${edit('server',i)}</td></tr>`).join('');
 ['reimburse','request'].forEach(k=>$('#'+k+'Rows').innerHTML=firstPage(data[k]).map((r,i)=>`<tr>${r.map((x,n)=>`<td>${n===r.length-1?status(x):esc(x)}</td>`).join('')}<td>${edit(k,i)} <button class="text-btn print-row" data-print="${k}">⎙</button></td></tr>`).join(''));
 if($('#activity'))$('#activity').innerHTML=data.work.slice(0,3).map((r,i)=>`<div class="activity-item"><span class="activity-icon">${i===0?'☎':i===1?'▣':'⚡'}</span><div><b>${esc(r[2])}</b><span>${esc(r[1])} · ${esc(r[0])}</span></div></div>`).join('');renderMonthly();
}
function renderMonthly(){const readings={};data.server.forEach(r=>{const d=Number(r[0].split('/')[0]);if(!readings[d])readings[d]=r});const names=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];$('#monthlyTemperatureRows').innerHTML=Array.from({length:30},(_,i)=>{const d=i+1,date=new Date(2026,10,i+1),weekend=[0,6].includes(date.getDay()),r=readings[d];return `<tr class="${weekend&&!r?'weekend':''} ${r?'has-reading':''}"><td>${d}</td><td>${String(d).padStart(2,'0')}/11/2026</td><td>${names[date.getDay()]}, ${d} November 2026</td>${r?`<td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>✓</td><td></td><td>${paraf(r[6])}</td>`:'<td></td><td></td><td></td><td></td><td></td><td></td><td></td>'}</tr>`}).join('');if($('#monthly.active-page'))renderMonthlyWork();if(!$('#monthlyNotes'))return;const bad=data.server.filter(r=>r[5]!=='Normal');$('#monthlyNotes').innerHTML=bad.length?bad.map(r=>`<li>${esc(r[0])} · ${esc(r[1])}: ${esc(r[5])}</li>`).join(''):'<li>Seluruh hasil pengecekan dalam kondisi normal.</li><li>—</li><li>—</li>'}
function renderMonthlyWork(){$('#monthlyWorkRows').innerHTML=data.work.map(r=>`<tr><td>Nov26</td>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('');}
function show(p){$$('.page').forEach(x=>x.classList.toggle('active-page',x.id===p));$$('.nav[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===p));const n={dashboard:['OVERVIEW','Selamat pagi, Rifqi'],attendance:['OPERASIONAL','Absensi'],work:['OPERASIONAL','Laporan pekerjaan'],server:['INFRASTRUKTUR','Pengecekan server'],reimburse:['KEUANGAN','Reimbursement'],request:['PENGADAAN','Pengajuan barang'],monthly:['REKAP','Laporan bulanan'],settings:['SISTEM','Pengaturan']};$('#crumb').textContent=n[p][0];$('#pageTitle').textContent=n[p][1];scrollTo(0,0)}function toast(t){$('#toast').textContent=t;$('#toast').classList.remove('hidden');setTimeout(()=>$('#toast').classList.add('hidden'),2600)}
function printDoc(m){if(['server','server-lantai5','server-r610'].includes(m)){const room=$('#monthlyRoom');if(room&&m!=='server')room.value=m==='server-lantai5'?'Lantai 5':'R.610 Kaca';return openCanonicalTemperaturePrint();}if(m==='monthly'){print();return}const rooms={'server-lantai5':'Lantai 5','server-r610':'R.610 Kaca'},room=rooms[m]||'',module=room?'server':m,labels={attendance:'Absensi',work:'Laporan Pekerjaan',server:'Pengecekan Suhu Ruang Server',reimburse:'Surat Permohonan Reimbursement',request:'Pengajuan Barang'};if(!labels[module])return toast('Pilih modul laporan yang ingin dicetak terlebih dahulu.');const source=$('#'+module)?.querySelector('table'),w=open('','_blank','width=900,height=700');if(!w)return toast('Izinkan pop-up browser untuk mencetak laporan.');const copy=source.cloneNode(true);copy.querySelectorAll('tbody tr').forEach(tr=>{if(room&&!tr.children[1]?.textContent.includes(room))tr.remove()});copy.querySelectorAll('tr').forEach(tr=>{tr.lastElementChild?.remove();if(['reimburse','request'].includes(module))tr.children[5]?.remove()});let body=copy.outerHTML;if(module==='reimburse')body=`<p>Kepada Yth.<br><b>Manajer terkait</b></p><p>Berikut rincian pengajuan reimbursement periode November 2026.</p>${body}<p>Demikian pengajuan ini dibuat untuk dapat diproses.</p><p style="text-align:right;margin-top:42px">Pemohon,<br><br><br><b>Rifqi Muhammad Athallah</b></p>`;const title=room?`${labels[module]} — ${room}`:labels[module];w.document.write(`<!doctype html><title>${title}</title><style>body{font-family:Arial;color:#111;margin:34px}header{border-bottom:2px solid #172b4d;padding-bottom:12px;margin-bottom:22px}h1{font-size:21px;margin:0}p{font-size:13px;line-height:1.5}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #555;padding:8px;text-align:left;vertical-align:top}th{background:#e9edf2}img{max-height:30px;max-width:70px}@page{size:A4 portrait;margin:14mm}</style><header><h1>${title}</h1><p>Periode November 2026<br>Dicetak: ${new Date().toLocaleDateString('id-ID')}</p></header>${body}`);w.document.close();w.onafterprint=()=>setTimeout(()=>w.close(),150);setTimeout(()=>w.print(),250)}
function input(l,t,v='',attributes=''){return `<label>${l}<input type="${t}" value="${esc(v)}" ${attributes} required></label>`}function toInput(v=''){if(/^\d{2}\/\d{2}\/\d{4}$/.test(v)){const[a,b,c]=v.split('/');return `${c}-${b}-${a}`}const m=v.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);if(!m)return '';const mo={Jan:0,Feb:1,Mar:2,Apr:3,Mei:4,Jun:5,Jul:6,Agu:7,Sep:8,Okt:9,Nov:10,Des:11}[m[2].slice(0,3)]??10;return `${m[3]}-${String(mo+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`}function human(v){if(!v)return '';const[y,m,d]=v.split('-');return `${d} ${['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][Number(m)-1]} ${y}`}
function fields(m,r=[]){const choices=(list,value='')=>`<select required>${list.map(x=>`<option value="${x}" ${x===value?'selected':''}>${x}</option>`).join('')}</select>`;if(m==='server')return input('Tanggal','date',toInput(r[0]))+`<label>Ruangan${choices(['Lantai 5','R.610 Kaca'],r[1])}</label>`+input('Jam','time',r[2])+input('Suhu (°C)','number',String(r[3]||'').replace('°C',''))+input('Kelembaban (%)','number',String(r[4]||'').replace('%',''))+`<label>Upload paraf (PNG/JPG)<input id="signatureFile" type="file" accept="image/png,image/jpeg"></label>`;if(m==='work')return input('Tanggal','date',toInput(r[0]))+`<label>Kategori${choices(['Server','Network','Access Control','IP-PBX','CCTV','Lain-lain'],r[1])}</label>`+input('Judul','text',r[2])+`<label>Detail permasalahan<textarea rows="3" required>${esc(r[3]||'')}</textarea></label><label>Solusi<textarea rows="3" required>${esc(r[4]||'')}</textarea></label>`;if(m==='attendance')return input('Nama karyawan','text',r[0])+input('Tanggal','date',window.opsDataIntegrity.dateKey(r[1]))+input('Jam masuk','time',r[2],'step="1"')+input('Jam pulang','time',r[3],'step="1"');if(m==='reimburse')return input('Tanggal','date',toInput(r[1]))+input('Pemohon','text',r[2])+input('Keterangan','text',r[3])+input('Total biaya','number',String(r[4]||'').replace(/\D/g,''))+`<label>Status${choices(['Menunggu','Disetujui','Ditolak'],r[5]||'Menunggu')}</label>`;return input('Tanggal','date',toInput(r[1]))+input('Nama barang','text',r[2])+input('Jumlah','text',r[3])+input('Keperluan','text',r[4])+`<label>Status${choices(['Menunggu','Disetujui','Ditolak'],r[5]||'Menunggu')}</label>`}
// Keep an open edit bound to the row the user saw, even after a sync.
let editingSnapshot;
window.addEventListener('click',event=>{
  if(!event.target.closest('#saveEntry'))return;
  const {module,index}=$('#modal').dataset;
  if(index===''||!editingSnapshot)return;
  const rows=data[module]||[];
  if(JSON.stringify(rows[index])===editingSnapshot)return;
  const matches=rows.map((row,i)=>JSON.stringify(row)===editingSnapshot?i:-1).filter(i=>i>=0);
  if(matches.length===1){$('#modal').dataset.index=matches[0];return;}
  event.preventDefault();
  event.stopImmediatePropagation();
  toast('Data telah berubah. Buka kembali baris yang ingin diedit.');
},true);
function modal(m,i=null){
  editingSnapshot=i===null?null:JSON.stringify(data[m][i]);
$('#modalTitle').textContent=(i===null?'Buat ':'Edit ')+({attendance:'absensi',work:'laporan pekerjaan',server:'pemeriksaan suhu server',reimburse:'pengajuan reimbursement',request:'pengajuan barang'}[m]);$('#formFields').innerHTML=fields(m,i===null?[]:data[m][i]);$('#modal').dataset.module=m;$('#modal').dataset.index=i===null?'':i;$('#modal').classList.remove('hidden')}
$('#loginBtn').onclick=()=>{if($('#email').value&&$('#password').value){$('#login').classList.add('hidden');$('#app').classList.remove('hidden');sessionStorage.opsAuth='1'}else toast('Masukkan email dan kata sandi.')};if(sessionStorage.opsAuth){$('#login').classList.add('hidden');$('#app').classList.remove('hidden')}$('#logout').onclick=()=>{sessionStorage.removeItem('opsAuth');location.reload()};$$('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page));$$('[data-new]').forEach(b=>b.onclick=()=>{show(b.dataset.new);setTimeout(()=>modal(b.dataset.new),100)});$$('.add').forEach(b=>b.onclick=()=>modal(b.closest('.report-page').dataset.module));$('.close').onclick=()=>$('#modal').classList.add('hidden');$('#modal').onclick=e=>{if(e.target===$('#modal'))$('#modal').classList.add('hidden')};$('#saveEntry').onclick=()=>{const m=$('#modal').dataset.module,i=$('#modal').dataset.index,v=$$('#formFields input:not([type=file]),#formFields textarea,#formFields select').map(x=>x.value);if(v.some(x=>!x))return toast('Lengkapi semua data terlebih dahulu.');let r;if(m==='work')r=[human(v[0]),...v.slice(1)];else if(m==='server')r=[v[0].split('-').reverse().join('/'),v[1],v[2],v[3]+'°C',v[4]+'%','Normal',uploadedParaf||(i===''?'Rifqi Muhammad Athallah':data[m][i][6])];else if(m==='attendance')r=[v[0],human(v[1]),v[2],v[3],'Hadir'];else if(m==='reimburse')r=[i===''?'RB-2026-'+(33+data.reimburse.length):data[m][i][0],human(v[0]),v[1],v[2],'Rp'+Number(v[3]).toLocaleString('id-ID'),v[4]];else r=[i===''?'PB-2026-'+(20+data.request.length):data[m][i][0],human(v[0]),v[1],v[2],v[3],v[4]];i===''?data[m].unshift(r):data[m][Number(i)]=r;uploadedParaf='';render();$('#modal').classList.add('hidden');if(m==='attendance'){window.refreshOvertime?.();window.opsSaveState().then(()=>toast('Absensi tersimpan dan lembur diperbarui.')).catch(()=>{});}else toast(i===''?'Laporan berhasil disimpan.':'Perubahan tersimpan; rekap bulanan diperbarui.');};$$('.import input').forEach(i=>i.onchange=e=>e.target.files[0]&&toast('File dipilih. Hubungkan parser Excel di backend untuk impor produksi.'));$('#printAll').onclick=()=>printDoc($('.report-page.active-page')?.id);$('#monthlyPrint').onclick=()=>printDoc('monthly');document.addEventListener('change',e=>{if(e.target.id==='signatureFile'&&e.target.files[0]){const reader=new FileReader();reader.onload=()=>{uploadedParaf=reader.result;toast('Paraf siap dipakai pada laporan.');};reader.readAsDataURL(e.target.files[0])}});document.addEventListener('click',e=>{const ed=e.target.closest('[data-edit]');if(ed){const[m,i]=ed.dataset.edit.split(':');return modal(m,Number(i))}const p=e.target.closest('[data-print],.print-row');if(p)return printDoc(p.dataset.print||p.closest('.report-page')?.id);const tab=e.target.closest('[data-month-view]');if(tab){$$('[data-month-view]').forEach(x=>x.classList.toggle('active',x===tab));$('#monthlyTemperature').classList.toggle('hidden',tab.dataset.monthView!=='temperature');$('#monthlyWork').classList.toggle('hidden',tab.dataset.monthView!=='worklog')}});$$('[data-copy]').forEach(b=>b.onclick=()=>{navigator.clipboard?.writeText(b.dataset.copy);toast('Panduan konfigurasi: gunakan environment variable '+b.dataset.copy+' di deployment.')});render();
function buildMonthlyDocument(){const tabs=$('.monthly-tabs');if(!tabs||$('#monthlyFull'))return;tabs.insertAdjacentHTML('beforeend','<button data-month-view="full">Laporan lengkap</button>');const html=`<div id="monthlyFull" class="monthly-sheet hidden"><div class="sheet-title"><h2 contenteditable="true">LAPORAN BULANAN</h2><p contenteditable="true">NOVEMBER 2026</p></div><section class="monthly-intro" contenteditable="true"><b>Pendahuluan</b><p>Saya, Rifqi Muhammad Athallah, telah melaksanakan pekerjaan dan pengecekan operasional selama bulan ini. Berikut laporan pekerjaan dan hasil pengecekan yang telah dilakukan.</p></section><section><h3>Index Pekerjaan</h3><table class="monthly-table"><thead><tr><th>No.</th><th>Bulan</th><th>Tanggal</th><th>Kategori</th><th>Judul / Kegiatan</th><th>Detail Permasalahan</th><th>Solusi / Hasil</th></tr></thead><tbody>${data.work.map((r,i)=>`<tr><td>${i+1}</td><td>Nov26</td>${r.map(x=>`<td contenteditable="true">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></section><section class="monthly-intro"><b>Catatan Bulanan</b><p contenteditable="true">Seluruh pekerjaan telah dicatat sesuai pelaksanaan. Tambahkan kesimpulan atau kendala bulan ini di sini.</p></section><div class="monthly-notes"><div><b>Disusun oleh</b><span contenteditable="true">Rifqi Muhammad Athallah</span><small>Tgl: ................................</small></div><div><b>Approval</b><span contenteditable="true">Yuna Sukmana</span><small>Tgl: ................................</small></div></div></div>`;$('#monthlyWork').insertAdjacentHTML('afterend',html);document.querySelector('[data-month-view="full"]').onclick=e=>{e.preventDefault();$$('[data-month-view]').forEach(x=>x.classList.toggle('active',x===e.currentTarget));$('#monthlyTemperature').classList.add('hidden');$('#monthlyWork').classList.add('hidden');$('#monthlyFull').classList.remove('hidden')}}
function addMonthlyEditor(){const full=$('#monthlyFull');if(!full)return;const groups=['Server & Internet','Access Control / Fingerprint','CCTV','Printer & Scanner','Telepon / IP-PBX'];const rows=groups.map((g,i)=>`<section class="monthly-index"><h3>Tabel ${i+1}. Index Pekerjaan — ${g}</h3><table class="monthly-table"><thead><tr><th>No.</th><th>Tanggal</th><th>Uraian Pekerjaan</th><th>Hasil / Keterangan</th></tr></thead><tbody><tr><td>1</td><td contenteditable="true">—</td><td contenteditable="true">Klik untuk mengisi kegiatan ${g}</td><td contenteditable="true">Klik untuk mengisi hasil pemeriksaan</td></tr><tr><td>2</td><td contenteditable="true">—</td><td contenteditable="true">—</td><td contenteditable="true">—</td></tr></tbody></table></section>`).join('');full.innerHTML=`<div class="monthly-editor"><b>Editor Laporan Bulanan</b><input id="monthlyTitle" value="LAPORAN BULANAN SEPTEMBER 2026"><textarea id="monthlyIntro">Saya, Rifqi Muhammad Athallah, telah merampungkan pekerjaan pada bulan September 2026. Dengan ini, kami menyerahkan laporan dari setiap pengecekan yang sudah dilakukan pada bulan September 2026.</textarea><button class="primary" id="saveMonthlyDoc">Simpan perubahan</button><button class="outline" id="downloadMonthlyDoc">Unduh Word yang bisa diedit</button></div><article id="wordReport" class="word-report"><h1 contenteditable="true">LAPORAN BULANAN SEPTEMBER 2026</h1><h2 contenteditable="true">RIFQI MUHAMMAD ATHALLAH</h2><h3>Pendahuluan</h3><p id="wordIntro" contenteditable="true"></p>${rows}<h3>Penutup</h3><p contenteditable="true">Demikian laporan bulanan ini dibuat untuk menjadi bahan evaluasi dan dokumentasi pekerjaan.</p></article>`;$('#wordIntro').textContent=$('#monthlyIntro').value;$('#saveMonthlyDoc').onclick=()=>{const t=$('#monthlyTitle').value;$('#wordReport h1').textContent=t;$('#wordIntro').textContent=$('#monthlyIntro').value;localStorage.setItem('monthly-word-report',full.innerHTML);toast('Laporan bulanan tersimpan.');};$('#downloadMonthlyDoc').onclick=()=>{const doc=`<html><head><meta charset="utf-8"><style>body{font-family:Arial}table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:6px}h1,h2,h3{text-align:center}</style></head><body>${$('#wordReport').outerHTML}</body></html>`;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([doc],{type:'application/msword'}));a.download='Laporan Bulanan September 2026.doc';a.click();URL.revokeObjectURL(a.href)};const saved=localStorage.getItem('monthly-word-report');if(saved){full.innerHTML=saved;addMonthlyEditor()}}
function addMonthlyRoomPrint(){const button=$('#monthlyPrint');if(!button)return;button.insertAdjacentHTML('beforebegin','<select id="monthlyRoom"><option value="Lantai 5">Lantai 5</option><option value="R.610 Kaca">R.610 Kaca</option></select>');button.onclick=()=>{const room=$('#monthlyRoom').value,rows=Array.from({length:30},(_,i)=>{const d=i+1,date=new Date(2026,10,i+1),weekend=[0,6].includes(date.getDay()),r=data.server.find(x=>x[1]===room&&Number(x[0].split('/')[0])===d);return `<tr class="${weekend?'weekend':''}"><td>${d}</td><td>${String(d).padStart(2,'0')}/11/2026</td><td>${date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</td><td>${r?.[2]||''}</td><td>${r?.[3]||''}</td><td>${r?.[4]||''}</td><td>${r?.[5]==='Normal'?'✓':''}</td><td></td><td>${r?.[6]||''}</td></tr>`}).join('');const w=open('','_blank');w.document.write(`<style>body{font:11px Arial}h1,p{text-align:center}table{border-collapse:collapse;width:100%}th,td{border:1px solid #222;padding:5px;text-align:center}.weekend td{background:#ff2020!important}@media print{.weekend td{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style><h1>Pengecekan Bulanan Suhu Ruang Server</h1><p>${room} · November 2026</p><table><thead><tr><th>No.</th><th>Tanggal</th><th>Hari / Tanggal</th><th>Jam</th><th>Suhu</th><th>Kelembaban</th><th>Normal</th><th>Abnormal</th><th>Paraf</th></tr></thead><tbody>${rows}</tbody></table>`);w.document.close();w.onafterprint=()=>w.close();setTimeout(()=>w.print(),300)}}
addMonthlyRoomPrint();
$('#monthlyRoom')?.addEventListener('change',e=>{const room=e.target.value;$('.sheet-subtitle').textContent=`${room} · Suhu ideal 18°C–27°C`;const rows=Array.from({length:30},(_,i)=>{const d=i+1,date=new Date(2026,10,i+1),weekend=[0,6].includes(date.getDay()),r=data.server.find(x=>x[1]===room&&Number(x[0].split('/')[0])===d);return `<tr class="${weekend?'weekend':''}"><td>${d}</td><td>${String(d).padStart(2,'0')}/11/2026</td><td>${date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</td><td>${r?.[2]||''}</td><td>${r?.[3]||''}</td><td>${r?.[4]||''}</td><td>${r?.[5]==='Normal'?'✓':''}</td><td></td><td>${r?.[6]||''}</td></tr>`}).join('');$('#monthlyTemperatureRows').innerHTML=rows});
(()=>{const b=$('#monthlyPrint'),s=$('#monthlyRoom');if(b&&s&&!b.parentElement.classList.contains('monthly-print-controls')){const c=document.createElement('div');c.className='monthly-print-controls';b.before(c);c.append(s,b)}})();
function detailedMonthlyReport(){const full=$('#monthlyFull');if(!full)return;const stored=localStorage.getItem('monthly-detailed-report');const table=()=>`<table class="formal-table" contenteditable="true"><thead><tr><th>Bulan</th><th>Tanggal</th><th>Kategori</th><th>Judul</th><th>Detail Permasalahan</th><th>Solusi</th></tr></thead><tbody>${data.work.map(r=>`<tr><td>Sep26</td>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;const image=t=>`<div class="image-slot"><label>${t}<input type="file" accept="image/*"></label><img alt="Dokumentasi"></div>`;const page=(body,n)=>`<section class="formal-page">${body}<footer>${n} | Page</footer></section>`;const section=(title,body,n,pic)=>page(`<h2 class="section-heading" contenteditable="true">${title}</h2><div class="formal-underline left"></div>${pic?image('Unggah gambar atau diagram'):''}<div class="editable-body" contenteditable="true">${body}</div>${table()}<p class="caption" contenteditable="true">Tabel ${n}. Index Pekerjaan</p>`,n+3);const doc=`<article id="monthlyDetailedDocument" class="formal-report"><section class="formal-page cover-page"><div class="cover-accent"><i></i><b></b></div><h1 contenteditable="true">LAPORAN BULANAN</h1><p class="cover-period" contenteditable="true">SEPTEMBER 2026</p><div class="cover-spacer" contenteditable="true">&nbsp;</div><div class="cover-accent"><i></i><b></b></div><h2 contenteditable="true">ACCESS CONTROL, CCTV, NETWORK,<br>SERVER AND VOIP</h2><div class="cover-meta" contenteditable="true"><b>DIBUAT OLEH</b><br>TEAM MANAGEMENT SERVICE – IT SUPPORT<br><br><b>PERWAKILAN</b><br>RIFQI MUHAMMAD ATHALLAH</div><footer>1 | Page</footer></section>${page(`<h2 class="formal-heading" contenteditable="true">KATA PENGANTAR</h2><div class="formal-underline"></div><div class="intro-text" contenteditable="true"><p>Dengan rahmat Tuhan Yang Maha Esa, kami selaku <i>Team Management Service</i> telah merampungkan pekerjaan pada bulan September 2026. Dengan ini kami menyerahkan laporan dari setiap pengecekan yang sudah dilakukan pada bulan September 2026.</p><p>Terimakasih atas waktunya, kami ucapkan terimakasih banyak.</p></div><div class="sign-grid" contenteditable="true"><div>Pelaksana Pekerjaan Lapangan<br><br><br><br>Rifqi Muhammad Athallah<br><i>Team Management Service</i><br>Tgl : ...........................</div><div>Peninjau Ulang Pekerjaan<br><br><br><br>Yuna Sukmana<br><i>Team Management Service</i><br>Tgl : ...........................</div></div><div class="knowing" contenteditable="true">Mengetahui,<br><br><br><br>Aris Budi Santoso, S.H.<br>Tgl : ...........................</div>`,2)}${page(`<h2 class="formal-heading" contenteditable="true">DAFTAR ISI</h2><div class="formal-underline"></div><div class="toc" contenteditable="true">KATA PENGANTAR <span>2</span><br>DAFTAR ISI <span>3</span><br><b>A. SERVER I (WIN-UUG431TPVPT)</b> <span>4</span><br>&nbsp;&nbsp;1. Storage Capacity <span>4</span><br>&nbsp;&nbsp;2. Application Installed <span>4</span><br>&nbsp;&nbsp;3. RAM Usage <span>5</span><br>&nbsp;&nbsp;4. Processor Used <span>6</span><br><b>B. SERVER II (WIN-IROTQDKD8F3)</b> <span>7</span><br><b>NETWORK &lt;GPON&gt;</b> <span>10</span><br><b>ACCESS CONTROL</b> <span>12</span><br><b>CCTV Analog dan IP CCTV &lt;CP PLUS&gt;</b> <span>13</span><br><b>VOIP SYSTEM &lt;BRIKERBOX&gt;</b> <span>14</span><br><b>PEKERJAAN LAINNYA</b> <span>16</span></div>`,3)}${section('SERVER',`<h3>A. SERVER I (WIN-UUG431TPVPT)</h3><h4>1. Storage Capacity</h4><p><b>**Keterangan :</b><br>1. LOCAL DISK C — Used Disk dan Free Disk dapat diisi di sini.<br>2. LOCAL DISK D — Data backup dan kapasitas tersedia dapat diisi di sini.</p><h4>2. Application Installed</h4><p>Masukkan daftar aplikasi pada server I.</p><h4>3. RAM Usage</h4><p>Masukkan hasil pemeriksaan penggunaan RAM.</p><h4>4. Processor Used</h4><p>Masukkan hasil pemeriksaan penggunaan prosesor.</p>`,1,true)}${section('SERVER II',`<h3>B. SERVER II (WIN-IROTQDKD8F3)</h3><h4>1. Storage Capacity</h4><p>Isi kapasitas Local Disk C dan Local Disk D.</p><h4>2. Application Installed</h4><p>Masukkan aplikasi terinstal dan hasil pemeriksaannya.</p><h4>3. RAM Used</h4><p>Masukkan hasil penggunaan RAM.</p><h4>4. Processor Used</h4><p>Masukkan hasil penggunaan prosesor.</p>`,2,true)}${section('NETWORK &lt;GPON&gt;',`<h3>A. Temperature Perangkat</h3><ol><li><b>Temperature OLT</b><br>OLT-BTS# show start temp<br>Temperature current : 41 C<br>Temperature threshold : High (80 C) Low (-20 C)</li><li><b>Temperature ONU Lt. 5-1 [I-NET]</b><br>Masukkan hasil pemeriksaan suhu ONU.</li><li><b>Temperature ONU Lt. 5-2 [TELP]</b><br>Masukkan hasil pemeriksaan suhu ONU.</li><li><b>Temperature ONU Lt. 1 [CCTV]</b><br>Masukkan hasil pemeriksaan suhu ONU.</li><li><b>B. Daftar Pekerjaan / Perbaikan</b></li></ol>`,3,false)}${section('ACCESS CONTROL',`<h3>A. InBio 460 Pro – ZKTeco</h3><p>Seluruh InBio Lantai 6, Lantai 3, Lantai 2, dan Lantai Dasar aktif normal.</p><h3>B. Fingerprint Data Record</h3><p>Masukkan hasil pemeriksaan data fingerprint dan perbaikan.</p><h3>C. Daftar Pekerjaan / Perbaikan</h3>`,4,true)}${section('CCTV Analog dan IP CCTV &lt;CP PLUS&gt;',`<h3>A. CCTV Analog dan IP – CCTV</h3><p>Total ada 31 IP CCTV yang aktif dan CCTV Analog berjumlah 12 titik yang aktif.</p><h3>B. Daftar Pekerjaan / Perbaikan</h3>`,5,true)}${section('VOIP SYSTEM &lt;BRIKERBOX&gt;',`<h3>A. Daftar Pekerjaan / Perbaikan</h3><p>Masukkan hasil pemeriksaan Brikerbox, telepon, dan perangkat VoIP.</p>`,6,true)}${section('PEKERJAAN LAINNYA',`<p>Masukkan aktivitas pekerjaan lain yang dilakukan pada periode laporan.</p>`,7,false)}</article>`;full.innerHTML=`<div class="detailed-editor"><b>Editor laporan lengkap</b><span>Semua teks dan setiap sel tabel dapat langsung diubah. Unggah gambar pada area dokumentasi.</span><button class="primary" id="saveDetailedReport">Simpan perubahan</button><button class="outline" id="resetDetailedReport">Kembalikan template</button></div>${stored||doc}`;full.querySelectorAll('.image-slot input').forEach(i=>i.onchange=()=>{const f=i.files[0],img=i.closest('.image-slot').querySelector('img');if(f){const r=new FileReader();r.onload=()=>{img.src=r.result;img.classList.add('uploaded')};r.readAsDataURL(f)}});$('#saveDetailedReport').onclick=()=>{localStorage.setItem('monthly-detailed-report',$('#monthlyDetailedDocument').outerHTML);toast('Laporan lengkap tersimpan.');};$('#resetDetailedReport').onclick=()=>{localStorage.removeItem('monthly-detailed-report');detailedMonthlyReport()}}
function upgradeDocumentEditor(){const full=$('#monthlyFull'),report=$('#monthlyDetailedDocument'),bar=full?.querySelector('.detailed-editor');if(!full||!report||!bar||$('#wordToolbar'))return;report.contentEditable='true';report.setAttribute('spellcheck','true');bar.insertAdjacentHTML('afterbegin',`<div id="wordToolbar" class="word-toolbar"><label>Periode <select id="reportMonth">${['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'].map(m=>`<option ${m==='September'?'selected':''}>${m}</option>`).join('')}</select><select id="reportYear">${[2025,2026,2027,2028].map(y=>`<option ${y===2026?'selected':''}>${y}</option>`).join('')}</select></label><span></span><button type="button" data-command="bold"><b>B</b></button><button type="button" data-command="italic"><i>I</i></button><button type="button" data-command="underline"><u>U</u></button><button type="button" data-command="justifyLeft">≡</button><button type="button" data-command="insertUnorderedList">• List</button><button type="button" data-action="heading">+ Judul</button><button type="button" data-action="paragraph">+ Teks</button><button type="button" data-action="table">+ Tabel</button><button type="button" data-action="photo">+ Foto</button><button type="button" data-action="page">+ Halaman</button><button type="button" data-action="toc">↻ Daftar isi</button><input id="wordImageUpload" type="file" accept="image/*" hidden></div>`);const period=()=>`${$('#reportMonth').value.toUpperCase()} ${$('#reportYear').value}`;const saveRange=()=>{const s=getSelection();if(s?.rangeCount)full._range=s.getRangeAt(0)};full.addEventListener('mouseup',saveRange);full.addEventListener('keyup',saveRange);const insert=html=>{report.focus();const r=full._range;if(r){r.deleteContents();r.insertNode(r.createContextualFragment(html));r.collapse(false)}else report.insertAdjacentHTML('beforeend',html);numberPages()};const numberPages=()=>report.querySelectorAll('.formal-page').forEach((p,i)=>{p.draggable=true;p.dataset.page=i+1;const f=p.querySelector('footer');if(f)f.textContent=`${i+1} | Page`});const refreshToc=()=>{const list=[...report.querySelectorAll('.section-heading, .formal-page h3')].filter(h=>!h.closest('.cover-page')&&!h.closest('.intro-page')).map(h=>{const pg=h.closest('.formal-page')?.dataset.page||'';return `${h.textContent.trim()} <span>${pg}</span>`}).join('<br>');const toc=[...report.querySelectorAll('.toc')][0];if(toc)toc.innerHTML=list||'Belum ada judul bagian.';toast('Daftar isi diperbarui sesuai urutan halaman.');};const setPeriod=()=>{report.querySelectorAll('.cover-period').forEach(x=>x.textContent=period());report.querySelectorAll('.formal-page h1+h2').forEach(x=>x.textContent=period())};bar.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>{report.focus();document.execCommand(b.dataset.command,false,null);saveRange()});bar.querySelector('[data-action="heading"]').onclick=()=>insert('<h2 class="section-heading">JUDUL BAGIAN BARU</h2><div class="formal-underline left"></div>');bar.querySelector('[data-action="paragraph"]').onclick=()=>insert('<p>Masukkan teks laporan di sini.</p>');bar.querySelector('[data-action="table"]').onclick=()=>insert('<table class="formal-table"><tbody><tr><th>Kolom 1</th><th>Kolom 2</th><th>Kolom 3</th></tr><tr><td>Data</td><td>Data</td><td>Data</td></tr></tbody></table>');bar.querySelector('[data-action="photo"]').onclick=()=>$('#wordImageUpload').click();bar.querySelector('[data-action="page"]').onclick=()=>{report.insertAdjacentHTML('beforeend','<section class="formal-page"><h2 class="section-heading">HALAMAN BARU</h2><div class="formal-underline left"></div><p>Masukkan isi laporan di sini.</p><footer></footer></section>');numberPages()};bar.querySelector('[data-action="toc"]').onclick=refreshToc;$('#reportMonth').onchange=setPeriod;$('#reportYear').onchange=setPeriod;$('#wordImageUpload').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>insert(`<figure class="user-photo"><img src="${r.result}"><figcaption>Gambar / keterangan</figcaption></figure>`);r.readAsDataURL(f)};let dragging=null;report.addEventListener('dragstart',e=>{const p=e.target.closest('.formal-page');if(p){dragging=p;p.classList.add('dragging')}});report.addEventListener('dragover',e=>{e.preventDefault();const p=e.target.closest('.formal-page');if(p&&dragging&&p!==dragging){const rect=p.getBoundingClientRect();p.parentNode.insertBefore(dragging,e.clientY<rect.top+rect.height/2?p:p.nextSibling)}});report.addEventListener('dragend',()=>{dragging?.classList.remove('dragging');dragging=null;numberPages();refreshToc()});numberPages();refreshToc();setPeriod()}
function wordLikeControls(){const full=$('#monthlyFull'),report=$('#monthlyDetailedDocument'),toolbar=$('#wordToolbar');if(!full||!report||!toolbar||toolbar.dataset.wordReady)return;toolbar.dataset.wordReady='1';report.querySelectorAll('.image-slot').forEach(slot=>{if(!slot.querySelector('img.uploaded'))slot.remove();else slot.querySelector('label')?.remove()});toolbar.querySelector('[data-command="justifyLeft"]')?.insertAdjacentHTML('afterend','<button type="button" data-align="center" title="Center (Ctrl+E)">≡</button><button type="button" data-align="right" title="Right (Ctrl+R)">≡</button><button type="button" data-align="justify" title="Justify (Ctrl+J)">☰</button>');toolbar.querySelector('[data-action="photo"]')?.replaceWith(Object.assign(document.createElement('button'),{type:'button',textContent:'↑ Unggah',dataset:{action:'upload-menu'}}));full.insertAdjacentHTML('beforeend','<div id="uploadToPage" class="upload-page-modal hidden"><div class="upload-page-card"><button type="button" class="upload-close">×</button><h3>Unggah gambar ke halaman</h3><p>Pilih halaman tujuan, kemudian pilih file gambar.</p><label>Halaman<select id="uploadTargetPage"></select></label><label class="upload-file-label">Pilih gambar<input id="uploadToTarget" type="file" accept="image/*"></label><button class="primary" id="confirmPageUpload" type="button">Tambahkan ke halaman</button></div></div>');const modal=$('#uploadToPage'),target=$('#uploadTargetPage'),file=$('#uploadToTarget');const open=()=>{target.innerHTML=[...report.querySelectorAll('.formal-page')].map((p,i)=>`<option value="${i}">Halaman ${i+1} — ${(p.querySelector('h1,h2,h3')?.textContent||'Dokumen').trim().slice(0,40)}</option>`).join('');modal.classList.remove('hidden')};toolbar.querySelector('[data-action="upload-menu"]').onclick=open;modal.querySelector('.upload-close').onclick=()=>modal.classList.add('hidden');modal.onclick=e=>{if(e.target===modal)modal.classList.add('hidden')};$('#confirmPageUpload').onclick=()=>{const f=file.files[0],page=report.querySelectorAll('.formal-page')[Number(target.value)];if(!f||!page)return toast('Pilih gambar terlebih dahulu.');const reader=new FileReader();reader.onload=()=>{page.insertAdjacentHTML('beforeend',`<figure class="user-photo"><img src="${reader.result}"><figcaption contenteditable="true">Keterangan gambar</figcaption></figure>`);modal.classList.add('hidden');file.value='';toast('Gambar ditambahkan ke halaman '+(Number(target.value)+1)+'.')};reader.readAsDataURL(f)};const align={e:'justifyCenter',j:'justifyFull',l:'justifyLeft',r:'justifyRight'};toolbar.querySelectorAll('[data-align]').forEach(b=>b.onclick=()=>{report.focus();document.execCommand('justify'+b.dataset.align[0].toUpperCase()+b.dataset.align.slice(1),false,null)});document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const cmd=align[e.key.toLowerCase()];if(cmd&&report.contains(getSelection()?.anchorNode)){e.preventDefault();document.execCommand(cmd,false,null)}})}
// Editor dokumen bersifat opsional. Kesalahan pada kontrol tambahan tidak boleh
// menghentikan dashboard atau layout responsif halaman utama.
setTimeout(()=>{if(!$('#monthly.active-page'))return;try{wordLikeControls()}catch(error){console.warn('Kontrol editor dokumen tidak dapat dimuat.',error)}},20);
setTimeout(()=>{$$('#wordToolbar [data-align]').forEach(b=>b.onclick=()=>{const report=$('#monthlyDetailedDocument');report?.focus();document.execCommand(({center:'justifyCenter',right:'justifyRight',justify:'justifyFull'})[b.dataset.align],false,null)})},80);
function letterTableRow(module,row,index){
  const cells=row.map((value,i)=>`<td>${i===5?status(value):esc(value)}</td>`).join('');
  return `<tr>${cells}<td>${edit(module,index)}</td></tr>`;
}
function letterRowIndex(button,rows){
  const code=button.closest('tr')?.cells[0]?.textContent.trim();
  const index=rows.findIndex(row=>row[0]===code);
  if(!code||index<0||rows.some((row,i)=>i!==index&&row[0]===code)){
    toast('Nomor surat tidak ditemukan atau ganda. Periksa daftar sebelum melanjutkan.');
    return -1;
  }
  return index;
}
function enableDataManagement(){const baseRender=render;render=()=>{persist();baseRender();document.querySelectorAll('[data-edit]').forEach(b=>{if(b.nextElementSibling?.matches('[data-delete]'))return;const [m,i]=b.dataset.edit.split(':');b.insertAdjacentHTML('afterend',` <button class="delete-row" data-delete="${m}:${i}" title="Hapus data ini">Hapus</button>`)});$$('.report-page[data-module]').forEach(page=>{const m=page.dataset.module,title=page.querySelector('.section-title');if(title&&!title.querySelector(`[data-delete-all="${m}"]`))title.insertAdjacentHTML('beforeend',`<button class="delete-all" data-delete-all="${m}">Hapus semua</button>`)});};render();document.addEventListener('click',e=>{const one=e.target.closest('[data-delete]');if(one){const [m,i]=one.dataset.delete.split(':');const letter=['reimburse','request'].includes(m);
const index=letter?letterRowIndex(one,data[m]):Number(i);
if(!Number.isInteger(index)||!data[m]?.[index])return;
if(confirm(letter?'Hapus surat '+data[m][index][0]+'?':'Hapus data ini? Tindakan tidak dapat dibatalkan.')){data[m].splice(index,1);render();toast('Data berhasil dihapus.')}return}const all=e.target.closest('[data-delete-all]');if(all){const m=all.dataset.deleteAll;if(confirm(`Hapus seluruh data ${m}? Tindakan tidak dapat dibatalkan.`)){data[m]=[];render();toast('Semua data berhasil dihapus.')}}});const file=$('.import input');if(!file)return;file.onchange=e=>{const upload=e.target.files[0];if(!upload)return;if(!window.XLSX){toast('Pustaka Excel belum siap. Periksa koneksi internet lalu coba lagi.');return}const r=new FileReader();r.onload=()=>{try{const wb=XLSX.read(r.result,{type:'array',raw:false});const sheet=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});const header=rows.findIndex(row=>row.some(v=>String(v).trim().toLowerCase()==='record date'));if(header<0)throw new Error('Kolom Record Date tidak ditemukan.');const h=rows[header].map(v=>String(v).trim().toLowerCase()),nameI=h.indexOf('first name'),dateI=h.indexOf('record date'),inI=h.indexOf('earliest time'),outI=h.indexOf('latest time');const parsed=rows.slice(header+1).map(row=>{const name=String(row[nameI]||'').trim(),date=String(row[dateI]||'').trim(),come=String(row[inI]||'').trim(),leave=String(row[outI]||'').trim();if(!name||!date)return null;const iso=/^\d{4}-\d{2}-\d{2}$/.test(date)?date:date;const time=v=>v?String(v).slice(0,5):'—';const late=come&&come.slice(0,5)>'08:15'?'Terlambat':'Hadir';return [name,human(iso),time(come),time(leave),come||leave?late:'Tidak hadir']}).filter(Boolean);if(!parsed.length)throw new Error('Tidak ada baris absensi yang dapat dibaca.');data.attendance=parsed;render();toast(`${parsed.length} baris absensi berhasil diimpor dari ${upload.name}.`)}catch(err){toast('Gagal impor: '+err.message)}finally{e.target.value=''}};r.readAsArrayBuffer(upload)}}
enableDataManagement();
function addDocsWorkspace(){const full=$('#monthlyFull'),toolbar=$('#wordToolbar');if(!full||!toolbar||$('#docsMenuBar'))return;toolbar.insertAdjacentHTML('beforebegin','<div id="docsMenuBar" class="docs-menu-bar"><div class="docs-file-icon">D</div><div class="docs-file-name"><b>Laporan Bulanan</b><small>Tersimpan di perangkat ini</small></div><div class="docs-menus"><button data-docs-menu="File">File</button><button data-docs-menu="Edit">Edit</button><button data-docs-menu="View">Tampilan</button><button data-docs-menu="Insert">Sisipkan</button><button data-docs-menu="Format">Format</button><button data-docs-menu="Tools">Alat</button><button data-docs-menu="Help">Bantuan</button></div><button class="docs-print" data-docs-menu="Print">⎙ Cetak</button></div>');toolbar.insertAdjacentHTML('afterbegin','<button type="button" data-docs-command="undo" title="Undo">↶</button><button type="button" data-docs-command="redo" title="Redo">↷</button><span class="docs-divider"></span><select id="docsFont" title="Font"><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Calibri">Calibri</option></select><select id="docsFontSize" title="Ukuran teks"><option value="2">10</option><option value="3" selected>11</option><option value="4">14</option><option value="5">18</option><option value="6">24</option></select><span class="docs-divider"></span>');toolbar.querySelectorAll('[data-docs-command]').forEach(b=>b.onclick=()=>document.execCommand(b.dataset.docsCommand,false,null));$('#docsFont').onchange=e=>document.execCommand('fontName',false,e.target.value);$('#docsFontSize').onchange=e=>document.execCommand('fontSize',false,e.target.value);full.querySelector('.docs-print').onclick=()=>print();full.querySelectorAll('[data-docs-menu]').forEach(b=>{if(b.dataset.docsMenu==='Print')return;b.onclick=()=>toast(`${b.textContent}: gunakan toolbar untuk mengubah dokumen.`)})}
setTimeout(addDocsWorkspace,120);
function independentDocumentMode(){const fullTab=$('[data-month-view="full"]');if(!fullTab||!$('#docsMenuBar'))return;const bar=$('#docsMenuBar');if(!$('#exitDocumentMode'))bar.insertAdjacentHTML('afterbegin','<button id="exitDocumentMode" type="button" title="Kembali ke OPS Report">←</button>');fullTab.addEventListener('click',()=>setTimeout(()=>document.body.classList.add('document-editor-mode'),0));$('#exitDocumentMode').onclick=()=>{document.body.classList.remove('document-editor-mode');show('monthly')};const toolbar=$('#wordToolbar');toolbar?.addEventListener('mousedown',e=>{if(e.target.closest('button,select'))e.preventDefault()});const report=$('#monthlyDetailedDocument');const printReport=()=>{if(!report)return;const w=open('','_blank','width=1000,height=800');if(!w)return toast('Izinkan pop-up untuk mencetak dokumen.');w.document.write(`<!doctype html><html><head><title>Laporan Bulanan</title><link rel="stylesheet" href="styles.css"><style>@page{size:A4 portrait;margin:0}html,body{margin:0!important;padding:0!important;background:#fff!important}.formal-report{padding:0!important;background:#fff!important}.formal-page{box-sizing:border-box!important;width:210mm!important;min-height:297mm!important;height:auto!important;margin:0!important;padding:30mm 22mm 20mm!important;border:0!important;box-shadow:none!important;overflow:visible!important;page-break-after:always!important;break-after:page!important}.cover-page{padding:38mm 28mm 20mm!important;min-height:297mm!important}.cover-spacer{height:56mm!important}.formal-page:last-child{page-break-after:auto!important;break-after:auto!important}.formal-page footer{position:absolute!important;bottom:12mm!important;left:22mm!important;right:22mm!important}.cover-page footer{left:28mm!important;right:28mm!important}.image-slot,.detailed-editor,.docs-menu-bar,.word-toolbar,.upload-page-modal{display:none!important}.formal-page *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.formal-table{min-width:0!important;width:100%!important}.formal-table th,.formal-table td{padding:1.4mm!important}.user-photo img{max-width:100%!important;max-height:65mm!important;object-fit:contain!important}</style></head><body>${report.outerHTML}</body></html>`);w.document.close();w.focus();setTimeout(()=>w.print(),350)};bar.querySelector('.docs-print').onclick=printReport;$('#monthlyPrint').onclick=()=>{if(!$('#monthlyFull')?.classList.contains('hidden'))printReport();else print()};bar.querySelectorAll('[data-docs-menu]').forEach(b=>{const action={File:()=>$('#saveDetailedReport')?.click(),Edit:()=>document.execCommand('undo'),Tampilan:()=>document.body.classList.toggle('document-focus'),Sisipkan:()=>toolbar.querySelector('[data-action="paragraph"]')?.click(),Format:()=>toolbar.querySelector('[data-command="bold"]')?.click(),Alat:()=>toolbar.querySelector('[data-action="toc"]')?.click(),Bantuan:()=>toast('Pilih teks lalu gunakan toolbar untuk memformatnya.')};if(action[b.dataset.docsMenu])b.onclick=action[b.dataset.docsMenu]})}
setTimeout(independentDocumentMode,180);
function repairDocumentToolbar(){const old=$('#wordToolbar'),report=$('#monthlyDetailedDocument');if(!old||!report||old.dataset.repaired)return;const toolbar=old.cloneNode(true);toolbar.dataset.repaired='1';old.replaceWith(toolbar);toolbar.insertAdjacentHTML('beforeend','<span class="docs-divider"></span><input id="docsTextColor" type="color" value="#111111" title="Warna teks"><button type="button" data-final-command="removeFormat" title="Hapus format">Tx</button>');let range=null;document.addEventListener('selectionchange',()=>{const s=getSelection();if(s?.rangeCount&&report.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()});const restore=()=>{if(range){const s=getSelection();s.removeAllRanges();s.addRange(range)}report.focus()};const command=(name,value=null)=>{restore();document.execCommand(name,false,value);range=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():range};toolbar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});toolbar.querySelectorAll('[data-command]').forEach(b=>b.onclick=()=>command(b.dataset.command));toolbar.querySelectorAll('[data-align]').forEach(b=>b.onclick=()=>command(({center:'justifyCenter',right:'justifyRight',justify:'justifyFull'})[b.dataset.align]));toolbar.querySelectorAll('[data-docs-command]').forEach(b=>b.onclick=()=>command(b.dataset.docsCommand));toolbar.querySelector('[data-final-command]').onclick=()=>command('removeFormat');$('#docsFont').onchange=e=>command('fontName',e.target.value);$('#docsFontSize').onchange=e=>command('fontSize',e.target.value);$('#docsTextColor').onchange=e=>command('foreColor',e.target.value);const insert=html=>{restore();if(range){range.deleteContents();range.insertNode(range.createContextualFragment(html));range.collapse(false)}else report.insertAdjacentHTML('beforeend',html)};const refreshToc=()=>{const toc=report.querySelector('.toc');if(!toc)return;toc.innerHTML=[...report.querySelectorAll('.section-heading,.formal-page h3')].filter(x=>!x.closest('.cover-page')&&!x.closest('.intro-page')).map(x=>`${x.textContent.trim()} <span>${[...report.querySelectorAll('.formal-page')].indexOf(x.closest('.formal-page'))+1}</span>`).join('<br>')};toolbar.querySelector('[data-action="heading"]')?.addEventListener('click',()=>insert('<h2 class="section-heading">JUDUL BAGIAN BARU</h2><div class="formal-underline left"></div>'));toolbar.querySelector('[data-action="paragraph"]')?.addEventListener('click',()=>insert('<p>Masukkan teks laporan di sini.</p>'));toolbar.querySelector('[data-action="table"]')?.addEventListener('click',()=>insert('<table class="formal-table"><tbody><tr><th>Kolom 1</th><th>Kolom 2</th><th>Kolom 3</th></tr><tr><td>Data</td><td>Data</td><td>Data</td></tr></tbody></table>'));toolbar.querySelector('[data-action="page"]')?.addEventListener('click',()=>{report.insertAdjacentHTML('beforeend','<section class="formal-page"><h2 class="section-heading">HALAMAN BARU</h2><div class="formal-underline left"></div><p>Masukkan isi laporan di sini.</p><footer></footer></section>');[...report.querySelectorAll('.formal-page')].forEach((p,i)=>p.querySelector('footer').textContent=`${i+1} | Page`)});toolbar.querySelector('[data-action="toc"]')?.addEventListener('click',refreshToc);toolbar.querySelector('[data-action="upload-menu"]')?.addEventListener('click',()=>{$('#uploadTargetPage').innerHTML=[...report.querySelectorAll('.formal-page')].map((p,i)=>`<option value="${i}">Halaman ${i+1} — ${(p.querySelector('h1,h2,h3')?.textContent||'Dokumen').trim().slice(0,40)}</option>`).join('');$('#uploadToPage').classList.remove('hidden')});document.querySelectorAll('#docsMenuBar [data-docs-menu]').forEach(b=>{const action={File:()=>$('#saveDetailedReport')?.click(),Edit:()=>command('undo'),Tampilan:()=>document.body.classList.toggle('document-focus'),Sisipkan:()=>toolbar.querySelector('[data-action="paragraph"]')?.click(),Format:()=>toolbar.querySelector('[data-command="bold"]')?.click(),Alat:refreshToc,Bantuan:()=>toast('Pilih teks di dokumen, lalu pilih format pada toolbar.')};if(action[b.dataset.docsMenu])b.onclick=action[b.dataset.docsMenu]})}
setTimeout(repairDocumentToolbar,260);
/* Canonical document toolbar: this deliberately replaces earlier experimental handlers. */
function installReliableDocumentToolbar(){const report=$('#monthlyDetailedDocument'),old=$('#wordToolbar'),menu=$('#docsMenuBar');if(!report||!old||old.dataset.reliable)return;const month=$('#reportMonth')?.value||'September',year=$('#reportYear')?.value||'2026';const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];old.outerHTML=`<div id="wordToolbar" class="word-toolbar reliable-toolbar" data-reliable="1"><div class="toolbar-group"><button type="button" data-cmd="undo" title="Urungkan (Ctrl+Z)">↶</button><button type="button" data-cmd="redo" title="Ulangi (Ctrl+Y)">↷</button></div><div class="toolbar-group"><select id="docsFont" aria-label="Jenis font"><option>Arial</option><option>Calibri</option><option>Georgia</option><option>Times New Roman</option></select><select id="docsFontSize" aria-label="Ukuran font"><option value="2">10</option><option value="3" selected>11</option><option value="4">14</option><option value="5">18</option><option value="6">24</option></select></div><div class="toolbar-group"><label class="period-label">Periode <select id="reportMonth">${months.map(x=>`<option${x===month?' selected':''}>${x}</option>`).join('')}</select><select id="reportYear">${[2025,2026,2027,2028].map(x=>`<option${String(x)===String(year)?' selected':''}>${x}</option>`).join('')}</select></label></div><div class="toolbar-group"><button type="button" data-cmd="bold" title="Tebal (Ctrl+B)"><b>B</b></button><button type="button" data-cmd="italic" title="Miring (Ctrl+I)"><i>I</i></button><button type="button" data-cmd="underline" title="Garis bawah (Ctrl+U)"><u>U</u></button><input id="docsTextColor" type="color" value="#111111" title="Warna teks"><button type="button" data-cmd="removeFormat" title="Hapus format">Tx</button></div><div class="toolbar-group"><button type="button" data-cmd="justifyLeft" title="Rata kiri (Ctrl+L)">≡</button><button type="button" data-cmd="justifyCenter" title="Tengah (Ctrl+E)">≡</button><button type="button" data-cmd="justifyRight" title="Rata kanan (Ctrl+R)">≡</button><button type="button" data-cmd="justifyFull" title="Justify (Ctrl+J)">☰</button><button type="button" data-cmd="insertUnorderedList" title="Daftar berpoin">• List</button></div><div class="toolbar-group toolbar-insert"><button type="button" data-action="heading">+ Judul</button><button type="button" data-action="paragraph">+ Teks</button><button type="button" data-action="table">+ Tabel</button><button type="button" data-action="photo">+ Foto</button><button type="button" data-action="page">+ Halaman</button><button type="button" data-action="toc">↻ Daftar isi</button></div></div>`;const toolbar=$('#wordToolbar');report.contentEditable='true';report.spellcheck=true;let saved=null;const save=()=>{const s=getSelection();if(s?.rangeCount&&report.contains(s.anchorNode))saved=s.getRangeAt(0).cloneRange()};document.addEventListener('selectionchange',save);report.addEventListener('keyup',save);report.addEventListener('mouseup',save);const restore=()=>{report.focus();if(saved){const s=getSelection();s.removeAllRanges();s.addRange(saved)}};const changed=()=>{save();report.dispatchEvent(new Event('input',{bubbles:true}))};const exec=(name,value)=>{restore();document.execCommand(name,false,value);changed()};toolbar.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});toolbar.querySelectorAll('[data-cmd]').forEach(b=>b.addEventListener('click',()=>exec(b.dataset.cmd)));$('#docsFont').addEventListener('change',e=>exec('fontName',e.target.value));$('#docsFontSize').addEventListener('change',e=>exec('fontSize',e.target.value));$('#docsTextColor').addEventListener('change',e=>exec('foreColor',e.target.value));const insert=html=>{restore();const r=saved;if(r&&report.contains(r.commonAncestorContainer)){r.deleteContents();r.insertNode(r.createContextualFragment(html));r.collapse(false)}else report.insertAdjacentHTML('beforeend',html);changed()};const renumber=()=>[...report.querySelectorAll('.formal-page')].forEach((p,i)=>{const f=p.querySelector('footer');if(f)f.textContent=`${i+1} | Page`});const toc=()=>{renumber();const target=report.querySelector('.toc');if(target)target.innerHTML=[...report.querySelectorAll('.section-heading,.formal-page h3')].filter(x=>!x.closest('.cover-page')&&!x.closest('.intro-page')).map(x=>`${x.textContent.trim()} <span>${[...report.querySelectorAll('.formal-page')].indexOf(x.closest('.formal-page'))+1}</span>`).join('<br>')||'Belum ada judul bagian.';toast('Daftar isi diperbarui.');changed()};toolbar.querySelector('[data-action="heading"]').onclick=()=>insert('<h2 class="section-heading">JUDUL BAGIAN BARU</h2><div class="formal-underline left"></div>');toolbar.querySelector('[data-action="paragraph"]').onclick=()=>insert('<p>Masukkan teks laporan di sini.</p>');toolbar.querySelector('[data-action="table"]').onclick=()=>insert('<table class="formal-table"><tbody><tr><th>Kolom 1</th><th>Kolom 2</th><th>Kolom 3</th></tr><tr><td>Data</td><td>Data</td><td>Data</td></tr></tbody></table>');toolbar.querySelector('[data-action="page"]').onclick=()=>{report.insertAdjacentHTML('beforeend','<section class="formal-page"><h2 class="section-heading">HALAMAN BARU</h2><div class="formal-underline left"></div><p>Masukkan isi laporan di sini.</p><footer></footer></section>');renumber();changed()};toolbar.querySelector('[data-action="toc"]').onclick=toc;toolbar.querySelector('[data-action="photo"]').onclick=()=>{const pick=document.createElement('input');pick.type='file';pick.accept='image/*';pick.onchange=()=>{const f=pick.files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>insert(`<figure class="user-photo"><img src="${reader.result}" alt="Gambar laporan"><figcaption>Keterangan gambar</figcaption></figure>`);reader.readAsDataURL(f)};pick.click()};const period=()=>`${$('#reportMonth').value.toUpperCase()} ${$('#reportYear').value}`;const setPeriod=()=>{report.querySelectorAll('.cover-period').forEach(x=>x.textContent=period());report.querySelectorAll('.formal-page h1+h2').forEach(x=>x.textContent=period());changed()};$('#reportMonth').onchange=setPeriod;$('#reportYear').onchange=setPeriod;document.addEventListener('keydown',e=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||!report.contains(getSelection()?.anchorNode))return;const map={b:'bold',i:'italic',u:'underline',e:'justifyCenter',j:'justifyFull',l:'justifyLeft',r:'justifyRight'};const cmd=map[e.key.toLowerCase()];if(cmd){e.preventDefault();exec(cmd)}});if(menu){menu.querySelectorAll('[data-docs-menu]').forEach(b=>{const actions={File:()=>$('#saveDetailedReport')?.click(),Edit:()=>exec('undo'),Tampilan:()=>document.body.classList.toggle('document-focus'),Sisipkan:()=>toolbar.querySelector('[data-action="paragraph"]').click(),Format:()=>exec('bold'),Alat:toc,Bantuan:()=>toast('Pilih teks pada dokumen lalu gunakan toolbar.')};if(actions[b.dataset.docsMenu])b.onclick=actions[b.dataset.docsMenu]})}renumber()}
queueMicrotask(installReliableDocumentToolbar);
/* Editing behaviour closer to Docs/Sheets: text selection, keyboard navigation, menus, and table operations. */
function installDocsEditingBehaviour(){const report=$('#monthlyDetailedDocument'),bar=$('#docsMenuBar'),toolbar=$('#wordToolbar');if(!report||!bar||!toolbar||report.dataset.docsBehaviour)return;report.dataset.docsBehaviour='1';report.querySelectorAll('.formal-page').forEach(p=>{p.draggable=false;p.removeAttribute('draggable')});report.addEventListener('dragstart',e=>e.preventDefault());report.querySelectorAll('.cover-spacer').forEach(x=>{x.contentEditable='false';x.setAttribute('aria-hidden','true')});let activeCell=null;const getCell=()=>activeCell||getSelection()?.anchorNode?.parentElement?.closest?.('td,th');const cells=table=>[...table.rows].flatMap(r=>[...r.cells]);const save=()=>report.dispatchEvent(new Event('input',{bubbles:true}));report.addEventListener('pointerdown',e=>{activeCell=e.target.closest('td,th');if(activeCell)document.querySelector('.table-tools')?.classList.add('active')});report.addEventListener('keydown',e=>{const cell=e.target.closest?.('td,th');if(e.key==='Tab'){e.preventDefault();if(cell){const all=cells(cell.closest('table')),i=all.indexOf(cell);let next=all[e.shiftKey?i-1:i+1];if(!next&&!e.shiftKey){const row=cell.closest('table').insertRow();for(let n=0;n<cell.closest('table').rows[0].cells.length;n++)row.insertCell().textContent='';next=row.cells[0]}if(next){next.focus?.();const r=document.createRange();r.selectNodeContents(next);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)}}else document.execCommand('insertText',false,'    ');save();return}if(e.key==='Enter'&&e.target.closest('.cover-spacer')){e.preventDefault();return}});const tool=document.createElement('div');tool.className='table-tools';tool.innerHTML='<span>Tabel</span><button type="button" data-table="rowAbove">+ Baris atas</button><button type="button" data-table="rowBelow">+ Baris bawah</button><button type="button" data-table="colLeft">+ Kolom kiri</button><button type="button" data-table="colRight">+ Kolom kanan</button><button type="button" data-table="deleteRow">Hapus baris</button><button type="button" data-table="deleteCol">Hapus kolom</button><button type="button" data-table="merge">Gabungkan sel</button><button type="button" data-table="split">Pisahkan sel</button>';toolbar.insertAdjacentElement('afterend',tool);const cellFocus=cell=>{if(!cell)return;cell.tabIndex=-1;cell.focus();const r=document.createRange(),s=getSelection();r.selectNodeContents(cell);r.collapse(true);s.removeAllRanges();s.addRange(r)};const merge=cell=>{const table=cell?.closest('table'),r=getSelection()?.rangeCount?getSelection().getRangeAt(0):null;if(!table||!r)return;const selected=cells(table).filter(x=>r.intersectsNode(x));if(selected.length<2)return toast('Blok minimal dua sel yang bersebelahan, lalu pilih Gabungkan sel.');const rows=[...new Set(selected.map(x=>x.parentElement))],minRow=Math.min(...rows.map(x=>x.rowIndex)),maxRow=Math.max(...rows.map(x=>x.rowIndex)),minCol=Math.min(...selected.map(x=>x.cellIndex)),maxCol=Math.max(...selected.map(x=>x.cellIndex));const first=table.rows[minRow]?.cells[minCol];if(!first)return;let content='';for(let ri=minRow;ri<=maxRow;ri++)for(let ci=maxCol;ci>=minCol;ci--){const item=table.rows[ri]?.cells[ci];if(item&&item!==first){content+=(content?' ':'')+item.innerHTML;item.remove()}}first.rowSpan=maxRow-minRow+1;first.colSpan=maxCol-minCol+1;first.innerHTML=content||first.innerHTML;cellFocus(first);save()};tool.addEventListener('click',e=>{const action=e.target.dataset.table,cell=getCell(),table=cell?.closest('table');if(!action||!cell||!table)return toast('Klik sel tabel terlebih dahulu.');const row=cell.parentElement,col=cell.cellIndex;if(action==='rowAbove'||action==='rowBelow'){const newRow=table.insertRow(action==='rowAbove'?row.rowIndex:row.rowIndex+1);for(let i=0;i<table.rows[0].cells.length;i++)newRow.insertCell().textContent='';cellFocus(newRow.cells[Math.min(col,newRow.cells.length-1)])}else if(action==='colLeft'||action==='colRight'){[...table.rows].forEach(r=>{const c=r.insertCell(action==='colLeft'?col:col+1);c.textContent=''});cellFocus(table.rows[row.rowIndex].cells[action==='colLeft'?col:col+1])}else if(action==='deleteRow'){if(table.rows.length<2)return toast('Tabel harus memiliki minimal satu baris.');const i=row.rowIndex;table.deleteRow(i);cellFocus(table.rows[Math.max(0,i-1)]?.cells[0])}else if(action==='deleteCol'){if(table.rows[0].cells.length<2)return toast('Tabel harus memiliki minimal satu kolom.');[...table.rows].forEach(r=>r.deleteCell(Math.min(col,r.cells.length-1)));cellFocus(table.rows[0].cells[0])}else if(action==='merge')merge(cell);else if(action==='split'){const rs=cell.rowSpan||1,cs=cell.colSpan||1;if(rs===1&&cs===1)return toast('Pilih sel yang sudah digabungkan.');cell.rowSpan=1;cell.colSpan=1;for(let ri=0;ri<rs;ri++){const target=table.rows[row.rowIndex+ri];for(let ci=0;ci<cs-(ri===0?1:0);ci++){const c=target.insertCell(Math.min(col+1,target.cells.length));c.textContent=''}}cellFocus(cell)}save()});const menuItems={File:[['Simpan','save'],['Cetak','print'],['Kembalikan template','reset']],Edit:[['Urungkan','undo'],['Ulangi','redo'],['Pilih semua','select']],Tampilan:[['Mode fokus','focus'],['Tampilkan toolbar','toolbar']],Sisipkan:[['Judul','heading'],['Teks','paragraph'],['Tabel','table'],['Foto','photo'],['Halaman','page']],Format:[['Tebal','bold'],['Miring','italic'],['Garis bawah','underline'],['Rata tengah','justifyCenter'],['Justify','justifyFull']],Alat:[['Perbarui daftar isi','toc'],['Hapus format','removeFormat']],Bantuan:[['Panduan editor','help']]};const popup=document.createElement('div');popup.className='docs-menu-popup hidden';bar.appendChild(popup);const close=()=>popup.classList.add('hidden');bar.querySelectorAll('[data-docs-menu]').forEach(button=>{if(button.dataset.docsMenu==='Print')return;button.onclick=e=>{e.stopPropagation();const name=button.dataset.docsMenu;popup.innerHTML=(menuItems[name]||[]).map(([label,action])=>`<button type="button" data-menu-action="${action}">${label}</button>`).join('');const rect=button.getBoundingClientRect(),host=bar.getBoundingClientRect();popup.style.left=(rect.left-host.left)+'px';popup.classList.toggle('hidden',false)}});popup.addEventListener('click',e=>{const a=e.target.dataset.menuAction;if(!a)return;const cmd={undo:'undo',redo:'redo',bold:'bold',italic:'italic',underline:'underline',justifyCenter:'justifyCenter',justifyFull:'justifyFull',removeFormat:'removeFormat'}[a];if(cmd){report.focus();document.execCommand(cmd,false,null)}else if(a==='save')$('#saveDetailedReport')?.click();else if(a==='print')bar.querySelector('.docs-print')?.click();else if(a==='reset')confirm('Kembalikan isi laporan ke template?')&&$('#resetDetailedReport')?.click();else if(a==='select'){const r=document.createRange(),s=getSelection();r.selectNodeContents(report);s.removeAllRanges();s.addRange(r)}else if(a==='focus')document.body.classList.toggle('document-focus');else if(a==='toolbar')toolbar.scrollIntoView({behavior:'smooth',block:'start'});else if(a==='heading'||a==='paragraph'||a==='table'||a==='photo'||a==='page')toolbar.querySelector(`[data-action="${a}"]`)?.click();else if(a==='toc')toolbar.querySelector('[data-action="toc"]')?.click();else if(a==='help')toast('Klik dan blok teks untuk memformat. Klik sel tabel, lalu gunakan panel Tabel untuk menambah, menghapus, atau menggabungkan sel.');save();close()});document.addEventListener('click',e=>{if(!bar.contains(e.target))close()});}
queueMicrotask(installDocsEditingBehaviour);
/* One-time signature assets shared by server logs, monthly sheets, documents, and printing. */
function installSharedSignatures(){const key='ops-shared-signatures';let assets={};try{assets=JSON.parse(localStorage.getItem(key)||'{}')}catch{}const save=()=>localStorage.setItem(key,JSON.stringify(assets));const img=(src,label)=>src?`<img class="shared-signature" src="${src}" alt="${label}">`:'';const apply=()=>{if(assets.paraf)data.server.forEach(r=>r[6]=assets.paraf);render();const room=$('#monthlyRoom')?.value||'Lantai 5';renderSheet(room);const doc=$('#monthlyDetailedDocument');if(doc){doc.querySelectorAll('.shared-signature').forEach(x=>x.remove());const signs=doc.querySelectorAll('.sign-grid>div');if(signs[0]&&assets.pelaksana)signs[0].insertAdjacentHTML('beforeend',img(assets.pelaksana,'Tanda tangan pelaksana'));if(signs[1]&&assets.approval)signs[1].insertAdjacentHTML('beforeend',img(assets.approval,'Tanda tangan approval'));}};const renderSheet=room=>{const names=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];const rows=Array.from({length:30},(_,i)=>{const day=i+1,date=new Date(2026,10,day),r=data.server.find(x=>x[1]===room&&Number(x[0].split('/')[0])===day),weekend=[0,6].includes(date.getDay());return `<tr class="${weekend?'weekend':''}"><td>${day}</td><td>${String(day).padStart(2,'0')}/11/2026</td><td>${names[date.getDay()]}, ${day} November 2026</td><td>${r?.[2]||''}</td><td>${r?.[3]||''}</td><td>${r?.[4]||''}</td><td>${r?.[5]==='Normal'?'✓':''}</td><td></td><td>${paraf(assets.paraf||r?.[6]||'')}</td></tr>`}).join('');if($('#monthlyTemperatureRows'))$('#monthlyTemperatureRows').innerHTML=rows};const settings=$('#settings .settings-grid');if(settings&&!$('#signatureManager'))settings.insertAdjacentHTML('afterbegin','<section class="panel signature-manager" id="signatureManager"><div class="signature-heading"><div><span class="eyebrow">SEKALI UNGGAH</span><h3>Paraf & tanda tangan</h3><p>Satu file berlaku otomatis di seluruh catatan suhu, laporan bulanan, dan dokumen cetak.</p></div><button type="button" class="outline danger" id="clearSignatures">Hapus aset</button></div><div class="signature-upload-grid"><label>Paraf pemeriksa<input type="file" accept="image/png,image/jpeg" data-signature="paraf"><span id="preview-paraf"></span></label><label>Tanda tangan pelaksana<input type="file" accept="image/png,image/jpeg" data-signature="pelaksana"><span id="preview-pelaksana"></span></label><label>Tanda tangan approval<input type="file" accept="image/png,image/jpeg" data-signature="approval"><span id="preview-approval"></span></label></div></section>');const previews=()=>['paraf','pelaksana','approval'].forEach(name=>{const target=$('#preview-'+name);if(target)target.innerHTML=assets[name]?img(assets[name],name):'<em>Belum diunggah</em>'});document.querySelectorAll('[data-signature]').forEach(input=>input.onchange=()=>{const file=input.files?.[0],name=input.dataset.signature;if(!file)return;if(file.size>2*1024*1024)return toast('Ukuran gambar maksimal 2 MB.');const reader=new FileReader();reader.onload=()=>{assets[name]=reader.result;save();previews();apply();toast('Tersimpan dan diterapkan ke seluruh laporan.');};reader.readAsDataURL(file)});$('#clearSignatures')?.addEventListener('click',()=>{if(!confirm('Hapus semua paraf dan tanda tangan yang tersimpan?'))return;assets={};save();previews();apply();toast('Aset paraf dan tanda tangan dihapus.');});$('#monthlyRoom')?.addEventListener('change',e=>renderSheet(e.target.value));const print=$('#monthlyPrint');if(print)print.onclick=()=>{const room=$('#monthlyRoom')?.value||'Lantai 5';const rows=Array.from({length:30},(_,i)=>{const day=i+1,date=new Date(2026,10,day),r=data.server.find(x=>x[1]===room&&Number(x[0].split('/')[0])===day),weekend=[0,6].includes(date.getDay());return `<tr class="${weekend?'weekend':''}"><td>${day}</td><td>${String(day).padStart(2,'0')}/11/2026</td><td>${date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</td><td>${r?.[2]||''}</td><td>${r?.[3]||''}</td><td>${r?.[4]||''}</td><td>${r?.[5]==='Normal'?'✓':''}</td><td></td><td>${paraf(assets.paraf||r?.[6]||'')}</td></tr>`}).join('');const w=open('','_blank');if(!w)return toast('Izinkan pop-up browser untuk mencetak.');w.document.write(`<style>@page{size:A4 portrait;margin:12mm}body{font:10px Arial;color:#172b4d}h1,p{text-align:center}table{border-collapse:collapse;width:100%}th,td{border:1px solid #334155;padding:5px;text-align:center}.weekend td{background:#ff2020!important}img{max-height:28px;max-width:65px;object-fit:contain}@media print{.weekend td{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style><h1>Pengecekan Bulanan Suhu Ruang Server</h1><p>${room} · November 2026</p><table><thead><tr><th>No.</th><th>Tanggal</th><th>Hari / Tanggal</th><th>Jam</th><th>Suhu</th><th>Kelembaban</th><th>Normal</th><th>Abnormal</th><th>Paraf</th></tr></thead><tbody>${rows}</tbody></table>`);w.document.close();setTimeout(()=>w.print(),350)};previews();apply()}
queueMicrotask(installSharedSignatures);
/* Docs/Sheets-inspired workspace controls: outline, ruler, zoom, menus, and table context actions. */
function installEnhancedDocsWorkspace(){const full=$('#monthlyFull'),report=$('#monthlyDetailedDocument'),bar=$('#docsMenuBar'),toolbar=$('#wordToolbar');if(!full||!report||!bar||full.dataset.enhanced)return;full.dataset.enhanced='1';full.classList.add('docs-enhanced');bar.insertAdjacentHTML('afterend','<div id="docsRuler" class="docs-ruler" aria-label="Penggaris dokumen"><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span><span>9</span><span>10</span><span>11</span><span>12</span><span>13</span><span>14</span><span>15</span></div>');const outline=document.createElement('aside');outline.id='docsOutline';outline.className='docs-outline';outline.innerHTML='<div><b>Outline dokumen</b><button type="button" title="Tutup outline">×</button></div><nav></nav>';report.before(outline);const refreshOutline=()=>{outline.querySelector('nav').innerHTML=[...report.querySelectorAll('h1,h2.section-heading,h3')].map((h,i)=>{h.id=h.id||'heading-'+i;return `<button type="button" data-jump="${h.id}" class="level-${h.tagName.toLowerCase()}">${h.textContent.trim().slice(0,48)}</button>`}).join('')||'<small>Tambahkan judul untuk membentuk outline.</small>'};refreshOutline();outline.onclick=e=>{if(e.target.matches('[data-jump]'))document.getElementById(e.target.dataset.jump)?.scrollIntoView({behavior:'smooth',block:'center'});if(e.target.closest('button[title]'))outline.classList.add('hidden')};toolbar.insertAdjacentHTML('afterbegin','<div class="toolbar-group docs-zoom"><select id="docsZoom" aria-label="Zoom"><option value=".85">85%</option><option value="1" selected>100%</option><option value="1.1">110%</option><option value="1.25">125%</option></select></div>');$('#docsZoom').onchange=e=>{report.style.setProperty('--paper-zoom',e.target.value);report.style.transform=`scale(${e.target.value})`;report.style.transformOrigin='top center';report.style.marginBottom=`${(Number(e.target.value)-1)*1040}px`};const choices={File:[['Simpan','save'],['Cetak','print'],['Halaman baru','page'],['Kembali ke template','reset']],Edit:[['Urungkan','undo'],['Ulangi','redo'],['Pilih semua','select'],['Cari & ganti','find']],Tampilan:[['Tampilkan outline','outline'],['Tampilkan penggaris','ruler'],['Mode fokus','focus']],Sisipkan:[['Judul','heading'],['Paragraf','paragraph'],['Tabel','table'],['Gambar','photo'],['Garis horizontal','rule'],['Batas halaman','page'],['Daftar isi','toc']],Format:[['Tebal','bold'],['Miring','italic'],['Garis bawah','underline'],['Rata kiri','justifyLeft'],['Tengah','justifyCenter'],['Rata kanan','justifyRight'],['Justify','justifyFull'],['Daftar berpoin','insertUnorderedList'],['Daftar bernomor','insertOrderedList']],Alat:[['Jumlah kata','words'],['Perbarui outline','outlineRefresh'],['Perbarui daftar isi','toc'],['Paraf & tanda tangan','signatures']],Bantuan:[['Pintasan keyboard','shortcuts'],['Panduan tabel','tableHelp']]};let panel=$('#docsActions');if(!panel){panel=document.createElement('div');panel.id='docsActions';panel.className='docs-actions hidden';bar.appendChild(panel)}const run=a=>{const cmd=['undo','redo','bold','italic','underline','justifyLeft','justifyCenter','justifyRight','justifyFull','insertUnorderedList','insertOrderedList'].includes(a)?a:null;if(cmd){report.focus();document.execCommand(cmd,false,null)}else if(a==='save')$('#saveDetailedReport')?.click();else if(a==='print')bar.querySelector('.docs-print')?.click();else if(a==='page')toolbar.querySelector('[data-action="page"]')?.click();else if(a==='heading'||a==='paragraph'||a==='table'||a==='photo')toolbar.querySelector(`[data-action="${a}"]`)?.click();else if(a==='rule'){document.execCommand('insertHorizontalRule');}else if(a==='toc')toolbar.querySelector('[data-action="toc"]')?.click();else if(a==='outline'){outline.classList.toggle('hidden')}else if(a==='ruler')$('#docsRuler')?.classList.toggle('hidden');else if(a==='focus')document.body.classList.toggle('document-focus');else if(a==='outlineRefresh'){refreshOutline();toast('Outline dokumen diperbarui.')}else if(a==='signatures'){show('settings');setTimeout(()=>$('#signatureManager')?.scrollIntoView({behavior:'smooth'}),100)}else if(a==='select'){const r=document.createRange(),s=getSelection();r.selectNodeContents(report);s.removeAllRanges();s.addRange(r)}else if(a==='find'){const find=prompt('Cari teks:'),replace=find!==null?prompt('Ganti dengan:',''):null;if(find&&replace!==null){report.innerHTML=report.innerHTML.split(find).join(replace);toast('Teks diperbarui.')}}else if(a==='words'){toast(`Jumlah kata: ${report.innerText.trim().split(/\s+/).filter(Boolean).length}`)}else if(a==='shortcuts'){toast('Ctrl+B tebal · Ctrl+I miring · Ctrl+U garis bawah · Ctrl+E tengah · Ctrl+J justify · Tab berpindah sel.')}else if(a==='tableHelp'){toast('Klik sel tabel untuk menampilkan operasi tambah/hapus baris & kolom, gabungkan, dan pisahkan sel.')}else if(a==='reset')confirm('Kembalikan dokumen ke template?')&&$('#resetDetailedReport')?.click();refreshOutline();panel.classList.add('hidden')};bar.querySelectorAll('[data-docs-menu]').forEach(b=>{if(b.dataset.docsMenu==='Print')return;b.onclick=e=>{e.stopPropagation();const list=choices[b.dataset.docsMenu]||[];panel.innerHTML=list.map(([label,a])=>`<button type="button" data-doc-action="${a}">${label}</button>`).join('');const r=b.getBoundingClientRect(),h=bar.getBoundingClientRect();panel.style.left=(r.left-h.left)+'px';panel.classList.remove('hidden')}});panel.onclick=e=>e.target.dataset.docAction&&run(e.target.dataset.docAction);document.addEventListener('click',e=>{if(!bar.contains(e.target))panel.classList.add('hidden')});report.addEventListener('contextmenu',e=>{const cell=e.target.closest('td,th');if(!cell)return;e.preventDefault();const old=$('#sheetContext');old?.remove();const menu=document.createElement('div');menu.id='sheetContext';menu.className='sheet-context';menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';menu.innerHTML='<b>Operasi tabel</b><button data-proxy="rowAbove">Sisipkan baris di atas</button><button data-proxy="rowBelow">Sisipkan baris di bawah</button><button data-proxy="colLeft">Sisipkan kolom kiri</button><button data-proxy="colRight">Sisipkan kolom kanan</button><button data-proxy="merge">Gabungkan sel</button><button data-proxy="deleteRow">Hapus baris</button><button data-proxy="deleteCol">Hapus kolom</button>';document.body.appendChild(menu);menu.onclick=x=>{const action=x.target.dataset.proxy;if(action){document.querySelector(`.table-tools [data-table="${action}"]`)?.click();menu.remove()}};setTimeout(()=>document.addEventListener('click',()=>menu.remove(),{once:true}),0)});}
queueMicrotask(installEnhancedDocsWorkspace);
function stabilizeDocsLayout(){const full=$('#monthlyFull'),bar=$('#docsMenuBar'),outline=$('#docsOutline'),ruler=$('#docsRuler');if(!full||!bar||full.dataset.stableLayout)return;full.dataset.stableLayout='1';outline?.classList.add('hidden');ruler?.classList.add('hidden');bar.querySelector('.docs-menu-popup')?.remove();const oldMenus=bar.querySelector('.docs-menus');if(!oldMenus)return;const menus=oldMenus.cloneNode(true);oldMenus.replaceWith(menus);const panel=$('#docsActions');const report=$('#monthlyDetailedDocument');const actions={File:[['Simpan perubahan','save'],['Cetak dokumen','print'],['Halaman baru','page'],['Kembalikan template','reset']],Edit:[['Urungkan','undo'],['Ulangi','redo'],['Pilih semua','select'],['Cari & ganti','find']],Tampilan:[['Tampilkan outline','outline'],['Tampilkan penggaris','ruler'],['Mode fokus','focus']],Sisipkan:[['Judul','heading'],['Teks','paragraph'],['Tabel','table'],['Foto','photo'],['Garis horizontal','rule'],['Halaman baru','page'],['Daftar isi','toc']],Format:[['Tebal','bold'],['Miring','italic'],['Garis bawah','underline'],['Rata kiri','justifyLeft'],['Tengah','justifyCenter'],['Rata kanan','justifyRight'],['Justify','justifyFull'],['Daftar berpoin','insertUnorderedList'],['Daftar bernomor','insertOrderedList']],Alat:[['Jumlah kata','words'],['Perbarui outline','outlineRefresh'],['Perbarui daftar isi','toc'],['Paraf & tanda tangan','signatures']],Bantuan:[['Pintasan keyboard','shortcuts'],['Panduan tabel','tableHelp']]};const invoke=a=>{if(['undo','redo','bold','italic','underline','justifyLeft','justifyCenter','justifyRight','justifyFull','insertUnorderedList','insertOrderedList'].includes(a)){report.focus();document.execCommand(a,false,null)}else if(a==='save')$('#saveDetailedReport')?.click();else if(a==='print')bar.querySelector('.docs-print')?.click();else if(a==='page'||a==='heading'||a==='paragraph'||a==='table'||a==='photo')toolbar.querySelector(`[data-action="${a==='page'?'page':a}"]`)?.click();else if(a==='rule'){report.focus();document.execCommand('insertHorizontalRule')}else if(a==='toc')toolbar.querySelector('[data-action="toc"]')?.click();else if(a==='outline')outline?.classList.toggle('hidden');else if(a==='ruler')ruler?.classList.toggle('hidden');else if(a==='focus')document.body.classList.toggle('document-focus');else if(a==='select'){const r=document.createRange(),s=getSelection();r.selectNodeContents(report);s.removeAllRanges();s.addRange(r)}else if(a==='find'){const f=prompt('Cari teks:'),g=f!==null?prompt('Ganti dengan:',''):null;if(f&&g!==null)report.innerHTML=report.innerHTML.split(f).join(g)}else if(a==='words')toast(`Jumlah kata: ${report.innerText.trim().split(/\s+/).filter(Boolean).length}`);else if(a==='outlineRefresh'){outline?.querySelector('nav')&&location.reload()}else if(a==='signatures'){show('settings');setTimeout(()=>$('#signatureManager')?.scrollIntoView({behavior:'smooth'}),100)}else if(a==='shortcuts')toast('Ctrl+B tebal · Ctrl+I miring · Ctrl+U garis bawah · Ctrl+E tengah · Ctrl+J justify.');else if(a==='tableHelp')toast('Klik sel tabel untuk operasi tambah/hapus baris atau kolom, merge, dan split.');else if(a==='reset')confirm('Kembalikan dokumen ke template?')&&$('#resetDetailedReport')?.click();panel?.classList.add('hidden')};menus.querySelectorAll('[data-docs-menu]').forEach(b=>{b.onclick=e=>{e.stopPropagation();const list=actions[b.dataset.docsMenu]||[];if(!list.length)return;panel.innerHTML=list.map(([t,a])=>`<button type="button" data-stable-action="${a}">${t}</button>`).join('');const r=b.getBoundingClientRect();panel.style.position='fixed';panel.style.top=(r.bottom+5)+'px';panel.style.left=Math.min(r.left,innerWidth-230)+'px';panel.classList.remove('hidden')}});panel.onclick=e=>e.target.dataset.stableAction&&invoke(e.target.dataset.stableAction)}
setTimeout(()=>{if(!$('#monthly.active-page'))return;try{stabilizeDocsLayout()}catch(error){console.warn('Tata letak editor dokumen tidak dapat distabilkan.',error)}},1800);
var toolbar;setTimeout(()=>{toolbar=$('#wordToolbar')},1700);
/* Google Docs-like image selection and proportional resizing. Dimensions are kept inline for save and print. */
function installDocumentImageResize(){const report=$('#monthlyDetailedDocument');if(!report||report.dataset.imageResizeReady)return;report.dataset.imageResizeReady='1';let selected=null,drag=null;const isDocumentImage=img=>!img.classList.contains('shared-signature')&&!img.classList.contains('paraf-img');const hostFor=img=>img.closest('figure.user-photo,.image-slot');const clear=()=>{selected?.classList.remove('image-selected');selected=null};const decorate=img=>{if(!isDocumentImage(img))return;const host=hostFor(img);if(!host||host.querySelector('.resize-handle'))return;host.classList.add('resizable-image');host.setAttribute('contenteditable','false');for(const dir of ['nw','n','ne','e','se','s','sw','w']){const handle=document.createElement('button');handle.type='button';handle.className=`resize-handle resize-${dir}`;handle.dataset.resize=dir;handle.setAttribute('aria-label',`Ubah ukuran gambar: ${dir}`);host.appendChild(handle)}};const decorateAll=()=>report.querySelectorAll('img').forEach(decorate);const select=img=>{const host=hostFor(img);if(!host)return;clear();selected=host;host.classList.add('image-selected')};report.addEventListener('click',e=>{const img=e.target.closest('img');if(img&&isDocumentImage(img)){e.preventDefault();select(img);return}if(!e.target.closest('.resizable-image'))clear()});report.addEventListener('pointerdown',e=>{const handle=e.target.closest('.resize-handle');if(!handle)return;const host=handle.closest('.resizable-image'),img=host?.querySelector('img');if(!host||!img)return;e.preventDefault();e.stopPropagation();select(img);const rect=img.getBoundingClientRect(),ratio=rect.width/Math.max(rect.height,1);drag={host,img,dir:handle.dataset.resize,startX:e.clientX,startY:e.clientY,startWidth:rect.width,ratio,max:Math.min(680,host.closest('.formal-page')?.clientWidth-60||680)};handle.setPointerCapture?.(e.pointerId)});window.addEventListener('pointermove',e=>{if(!drag)return;const {dir,startX,startY,startWidth,ratio,max,img,host}=drag;let delta=0;if(dir.includes('e'))delta=e.clientX-startX;else if(dir.includes('w'))delta=startX-e.clientX;else if(dir.includes('s'))delta=(e.clientY-startY)*ratio;else if(dir.includes('n'))delta=(startY-e.clientY)*ratio;const width=Math.round(Math.max(90,Math.min(max,startWidth+delta)));img.style.width=width+'px';img.style.height='auto';host.style.width=width+'px'});window.addEventListener('pointerup',()=>{if(drag){toast('Ukuran gambar diperbarui. Klik Simpan perubahan untuk menyimpan.');drag=null}});document.addEventListener('keydown',e=>{if(!selected)return;if(e.key==='Escape')clear();if((e.key==='Delete'||e.key==='Backspace')&&document.activeElement?.tagName!=='INPUT'){e.preventDefault();if(confirm('Hapus gambar yang dipilih?')){selected.remove();clear()}}});document.addEventListener('click',e=>{if(!e.target.closest('#monthlyDetailedDocument')&&!e.target.closest('.resize-handle'))clear()});$('#saveDetailedReport')?.addEventListener('click',()=>{report.querySelectorAll('.resize-handle').forEach(x=>x.remove());report.querySelectorAll('.image-selected').forEach(x=>x.classList.remove('image-selected'));setTimeout(decorateAll,0)},true);decorateAll();new MutationObserver(decorateAll).observe(report,{childList:true,subtree:true})}
queueMicrotask(installDocumentImageResize);
/* A document-level history is required because browser contenteditable history does
   not include asynchronous uploads. This records text, images, deletion and resize. */
function installDocumentHistory(){const report=$('#monthlyDetailedDocument'),panel=$('#docsActions'),toolbar=$('#wordToolbar');if(!report||report.dataset.historyReady)return;report.dataset.historyReady='1';let entries=[],index=-1,restoring=false,timer=0;const snapshot=()=>{const clone=report.cloneNode(true);clone.querySelectorAll('.resize-handle').forEach(x=>x.remove());clone.querySelectorAll('.image-selected').forEach(x=>x.classList.remove('image-selected'));return clone.innerHTML};const record=()=>{if(restoring)return;clearTimeout(timer);timer=setTimeout(()=>{const state=snapshot();if(entries[index]===state)return;entries=entries.slice(0,index+1);entries.push(state);if(entries.length>80)entries.shift();index=entries.length-1},180)};const restore=next=>{if(next<0||next>=entries.length)return toast(next<0?'Tidak ada perubahan sebelumnya.':'Tidak ada perubahan berikutnya.');restoring=true;index=next;report.innerHTML=entries[index];setTimeout(()=>{restoring=false;report.querySelectorAll('img').forEach(img=>img.dispatchEvent(new Event('load')))},0);toast(next<index?'':'Riwayat dokumen dipulihkan.');return true};const undo=()=>restore(index-1);const redo=()=>restore(index+1);window.opsDocumentHistory={undo,redo,record};entries=[snapshot()];index=0;report.addEventListener('input',record);report.addEventListener('change',()=>setTimeout(record,100));new MutationObserver(record).observe(report,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['src','class','style']});document.addEventListener('keydown',e=>{if(!report.contains(document.activeElement)&&!document.getSelection()?.anchorNode?.parentElement?.closest?.('#monthlyDetailedDocument'))return;if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo()}else if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='y'){e.preventDefault();redo()}});panel?.addEventListener('click',e=>{const action=e.target.dataset.stableAction||e.target.dataset.docAction;if(action==='undo'||action==='redo'){e.preventDefault();e.stopImmediatePropagation();action==='undo'?undo():redo()}},true);toolbar?.querySelectorAll('[data-command="undo"],[data-command="redo"]').forEach(button=>button.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();button.dataset.command==='undo'?undo():redo()},true));$('#saveDetailedReport')?.addEventListener('click',record,true)}
queueMicrotask(installDocumentHistory);
function installCompactMonthlyPrint(){const button=$('#monthlyPrint');if(!button||button.dataset.compactPrint)return;button.dataset.compactPrint='1';button.onclick=()=>{const room=$('#monthlyRoom')?.value||'Lantai 5';const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];const rows=Array.from({length:30},(_,i)=>{const day=i+1,date=new Date(2026,10,day),row=data.server.find(x=>x[1]===room&&Number(x[0].split('/')[0])===day),weekend=[0,6].includes(date.getDay());return `<tr class="${weekend?'weekend':''}"><td>${day}</td><td>${String(day).padStart(2,'0')}/11/2026</td><td>${days[date.getDay()]}, ${day} November 2026</td><td>${row?.[2]||''}</td><td>${row?.[3]||''}</td><td>${row?.[4]||''}</td><td>${row?.[5]==='Normal'?'✓':''}</td><td></td><td>${paraf(row?.[6]||'')}</td></tr>`}).join('');const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><title>Pengecekan Suhu ${room}</title><style>@page{size:A4 portrait;margin:9mm 12mm}*{box-sizing:border-box}body{margin:0;font:8px Arial;color:#111;width:186mm}h1{font-size:14px;text-align:center;margin:0 0 3px}p{text-align:center;font-size:9px;margin:0 0 7px}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #444;text-align:center;vertical-align:middle;padding:1.2mm .7mm;line-height:1.05}th{background:#a9aaac;font-weight:700}td{height:5.5mm}.weekend td{background:#ff2020!important}th:nth-child(1),td:nth-child(1){width:5%}th:nth-child(2),td:nth-child(2){width:11%}th:nth-child(3),td:nth-child(3){width:23%}th:nth-child(4),td:nth-child(4){width:8%}th:nth-child(5),td:nth-child(5){width:17%}th:nth-child(6),td:nth-child(6){width:12%}th:nth-child(7),td:nth-child(7),th:nth-child(8),td:nth-child(8){width:8%}th:nth-child(9),td:nth-child(9){width:8%}img{max-width:15mm;max-height:6mm;object-fit:contain}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>Pengecekan Bulanan Suhu Ruang Server</h1><p>${room} · November 2026 · Suhu ideal 18°C–27°C</p><table><thead><tr><th>No.</th><th>Tanggal</th><th>Hari / Tanggal</th><th>Jam</th><th>Suhu</th><th>Kelembaban</th><th>Normal</th><th>Abnormal</th><th>Paraf</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);win.document.close();setTimeout(()=>win.print(),350)}}
queueMicrotask(installCompactMonthlyPrint);
function installMonthlyTemplate(){const sheet=$('#monthlyTemperature'),rows=$('#monthlyTemperatureRows'),button=$('#monthlyPrint');if(!sheet||!rows||sheet.dataset.templateReady)return;sheet.dataset.templateReady='1';sheet.classList.add('monthly-template');const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];const key='ops-monthly-leave-days';let leave={};try{leave=JSON.parse(localStorage.getItem(key)||'{}')}catch{}const control=document.createElement('div');control.id='monthlyPeriodControls';control.innerHTML=`<label>Periode <select id="monthlyMonth">${months.map((m,i)=>`<option value="${i}" ${i===10?'selected':''}>${m}</option>`).join('')}</select></label><select id="monthlyYear">${[2025,2026,2027,2028].map(y=>`<option ${y===2026?'selected':''}>${y}</option>`).join('')}</select><label>Tanggal <select id="monthlyLeaveDay"></select></label><select id="monthlyLeaveStatus"><option value="leave">Cuti / Izin (kuning)</option><option value="work">Hari kerja normal</option></select><button type="button" id="applyMonthlyLeave">Terapkan</button>`;sheet.before(control);const getPeriod=()=>({month:Number($('#monthlyMonth').value),year:Number($('#monthlyYear').value),room:$('#monthlyRoom')?.value||'Lantai 5'});const daysIn=()=>new Date(getPeriod().year,getPeriod().month+1,0).getDate();const leaveKey=(day)=>{const p=getPeriod();return `${p.room}-${p.year}-${p.month}-${day}`};const formatDate=(date)=>date.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});const updateDayOptions=()=>{$('#monthlyLeaveDay').innerHTML=Array.from({length:daysIn()},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('')};const renderTemplate=()=>{const p=getPeriod(),total=daysIn();$('#sheetPeriod').textContent=`${months[p.month]} ${p.year}`;sheet.querySelector('.sheet-title h2').textContent=`Pengecekan Bulanan Suhu Ruang Server (${p.room})`;const readings=data.server.filter(r=>r[1]===p.room);rows.innerHTML=Array.from({length:total},(_,i)=>{const day=i+1,date=new Date(p.year,p.month,day),dateText=`${String(day).padStart(2,'0')}/${String(p.month+1).padStart(2,'0')}/${p.year}`,record=readings.find(r=>r[0]===dateText),isLeave=!!leave[leaveKey(day)],weekend=[0,6].includes(date.getDay());return `<tr class="${isLeave?'leave-row':weekend?'weekend':''}" data-day="${day}" title="Klik dua kali untuk tandai atau hapus Cuti/Izin"><td>${day}</td><td>${dateText}</td><td>${formatDate(date)}</td><td>${record?.[2]||''}</td><td>${record?.[3]||''}</td><td>${record?.[4]||''}</td><td>${record?.[5]==='Normal'?'✓':''}</td><td>${record&&record[5]!=='Normal'?'✓':''}</td><td>${record?paraf(record[6]):''}</td></tr>`}).join('');let approval=sheet.querySelector('.monthly-approval');if(!approval){approval=document.createElement('table');approval.className='monthly-approval';sheet.appendChild(approval)}approval.innerHTML=`<thead><tr><th colspan="2">Catatan</th><th>Pengecekan di Server</th><th>Approval</th></tr></thead><tbody>${Array.from({length:5},(_,i)=>`<tr class="note-row"><td class="note-number">${i+1}</td><td contenteditable="true"></td>${i===0?'<td rowspan="5" class="signature-cell">Rifqi Muhammad A<small>Tgl : ................................</small></td><td rowspan="5" class="signature-cell">Yuna Sukmana<small>Tgl : ................................</small></td>':''}</tr>`).join('')}</tbody>`};const persist=()=>localStorage.setItem(key,JSON.stringify(leave));const toggleDay=day=>{const id=leaveKey(day);leave[id]?delete leave[id]:leave[id]=true;persist();renderTemplate();toast(leave[id]?'Ditandai Cuti / Izin.':'Penanda Cuti / Izin dihapus.')};$('#monthlyMonth').onchange=()=>{updateDayOptions();renderTemplate()};$('#monthlyYear').onchange=()=>{updateDayOptions();renderTemplate()};$('#monthlyRoom')?.addEventListener('change',renderTemplate);$('#applyMonthlyLeave').onclick=()=>{const day=Number($('#monthlyLeaveDay').value),id=leaveKey(day);if($('#monthlyLeaveStatus').value==='leave')leave[id]=true;else delete leave[id];persist();renderTemplate();toast('Status hari diperbarui.');};rows.addEventListener('dblclick',e=>{const row=e.target.closest('tr[data-day]');if(row)toggleDay(Number(row.dataset.day))});button.onclick=()=>{const p=getPeriod(),copy=sheet.cloneNode(true);copy.querySelectorAll('[contenteditable]').forEach(x=>x.removeAttribute('contenteditable'));const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><title>Pengecekan ${p.room}</title><style>@page{size:A4 portrait;margin:9mm 12mm}body{margin:0;font:7.5pt Arial;color:#111;width:186mm}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #555;text-align:center;vertical-align:middle;padding:.75mm;line-height:1.05}.monthly-table th{background:#aaa}.monthly-table td{height:4.8mm}.leave-row td{background:#fff700!important}.weekend td{background:#ff2020!important}.monthly-approval{font-size:7pt;margin-top:3mm}.monthly-approval .note-row td{height:4.8mm}.monthly-approval td:nth-child(2){text-align:left}h2{text-align:center;font-size:14pt;margin:0 0 3mm}.sheet-subtitle,.sheet-title p{display:none}img{max-width:11mm;max-height:4.5mm;object-fit:contain}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>${copy.innerHTML}</body></html>`);win.document.close();setTimeout(()=>win.print(),350)};updateDayOptions();renderTemplate()}
queueMicrotask(installMonthlyTemplate);
setTimeout(()=>$('#monthlyTemperature .monthly-notes')?.remove(),3300);
function refreshErpMonitor(module){
  if(module!=='request'&&module!=='reimburse')return;
  const stats=document.querySelectorAll('#'+module+' .erp-monitor-stats b');
  if(stats.length<3)return;
  const records=data[module];
  const counts=[records.length,records.filter(row=>row[5]==='Menunggu').length,records.filter(row=>row[5]==='Disetujui').length];
  counts.forEach((count,index)=>{if(stats[index].textContent!==String(count))stats[index].textContent=count;});
}

function orderedReportRows(module,records){
  const {date,number,time,ordered}=opsTableSort;
  const field=i=>item=>item.row[i];
  const columns={
    reimburse:[field(0),item=>date(item.row[1]),field(2),field(3),item=>number(item.row[4]),field(5)],
    request:[field(0),item=>date(item.row[1]),field(2),item=>number(item.row[3]),field(4),field(5)],
    work:[item=>date(item.row[0]),field(1),field(2),field(3),field(4)],
    server:[item=>item.ordinal,item=>date(item.row[0]),field(1),item=>time(item.row[2]),item=>number(item.row[3]),item=>number(item.row[4]),field(5)]
  };
  if(!columns[module])return records;
  if(module==='server')records.forEach((item,i)=>item.ordinal=i+1);
  const statusFilter=document.querySelector('[data-erp-filter="'+module+'"] button.active')?.dataset.status;
  if(statusFilter&&statusFilter!=='all')records=records.filter(({row})=>String(row[5]).toLowerCase().includes(statusFilter));
  return ordered(module+'Rows',records,columns[module]);
}
function installOperationalPagination(){if(document.body.dataset.operationalPagination)return;document.body.dataset.operationalPagination='1';const monthNames=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],monthLookup={jan:0,januari:0,feb:1,februari:1,mar:2,maret:2,apr:3,april:3,mei:4,may:4,jun:5,juni:5,jul:6,juli:6,agu:7,agustus:7,aug:7,sep:8,september:8,okt:9,oktober:9,oct:9,nov:10,november:10,des:11,desember:11,dec:11},pageSize=15,pages={attendance:1,work:1,server:1,reimburse:1,request:1};const parsePeriod=value=>{const text=String(value||'').toLowerCase(),numeric=text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);if(numeric)return{month:Number(numeric[2])-1,year:Number(numeric[3])};const year=Number((text.match(/(20\d{2})/)||[])[1]);const key=Object.keys(monthLookup).find(item=>new RegExp(`\\b${item}\\b`).test(text));return Number.isFinite(year)&&key!==undefined?{month:monthLookup[key],year}:null};const latestPeriod=rows=>{const found=rows.map(row=>parsePeriod(row[1]||row[0])).filter(Boolean).sort((a,b)=>b.year-a.year||b.month-a.month)[0];return found||{month:10,year:2026}};const optionMonths=(selected)=>monthNames.map((name,index)=>`<option value="${index}" ${index===selected?'selected':''}>${name}</option>`).join('');const optionYears=(selected,rows)=>{const years=[2025,2026,2027,2028,...rows.map(row=>parsePeriod(row[1]||row[0])?.year).filter(Boolean)];return [...new Set(years)].sort((a,b)=>a-b).map(year=>`<option value="${year}" ${year===selected?'selected':''}>${year}</option>`).join('')};const setupFilters=(module,withCategories=false)=>{const section=$(`#${module}`),filter=section?.querySelector('.filter');if(!filter)return;const period=latestPeriod(data[module]);filter.innerHTML=`<input placeholder="${module==='attendance'?'Cari nama karyawan...':'Cari judul / kategori...'}" class="search" data-list-search="${module}">${withCategories?`<select data-work-category><option value="">Semua kategori</option>${['Server','Network','Access Control','IP-PBX','CCTV','Lain-lain'].map(category=>`<option>${category}</option>`).join('')}</select>`:''}<label class="period-label">Bulan <select data-period-month="${module}">${optionMonths(period.month)}</select></label><label class="period-label">Tahun <select data-period-year="${module}">${optionYears(period.year,data[module])}</select></label>`};setupFilters('attendance');setupFilters('work',true);const rowHTML={attendance:(row,index)=>`<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${status(row[4])}</td><td>${edit('attendance',index)}</td></tr>`,work:(row,index)=>`<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td>${edit('work',index)}</td></tr>`,server:(row,index,ordinal)=>`<tr data-ordinal="${ordinal}"><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td>${status(row[5])}</td><td>${paraf(row[6]||'')}</td><td>${edit('server',index)}</td></tr>`,reimburse:(row,index)=>letterTableRow('reimburse',row,index),request:(row,index)=>letterTableRow('request',row,index)};const filterRows=module=>{let rows=data[module].map((row,index)=>({row,index}));const section=$(`#${module}`),search=section?.querySelector(`[data-list-search="${module}"]`)?.value.trim().toLowerCase()||'';if(search)rows=rows.filter(({row})=>row.join(' ').toLowerCase().includes(search));const month=section?.querySelector(`[data-period-month="${module}"]`),year=section?.querySelector(`[data-period-year="${module}"]`);if(month&&year)rows=rows.filter(({row})=>{const date=parsePeriod(module==='attendance'?row[1]:row[0]);return date&&date.month===Number(month.value)&&date.year===Number(year.value)});if(module==='work'){const category=section?.querySelector('[data-work-category]')?.value;if(category)rows=rows.filter(({row})=>row[1]===category)}return rows};const renderPager=(module,total)=>{const section=$(`#${module}`),existing=section?.querySelector('.data-pagination');if(!section)return;const totalPages=Math.ceil(total/pageSize)||1;if(existing)existing.remove();if(total<=pageSize)return;const current=Math.min(pages[module],totalPages);pages[module]=current;const pager=document.createElement('nav');pager.className='data-pagination';pager.setAttribute('aria-label','Navigasi halaman');pager.innerHTML=`<button type="button" data-page-module="${module}" data-page-number="${current-1}" ${current===1?'disabled':''}>‹ Sebelumnya</button>${Array.from({length:totalPages},(_,i)=>`<button type="button" data-page-module="${module}" data-page-number="${i+1}" class="${i+1===current?'active':''}" aria-label="Halaman ${i+1}">${i+1}</button>`).join('')}<button type="button" data-page-module="${module}" data-page-number="${current+1}" ${current===totalPages?'disabled':''}>Berikutnya ›</button>`;section.querySelector('.table-wrap')?.after(pager)};
  // Rendering a single sort/filter should not redraw other tables or trigger
  // the legacy observer that detects a replacement by the base renderer.
  const observers=new Map();
  const renderPaged=module=>{
    if(module==='attendance'&&$('#attendanceRows')?.dataset.calendar)return;
    if(module==='work'&&window.__opsUsePagedWorkTable)return;
    const target=$('#'+module+'Rows');
    if(!target)return;
    refreshErpMonitor(module);
    const rows=orderedReportRows(module,filterRows(module));
    pages[module]=Math.max(1,Math.min(pages[module],Math.ceil(rows.length/pageSize)));
    const start=(pages[module]-1)*pageSize;
    target.innerHTML=rows.slice(start,start+pageSize)
      .map(({row,index,ordinal})=>rowHTML[module](row,index,ordinal)).join('')||
      `<tr><td colspan="${{attendance:6,work:6,server:9,reimburse:7,request:7}[module]}" class="empty-table">Tidak ada data pada periode ini.</td></tr>`;
    observers.get(module)?.takeRecords();
    renderPager(module,rows.length);
  };
  const reorder=module=>{pages[module]=1;renderPaged(module);};
  document.addEventListener('input',event=>{
    if(event.target.matches('[data-list-search]'))reorder(event.target.dataset.listSearch);
  });
  document.addEventListener('change',event=>{
    const target=event.target,periodModule=target.dataset.periodMonth||target.dataset.periodYear;
    if(periodModule)reorder(periodModule);
    if(target.matches('[data-work-category]'))reorder('work');
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-page-module]');
    if(!button||button.disabled)return;
    pages[button.dataset.pageModule]=Number(button.dataset.pageNumber);
    renderPaged(button.dataset.pageModule);
  });
  for(const module of ['request','reimburse','server']){
    const id=module+'Rows';
    queueMicrotask(()=>opsTableSort.bind(id,()=>reorder(module)));
  }
  document.addEventListener('click',event=>{
    const module=event.target.closest('[data-erp-filter] button')?.closest('[data-erp-filter]').dataset.erpFilter;
    if(module)reorder(module);
  });
  for(const module of Object.keys(pages)){
    const body=$('#'+module+'Rows');
    if(!body)continue;
    const observer=new MutationObserver(()=>renderPaged(module));
    observers.set(module,observer);
    observer.observe(body,{childList:true});
    renderPaged(module);
  }
}
queueMicrotask(installOperationalPagination);
function installOnePageMonthlyPrint(){const sheet=$('#monthlyTemperature'),rows=$('#monthlyTemperatureRows'),button=$('#monthlyPrint');if(!sheet||!rows||!button)return;const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];const formatDates=()=>{const month=Number($('#monthlyMonth')?.value||10),year=Number($('#monthlyYear')?.value||2026);rows.querySelectorAll('tr[data-day]').forEach(row=>{const day=Number(row.dataset.day),date=new Date(year,month,day);row.cells[2].textContent=`${days[date.getDay()]}, ${day} ${months[month]} ${year}`})};const setColumns=target=>{const table=target.querySelector('.monthly-table');if(!table)return;table.querySelector('colgroup')?.remove();table.insertAdjacentHTML('afterbegin','<colgroup><col style="width:5%"><col style="width:11%"><col style="width:28%"><col style="width:7%"><col style="width:14%"><col style="width:10%"><col style="width:8%"><col style="width:8%"><col style="width:9%"></colgroup>')};setColumns(sheet);formatDates();new MutationObserver(()=>requestAnimationFrame(()=>{setColumns(sheet);formatDates()})).observe(rows,{childList:true});['monthlyMonth','monthlyYear','applyMonthlyLeave','monthlyRoom'].forEach(id=>$('#'+id)?.addEventListener(id==='applyMonthlyLeave'?'click':'change',()=>setTimeout(formatDates,0)));button.onclick=()=>{formatDates();setColumns(sheet);const p={room:$('#monthlyRoom')?.value||'Lantai 5',month:Number($('#monthlyMonth')?.value||10),year:Number($('#monthlyYear')?.value||2026)},copy=sheet.cloneNode(true);copy.querySelectorAll('[contenteditable]').forEach(node=>node.removeAttribute('contenteditable'));const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pengecekan ${p.room}</title><style>@page{size:A4 portrait;margin:8mm 12mm}html,body{width:186mm;height:281mm;margin:0;overflow:hidden}*{box-sizing:border-box}body{font:6.2pt Arial,sans-serif;color:#111}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #555;text-align:center;vertical-align:middle;line-height:1;padding:.4mm .45mm}.monthly-table th{height:5mm;background:#aaa;font-size:6.2pt;font-weight:700}.monthly-table td{height:4.25mm;font-size:6.2pt;white-space:nowrap}.monthly-table th:nth-child(3),.monthly-table td:nth-child(3){white-space:nowrap;font-size:5.9pt}.monthly-table th small{font-size:5.2pt}.leave-row td{background:#fff700!important}.weekend td{background:#ff2020!important}.monthly-approval{font-size:6pt;margin-top:2mm}.monthly-approval th,.monthly-approval td{padding:.45mm}.monthly-approval .note-row td{height:4.25mm}.monthly-approval td:nth-child(2){text-align:left}.monthly-approval .signature-cell{vertical-align:bottom;font-weight:700}h2{text-align:center;font-size:11pt;margin:0 0 1.5mm}.sheet-subtitle,.sheet-title p{display:none}img{max-width:10mm;max-height:4mm;object-fit:contain}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.monthly-table tr,.monthly-approval tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body>${copy.innerHTML}</body></html>`);win.document.close();setTimeout(()=>win.print(),350)}}
queueMicrotask(installOnePageMonthlyPrint);
function stabilizeMonthlyViews(){const tabs=$('.monthly-tabs'),monthly=$('#monthly'),views={temperature:$('#monthlyTemperature'),worklog:$('#monthlyWork'),full:$('#monthlyFull')};if(!tabs||!monthly||Object.values(views).some(view=>!view)||tabs.dataset.viewsStable)return;tabs.dataset.viewsStable='1';const activate=view=>{Object.entries(views).forEach(([name,panel])=>panel.classList.toggle('hidden',name!==view));tabs.querySelectorAll('[data-month-view]').forEach(tab=>tab.classList.toggle('active',tab.dataset.monthView===view));document.body.classList.toggle('document-editor-mode',view==='full');if(view!=='full')monthly.scrollIntoView({block:'start'})};tabs.addEventListener('click',event=>{const tab=event.target.closest('[data-month-view]');if(!tab)return;activate(tab.dataset.monthView)});$('#exitDocumentMode')?.addEventListener('click',()=>activate('temperature'));activate('temperature')}
setTimeout(stabilizeMonthlyViews,4200);
function installReadableMonthlyFooter(){const sheet=$('#monthlyTemperature'),button=$('#monthlyPrint');if(!sheet||!button)return;const prepare=target=>{const table=target.querySelector('.monthly-approval');if(!table)return;table.setAttribute('aria-label','Catatan dan persetujuan pemeriksaan suhu');table.querySelectorAll('.note-row td:nth-child(2)').forEach(cell=>cell.setAttribute('aria-label','Isi catatan pemeriksaan'));};prepare(sheet);new MutationObserver(()=>prepare(sheet)).observe(sheet,{childList:true,subtree:true});button.addEventListener('click',()=>prepare(sheet))}
queueMicrotask(installReadableMonthlyFooter);
function ensureMonthlyPrintFooterStyles(){const sheet=$('#monthlyTemperature');if(!sheet||$('#monthlyPrintFooterStyles'))return;sheet.insertAdjacentHTML('beforeend','<style id="monthlyPrintFooterStyles">@media print{.monthly-approval{font-size:7.2pt!important;margin-top:2.5mm!important}.monthly-approval th,.monthly-approval td{padding:.55mm!important}.monthly-approval .note-row td{height:5mm!important}.monthly-approval .signature-cell{padding:1.2mm!important;white-space:nowrap}.monthly-approval .signature-cell small{font-size:6.5pt!important}}</style>')}
setTimeout(ensureMonthlyPrintFooterStyles,4350);
function installTemperaturePhotoImport(){const section=$('#server'),actions=section?.querySelector('.section-title>div:last-child');if(!section||!actions||$('#scanTemperaturePhoto'))return;actions.insertAdjacentHTML('beforeend','<label class="outline photo-import" id="scanTemperaturePhoto">▣ Baca foto suhu<input type="file" accept="image/*" capture="environment" hidden></label>');const fileInput=$('#scanTemperaturePhoto input');const loadOcr=()=>new Promise((resolve,reject)=>{if(window.Tesseract)return resolve(window.Tesseract);const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';script.onload=()=>resolve(window.Tesseract);script.onerror=()=>reject(new Error('Pustaka OCR tidak dapat dimuat.'));document.head.appendChild(script)});const num=value=>Number(String(value).replace(',','.'));const readValues=text=>{const values=(text.match(/\d+(?:[.,]\d+)?/g)||[]).map(num),explicitTemp=text.match(/(?:temp(?:erature)?|°\s*c)[^\d]{0,12}(\d+(?:[.,]\d+)?)/i),explicitHumidity=text.match(/(?:hum(?:idity)?|rh|%)[^\d]{0,12}(\d+(?:[.,]\d+)?)/i),temp=explicitTemp?num(explicitTemp[1]):values.find(value=>value>=15&&value<=45),humidity=explicitHumidity?num(explicitHumidity[1]):[...values].reverse().find(value=>value>=30&&value<=100),names={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11},dateMatch=text.toLowerCase().match(/(\d{1,2})\s*(jan\w*|feb\w*|mar\w*|apr\w*|mei|jun\w*|jul\w*|agu\w*|sep\w*|okt\w*|nov\w*|des\w*)\s*(20\d{2})/),timeMatch=text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);let date='';if(dateMatch){const key=Object.keys(names).find(item=>dateMatch[2].startsWith(item));date=`${dateMatch[3]}-${String(names[key]+1).padStart(2,'0')}-${dateMatch[1].padStart(2,'0')}`}return{temp:temp===undefined?'':String(temp),humidity:humidity===undefined?'':String(humidity),date,time:timeMatch?`${timeMatch[1].padStart(2,'0')}:${timeMatch[2]}`:''}};fileInput.onchange=async()=>{const file=fileInput.files?.[0];if(!file)return;const source=URL.createObjectURL(file);try{toast('Membaca angka suhu dan kelembaban dari foto…');const OCR=await loadOcr(),result=await OCR.recognize(file,'eng',{logger:item=>{if(item.status==='recognizing text'&&item.progress>.86)toast('Memeriksa hasil OCR…')}}),values=readValues(result.data.text);modal('server');const form=$('#formFields'),date=form.querySelector('input[type="date"]'),time=form.querySelector('input[type="time"]'),numbers=form.querySelectorAll('input[type="number"]');if(values.date)date.value=values.date;if(values.time)time.value=values.time;if(values.temp)numbers[0].value=values.temp;if(values.humidity)numbers[1].value=values.humidity;form.insertAdjacentHTML('beforeend',`<div class="ocr-review"><img src="${source}" alt="Foto alat ukur yang diunggah"><div><b>Hasil pembacaan foto</b><p>Suhu: ${values.temp||'belum terbaca'} °C · Kelembaban: ${values.humidity||'belum terbaca'} %</p><small>Periksa dan koreksi angka pada form sebelum menyimpan. OCR dapat keliru pada foto yang gelap atau silau.</small></div></div>`);toast('Draf hasil pembacaan siap diperiksa.');}catch(error){toast('Foto diunggah, tetapi OCR belum berhasil. Isi form secara manual atau gunakan foto lebih jelas.');console.warn(error)}finally{fileInput.value=''}}}
queueMicrotask(installTemperaturePhotoImport);
function installReimbursementPrint(){const section=$('#reimburse'),actions=section?.querySelector('.section-title');if(!section||!actions||$('#reimbursementPrint'))return;actions.insertAdjacentHTML('beforeend','<button type="button" class="outline" id="reimbursementPrint">⎙ Cetak formulir reimbursement</button>');const printReimbursement=()=>{const rows=data.reimburse.map((row,index)=>`<tr><td>${index+1}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td>${esc(row[5])}</td></tr>`).join('');const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak formulir.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Pengajuan Reimbursement</title><style>@page{size:A4 portrait;margin:18mm}body{font:11pt Arial;color:#111;line-height:1.45}h1{text-align:center;font-size:15pt;margin:0 0 20px;text-transform:uppercase}.letterhead{border-bottom:2px solid #1e3a67;margin-bottom:18px;padding-bottom:8px}.letterhead b{font-size:13pt}.to{margin:18px 0}.to p{margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #444;padding:7px;vertical-align:top}th{background:#e8edf5;text-align:center;font-size:10pt}.total{text-align:right;font-weight:700;margin:14px 0 36px}.signature{width:230px;margin-left:auto;text-align:center}.signature .space{height:62px}small{color:#555}</style></head><body><div class="letterhead"><b>OPS Report</b><br><small>Form Pengajuan Reimbursement Operasional</small></div><h1>Pengajuan Reimbursement</h1><div class="to"><p>Kepada Yth.</p><p><b>Manajer Terkait</b></p><p>di Tempat</p></div><p>Dengan hormat, berikut rincian pengajuan reimbursement periode ${new Date().toLocaleDateString('id-ID',{month:'long',year:'numeric'})} untuk dapat diproses.</p><table><thead><tr><th>No.</th><th>Tanggal</th><th>Pemohon</th><th>Keterangan</th><th>Total</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table><p class="total">Total pengajuan: ${esc(data.reimburse.reduce((sum,row)=>sum+(Number(String(row[4]).replace(/\D/g,''))||0),0).toLocaleString('id-ID',{style:'currency',currency:'IDR'}))}</p><p>Demikian pengajuan ini dibuat dengan sebenar-benarnya. Atas perhatian dan persetujuannya, terima kasih.</p><div class="signature">Pemohon,<div class="space"></div><b>Rifqi Muhammad Athallah</b><br><small>Tgl: ................................</small></div></body></html>`);win.document.close();setTimeout(()=>win.print(),350)};$('#reimbursementPrint').onclick=printReimbursement;document.addEventListener('click',event=>{const button=event.target.closest('[data-print="reimburse"],#reimburse .print-row');if(!button)return;event.preventDefault();event.stopImmediatePropagation();printReimbursement()},true)}
queueMicrotask(installReimbursementPrint);
function installRoomSpecificTemperatureUploads(){const defaults={R610:{selector:'#scanTemperaturePhoto input',room:'R.610 Kaca',label:'foto alat ukur R.610 Kaca'},L5:{selector:'#uploadLantai5 input',room:'Lantai 5',label:'data digital Lantai 5'}};const loader=()=>new Promise((resolve,reject)=>{if(window.Tesseract)return resolve(window.Tesseract);const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';script.onload=()=>resolve(window.Tesseract);script.onerror=()=>reject(new Error('OCR tidak tersedia'));document.head.appendChild(script)});const parse=text=>{const values=(text.match(/\d+(?:[.,]\d+)?/g)||[]).map(value=>Number(value.replace(',','.'))),temp=values.find(value=>value>=15&&value<=45),humidity=[...values].reverse().find(value=>value>=30&&value<=100),clock=text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);return{temp:temp===undefined?'':String(temp),humidity:humidity===undefined?'':String(humidity),time:clock?`${clock[1].padStart(2,'0')}:${clock[2]}`:''}};const today=()=>{const date=new Date();return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`};Object.values(defaults).forEach(config=>{const input=$(config.selector);if(!input||input.dataset.bound)return;input.dataset.bound='1';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;const preview=URL.createObjectURL(file);try{toast(`Membaca ${config.label}…`);const OCR=await loader(),result=await OCR.recognize(file,'eng'),found=parse(result.data.text);modal('server');const form=$('#formFields'),date=form.querySelector('input[type="date"]'),time=form.querySelector('input[type="time"]'),room=form.querySelector('select'),numbers=form.querySelectorAll('input[type="number"]');date.value=today();if(found.time)time.value=found.time;room.value=config.room;if(found.temp)numbers[0].value=found.temp;if(found.humidity)numbers[1].value=found.humidity;form.insertAdjacentHTML('beforeend',`<div class="ocr-review"><img src="${preview}" alt="Bukti ${config.label}"><div><b>Draf ${config.room}</b><p>Suhu: ${found.temp||'belum terbaca'} °C · Kelembaban: ${found.humidity||'belum terbaca'} %</p><small>Pastikan angka dan tanggal sudah benar sebelum menyimpan. Screenshot grafik dapat disimpan sebagai bukti, tetapi nilai grafik yang tidak tertulis perlu diperiksa manual.</small></div></div>`);toast(`Draf ${config.room} siap diperiksa.`)}catch(error){toast(`File ${config.label} sudah dipilih. Isi nilai secara manual bila OCR tidak dapat membacanya.`);console.warn(error)}finally{input.value=''}}})}
queueMicrotask(installRoomSpecificTemperatureUploads);

function openPrintWindow(title,html,{allowPrintColors=false}={}){const win=open('','_blank');if(!win){toast('Izinkan pop-up browser untuk mencetak.');return null}win.document.write(`<!doctype html><html${allowPrintColors?' data-allow-print-colors':''}><head><meta charset="utf-8"><title>${title}</title><style>@page{size:A4 portrait;margin:15mm}*{box-sizing:border-box}body{margin:0;color:#111;font:10pt Arial,sans-serif}h1{font-size:16pt;margin:0 0 4mm;text-align:center}p{margin:0 0 3mm}table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:5mm}th,td{border:1px solid #444;padding:2.2mm;text-align:left;vertical-align:middle}th{background:#e9edf2;text-align:center;font-weight:700}.center{text-align:center}.signature{width:64mm;margin:14mm 0 0 auto;text-align:center}.signature-space{height:20mm}.signature img{max-width:44mm;max-height:17mm;object-fit:contain;display:block;margin:0 auto 2mm}.muted{color:#52627d;font-size:8.5pt}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body>${html}</body></html>`);win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),350);return win}

function cleanServerActionToolbar(){const section=$('#server'),title=section?.querySelector('.section-title');if(!section||!title||title.dataset.cleaned)return;title.dataset.cleaned='1';const actionHost=title.lastElementChild;actionHost.className='server-actions';actionHost.innerHTML='<button type="button" class="outline" id="printServerReport">Cetak pemeriksaan</button><label class="outline photo-import" id="scanTemperaturePhoto">Unggah foto R.610 Kaca<input type="file" accept="image/*" capture="environment" hidden></label><label class="outline photo-import" id="uploadLantai5">Impor data digital Lantai 5<input type="file" accept="image/*" hidden></label><button type="button" class="primary add">Catat pemeriksaan</button>';actionHost.querySelector('.add').onclick=()=>modal('server');const print=()=>{const rows=data.server.map(row=>`<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td class="center">${esc(row[2])}</td><td class="center">${esc(row[3])}</td><td class="center">${esc(row[4])}</td><td class="center">${esc(row[5])}</td><td class="center">${paraf(row[6])}</td></tr>`).join('');openPrintWindow('Pengecekan Suhu Server',`<h1>Pengecekan Suhu Server</h1><p class="center muted">Lantai 5 dan R.610 Kaca · Dicetak: ${new Date().toLocaleDateString('id-ID')}</p><table><thead><tr><th>Tanggal</th><th>Ruangan</th><th>Jam</th><th>Suhu</th><th>Kelembaban</th><th>Keterangan</th><th>Paraf</th></tr></thead><tbody>${rows}</tbody></table>`)};$('#printServerReport').onclick=print}
/* The final server-module initializer below owns this setup.  A delayed timer
   here used to redraw the toolbar several seconds after the page was ready. */

function installCleanAttendancePrint(){const printAttendance=()=>{const section=$('#attendance'),month=section?.querySelector('[data-period-month="attendance"]'),year=section?.querySelector('[data-period-year="attendance"]'),selectedMonth=Number(month?.value??10),selectedYear=Number(year?.value??2026),period=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(selectedYear,selectedMonth,1));const rows=data.attendance.filter(row=>{const date=new Date(row[1]);return !Number.isNaN(date)&&date.getMonth()===selectedMonth&&date.getFullYear()===selectedYear}).map(row=>`<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td class="center">${esc(row[2]||'—')}</td><td class="center">${esc(row[3]||'—')}</td></tr>`).join('')||'<tr><td colspan="4" class="center">Tidak ada data pada periode ini.</td></tr>';openPrintWindow('Absensi '+period,`<h1>Absensi</h1><p><b>Periode ${period}</b></p><p class="muted">Dicetak: ${new Date().toLocaleDateString('id-ID')}</p><hr style="border:0;border-top:2px solid #1d3557;margin:7mm 0 4mm"><table><thead><tr><th>Nama</th><th>Tanggal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>${rows}</tbody></table>`)};const top=$('#printAll');if(top)top.onclick=()=>{const active=$('.report-page.active-page')?.id;if(active==='attendance')return printAttendance();if(active==='server')return $('#printServerReport')?.click();return printDoc(active)};document.addEventListener('click',event=>{const button=event.target.closest('[data-print="attendance"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();printAttendance()},true)}
queueMicrotask(installCleanAttendancePrint);

function installMonthlySignaturePlacement(){const read=()=>{try{return JSON.parse(localStorage.getItem('ops-shared-signatures')||'{}')}catch{return{}}};const apply=()=>{const cells=$$('#monthlyTemperature .monthly-approval .signature-cell');if(cells.length<2)return;const assets=read(),names=['Rifqi Muhammad A','Yuna Sukmana'],images=[assets.pelaksana||assets.server||'',assets.approval||''];cells.slice(0,2).forEach((cell,index)=>{if(cell.dataset.signaturePlaced)return;cell.dataset.signaturePlaced='1';cell.innerHTML=`${images[index]?`<img class="monthly-signature" src="${images[index]}" alt="Tanda tangan ${names[index]}">`:'<span class="monthly-signature-space" aria-hidden="true"></span>'}<b>${names[index]}</b><small>Tgl : ................................</small>`})};apply();new MutationObserver(()=>requestAnimationFrame(apply)).observe($('#monthlyTemperature'),{childList:true,subtree:true})}
queueMicrotask(installMonthlySignaturePlacement);

function installReimbursementWorkflow(){const section=$('#reimburse'),rows=$('#reimburseRows');if(!section||!rows)return;$('#reimbursementPrint')?.remove();const storageKey='ops-reimbursement-documents',readDocs=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{return{}}},writeDocs=value=>localStorage.setItem(storageKey,JSON.stringify(value));const action=document.createElement('p');action.className='reimburse-help';action.textContent='Atur tujuan surat, nomor SPK, dan nomor invoice untuk setiap pengajuan melalui tombol Dokumen.';section.querySelector('.table-wrap')?.before(action);const decorate=()=>{rows.querySelectorAll('tr').forEach(row=>{const editButton=row.querySelector('[data-edit^="reimburse:"]');if(!editButton)return;const index=Number(editButton.dataset.edit.split(':')[1]),entry=data.reimburse[index],cells=row.cells;if(entry&&cells.length>=7){[entry[0],entry[1],entry[2],entry[3],entry[4]].forEach((value,column)=>cells[column].textContent=value);cells[5].innerHTML=status(entry[5])}if(row.querySelector('[data-reimbursement-document]'))return;editButton.insertAdjacentHTML('afterend',`<button type="button" class="outline document-action" data-reimbursement-document="${index}">Dokumen</button>`);row.querySelector('.print-row')?.remove()})};new MutationObserver(()=>requestAnimationFrame(decorate)).observe(rows,{childList:true});decorate();const openDocument=index=>{const entry=data.reimburse[index];if(!entry)return;const docs=readDocs(),key=entry[0],doc=docs[key]||{recipient:'Manajer terkait',institution:'',spk:'',invoice:'',subject:`Pengajuan reimbursement ${entry[3]}`,note:''};$('#reimbursementDocumentModal')?.remove();document.body.insertAdjacentHTML('beforeend',`<div id="reimbursementDocumentModal" class="modal reimburse-doc-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">DOKUMEN PENGAJUAN</p><h3>${esc(entry[0])}</h3><div class="reimburse-doc-grid"><label class="full">Kepada Yth.<input id="docRecipient" value="${esc(doc.recipient)}" placeholder="Nama penerima atau jabatan"></label><label>Instansi / departemen<input id="docInstitution" value="${esc(doc.institution)}" placeholder="Contoh: Manajer Operasional"></label><label>Nomor SPK<input id="docSpk" value="${esc(doc.spk)}" placeholder="Opsional"></label><label>Nomor invoice<input id="docInvoice" value="${esc(doc.invoice)}" placeholder="Diisi saat invoice terbit"></label><label class="full">Perihal<input id="docSubject" value="${esc(doc.subject)}"></label><label class="full">Catatan tambahan<textarea id="docNote" rows="3" placeholder="Opsional">${esc(doc.note)}</textarea></label></div><div class="reimburse-doc-actions"><button type="button" class="outline" id="saveReimbursementDoc">Simpan</button><button type="button" class="primary" id="printReimbursementDoc">Cetak pengajuan</button></div></div></div>`);const overlay=$('#reimbursementDocumentModal'),close=()=>overlay.remove();overlay.querySelector('.close').onclick=close;overlay.onclick=event=>{if(event.target===overlay)close()};const details=()=>({recipient:$('#docRecipient').value.trim(),institution:$('#docInstitution').value.trim(),spk:$('#docSpk').value.trim(),invoice:$('#docInvoice').value.trim(),subject:$('#docSubject').value.trim(),note:$('#docNote').value.trim()});const save=()=>{const all=readDocs();all[key]=details();writeDocs(all);toast('Detail dokumen disimpan untuk pengajuan ini.');return all[key]};$('#saveReimbursementDoc').onclick=save;$('#printReimbursementDoc').onclick=()=>{const value=save();openPrintWindow('Pengajuan '+entry[0],`<h1>Pengajuan Reimbursement</h1><p><b>Nomor Pengajuan:</b> ${esc(entry[0])}</p><p><b>Perihal:</b> ${esc(value.subject||entry[3])}</p><br><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.institution?`<p>${esc(value.institution)}</p>`:''}<p>di Tempat</p><p style="margin-top:7mm">Dengan hormat, berikut rincian pengajuan untuk dapat diproses.</p><table><thead><tr><th>No. Pengajuan</th><th>Tanggal</th><th>Pemohon</th><th>Keterangan</th><th>Total</th></tr></thead><tbody><tr><td>${esc(entry[0])}</td><td>${esc(entry[1])}</td><td>${esc(entry[2])}</td><td>${esc(entry[3])}</td><td>${esc(entry[4])}</td></tr></tbody></table><p><b>Nomor SPK:</b> ${esc(value.spk||'—')}</p><p><b>Nomor Invoice:</b> ${esc(value.invoice||'Belum diterbitkan')}</p>${value.note?`<p><b>Catatan:</b> ${esc(value.note)}</p>`:''}<p style="margin-top:7mm">Demikian pengajuan ini dibuat untuk diproses. Terima kasih.</p><div class="signature">Pemohon,<div class="signature-space"></div><b>${esc(entry[2])}</b><br><small>Tgl: ................................</small></div>`);close()}};document.addEventListener('click',event=>{const button=event.target.closest('[data-reimbursement-document]');if(!button)return;event.preventDefault();openDocument(Number(button.dataset.reimbursementDocument))})}
queueMicrotask(installReimbursementWorkflow);

function installMonthlyDayKinds(){const key='ops-monthly-leave-days',month=$('#monthlyMonth'),year=$('#monthlyYear'),room=$('#monthlyRoom'),select=$('#monthlyLeaveStatus'),apply=$('#applyMonthlyLeave'),rows=$('#monthlyTemperatureRows');if(!month||!year||!select||!apply||!rows)return;if(!select.querySelector('[value="holiday"]'))select.insertAdjacentHTML('beforeend','<option value="holiday">Tanggal merah / libur (merah)</option>');const record=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};const id=day=>`${room?.value||'Lantai 5'}-${year.value}-${month.value}-${day}`;const paint=()=>{const values=record();rows.querySelectorAll('tr[data-day]').forEach(row=>{const value=values[id(row.dataset.day)],weekend=[0,6].includes(new Date(Number(year.value),Number(month.value),Number(row.dataset.day)).getDay());row.classList.toggle('leave-row',value===true||value==='leave');row.classList.toggle('holiday-row',value==='holiday');row.classList.toggle('weekend',weekend&&value!=='leave'&&value!=='holiday')})};const save=()=>{const values=record(),day=$('#monthlyLeaveDay')?.value;if(!day)return;const value=select.value;if(value==='work')delete values[id(day)];else values[id(day)]=value==='leave'?true:'holiday';localStorage.setItem(key,JSON.stringify(values));paint();toast(value==='leave'?'Tanggal ditandai Cuti / Izin.':value==='holiday'?'Tanggal ditandai merah / libur.':'Penanda hari dihapus.')};apply.onclick=save;[month,year,room].filter(Boolean).forEach(control=>control.addEventListener('change',()=>setTimeout(paint,0)));new MutationObserver(()=>requestAnimationFrame(paint)).observe(rows,{childList:true});paint()}
queueMicrotask(installMonthlyDayKinds);

function installFinalMonthlyPrint(){const sheet=$('#monthlyTemperature'),button=$('#monthlyPrint');if(!sheet||!button)return;button.onclick=()=>{const copy=sheet.cloneNode(true);copy.querySelectorAll('[contenteditable]').forEach(node=>node.removeAttribute('contenteditable'));const title=copy.querySelector('.sheet-title h2')?.textContent||'Pengecekan Bulanan Suhu Ruang Server';const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>@page{size:A4 portrait;margin:8mm 12mm}html,body{width:186mm;height:281mm;margin:0;overflow:hidden}*{box-sizing:border-box}body{font:6.2pt Arial,sans-serif;color:#111}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #555;text-align:center;vertical-align:middle;line-height:1;padding:.4mm .45mm}.monthly-table th{height:5mm;background:#aaa;font-size:6.2pt}.monthly-table td{height:4.25mm;white-space:nowrap}.monthly-table th:nth-child(3),.monthly-table td:nth-child(3){font-size:5.8pt}.monthly-table th small{font-size:5.1pt}.leave-row td{background:#fff700!important}.weekend td,.holiday-row td{background:#ff2020!important}.monthly-approval{font-size:6pt;margin-top:2mm}.monthly-approval th,.monthly-approval td{padding:.45mm}.monthly-approval .note-row td{height:4.25mm}.monthly-approval td:nth-child(2){text-align:left}.monthly-approval .signature-cell{vertical-align:bottom;font-weight:700}.monthly-signature-space{display:block;height:5mm}.monthly-signature{display:block;max-width:10mm;max-height:4mm;margin:0 auto}.sheet-subtitle,.sheet-title p,#monthlyPrintFooterStyles{display:none}h2{text-align:center;font-size:11pt;margin:0 0 1.5mm}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.monthly-table tr,.monthly-approval tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body>${copy.innerHTML}</body></html>`);win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),300)}}
queueMicrotask(installFinalMonthlyPrint);

function installInvoiceWorkflow(){const rows=$('#reimburseRows');if(!rows)return;const key='ops-reimbursement-invoice-documents',read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}},write=value=>localStorage.setItem(key,JSON.stringify(value));const defaults=entry=>({recipient:'',recipientCompany:'',recipientAddress:'',invoiceNumber:'',invoiceDate:new Date().toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}),issuerName:entry[2],issuerPhone:'',itemName:entry[3],quantity:'1',unit:'pcs',unitPrice:String(entry[4]).replace(/\D/g,''),notes:'Garansi kerusakan non-human error selama 1 bulan\nJika ada kerusakan harap segera hubungi kami\nPenerimaan pembayaran dapat melalui bank atau tunai',bankAccount:'',bankName:'',bankHolder:entry[2]});const rupiah=value=>Number(String(value||'').replace(/\D/g,'' )||0).toLocaleString('id-ID',{style:'currency',currency:'IDR',minimumFractionDigits:0});const openEditor=index=>{const entry=data.reimburse[index];if(!entry)return;const docs=read(),doc={...defaults(entry),...(docs[entry[0]]||{})};$('#reimbursementDocumentModal')?.remove();document.body.insertAdjacentHTML('beforeend',`<div id="reimbursementDocumentModal" class="modal reimburse-doc-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">INVOICE & PENGAJUAN</p><h3>${esc(entry[0])}</h3><p class="doc-meta">Semua bagian, termasuk Kepada Yth., dapat diubah dan tersimpan khusus untuk pengajuan ini.</p><div class="reimburse-doc-grid"><label>Kepada Yth.<input id="invRecipient" value="${esc(doc.recipient)}" placeholder="Nama penerima"></label><label>Perusahaan / instansi<input id="invRecipientCompany" value="${esc(doc.recipientCompany)}" placeholder="Nama perusahaan"></label><label class="full">Alamat penerima<input id="invRecipientAddress" value="${esc(doc.recipientAddress)}" placeholder="Alamat (opsional)"></label><label>Nomor invoice<input id="invNumber" value="${esc(doc.invoiceNumber)}" placeholder="Contoh: 011/INV/14/X/2026"></label><label>Tanggal invoice<input id="invDate" value="${esc(doc.invoiceDate)}"></label><label class="full">Nama barang / jasa<input id="invItem" value="${esc(doc.itemName)}"></label><label>Jumlah<input id="invQuantity" value="${esc(doc.quantity)}"></label><label>Satuan<input id="invUnit" value="${esc(doc.unit)}"></label><label>Harga satuan (Rp)<input id="invPrice" inputmode="numeric" value="${esc(doc.unitPrice)}"></label><label>Nama pemohon / penerbit<input id="invIssuer" value="${esc(doc.issuerName)}"></label><label>Telepon / WhatsApp<input id="invPhone" value="${esc(doc.issuerPhone)}"></label><label>Nomor rekening<input id="invAccount" value="${esc(doc.bankAccount)}"></label><label>Nama bank<input id="invBank" value="${esc(doc.bankName)}"></label><label>Atas nama rekening<input id="invHolder" value="${esc(doc.bankHolder)}"></label><label class="full">Catatan invoice (satu baris per catatan)<textarea id="invNotes" rows="3">${esc(doc.notes)}</textarea></label></div><div class="reimburse-doc-actions"><button type="button" class="outline" id="saveInvoiceDoc">Simpan</button><button type="button" class="primary" id="printInvoiceDoc">Cetak invoice</button></div></div></div>`);const overlay=$('#reimbursementDocumentModal'),close=()=>overlay.remove(),value=()=>({recipient:$('#invRecipient').value.trim(),recipientCompany:$('#invRecipientCompany').value.trim(),recipientAddress:$('#invRecipientAddress').value.trim(),invoiceNumber:$('#invNumber').value.trim(),invoiceDate:$('#invDate').value.trim(),itemName:$('#invItem').value.trim(),quantity:$('#invQuantity').value.trim(),unit:$('#invUnit').value.trim(),unitPrice:$('#invPrice').value.trim(),issuerName:$('#invIssuer').value.trim(),issuerPhone:$('#invPhone').value.trim(),bankAccount:$('#invAccount').value.trim(),bankName:$('#invBank').value.trim(),bankHolder:$('#invHolder').value.trim(),notes:$('#invNotes').value.trim()});overlay.querySelector('.close').onclick=close;overlay.onclick=event=>{if(event.target===overlay)close()};const save=()=>{const docs=read();docs[entry[0]]=value();write(docs);toast('Invoice dan tujuan surat tersimpan.');return docs[entry[0]]};$('#saveInvoiceDoc').onclick=save;$('#printInvoiceDoc').onclick=()=>{const doc=save(),amount=Number(String(doc.unitPrice).replace(/\D/g,''))||0,quantity=Number(String(doc.quantity).replace(',','.'))||1,total=amount*quantity,notes=doc.notes.split(/\n+/).filter(Boolean).map((note,i)=>`<tr><td class="center">${i+1}</td><td colspan="4">${esc(note)}</td></tr>`).join('');openPrintWindow('Invoice '+(doc.invoiceNumber||entry[0]),`<section style="max-width:175mm;margin:auto"><h1 style="text-decoration:underline">INVOICE</h1><div style="display:flex;justify-content:space-between;gap:18mm;margin:8mm 0"><div><p>Kepada Yth.</p><p><b>${esc(doc.recipient||'—')}</b></p><p>${esc(doc.recipientCompany||'')}</p><p>${esc(doc.recipientAddress||'')}</p></div><div style="text-align:right"><p>Jakarta, ${esc(doc.invoiceDate)}</p><br><p><b>No. Invoice :</b><br>${esc(doc.invoiceNumber||entry[0])}</p></div></div><p>Melalui surat ini saya:</p><p>Nama &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${esc(doc.issuerName)}</p><p>No. Telp &nbsp;: ${esc(doc.issuerPhone||'—')}</p><p style="margin-top:7mm">Terkait dengan kebutuhan operasional, berikut rincian biayanya:</p><table><thead><tr><th style="width:10%">NO</th><th>NAMA</th><th style="width:15%">JUMLAH</th><th style="width:20%">HARGA SATUAN</th><th style="width:20%">HARGA TOTAL</th></tr></thead><tbody><tr><td class="center">1</td><td>${esc(doc.itemName)}</td><td class="center">${esc(doc.quantity)} ${esc(doc.unit)}</td><td>${rupiah(amount)}</td><td>${rupiah(total)}</td></tr><tr><td colspan="4" style="text-align:right"><b>TOTAL HARGA</b></td><td><b>${rupiah(total)}</b></td></tr></tbody></table><table><tbody>${notes}</tbody></table><table><tbody><tr><td style="width:32%">Nomor Rekening</td><td>${esc(doc.bankAccount||'—')}</td></tr><tr><td>Nama Bank</td><td>${esc(doc.bankName||'—')}</td></tr><tr><td>Atas Nama</td><td>${esc(doc.bankHolder||doc.issuerName)}</td></tr></tbody></table><p style="margin-top:7mm">Demikian invoice ini kami sampaikan. Terima kasih atas waktu dan perhatiannya.</p><div class="signature">Hormat Kami,<div class="signature-space"></div><b>${esc(doc.issuerName)}</b></div></section>`);close()}};document.addEventListener('click',event=>{const button=event.target.closest('[data-reimbursement-document]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();openEditor(Number(button.dataset.reimbursementDocument))},true)}
/* Reimbursement has its own single-document workflow below; no invoice editor is installed. */

function installErpWorkspace(){const app=$('#app'),dashboard=$('#dashboard');if(!app||!dashboard||app.dataset.erpReady)return;app.dataset.erpReady='1';app.classList.add('erp-shell');const waiting=[...data.request,...data.reimburse].filter(row=>String(row[row.length-1]).toLowerCase().includes('menunggu')).length,approved=[...data.request,...data.reimburse].filter(row=>String(row[row.length-1]).toLowerCase().includes('setuju')).length,normal=data.server.filter(row=>row[5]==='Normal').length;dashboard.innerHTML=`<div class="erp-launchpad"><section class="erp-banner"><div><p>OPERASIONAL · NOVEMBER 2026</p><h3>Workspace pengajuan dan monitoring</h3><p>Pantau status pengadaan, reimbursement, suhu ruang server, dan pekerjaan dalam satu tempat.</p></div><button type="button" class="primary" data-erp-action="request">Buat pengajuan</button></section><section class="erp-kpis"><article class="erp-kpi"><b>${data.request.length}</b><span>Pengajuan barang</span><small>${waiting} perlu tindak lanjut</small></article><article class="erp-kpi orange"><b>${data.reimburse.length}</b><span>Reimbursement aktif</span><small>${approved} telah disetujui</small></article><article class="erp-kpi green"><b>${normal}</b><span>Pemeriksaan suhu normal</span><small>Data tervalidasi</small></article><article class="erp-kpi"><b>${data.work.length}</b><span>Log pekerjaan</span><small>Rekap operasional</small></article></section><section class="erp-workgrid"><article class="erp-card"><div class="erp-card-header"><h3>Alur proses pengajuan</h3><button type="button" data-erp-action="request">Lihat monitor</button></div><div class="erp-process"><div class="erp-stage"><i class="erp-stage-icon">1</i><div><strong>Pengajuan dibuat</strong><span>Pemohon memasukkan kebutuhan dan rincian biaya.</span></div><em>Selesai</em></div><div class="erp-stage"><i class="erp-stage-icon pending">2</i><div><strong>Verifikasi administrasi</strong><span>Dokumen, SPK, dan invoice diperiksa.</span></div><em class="wait">Berjalan</em></div><div class="erp-stage"><i class="erp-stage-icon pending">3</i><div><strong>Persetujuan</strong><span>Menunggu keputusan penanggung jawab.</span></div><em class="wait">Menunggu</em></div><div class="erp-stage"><i class="erp-stage-icon">4</i><div><strong>Realisasi & penutupan</strong><span>Status akhir tersimpan untuk audit.</span></div><em>Selesai</em></div></div></article><article class="erp-card"><div class="erp-card-header"><h3>Akses cepat</h3></div><div class="erp-quick"><button type="button" data-erp-action="request"><i>＋</i>Pengajuan<br>barang</button><button type="button" data-erp-action="reimburse"><i>▤</i>Invoice &<br>reimbursement</button><button type="button" data-erp-action="server"><i>◉</i>Monitoring<br>suhu</button></div><div class="erp-card-header"><h3>Prioritas hari ini</h3></div><div class="erp-process"><div class="erp-stage"><i class="erp-stage-icon pending">!</i><div><strong>Verifikasi pengajuan baru</strong><span>Pastikan kebutuhan, biaya, dan persetujuan lengkap.</span></div></div><div class="erp-stage"><i class="erp-stage-icon">✓</i><div><strong>Rekap suhu ruang</strong><span>Pemeriksaan Lantai 5 dan R.610 Kaca.</span></div></div></div></article></section></div>`;dashboard.addEventListener('click',event=>{const button=event.target.closest('[data-erp-action]');if(!button)return;const page=button.dataset.erpAction;$(`[data-page="${page}"]`)?.click()});const monitor=module=>{const section=$('#'+module),target=section?.querySelector('.table-wrap');if(!section||!target||section.querySelector('.erp-monitor'))return;const source=module==='request'?data.request:data.reimburse,done=source.filter(row=>String(row[row.length-1]).toLowerCase().includes('setuju')).length,pending=source.length-done;const label=module==='request'?'Pengajuan barang':'Reimbursement dan invoice';target.insertAdjacentHTML('beforebegin',`<section class="erp-monitor"><div><h4>Monitor ${label}</h4><p>Gunakan filter status untuk meninjau dan menindaklanjuti dokumen secara cepat.</p></div><div class="erp-monitor-stats"><span><b>${source.length}</b>Total</span><span><b>${pending}</b>Proses</span><span><b>${done}</b>Selesai</span></div></section><div class="erp-filter-row" data-erp-filter="${module}"><button type="button" class="active" data-status="all">Semua</button><button type="button" data-status="menunggu">Menunggu</button><button type="button" data-status="setuju">Disetujui</button>${module==='request'?'<button type="button" data-status="ditolak">Ditolak</button>':''}</div>`);section.querySelector(`[data-erp-filter="${module}"]`).addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;section.querySelectorAll('[data-erp-filter] button').forEach(item=>item.classList.toggle('active',item===button))})};monitor('request');monitor('reimburse')}
queueMicrotask(installErpWorkspace);

function installSingleServerActions(){const section=$('#server'),title=section?.querySelector('.section-title'),legacy=title?.querySelector(':scope>div:last-child');if(!section||!title||!legacy||$('#serverActionPanel'))return;legacy.classList.add('legacy-server-actions');legacy.setAttribute('aria-hidden','true');const panel=document.createElement('div');panel.className='server-action-panel';panel.id='serverActionPanel';panel.innerHTML='<button type="button" class="outline" data-server-command="print">Cetak pemeriksaan</button><button type="button" class="outline" data-server-command="r610">Unggah foto R.610 Kaca</button><button type="button" class="outline" data-server-command="l5">Impor data digital Lantai 5</button><button type="button" class="primary" data-server-command="new">Catat pemeriksaan</button>';title.after(panel);panel.onclick=event=>{const command=event.target.closest('[data-server-command]')?.dataset.serverCommand;if(!command)return;if(command==='print')return $('#printServerReport')?.click();if(command==='new')return modal('server');const input=$(command==='r610'?'#scanTemperaturePhoto input':'#uploadLantai5 input');input?.click()}}
queueMicrotask(installSingleServerActions);

const requestStatuses=['Menunggu','Disetujui','Ditolak'];
const requestStatusSaves=new Set();
function requestStatusControl(record){
  const code=record[0], current=String(record[5]||'');
  const choices=requestStatuses.map(value=>`<option${value===current?' selected':''}>${value}</option>`).join('');
  const previous=requestStatuses.includes(current)?'':`<option selected disabled>${esc(current||'Pilih status')}</option>`;
  return `<select class="request-status-select" data-request-status data-status="${esc(current)}" aria-label="Status ${esc(code)}"${requestStatusSaves.has(code)?' disabled':''}>${previous}${choices}</select>`;
}
async function saveRequestStatus(select){
  const index=letterRowIndex(select,data.request);
  if(index<0){select.value=select.dataset.status;return;}
  const record=data.request[index], code=record[0], next=select.value;
  if(requestStatusSaves.has(code)||!requestStatuses.includes(next))return;
  requestStatusSaves.add(code);
  select.disabled=true;
  try{
    const updated=[...record];
    updated[5]=next;
    data.request[index]=updated;
    persist();
    const saved=await window.opsSaveState();
    if(saved?.request?.find(row=>row[0]===code)?.[5]===next){
      toast('Status '+code+' tersimpan sebagai '+next+'.');
    }else{
      toast('Status '+code+' belum terkonfirmasi di server.');
    }
  }catch{
    // The database bridge reports save errors and keeps unconfirmed changes in this browser.
  }finally{
    requestStatusSaves.delete(code);
    render();
  }
}
function installRequestWorkflow(){const body=$('#requestRows');if(!body)return;const storage='ops-request-workflows',read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}},write=value=>localStorage.setItem(storage,JSON.stringify(value)),money=value=>Number(String(value||'').replace(/\D/g,'')||0).toLocaleString('id-ID',{style:'currency',currency:'IDR',minimumFractionDigits:0}),today=()=>new Date().toISOString().slice(0,10),defaultDoc=(entry={})=>({recipient:'Manajer terkait',company:'',address:'',requester:'Rifqi Muhammad Athallah',date:entry[1]?toInput(entry[1]):today(),purpose:entry[4]||'',status:entry[5]||'Menunggu',invoiceNumber:'',items:[{name:entry[2]||'',quantity:String(entry[3]||'1').match(/[\d.]+/)?.[0]||'1',unit:'pcs',price:'0'}]});const displayDate=value=>{const date=new Date(value);return Number.isNaN(date)?value:date.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})};const documentFor=index=>{const entry=data.request[index];return{entry,index,docs:read(),key:entry?.[0]}};const decorate=()=>{body.querySelectorAll('tr').forEach(row=>{const editButton=row.querySelector('[data-edit^="request:"]');if(!editButton)return;const index=Number(editButton.dataset.edit.split(':')[1]),entry=data.request[index],cells=row.cells;if(entry&&cells.length>=7){[entry[0],entry[1],entry[2],entry[3],entry[4]].forEach((value,column)=>cells[column].textContent=value);cells[5].innerHTML=`${requestStatusControl(entry)}`}if(row.querySelector('.request-actions'))return;editButton.closest('td').innerHTML=`<div class="request-actions"><button type="button" class="outline" data-request-document="${index}">Dokumen</button><button type="button" class="outline" data-request-print="${index}">Pengajuan</button><button type="button" class="primary" data-request-invoice="${index}">Invoice</button></div>`})};new MutationObserver(()=>requestAnimationFrame(decorate)).observe(body,{childList:true});decorate();const renderItems=items=>items.map((item,index)=>`<tr data-item="${index}"><td>${index+1}</td><td><input data-item-name value="${esc(item.name)}" placeholder="Nama barang / jasa"></td><td><input data-item-qty value="${esc(item.quantity)}" inputmode="decimal"></td><td><input data-item-unit value="${esc(item.unit)}"></td><td><input data-item-price value="${esc(item.price)}" inputmode="numeric"></td><td><button type="button" class="remove-item">Hapus</button></td></tr>`).join('');const openDocument=(index,newRecord=false)=>{const entry=newRecord?null:data.request[index],existing=entry?read()[entry[0]]:null,doc={...defaultDoc(entry||{}),...(existing||{})};if(!Array.isArray(doc.items)||!doc.items.length)doc.items=defaultDoc(entry||{}).items;const code=entry?.[0]||`PB-${new Date().getFullYear()}-${String(20+data.request.length).padStart(3,'0')}`;$('#requestDocumentModal')?.remove();document.body.insertAdjacentHTML('beforeend',`<div id="requestDocumentModal" class="modal request-doc-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">PENGAJUAN BARANG & INVOICE</p><h3>${newRecord?'Buat pengajuan barang':esc(code)}</h3><div class="request-doc-grid"><label>Tanggal pengajuan<input type="date" id="rqDate" value="${esc(doc.date)}"></label><label>Pemohon<input id="rqRequester" value="${esc(doc.requester)}"></label><label>Kepada Yth.<input id="rqRecipient" value="${esc(doc.recipient)}"></label><label>Perusahaan / instansi<input id="rqCompany" value="${esc(doc.company)}"></label><label class="full">Alamat penerima<input id="rqAddress" value="${esc(doc.address)}"></label><label class="full">Keperluan / alasan pengajuan<textarea id="rqPurpose" rows="2">${esc(doc.purpose)}</textarea></label><label>Status proses<select id="rqStatus"><option ${doc.status==='Menunggu'?'selected':''}>Menunggu</option><option ${doc.status==='Disetujui'?'selected':''}>Disetujui</option><option ${doc.status==='Ditolak'?'selected':''}>Ditolak</option></select></label><label>Nomor invoice terhubung<input id="rqInvoiceNumber" value="${esc(doc.invoiceNumber)}" placeholder="Diisi saat invoice terbit"></label><div class="request-item-tools"><b>Rincian barang / jasa</b><small>Tambahkan semua item dalam satu pengajuan.</small><button type="button" class="outline" id="addRequestItem">+ Tambah item</button></div><div class="request-items"><table><thead><tr><th>No.</th><th>Barang / jasa</th><th>Jumlah</th><th>Satuan</th><th>Harga satuan (Rp)</th><th></th></tr></thead><tbody id="requestItemRows">${renderItems(doc.items)}</tbody></table></div></div><div class="request-doc-actions"><button type="button" class="outline" id="saveRequestDoc">Simpan</button><button type="button" class="outline" id="printRequestDoc">Cetak pengajuan</button><button type="button" class="primary" id="printRequestInvoice">Cetak invoice</button></div></div></div>`);const overlay=$('#requestDocumentModal'),close=()=>overlay.remove(),collect=()=>({recipient:$('#rqRecipient').value.trim(),company:$('#rqCompany').value.trim(),address:$('#rqAddress').value.trim(),requester:$('#rqRequester').value.trim(),date:$('#rqDate').value,purpose:$('#rqPurpose').value.trim(),status:$('#rqStatus').value,invoiceNumber:$('#rqInvoiceNumber').value.trim(),items:[...$('#requestItemRows').querySelectorAll('tr')].map(row=>({name:row.querySelector('[data-item-name]').value.trim(),quantity:row.querySelector('[data-item-qty]').value.trim(),unit:row.querySelector('[data-item-unit]').value.trim(),price:row.querySelector('[data-item-price]').value.trim()})).filter(item=>item.name)}),save=()=>{const value=collect();if(!value.items.length){toast('Tambahkan minimal satu barang atau jasa.');return null}const summary=value.items.length===1?value.items[0].name:`${value.items.length} item pengajuan`;const target=[code,displayDate(value.date),summary,`${value.items.length} item`,value.purpose,value.status],position=newRecord?0:index;if(newRecord)data.request.unshift(target);else data.request[position]=target;const all=read();all[code]=value;write(all);persist();render();setTimeout(decorate,0);toast('Pengajuan dan rincian item tersimpan.');return{value,target}};overlay.querySelector('.close').onclick=close;overlay.onclick=event=>{if(event.target===overlay)close()};$('#addRequestItem').onclick=()=>$('#requestItemRows').insertAdjacentHTML('beforeend',renderItems([{name:'',quantity:'1',unit:'pcs',price:'0'}]).replace('data-item="0"',`data-item="${$('#requestItemRows').children.length}"`));$('#requestItemRows').onclick=event=>{const button=event.target.closest('.remove-item');if(button){button.closest('tr').remove();[...$('#requestItemRows').children].forEach((row,n)=>row.cells[0].textContent=n+1)}};$('#saveRequestDoc').onclick=save;const print=(invoice=false)=>{const result=save();if(!result)return;const value=result.value,items=value.items,total=items.reduce((sum,item)=>sum+(Number(String(item.price).replace(/\D/g,''))||0)*(Number(String(item.quantity).replace(',','.'))||1),0),rows=items.map((item,n)=>`<tr><td class="center">${n+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(item.price)}</td><td>${money((Number(String(item.price).replace(/\D/g,''))||0)*(Number(String(item.quantity).replace(',','.'))||1))}</td></tr>`).join('');if(invoice)return openPrintWindow('Invoice '+code,`<h1 style="text-decoration:underline">INVOICE</h1><div style="display:flex;justify-content:space-between;gap:15mm;margin:8mm 0"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'—')}</b></p><p>${esc(value.company)}</p><p>${esc(value.address)}</p></div><div style="text-align:right"><p>Jakarta, ${displayDate(value.date)}</p><p><b>No. Invoice:</b><br>${esc(value.invoiceNumber||code)}</p><p><b>No. Pengajuan:</b><br>${esc(code)}</p></div></div><p>Berikut rincian barang/jasa yang diajukan:</p><table><thead><tr><th>No</th><th>Nama</th><th>Jumlah</th><th>Harga satuan</th><th>Harga total</th></tr></thead><tbody>${rows}<tr><td colspan="4" style="text-align:right"><b>TOTAL HARGA</b></td><td><b>${money(total)}</b></td></tr></tbody></table><div class="signature">Hormat kami,<div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);openPrintWindow('Pengajuan Barang '+code,`<h1>PENGAJUAN BARANG</h1><p class="center muted">Nomor pengajuan: ${esc(code)} · Tanggal: ${displayDate(value.date)}</p><div style="margin:7mm 0"><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p><p>${esc(value.company)}</p></div><p><b>Keperluan:</b> ${esc(value.purpose||'—')}</p><table><thead><tr><th>No</th><th>Barang / jasa</th><th>Jumlah</th><th>Harga satuan</th><th>Subtotal</th></tr></thead><tbody>${rows}<tr><td colspan="4" style="text-align:right"><b>Estimasi total</b></td><td><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">Demikian pengajuan ini dibuat untuk diproses dan disetujui.</p><div class="signature">Pemohon,<div class="signature-space"></div><b>${esc(value.requester)}</b><br><small>Tgl: ................................</small></div>`)};$('#printRequestDoc').onclick=()=>print(false);$('#printRequestInvoice').onclick=()=>print(true)};body.addEventListener('change',event=>{if(event.target.matches('[data-request-status]'))saveRequestStatus(event.target)});document.addEventListener('click',event=>{const add=event.target.closest('#request .add'),doc=event.target.closest('[data-request-document]'),print=event.target.closest('[data-request-print]'),invoice=event.target.closest('[data-request-invoice]'),edit=event.target.closest('[data-edit^="request:"]');if(!(add||doc||print||invoice||edit))return;event.preventDefault();event.stopImmediatePropagation();if(add)return openDocument(0,true);if(doc)return openDocument(Number(doc.dataset.requestDocument));if(edit)return openDocument(Number(edit.dataset.edit.split(':')[1]));const index=Number((print||invoice).dataset.requestPrint??(print||invoice).dataset.requestInvoice),item=documentFor(index);if(!item.entry)return;const all=read();if(!all[item.key])all[item.key]=defaultDoc(item.entry);write(all);openDocument(index);setTimeout(()=>invoice?$('#printRequestInvoice')?.click():$('#printRequestDoc')?.click(),0)},true)}
queueMicrotask(installRequestWorkflow);

/* Pengajuan barang dapat dihapus satu per satu tanpa mengubah aksi Hapus
   Semua. Dokumen pendukung dengan nomor pengajuan yang sama ikut dibersihkan
   agar tidak tersisa sebagai data yatim. */
function installSingleRequestDeletion(){
  const body=$('#requestRows');
  if(!body)return;
  const decorate=()=>body.querySelectorAll('tr').forEach(row=>{
    const actions=row.querySelector('.request-actions');
    if(!actions||actions.querySelector('[data-delete-request]'))return;
    const index=Number(actions.querySelector('[data-request-document]')?.dataset.requestDocument);
    if(!Number.isInteger(index))return;
    actions.insertAdjacentHTML('beforeend',`<button type="button" class="outline request-delete" data-delete-request="${index}">Hapus</button>`);
  });
  const observer=new MutationObserver(()=>requestAnimationFrame(decorate));
  observer.observe(body,{childList:true,subtree:true});
  decorate();
  body.addEventListener('click',event=>{
    const button=event.target.closest('[data-delete-request]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    const index=letterRowIndex(button, data.request),entry=data.request[index];
    if(!entry)return;
    if(!confirm(`Hapus pengajuan ${entry[0]}? Dokumen dan invoice yang terkait juga akan dihapus.`))return;
    const code=entry[0];
    data.request.splice(index,1);
    ['ops-request-workflows','ops-request-final','ops-request-documents'].forEach(key=>{
      try{const records=JSON.parse(localStorage.getItem(key)||'{}');if(records&&typeof records==='object'){delete records[code];localStorage.setItem(key,JSON.stringify(records));}}catch{}
    });
    persist();render();
    toast(`Pengajuan ${code} dihapus.`);
  });
}
queueMicrotask(installSingleRequestDeletion);

function installCompactPrintOverrides(){const printAttendance=()=>{const section=$('#attendance'),month=Number(section?.querySelector('[data-period-month="attendance"]')?.value??10),year=Number(section?.querySelector('[data-period-year="attendance"]')?.value??2026),period=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(year,month,1)),rows=data.attendance.filter(row=>{const date=new Date(row[1]);return date.getMonth()===month&&date.getFullYear()===year}).map(row=>`<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2]||'—')}</td><td>${esc(row[3]||'—')}</td></tr>`).join('');const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:10mm 16mm}body{font:7pt Arial;color:#111;margin:0}h1{text-align:center;font-size:13pt;margin:0 0 3mm}p{margin:1mm 0;font-size:7.5pt}table{border-collapse:collapse;width:100%;table-layout:fixed;margin-top:4mm}th,td{border:1px solid #444;padding:1.1mm 1.4mm;line-height:1.05}th{background:#e9edf2;text-align:center}td:nth-child(3),td:nth-child(4){text-align:center}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>Absensi</h1><p><b>Periode ${period}</b></p><p>Dicetak: ${new Date().toLocaleDateString('id-ID')}</p><hr style="border:0;border-top:2px solid #173d69;margin:4mm 0"><table><thead><tr><th>Nama</th><th>Tanggal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>${rows||'<tr><td colspan="4">Tidak ada data.</td></tr>'}</tbody></table></body></html>`);win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),250)};$('#printAll').onclick=()=>{const active=$('.report-page.active-page')?.id;if(active==='attendance')return printAttendance();if(active==='server')return $('#serverActionPanel [data-server-command="print"]')?.click();return printDoc(active)};const monthly=$('#monthlyPrint');if(monthly)monthly.onclick=()=>{const sheet=$('#monthlyTemperature'),copy=sheet.cloneNode(true);copy.querySelectorAll('[contenteditable]').forEach(node=>node.removeAttribute('contenteditable'));const table=copy.querySelector('.monthly-table'),room=$('#monthlyRoom')?.value||'Lantai 5',period=$('#sheetPeriod')?.textContent||'';table?.querySelectorAll('tr').forEach(row=>{const day=Number(row.dataset.day);if(!day)return;const date=new Date(Number($('#monthlyYear')?.value||2026),Number($('#monthlyMonth')?.value||10),day),isWeekend=[0,6].includes(date.getDay());if(isWeekend&&!row.classList.contains('leave-row'))row.classList.add('weekend')});const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:8mm 12mm}html,body{width:186mm;height:281mm;margin:0;overflow:hidden}*{box-sizing:border-box}body{font:5.9pt Arial;color:#111}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #555;padding:.34mm .4mm;text-align:center;vertical-align:middle;line-height:1}.monthly-table th{height:5mm;background:#aaa;font-size:5.9pt}.monthly-table td{height:4.1mm;font-size:5.8pt;white-space:nowrap}.monthly-table th:nth-child(3),.monthly-table td:nth-child(3){font-size:5.4pt}.leave-row td{background:#fff700!important}.weekend td,.holiday-row td{background:#ff2020!important}.monthly-approval{font-size:5.8pt;margin-top:1.5mm}.monthly-approval .note-row td{height:4.1mm}.monthly-approval th,.monthly-approval td{padding:.35mm}.monthly-signature-space{height:4mm}.monthly-signature{max-width:9mm;max-height:4mm;display:block;margin:auto}.sheet-subtitle,.sheet-title p,#monthlyPrintFooterStyles{display:none}h2{text-align:center;font-size:10.5pt;margin:0 0 1mm}.monthly-legend{display:flex;justify-content:center;gap:14px;margin:1mm 0;font-size:5.8pt}.monthly-legend i{display:inline-block;width:7px;height:7px;border:1px solid #555}.weekend-key{background:#ff2020}.leave-key{background:#fff700}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h2>Pengecekan Bulanan Suhu Ruang Server (${room})</h2><div class="monthly-legend"><span><i class="weekend-key"></i>Sabtu, Minggu, dan hari libur</span><span><i class="leave-key"></i>Cuti / Izin</span></div>${copy.querySelector('.monthly-table-wrap')?.innerHTML||''}${copy.querySelector('.monthly-approval')?.outerHTML||''}</body></html>`);win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),250)}}
queueMicrotask(installCompactPrintOverrides);

function installLocalOnlySettings(){const grid=$('#settings .settings-grid');if(!grid||grid.dataset.localOnly)return;grid.dataset.localOnly='1';const protectedCards=new Set(['signatureManager','localUserManager','loginBackgroundManager']);[...grid.children].filter(card=>!protectedCards.has(card.id)).forEach(card=>card.remove());grid.querySelector('.local-mode-card')?.remove()}
queueMicrotask(installLocalOnlySettings);

/* Keep one, and only one, toolbar in the temperature-checking module. */
function enforceSingleServerToolbar(){
  const section=$('#server');
  const title=section?.querySelector('.section-title');
  if(!section||!title)return;

  const oldPrint=section.querySelector('#printServerReport');
  const r610Input=section.querySelector('#scanTemperaturePhoto input[type="file"]');
  const lantai5Input=section.querySelector('#uploadLantai5 input[type="file"]');
  const addButton=section.querySelector('.add');
  let store=section.querySelector('#serverActionStore');
  if(!store){
    store=document.createElement('div');
    store.id='serverActionStore';
    store.hidden=true;
    section.append(store);
  }
  // Moving keeps listeners installed by the earlier import and print handlers.
  [oldPrint,r610Input,lantai5Input,addButton].filter(Boolean).forEach(el=>store.append(el));

  title.innerHTML='<div><h3>Pengecekan suhu server</h3><p>Ruang Lantai 5 &amp; R.610 Kaca</p></div>';
  title.firstElementChild.style.setProperty('display','block','important');
  section.querySelectorAll('#serverActionPanel,.legacy-server-actions').forEach(el=>el.remove());

  const panel=document.createElement('div');
  panel.id='serverActionPanel';
  panel.className='server-action-panel';
  panel.innerHTML=[
    '<button type="button" class="outline" data-server-action="print" data-server-command="print">Cetak pemeriksaan suhu</button>',
    '<button type="button" class="outline" data-server-action="r610">Unggah foto R.610 Kaca</button>',
    '<button type="button" class="outline" data-server-action="lantai5">Impor data digital Lantai 5</button>',
    '<button type="button" class="primary" data-server-action="add">+ Catat pemeriksaan</button>'
  ].join('');
  title.after(panel);
  panel.addEventListener('click',event=>{
    const action=event.target.closest('[data-server-action]')?.dataset.serverAction;
    if(!action)return;
    if(action==='print'){
      /*
       * Jangan meneruskan klik ke #printServerReport lama. Tombol lama
       * menghasilkan laporan tabel umum dan tidak membawa penanda hari
       * libur/izin dari formulir suhu. Seluruh titik masuk cetak suhu harus
       * memakai generator yang sama agar warna dan periode selalu identik.
       */
      event.preventDefault();
      if(typeof openCanonicalTemperaturePrint==='function'){
        openCanonicalTemperaturePrint();
      }else{
        $('#monthlyPrint')?.click();
      }
      return;
    }
    if(action==='r610')r610Input?.click();
    if(action==='lantai5')lantai5Input?.click();
    if(action==='add')addButton?.click();
  });
}
/* Do not schedule a second late redraw: installStableServerModule() below
   performs the one deterministic initialization after all add-ons are loaded. */

/* One source of truth for signature assets in screens and print pop-ups. */
function installSignaturePropagation(){
  const storageKey='ops-shared-signatures';
  const readAssets=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{return{}}};
  const image=(src,label,className='shared-signature')=>src?`<img class="${className}" src="${src}" alt="${label}">`:'';
  const refresh=()=>{
    const assets=readAssets();
    if(assets.paraf){
      data.server.forEach(row=>row[6]=assets.paraf);
      persist();
      render();
    }
    const cells=$$('#monthlyTemperature .monthly-approval .signature-cell');
    const names=['Rifqi Muhammad A','Yuna Sukmana'];
    const images=[assets.pelaksana||'',assets.approval||''];
    cells.slice(0,2).forEach((cell,index)=>{
      cell.innerHTML=`${image(images[index],`Tanda tangan ${names[index]}`,'monthly-signature')||'<span class="monthly-signature-space" aria-hidden="true"></span>'}<b>${names[index]}</b><small>Tgl : ................................</small>`;
      cell.dataset.signaturePlaced='1';
    });
    const detailed=$('#monthlyDetailedDocument');
    if(detailed){
      detailed.querySelectorAll('.shared-signature').forEach(node=>node.remove());
      const boxes=detailed.querySelectorAll('.sign-grid>div');
      if(boxes[0]&&assets.pelaksana)boxes[0].insertAdjacentHTML('beforeend',image(assets.pelaksana,'Tanda tangan pelaksana'));
      if(boxes[1]&&assets.approval)boxes[1].insertAdjacentHTML('beforeend',image(assets.approval,'Tanda tangan approval'));
    }
  };

  // Existing upload handlers save the data URL. Re-run the propagation after
  // FileReader has completed, both for current and subsequent uploads.
  document.querySelectorAll('[data-signature]').forEach(input=>{
    const previous=input.onchange;
    input.onchange=event=>{
      previous?.call(input,event);
      if(event.target.files?.[0])setTimeout(refresh,300);
    };
  });

  // All document print flows call this helper; insert the saved executor
  // signature into their dedicated signature space before the print window opens.
  const baseOpenPrintWindow=openPrintWindow;
  openPrintWindow=(title,html,options)=>{
    const assets=readAssets();
    const signed=assets.pelaksana
      ?html.replace(/<div class="signature-space"><\/div>/g,`<div class="signature-space">${image(assets.pelaksana,'Tanda tangan pelaksana')}</div>`)
      :html;
    const printSizing='<style>table img.paraf-img,table img.shared-signature{display:block;width:auto!important;height:auto!important;max-width:12mm!important;max-height:6mm!important;object-fit:contain;margin:auto}table td{height:auto!important;padding:1.2mm!important}table tr{height:auto!important}.signature-space img{display:block;max-width:42mm!important;max-height:16mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:0 auto}</style>';
    // Dokumen lama dapat masih membawa label kategori dari cache/Spreadsheet.
    // Bersihkan tepat sebelum cetak agar Absensi, Lemburan, dan dokumen lain
    // selalu memakai alasan singkat yang sama.
    return baseOpenPrintWindow(title,printSizing+sanitizeCalendarPrintMarkup(signed),options);
  };
  refresh();
}
queueMicrotask(installSignaturePropagation);

/* Final A4 monthly-temperature print layout: compact, one page, no broken labels. */
function installOnePageMonthlyPrintFinal(){
  const button=$('#monthlyPrint');
  const sheet=$('#monthlyTemperature');
  if(!button||!sheet)return;
  button.onclick=()=>{
    const copy=sheet.cloneNode(true);
    copy.querySelectorAll('[contenteditable]').forEach(node=>node.removeAttribute('contenteditable'));
    const textNodes=document.createTreeWalker(copy,NodeFilter.SHOW_TEXT);
    let textNode;
    while((textNode=textNodes.nextNode()))textNode.nodeValue=compactCalendarLabel(textNode.nodeValue);
    const table=copy.querySelector('.monthly-table');
    if(table){
      table.querySelector('colgroup')?.remove();
      table.insertAdjacentHTML('afterbegin','<colgroup><col style="width:5%"><col style="width:10%"><col style="width:26%"><col style="width:7%"><col style="width:14%"><col style="width:12%"><col style="width:8%"><col style="width:9%"><col style="width:9%"></colgroup>');
      const header=table.querySelectorAll('thead tr:first-child th');
      if(header[4])header[4].innerHTML='Suhu <small>(18°C–27°C)</small>';
    }
    const title=copy.querySelector('.sheet-title h2')?.textContent||'Pengecekan Bulanan Suhu Ruang Server';
    const win=open('','_blank');
    if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>@page{size:A4 portrait;margin:8mm 12mm}html,body{width:186mm;height:281mm;margin:0;overflow:hidden}*{box-sizing:border-box}body{font:5.7pt Arial,sans-serif;color:#111}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #555;text-align:center;vertical-align:middle;line-height:1;padding:.34mm .38mm}.monthly-table th{height:5mm;background:#aaa;font-size:5.35pt;font-weight:700;white-space:nowrap}.monthly-table th small{font-size:4.85pt;white-space:nowrap}.monthly-table td{height:4.05mm;font-size:5.7pt;white-space:nowrap}.monthly-table th:nth-child(3),.monthly-table td:nth-child(3){font-size:5.25pt;white-space:nowrap}.leave-row td{background:#fff700!important}.weekend td,.holiday-row td{background:#ff2020!important}.monthly-table img.paraf-img,.monthly-table img.shared-signature{display:block;max-width:9mm!important;max-height:3.7mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:auto}.monthly-approval{font-size:5.7pt;margin-top:1.4mm}.monthly-approval th,.monthly-approval td{padding:.34mm}.monthly-approval .note-row td{height:4.05mm}.monthly-approval td:nth-child(2){text-align:left}.monthly-approval .signature-cell{vertical-align:bottom;font-weight:700}.monthly-signature{display:block;max-width:9mm!important;max-height:3.7mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:0 auto}.monthly-signature-space{display:block;height:3.7mm}.sheet-subtitle,.sheet-title p,#monthlyPrintFooterStyles{display:none}h2{text-align:center;font-size:10.5pt;margin:0 0 1mm;white-space:nowrap}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.monthly-table tr,.monthly-approval tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body>${copy.innerHTML}</body></html>`);
    win.document.close();
    win.onafterprint=()=>setTimeout(()=>win.close(),120);
    setTimeout(()=>win.print(),300);
  };
}
queueMicrotask(installOnePageMonthlyPrintFinal);

/* Compact, resilient attendance import for Daily Attendance exports. */
function installReliableAttendanceImport(){
  const section=$('#attendance');
  const title=section?.querySelector('.section-title');
  if(!section||!title)return;
  const actions=[...title.children].find(node=>node.tagName==='DIV'&&!node.querySelector('h3'));
  if(!actions)return;
  title.querySelector('[data-delete-all="attendance"]')?.remove();
  actions.innerHTML='<label class="outline" id="attendanceImportButton" style="display:inline-flex;align-items:center;gap:7px;white-space:nowrap;cursor:pointer">⇧ Impor absensi<input id="attendanceImportFile" type="file" accept=".csv,.xls,.xlsx" multiple hidden></label><button type="button" class="primary" id="attendanceAddButton">+ Catat absensi</button>';
  $('#attendanceAddButton').onclick=()=>modal('attendance');
  const input=$('#attendanceImportFile');
  const label=$('#attendanceImportButton');
  installDailyAttendanceImporter();
}
queueMicrotask(installReliableAttendanceImport);

/* Batch importer: replaces the earlier single-file listener without reloading the page. */
function installAttendanceBatchImport(){
  installDailyAttendanceImporter();
}

/* Editable leave/holiday descriptions while preserving the compact monthly sheet. */
function installEditableMonthlyDayNotes(){
  const sheet=$('#monthlyTemperature');
  const controls=$('#monthlyPeriodControls');
  const apply=$('#applyMonthlyLeave');
  const day=$('#monthlyLeaveDay');
  const statusSelect=$('#monthlyLeaveStatus');
  if(!sheet||!controls||!apply||!day||!statusSelect)return;
  if(!$('#monthlyLeaveNote'))controls.insertAdjacentHTML('beforeend','<label style="display:inline-flex;align-items:center;gap:6px">Keterangan <input id="monthlyLeaveNote" type="text" maxlength="90" placeholder="Contoh: Izin keluarga / Libur nasional" style="width:250px"></label>');
  if(!statusSelect.querySelector('[value="holiday"]'))statusSelect.insertAdjacentHTML('beforeend','<option value="holiday">Tanggal merah / libur (merah)</option>');
  const noteInput=$('#monthlyLeaveNote');
  const detailsKey='ops-monthly-day-details';
  const notesKey='ops-monthly-footer-notes';
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const period=()=>({room:$('#monthlyRoom')?.value||'Lantai 5',month:Number($('#monthlyMonth')?.value||10),year:Number($('#monthlyYear')?.value||2026)});
  const keyFor=number=>{const p=period();return `${p.room}-${p.year}-${p.month}-${number}`};
  const dayLabel=number=>{const p=period();return new Date(p.year,p.month,number).toLocaleDateString('id-ID',{day:'numeric',month:'short'});};
  const refreshFooter=()=>{
    const p=period(),prefix=`${p.room}-${p.year}-${p.month}-`,details=read(detailsKey),saved=read(notesKey),manual=saved[`${p.room}-${p.year}-${p.month}`]||[];
    // Alasan cuti/izin harus berada pada baris tanggalnya di formulir utama,
    // bukan otomatis disalin sebagai catatan di bagian persetujuan.
    const automatic=[];
    const cells=$$('#monthlyTemperature .monthly-approval .note-row td:nth-child(2)');
    cells.forEach((cell,index)=>{cell.contentEditable='true';cell.dataset.noteIndex=index;cell.textContent=manual[index]??automatic[index]??'';});
  };
  const paint=()=>{
    const details=read(detailsKey);
    sheet.querySelectorAll('.monthly-table tbody tr[data-day]').forEach(row=>{
      const value=details[keyFor(Number(row.dataset.day))];
      const date=new Date(period().year,period().month,Number(row.dataset.day));
      const weekend=[0,6].includes(date.getDay());
      const kind=value?.kind||'';
      row.classList.toggle('leave-row',kind==='leave');
      row.classList.toggle('holiday-row',kind==='holiday');
      row.classList.toggle('weekend',weekend&&kind!=='leave'&&kind!=='holiday');
      row.title=value?.note?`${kind==='leave'?'Cuti / Izin':'Libur'}: ${value.note}`:'';
      const normalCell=row.cells?.[6],abnormalCell=row.cells?.[7];
      if(normalCell&&abnormalCell){
        if(value?.note){
          normalCell.textContent='';
          abnormalCell.textContent=value.note;
        }else{
          normalCell.textContent='';
          abnormalCell.textContent='';
        }
      }
    });
    refreshFooter();
  };
  apply.onclick=()=>{
    const number=Number(day.value),kind=statusSelect.value,details=read(detailsKey),legacy=read('ops-monthly-leave-days'),id=keyFor(number),note=noteInput.value.trim();
    if(kind==='work'){
      delete details[id];
      delete legacy[id];
    }else{
      // Warna sudah menjelaskan jenis hari. Simpan teks hanya bila pengguna
      // benar-benar menuliskan keterangan, agar tanggal merah biasa tetap bersih.
      details[id]={kind,note};
      legacy[id]=kind==='leave'?true:'holiday';
    }
    write(detailsKey,details);
    write('ops-monthly-leave-days',legacy);
    noteInput.value='';
    paint();
    toast(kind==='work'?'Penanda hari dihapus.':`${kind==='leave'?'Cuti / Izin':'Tanggal merah'} diperbarui.`);
  };
  sheet.addEventListener('input',event=>{
    const cell=event.target.closest('.monthly-approval .note-row td[data-note-index]');
    if(!cell)return;
    const p=period(),id=`${p.room}-${p.year}-${p.month}`,all=read(notesKey),values=$$('#monthlyTemperature .monthly-approval .note-row td[data-note-index]').map(item=>item.textContent.trim());
    all[id]=values;
    write(notesKey,all);
  });
  ['monthlyMonth','monthlyYear','monthlyRoom'].forEach(id=>$('#'+id)?.addEventListener('change',()=>setTimeout(paint,0)));
  new MutationObserver(()=>requestAnimationFrame(paint)).observe($('#monthlyTemperatureRows'),{childList:true});
  paint();
}
queueMicrotask(installEditableMonthlyDayNotes);

/* Apply the requested black-and-white treatment to every print pop-up only. */
function installMonochromePrinting(){
  if(window.__opsMonochromePrint)return;
  window.__opsMonochromePrint=true;
  const nativeOpen=window.open.bind(window);
  window.open=(...args)=>{
    const popup=nativeOpen(...args);
    if(!popup)return popup;
    const write=popup.document.write.bind(popup.document);
    popup.document.write=(...parts)=>{
      const printStyle='<style>@media print{*{color:#000!important;text-shadow:none!important;box-shadow:none!important}html,body,table,thead,tbody,tr,th,td,.weekend td,.holiday-row td,.leave-row td{background:#fff!important;background-image:none!important}th{font-weight:700!important;border-color:#000!important}table,th,td{border-color:#000!important}img{filter:grayscale(100%) contrast(180%)!important}.status,.badge{border-color:#000!important;background:#fff!important}.attendance-weekend td,.attendance-public-holiday td{color:#000!important;background:#ff1f1f!important}.attendance-leave td{background:#fff200!important}}</style>';
      let html=parts.join('');
      // The temperature form deliberately uses editable status colours.
      if(/<html\b[^>]*\bdata-allow-print-colors(?=[\s=>])/i.test(html))return write(html);
      html=html.includes('</head>')?html.replace('</head>',printStyle+'</head>'):printStyle+html;
      return write(html);
    };
    return popup;
  };
}
queueMicrotask(installMonochromePrinting);

/* Attendance leave/holiday markers with an editable reason per date. */
function installAttendanceDayMarkers(){
  const section=$('#attendance');
  const table=section?.querySelector('.table-wrap');
  if(!section||!table)return;
  if(!$('#attendanceDayControls'))table.insertAdjacentHTML('beforebegin','<div id="attendanceDayControls" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px"><b style="font-size:13px">Penanda tanggal</b><input id="attendanceMarkerDate" type="date"><select id="attendanceMarkerKind"><option value="holiday">Tanggal merah / libur</option><option value="leave">Cuti / Izin</option><option value="work">Hari kerja normal</option></select><input id="attendanceMarkerReason" type="text" maxlength="90" placeholder="Contoh: Libur nasional / Izin keluarga" style="min-width:240px"><button type="button" class="outline" id="applyAttendanceMarker">Terapkan</button></div>');
  const storeKey='ops-attendance-day-markers';
  const read=()=>{try{return JSON.parse(localStorage.getItem(storeKey)||'{}')}catch{return{}}};
  const write=value=>localStorage.setItem(storeKey,JSON.stringify(value));
  const parseDate=text=>{
    const value=String(text||'').trim();
    const numeric=value.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/);
    if(numeric)return `${numeric[3]}-${numeric[2].padStart(2,'0')}-${numeric[1].padStart(2,'0')}`;
    const months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};
    const words=value.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(20\d{2})$/);
    if(words){const month=Object.keys(months).find(key=>words[2].startsWith(key));if(month!==undefined)return `${words[3]}-${String(months[month]+1).padStart(2,'0')}-${words[1].padStart(2,'0')}`;}
    return '';
  };
  const mark=()=>{
    const markers=read();
    $$('#attendanceRows tr').forEach(row=>{
      const date=parseDate(row.cells?.[1]?.textContent);
      if(!date)return;
      const item=Object.prototype.hasOwnProperty.call(markers,date)?markers[date]:window.opsIndonesianHolidays?.[date];
      const izin=/^izin$/i.test(row.cells?.[2]?.textContent.trim()||'');
      const kind=item?.kind||(izin?'leave':'');
      const background=kind==='holiday'?'#ff1f1f':kind==='leave'?'#fff200':'';
      row.style.background=background;
      [...row.cells].forEach(cell=>cell.style.background=background);
      row.title=item?.reason?`${kind==='holiday'?'Tanggal merah / libur':'Cuti / Izin'}: ${item.reason}`:izin?'Cuti / Izin':'';
      const statusCell=row.cells?.[4];
      if(!statusCell)return;
      const original=statusCell.dataset.originalStatus||statusCell.textContent.trim();
      statusCell.dataset.originalStatus=original;
      const reason=item?.reason||(izin?'Cuti / Izin':'');
      statusCell.innerHTML=reason?`${esc(original)}<small style="display:block;font-weight:600;color:#111;margin-top:3px">${esc(reason)}</small>`:esc(original);
    });
  };
  $('#applyAttendanceMarker').onclick=()=>{
    const date=$('#attendanceMarkerDate').value;
    const kind=$('#attendanceMarkerKind').value;
    const reason=$('#attendanceMarkerReason').value.trim();
    if(!date)return toast('Pilih tanggal terlebih dahulu.');
    const markers=read();
    markers[date]={kind,reason:reason||(kind==='holiday'?'Tanggal merah / libur':kind==='leave'?'Cuti / Izin':'Hari kerja normal'),source:'manual'};
    write(markers);
    $('#attendanceMarkerReason').value='';
    mark();
    toast('Penanda absensi diperbarui.');
  };
  let queued=false;
  new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;mark()})}).observe($('#attendanceRows'),{childList:true});
  mark();
}
queueMicrotask(installAttendanceDayMarkers);

/* Coalesce bursts of redraws and make the attendance print fit one A4 page. */
function installLeanRuntime(){
  if(window.__opsLeanRuntime)return;
  window.__opsLeanRuntime=true;
  const immediateRender=render;
  let scheduled=false;
  render=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;immediateRender()})};
  const topPrint=$('#printAll');
  const previousPrint=topPrint?.onclick;
  const compactAttendancePrint=()=>{
    const month=Number($('#attendance [data-period-month="attendance"]')?.value??10);
    const year=Number($('#attendance [data-period-year="attendance"]')?.value??2026);
    const markers=(()=>{try{return JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{return{}}})();
    const dateId=text=>{const value=String(text||'');const match=value.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)\s+(20\d{2})$/i);const map={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};return match?`${match[3]}-${String(map[match[2].toLowerCase()]+1).padStart(2,'0')}-${match[1].padStart(2,'0')}`:''};
    const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const attendanceByDate=Object.fromEntries(data.attendance.map(row=>[dateId(row[1]),row]).filter(([date])=>date));
    const lastDay=new Date(year,month+1,0).getDate(),defaultName=data.attendance.find(row=>row?.[0])?.[0]||'';
    const rows=Array.from({length:lastDay},(_,index)=>{
      const day=index+1,date=new Date(year,month,day),id=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,row=attendanceByDate[id],marker=Object.prototype.hasOwnProperty.call(markers,id)?markers[id]:window.opsIndonesianHolidays?.[id],weekend=[0,6].includes(date.getDay()),holiday=marker?.kind==='holiday',leave=marker?.kind==='leave';
      const rowClass=leave?'attendance-leave':holiday?'attendance-public-holiday':weekend?'attendance-weekend':'';
      const dayLabel=`${days[date.getDay()]}, ${String(day).padStart(2,'0')} ${months[month]} ${year}`;
      const note=marker?.reason||'';
      const masuk=leave?(marker?.inText||marker?.reason||'IZIN'):(row?.[2]||'—'),pulang=leave?(marker?.outText||marker?.reason||'IZIN'):(row?.[3]||'—');
      return `<tr class="${rowClass}" title="${esc(note)}"><td>${esc(row?.[0]||defaultName)}</td><td>${esc(dayLabel)}</td><td>${esc(masuk)}</td><td>${esc(pulang)}</td></tr>`;
    }).join('');
    const period=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(year,month,1));
    const win=open('','_blank');
    if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:9mm 13mm}*{box-sizing:border-box}body{font:8.4pt Arial,sans-serif;color:#000;margin:0}h1{text-align:center;font-size:14pt;margin:0 0 3mm}p{margin:1mm 0;font-size:8.6pt}hr{border:0;border-top:1.6px solid #000;margin:3.5mm 0}table{border-collapse:collapse;width:88%;margin:0 auto;table-layout:fixed}th,td{border:1px solid #000;padding:1mm 1.5mm;line-height:1.1;height:5.45mm}th{text-align:center;font-size:8.8pt;font-weight:700;background:#f1f1f1}td:first-child{width:20%}td:nth-child(2){width:42%}td:nth-child(3),td:nth-child(4){width:19%;text-align:center}td small{display:block;font-size:6.6pt;margin-top:.35mm;font-weight:600}.attendance-weekend td,.attendance-public-holiday td{color:#b10f1e;background:#fff1f2;font-weight:700}.attendance-leave td{background:#fff6bf}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>Absensi</h1><p><b>Periode ${period}</b></p><p>Dicetak: ${new Date().toLocaleDateString('id-ID')}</p><hr><table><thead><tr><th>Nama</th><th>Tanggal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    win.document.close();
    win.onafterprint=()=>setTimeout(()=>win.close(),120);
    setTimeout(()=>win.print(),250);
  };
  if(topPrint)topPrint.onclick=()=>$('.report-page.active-page')?.id==='attendance'?compactAttendancePrint():previousPrint?.call(topPrint);
  document.addEventListener('click',event=>{const button=event.target.closest('[data-print="attendance"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();compactAttendancePrint()},true);
}
queueMicrotask(installLeanRuntime);

/* Official Indonesian holidays are merged with (and never overwrite) local manual markers. */
function installIndonesianHolidayCalendar(){
  if(window.__opsHolidayCalendar)return;
  window.__opsHolidayCalendar=true;
  const holiday=(date,reason)=>[date,{kind:'holiday',reason,source:'official'}];
  const official=Object.fromEntries([
    holiday('2026-01-01','Tahun Baru Masehi'),holiday('2026-01-16','Isra Mikraj Nabi Muhammad SAW'),holiday('2026-02-16','Cuti bersama Tahun Baru Imlek'),holiday('2026-02-17','Tahun Baru Imlek'),holiday('2026-03-18','Cuti bersama Hari Suci Nyepi'),holiday('2026-03-19','Hari Suci Nyepi'),holiday('2026-03-20','Cuti bersama Idulfitri'),holiday('2026-03-21','Idulfitri'),holiday('2026-03-22','Idulfitri'),holiday('2026-03-23','Cuti bersama Idulfitri'),holiday('2026-03-24','Cuti bersama Idulfitri'),holiday('2026-04-03','Wafat Yesus Kristus'),holiday('2026-04-05','Kebangkitan Yesus Kristus'),holiday('2026-05-01','Hari Buruh Internasional'),holiday('2026-05-14','Kenaikan Yesus Kristus'),holiday('2026-05-15','Cuti bersama Kenaikan Yesus Kristus'),holiday('2026-05-27','Iduladha'),holiday('2026-05-28','Cuti bersama Iduladha'),holiday('2026-05-31','Hari Raya Waisak'),holiday('2026-06-01','Hari Lahir Pancasila'),holiday('2026-06-16','Tahun Baru Islam'),holiday('2026-08-17','Hari Kemerdekaan RI'),holiday('2026-08-25','Maulid Nabi Muhammad SAW'),holiday('2026-12-24','Cuti bersama Natal'),holiday('2026-12-25','Kelahiran Yesus Kristus'),
    holiday('2027-01-01','Tahun Baru Masehi'),holiday('2027-01-05','Isra Mikraj Nabi Muhammad SAW'),holiday('2027-02-05','Cuti bersama Tahun Baru Imlek'),holiday('2027-02-06','Tahun Baru Imlek'),holiday('2027-03-08','Hari Suci Nyepi'),holiday('2027-03-09','Cuti bersama Hari Suci Nyepi'),holiday('2027-03-10','Idulfitri'),holiday('2027-03-11','Idulfitri'),holiday('2027-03-12','Cuti bersama Idulfitri'),holiday('2027-03-15','Cuti bersama Idulfitri'),holiday('2027-03-25','Cuti bersama Wafat Yesus Kristus'),holiday('2027-03-26','Wafat Yesus Kristus'),holiday('2027-03-28','Kebangkitan Yesus Kristus'),holiday('2027-05-01','Hari Buruh Internasional'),holiday('2027-05-06','Kenaikan Yesus Kristus'),holiday('2027-05-17','Iduladha'),holiday('2027-05-18','Cuti bersama Iduladha'),holiday('2027-05-19','Cuti bersama Iduladha'),holiday('2027-05-20','Hari Raya Waisak'),holiday('2027-06-01','Hari Lahir Pancasila'),holiday('2027-06-06','Tahun Baru Islam'),holiday('2027-08-15','Maulid Nabi Muhammad SAW'),holiday('2027-08-17','Hari Kemerdekaan RI'),holiday('2027-12-24','Cuti bersama Natal'),holiday('2027-12-25','Kelahiran Yesus Kristus'),holiday('2027-12-26','Cuti bersama Natal')
  ]);
  [2025,2026,2027,2028,2029,2030].forEach(year=>{
    [['01-01','Tahun Baru Masehi'],['05-01','Hari Buruh Internasional'],['06-01','Hari Lahir Pancasila'],['08-17','Hari Kemerdekaan RI'],['12-25','Kelahiran Yesus Kristus']].forEach(([monthDay,reason])=>{const date=`${year}-${monthDay}`;if(!official[date])official[date]={kind:'holiday',reason,source:'official'};});
  });
  window.opsIndonesianHolidays=official;
  const controls=$('#attendanceDayControls');
  if(!controls)return;
  controls.innerHTML='<div class="attendance-marker-heading"><b>Penanda tanggal</b><small>Libur resmi otomatis • rentang manual untuk libur, cuti, atau izin</small></div><label>Mulai<input id="attendanceMarkerStart" type="date"></label><label>Sampai<input id="attendanceMarkerEnd" type="date"></label><label>Jenis<select id="attendanceMarkerKind"><option value="holiday">Tanggal merah / libur</option><option value="leave">Cuti / Izin</option><option value="work">Hari kerja normal</option></select></label><label class="attendance-marker-reason">Keterangan<input id="attendanceMarkerReason" type="text" maxlength="90" placeholder="Contoh: Izin keluarga / libur pengganti"></label><button type="button" class="primary" id="applyAttendanceMarker">Terapkan rentang</button>';
  const storage='ops-attendance-day-markers';
  const read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}};
  const write=value=>localStorage.setItem(storage,JSON.stringify(value));
  const applyRows=()=>{
    const markers=read();
    $$('#attendanceRows tr').forEach(row=>{
      const raw=row.cells?.[1]?.textContent.trim()||'';
      const numeric=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/),words=raw.toLowerCase().match(/^(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|sep|okt|nov|des)[a-z]*\s+(20\d{2})$/);
      const monthIndex={jan:1,feb:2,mar:3,apr:4,mei:5,jun:6,jul:7,agu:8,sep:9,okt:10,nov:11,des:12};
      const date=numeric?`${numeric[3]}-${numeric[2].padStart(2,'0')}-${numeric[1].padStart(2,'0')}`:words?`${words[3]}-${String(monthIndex[words[2]]).padStart(2,'0')}-${words[1].padStart(2,'0')}`:'';
      if(!date)return;
      const item=Object.prototype.hasOwnProperty.call(markers,date)?markers[date]:official[date];
      const izin=/^izin$/i.test(row.cells?.[2]?.textContent.trim()||'');
      const kind=item?.kind||(izin?'leave':'');
      const background=kind==='holiday'?'#ff1f1f':kind==='leave'?'#fff200':'';
      row.style.background=background;[...row.cells].forEach(cell=>cell.style.background=background);
      row.title=item?.reason||'';
      const status=row.cells?.[4];
      if(status){const original=status.dataset.originalStatus||status.textContent.trim();status.dataset.originalStatus=original;const note=item?.reason||(izin?'Cuti / Izin':'');status.innerHTML=note?`${esc(original)}<small class="attendance-day-note">${esc(note)}</small>`:esc(original);}
    });
  };
  $('#applyAttendanceMarker').onclick=()=>{
    const start=$('#attendanceMarkerStart').value,end=$('#attendanceMarkerEnd').value,kind=$('#attendanceMarkerKind').value,reason=$('#attendanceMarkerReason').value.trim();
    if(!start)return toast('Pilih tanggal mulai terlebih dahulu.');
    if(end&&end<start)return toast('Tanggal selesai tidak boleh sebelum tanggal mulai.');
    const finalDate=end||start,from=new Date(`${start}T00:00:00`),to=new Date(`${finalDate}T00:00:00`),markers=read();
    for(let cursor=new Date(from);cursor<=to;cursor.setDate(cursor.getDate()+1)){const date=`${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}-${String(cursor.getDate()).padStart(2,'0')}`;markers[date]={kind,reason:reason||(kind==='holiday'?'Tanggal merah / libur':kind==='leave'?'Cuti / Izin':'Hari kerja normal'),source:'manual'};}
    write(markers);$('#attendanceMarkerReason').value='';applyRows();render();setTimeout(applyRows,80);toast(`Penanda diterapkan untuk ${start===finalDate?'1 tanggal':'rentang tanggal terpilih'}.`);
  };
  new MutationObserver(()=>requestAnimationFrame(applyRows)).observe($('#attendanceRows'),{childList:true});
  applyRows();
}
queueMicrotask(installIndonesianHolidayCalendar);

/* A manual leave marker must also be visible as an attendance row, even when the import has no record for that day. */
function syncLeaveMarkersToAttendance(){
  const button=$('#applyAttendanceMarker');if(!button)return;
  const markerKey='ops-attendance-day-markers',backupKey='ops-attendance-leave-backups';
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const dateId=value=>window.opsDataIntegrity.dateKey(value);
  const label=id=>{const [year,month,day]=id.split('-').map(Number),names=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];return `${String(day).padStart(2,'0')} ${names[month-1]} ${year}`};
  const sync=()=>{const markers=read(markerKey),backups=read(backupKey),defaultName=data.attendance.find(row=>row?.[0])?.[0]||'Rifqi';let changed=false;
    Object.entries(markers).forEach(([id,marker])=>{const index=data.attendance.findIndex(row=>dateId(row[1])===id);if(marker?.kind==='leave'){const reason=marker.reason||'Cuti / Izin',masuk=marker.inText||reason||'IZIN',pulang=marker.outText||reason||'IZIN';if(index<0){data.attendance.push([defaultName,label(id),masuk,pulang,reason]);backups[id]={created:true};changed=true;}else{if(!backups[id])backups[id]={row:[...data.attendance[index]]};const row=data.attendance[index];if(row[2]!==masuk||row[3]!==pulang||row[4]!==reason){data.attendance[index]=[row[0],row[1],masuk,pulang,reason];changed=true;}}}else if(backups[id]){if(backups[id].created&&index>=0)data.attendance.splice(index,1);else if(backups[id].row&&index>=0)data.attendance[index]=backups[id].row;delete backups[id];changed=true;}});
    localStorage.setItem(backupKey,JSON.stringify(backups));if(changed){persist();render();}
  };
  button.addEventListener('click',()=>setTimeout(sync,40));
  const style=document.createElement('style');style.textContent='@media screen{#attendanceRows .attendance-day-note{font-size:11px!important;color:#755300!important;font-weight:800!important}}';document.head.appendChild(style);
}
queueMicrotask(syncLeaveMarkersToAttendance);

function showLeaveReasonInAttendance(){
  const rows=$('#attendanceRows');if(!rows)return;
  const read=()=>{try{return JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{return{}}};
  const id=value=>{const match=String(value||'').trim().match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(20\d{2})$/i),map={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};return match?`${match[3]}-${String(map[match[2].toLowerCase().slice(0,3)]+1).padStart(2,'0')}-${match[1].padStart(2,'0')}`:''};
  const paint=()=>{const markers=read();rows.querySelectorAll('tr').forEach(row=>{const marker=markers[id(row.cells?.[1]?.textContent)];if(marker?.kind!=='leave')return;const reason=marker.reason||'Cuti / Izin';row.cells[2].textContent=marker.inText||reason||'IZIN';row.cells[3].textContent=marker.outText||reason||'IZIN';row.cells[4].innerHTML=`Izin<small class="attendance-day-note">${esc(reason)}</small>`;row.title=`Cuti / Izin: ${reason}`;});};
  new MutationObserver(()=>requestAnimationFrame(paint)).observe(rows,{childList:true});setTimeout(paint,120);
}
queueMicrotask(showLeaveReasonInAttendance);

function installAttendanceMarkerEditor(){
  const dateId=value=>{const match=String(value||'').trim().match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(20\d{2})$/i),map={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};return match?`${match[3]}-${String(map[match[2].toLowerCase().slice(0,3)]+1).padStart(2,'0')}-${match[1].padStart(2,'0')}`:''};
  const label=id=>{const [year,month,day]=id.split('-').map(Number),names=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];return `${String(day).padStart(2,'0')} ${names[month-1]} ${year}`};
  document.addEventListener('click',event=>{
    const editButton=event.target.closest('[data-edit^="attendance:"]');if(!editButton)return;
    const index=Number(editButton.dataset.edit.split(':')[1]),row=data.attendance[index],id=dateId(row?.[1]);if(!id)return;
    let saved={};try{saved=JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{}
    const current=saved[id]||window.opsIndonesianHolidays?.[id];if(!current)return;
    event.preventDefault();event.stopImmediatePropagation();
    $('#attendanceMarkerEditModal')?.remove();
    document.body.insertAdjacentHTML('beforeend',`<div id="attendanceMarkerEditModal" class="modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">PENANDA ABSENSI</p><h3>Edit keterangan ${esc(label(id))}</h3><p class="doc-meta">Keterangan ini akan tampil pada status absensi dan hasil cetak.</p><div class="reimburse-doc-grid"><label>Jenis penanda<select id="markerEditKind"><option value="leave">Cuti / Izin</option><option value="holiday">Tanggal merah / libur</option><option value="work">Hari kerja normal</option></select></label><label class="full">Keterangan / alasan<input id="markerEditReason" maxlength="90" value="${esc(current.reason||'')}" placeholder="Contoh: Izin ke dokter / Libur nasional perusahaan"></label></div><div class="reimburse-doc-actions"><button type="button" class="outline" id="cancelMarkerEdit">Batal</button><button type="button" class="primary" id="saveMarkerEdit">Simpan perubahan</button></div></div></div>`);
    const modal=$('#attendanceMarkerEditModal');modal.querySelector('.reimburse-doc-grid').insertAdjacentHTML('beforeend',`<label>Teks kolom Masuk<input id="markerEditInText" maxlength="90" value="${esc(current.inText||current.reason||'IZIN')}" placeholder="Contoh: Izin ke dokter"></label><label>Teks kolom Pulang<input id="markerEditOutText" maxlength="90" value="${esc(current.outText||current.reason||'IZIN')}" placeholder="Contoh: Izin ke dokter"></label>`);$('#markerEditKind').value=current.kind||'leave';const close=()=>modal.remove();modal.querySelector('.close').onclick=close;$('#cancelMarkerEdit').onclick=close;modal.onclick=e=>{if(e.target===modal)close()};
    $('#saveMarkerEdit').onclick=()=>{const kind=$('#markerEditKind').value,reason=$('#markerEditReason').value.trim()||(kind==='leave'?'Cuti / Izin':kind==='holiday'?'Tanggal merah / libur':'Hari kerja normal'),inText=$('#markerEditInText').value.trim()||reason,outText=$('#markerEditOutText').value.trim()||reason;saved[id]={kind,reason,inText,outText,source:'manual'};localStorage.setItem('ops-attendance-day-markers',JSON.stringify(saved));const entry=data.attendance[index];if(kind==='leave')data.attendance[index]=[entry[0],entry[1],inText,outText,reason];persist();render();setTimeout(()=>{const target=[...$('#attendanceRows').querySelectorAll('tr')].find(item=>dateId(item.cells?.[1]?.textContent)===id);if(!target)return;if(kind==='leave'){target.cells[2].textContent=inText;target.cells[3].textContent=outText;}if(target.cells?.[4])target.cells[4].innerHTML=kind==='leave'?`Izin<small class="attendance-day-note">${esc(reason)}</small>`:`${esc(entry?.[4]||'Hadir')}<small class="attendance-day-note">${esc(reason)}</small>`;},60);close();toast('Keterangan penanda absensi diperbarui.');};
  },true);
}
queueMicrotask(installAttendanceMarkerEditor);

/* One lightweight screen-only button system keeps actions consistent without affecting print output. */
function installModernButtonSystem(){
  if($('#ops-modern-button-system'))return;
  const style=document.createElement('style');style.id='ops-modern-button-system';style.textContent='@media screen{main button,.modal button,.primary,.outline,.edit-row,.delete-row{border-radius:10px!important;min-height:38px;padding:8px 14px!important;font-weight:700;letter-spacing:.01em;transition:transform .16s ease,box-shadow .16s ease,background .16s ease;border:1px solid #c9d7ee}main button:hover,.modal button:hover,.primary:hover,.outline:hover,.edit-row:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(19,67,135,.14)}main button:focus-visible,.modal button:focus-visible{outline:3px solid rgba(36,108,255,.3);outline-offset:2px}.primary{border-color:#2468f2!important;background:linear-gradient(135deg,#3478ff,#245fe6)!important;box-shadow:0 5px 14px rgba(36,96,230,.2)}.outline,.edit-row{background:#fff!important;color:#213a61!important}.delete-row,button.danger{border-color:#f0aaaa!important;color:#b42318!important}.attendance-marker-heading{display:flex;flex-direction:column;gap:2px;margin-right:6px}.attendance-marker-heading small{font-size:11px;color:#60708b}.attendance-marker-heading b{font-size:13px}.attendance-marker-reason{min-width:min(280px,100%)}#attendanceDayControls{display:flex;flex-wrap:wrap;align-items:end;gap:10px;margin:0 0 14px;padding:12px 14px;background:#f7faff;border:1px solid #d8e4f7;border-radius:12px}#attendanceDayControls label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:700;color:#344866}#attendanceDayControls input,#attendanceDayControls select{height:38px;box-sizing:border-box;border:1px solid #c9d7ee;border-radius:8px;padding:0 10px;background:#fff;color:#17253d}.attendance-day-note{display:block;margin-top:3px;font-size:10px;font-weight:700;color:#111}}';document.head.append(style);
}
queueMicrotask(installModernButtonSystem);

/* Reimbursement is a request for repayment, not an invoice. */
function installReimbursementOnlyWorkflow(){
  const section=$('#reimburse'),rows=$('#reimburseRows');
  if(!section||!rows||section.dataset.reimbursementOnly)return;
  section.dataset.reimbursementOnly='1';
  if(!$('#ops-reimbursement-only-style')){const style=document.createElement('style');style.id='ops-reimbursement-only-style';style.textContent='.reimburse-doc-modal .modal-card{width:min(900px,100%)}.reimburse-doc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.reimburse-doc-grid label{display:grid;gap:6px;font-size:13px;font-weight:700;color:#31425f}.reimburse-doc-grid input,.reimburse-doc-grid textarea{width:100%;border:1px solid #cbd7e9;border-radius:8px;padding:10px;font:14px inherit}.reimburse-doc-grid .full{grid-column:1/-1}.reimbursement-items{margin-top:18px;border:1px solid #d7e1ec;border-radius:10px;padding:12px}.reimbursement-items-header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}.reimbursement-items-header small{display:block;margin-top:3px;color:#667b90}.reimbursement-items .table-wrap{border:1px solid #e1e8f2;border-radius:8px;overflow:auto}.reimbursement-items table{width:100%;min-width:620px;border-collapse:collapse}.reimbursement-items th,.reimbursement-items td{padding:8px;border-bottom:1px solid #e1e8f2}.reimbursement-items input{width:100%;min-width:86px;border:1px solid #cbd7e9;border-radius:7px;padding:8px}.reimburse-doc-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}@media(max-width:620px){.reimburse-doc-grid{grid-template-columns:1fr}.reimburse-doc-grid .full{grid-column:auto}.reimbursement-items-header{align-items:flex-start;flex-direction:column}.reimburse-doc-actions button{flex:1}}';document.head.append(style);}
  const storage='ops-reimbursement-items';
  const read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}};
  const write=value=>localStorage.setItem(storage,JSON.stringify(value));
  const money=value=>`Rp${(Number(String(value||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const today=()=>new Date().toISOString().slice(0,10);
  const readable=value=>{const date=new Date(`${value}T00:00:00`);return Number.isNaN(date)?value:date.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})};
  const defaults=entry=>({recipient:'Manajer terkait',department:'',subject:`Pengajuan reimbursement ${entry?.[3]||''}`.trim(),note:'',items:[{date:today(),description:entry?.[3]||'',amount:String(entry?.[4]||'').replace(/[^\d]/g,'')}]});
  const decorate=()=>{
    rows.querySelectorAll('tr').forEach(row=>{
      const editButton=row.querySelector('[data-edit^="reimburse:"]');if(!editButton)return;
      const index=Number(editButton.dataset.edit.split(':')[1]);
      row.querySelectorAll('[data-reimbursement-document]').forEach(button=>{button.textContent='Pengajuan';button.classList.add('reimbursement-only-action')});
      if(!row.querySelector('[data-reimbursement-document]'))editButton.insertAdjacentHTML('afterend',`<button type="button" class="outline reimbursement-only-action" data-reimbursement-document="${index}">Pengajuan</button>`);
      row.querySelector('.print-row')?.remove();
    });
  };
  const help=section.querySelector('.reimburse-help');
  if(help)help.textContent='Buat satu pengajuan reimbursement dengan beberapa rincian pengeluaran dan cetak satu dokumen pengajuan.';
  section.querySelectorAll('.erp-monitor h4').forEach(node=>node.textContent='Monitor Pengajuan Reimbursement');
  const openEditor=(index,isNew=false)=>{
    const entry=isNew?null:data.reimburse[index],code=entry?.[0]||`RB-${new Date().getFullYear()}-${String(data.reimburse.length+1).padStart(3,'0')}`,saved=read()[code]||{},doc={...defaults(entry),...saved};
    if(!Array.isArray(doc.items)||!doc.items.length)doc.items=defaults(entry).items;
    $('#reimbursementDocumentModal')?.remove();
    const itemRow=(item,n)=>`<tr><td>${n+1}</td><td><input type="date" data-rb-date value="${esc(item.date||today())}"></td><td><input data-rb-description value="${esc(item.description||'')}" placeholder="Rincian pengeluaran"></td><td><input data-rb-amount inputmode="numeric" value="${esc(item.amount||'')}" placeholder="0"></td><td><button type="button" class="delete-row" data-remove-rb-item>Hapus</button></td></tr>`;
    document.body.insertAdjacentHTML('beforeend',`<div id="reimbursementDocumentModal" class="modal reimburse-doc-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">PENGAJUAN REIMBURSEMENT</p><h3>${isNew?'Buat pengajuan reimbursement':esc(code)}</h3><p class="doc-meta">Tambahkan seluruh pengeluaran pada satu pengajuan. Tidak ada nomor atau dokumen invoice.</p><div class="reimburse-doc-grid"><label>Kepada Yth.<input id="rbRecipient" value="${esc(doc.recipient)}" placeholder="Nama penerima atau jabatan"></label><label>Departemen / instansi<input id="rbDepartment" value="${esc(doc.department||'')}" placeholder="Opsional"></label><label class="full">Perihal<input id="rbSubject" value="${esc(doc.subject||'')}" placeholder="Contoh: Penggantian biaya operasional"></label><label class="full">Catatan tambahan<textarea id="rbNote" rows="2" placeholder="Opsional">${esc(doc.note||'')}</textarea></label></div><section class="reimbursement-items"><div class="reimbursement-items-header"><div><b>Rincian pengeluaran</b><small>Tambahkan beberapa item bila diperlukan.</small></div><button type="button" class="outline" id="addReimbursementItem">+ Tambah item</button></div><div class="table-wrap"><table><thead><tr><th>No.</th><th>Tanggal</th><th>Keterangan</th><th>Nominal (Rp)</th><th></th></tr></thead><tbody id="reimbursementItemRows">${doc.items.map(itemRow).join('')}</tbody></table></div></section><div class="reimburse-doc-actions"><button type="button" class="outline" id="saveReimbursementOnly">Simpan</button><button type="button" class="primary" id="printReimbursementOnly">Cetak pengajuan</button></div></div></div>`);
    const legacyLetterKey='ops-reimbursement-letter-direct',legacyLetters=()=>{try{return JSON.parse(localStorage.getItem(legacyLetterKey)||'{}')}catch{return{}}},legacySaved=legacyLetters()[code]||{};
    const legacyGrid=$('#reimbursementDocumentModal .reimburse-doc-grid');legacyGrid?.insertAdjacentHTML('afterbegin',`<label>Nomor surat<input id="rbLetterNumber" value="${esc(legacySaved.number||code)}" placeholder="001/RB/TMS/XI/2026"></label><label>Tempat, tanggal<input id="rbLetterPlaceDate" value="${esc(legacySaved.placeDate||'Jakarta, '+new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}))}"></label><label>Nama pemohon<input id="rbLetterApplicant" value="${esc(legacySaved.applicant||entry?.[2]||'Rifqi Muhammad Athallah')}"></label><label>Jabatan<input id="rbLetterPosition" value="${esc(legacySaved.position||'Team Management Services')}"></label>`);$('#reimbursementDocumentModal .eyebrow').textContent='SURAT PERMOHONAN REIMBURSEMENT';$('#reimbursementDocumentModal h3').textContent='Format Surat Reimbursement';const oldHeader=$$('#reimbursementDocumentModal .reimbursement-items th');if(oldHeader[1])oldHeader[1].textContent='Jumlah';if(oldHeader[2])oldHeader[2].textContent='Nama';$('#reimbursementDocumentModal').querySelectorAll('[data-rb-date]').forEach((input,index)=>{input.type='text';input.dataset.letterQuantity='1';input.value=legacySaved.quantities?.[index]||'1pcs';});
    const overlay=$('#reimbursementDocumentModal'),close=()=>overlay.remove();
    overlay.querySelector('.close').onclick=close;overlay.onclick=event=>{if(event.target===overlay)close()};
    const collect=()=>({recipient:$('#rbRecipient').value.trim(),department:$('#rbDepartment').value.trim(),subject:$('#rbSubject').value.trim(),note:$('#rbNote').value.trim(),items:[...$('#reimbursementItemRows').querySelectorAll('tr')].map(row=>({date:today(),quantity:row.querySelector('[data-rb-date]').value.trim(),description:row.querySelector('[data-rb-description]').value.trim(),amount:row.querySelector('[data-rb-amount]').value.trim()})).filter(item=>item.description)});
    const save=()=>{
      const value=collect();if(!value.items.length){toast('Tambahkan minimal satu rincian pengeluaran.');return null;}
      const total=value.items.reduce((sum,item)=>sum+(Number(String(item.amount).replace(/[^\d]/g,''))||0),0),summary=value.items.length===1?value.items[0].description:`${value.items.length} item reimbursement`,date=value.items[0].date||today(),record=[code,readable(date),entry?.[2]||'Rifqi Muhammad Athallah',summary,money(total),entry?.[5]||'Menunggu'];
      if(isNew)data.reimburse.unshift(record);else data.reimburse[index]=record;
      const all=read();all[code]=value;write(all);persist();render();setTimeout(decorate,0);toast('Pengajuan reimbursement tersimpan.');return{value,total,record};
    };
    $('#addReimbursementItem').onclick=()=>$('#reimbursementItemRows').insertAdjacentHTML('beforeend',itemRow({date:today(),description:'',amount:''},$('#reimbursementItemRows').children.length));
    $('#reimbursementItemRows').onclick=event=>{const remove=event.target.closest('[data-remove-rb-item]');if(remove){remove.closest('tr').remove();[...$('#reimbursementItemRows').children].forEach((row,n)=>row.cells[0].textContent=n+1)}};
    $('#saveReimbursementOnly').onclick=save;
    $('#printReimbursementOnly').addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();const result=save();if(!result)return;const {value,total}=result,letter={number:$('#rbLetterNumber').value.trim(),placeDate:$('#rbLetterPlaceDate').value.trim(),applicant:$('#rbLetterApplicant').value.trim(),position:$('#rbLetterPosition').value.trim(),recipient:$('#rbRecipient').value.trim(),items:value.items};const all=legacyLetters();all[code]=letter;localStorage.setItem(legacyLetterKey,JSON.stringify(all));const itemRows=letter.items.map((item,n)=>`<tr><td class="center">${n+1}</td><td>${esc(item.description)}</td><td class="center">${esc(item.quantity||'1pcs')}</td><td>${money(item.amount)}</td></tr>`).join('');const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Surat Permohonan Reimbursement</title><style>@page{size:A4 portrait;margin:18mm}body{font:10.5pt Arial;color:#000}h1{text-align:center;text-decoration:underline;font-size:16pt;margin:0 0 9mm}.date{text-align:right}.identity p,.recipient p{margin:0}.intro{margin:7mm 0 4mm}table{width:72%;margin:auto;border-collapse:collapse}th,td{border:1px solid #000;padding:1.2mm 2mm}th{text-align:center;background:#ddd}.center{text-align:center}.signature{width:62mm;margin:8mm 0 0 auto;text-align:center}.space{height:25mm}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>Surat Permohonan Reimbursement</h1><p class="date">${esc(letter.placeDate)}</p><p><b>Nomor</b> : ${esc(letter.number||code)}</p><div class="recipient"><p>Kepada Yth.</p><p><b>${esc(letter.recipient)}</b></p></div><div class="identity"><p style="margin-top:7mm">Melalui surat ini saya :</p><p>Nama &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${esc(letter.applicant)}</p><p>Jabatan &nbsp;&nbsp;&nbsp;&nbsp;: ${esc(letter.position)}</p></div><p class="intro">Sehubungan dengan kebutuhan kantor, dibawah ini rincian harganya :</p><table><thead><tr><th style="width:10%">NO</th><th>NAMA</th><th style="width:18%">JUMLAH</th><th style="width:25%">HARGA</th></tr></thead><tbody>${itemRows}<tr><td colspan="3" style="text-align:right"><b>TOTAL HARGA</b></td><td><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">Demikian hal ini kami laporkan, mohon persetujuan Bapak. Terima kasih atas waktu dan perhatian Bapak.</p><div class="signature"><p>Hormat Kami,</p><p><b>${esc(letter.position)}</b></p><div class="space"></div><b>${esc(letter.applicant)}</b></div></body></html>`);win.document.close();setTimeout(()=>win.print(),250);close();},true);
    $('#printReimbursementOnly').onclick=()=>{const result=save();if(!result)return;const {value,total,record}=result,itemRows=value.items.map((item,n)=>`<tr><td class="center">${n+1}</td><td>${esc(readable(item.date))}</td><td>${esc(item.description)}</td><td>${money(item.amount)}</td></tr>`).join('');openPrintWindow(`Pengajuan Reimbursement ${code}`,`<h1>Pengajuan Reimbursement</h1><p><b>Nomor Pengajuan:</b> ${esc(code)}</p><p><b>Perihal:</b> ${esc(value.subject||record[3])}</p><div style="margin-top:7mm"><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.department?`<p>${esc(value.department)}</p>`:''}<p>di Tempat</p></div><p style="margin-top:7mm">Dengan hormat, berikut rincian pengajuan reimbursement untuk dapat diproses.</p><table><thead><tr><th style="width:9%">No.</th><th style="width:22%">Tanggal</th><th>Keterangan</th><th style="width:23%">Nominal</th></tr></thead><tbody>${itemRows}<tr><td colspan="3" style="text-align:right"><b>TOTAL PENGAJUAN</b></td><td><b>${money(total)}</b></td></tr></tbody></table>${value.note?`<p style="margin-top:6mm"><b>Catatan:</b> ${esc(value.note)}</p>`:''}<p style="margin-top:7mm">Demikian pengajuan ini dibuat untuk diproses. Terima kasih.</p><div class="signature">Pemohon,<div class="signature-space"></div><b>${esc(record[2])}</b><br><small>Tgl: ................................</small></div>`);close();};
  };
  section.querySelector('.add')?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();openEditor(0,true)},true);
  document.addEventListener('click',event=>{
    const action=event.target.closest('[data-reimbursement-document],[data-edit^="reimburse:"]');if(!action)return;
    event.preventDefault();event.stopImmediatePropagation();
    const index=Number(action.dataset.reimbursementDocument??action.dataset.edit.split(':')[1]);openEditor(index,false);
  },true);
  new MutationObserver(()=>requestAnimationFrame(decorate)).observe(rows,{childList:true});
  decorate();
}
queueMicrotask(installReimbursementOnlyWorkflow);

/* Every print uses one disposable browser pop-up; it closes after printing, canceling, or Escape. */
function installDisposablePrintPopups(){
  if(window.__opsDisposablePrintPopups)return;
  window.__opsDisposablePrintPopups=true;
  const previousOpen=window.open.bind(window);
  window.open=(url='',target='_blank',features='')=>{
    const popup=previousOpen(url,'ops-report-print',`popup=yes,width=980,height=780,resizable=yes,scrollbars=yes${features?','+features:''}`);
    if(!popup)return popup;
    const close=()=>setTimeout(()=>{if(!popup.closed)popup.close()},100);
    popup.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close()}});
    const nativePrint=popup.print?.bind(popup);
    if(nativePrint)popup.print=()=>{const previousAfterPrint=popup.onafterprint;popup.onafterprint=event=>{try{previousAfterPrint?.call(popup,event)}finally{close()}};nativePrint();};
    return popup;
  };
}
queueMicrotask(installDisposablePrintPopups);

/*
 * Final local UI guard.
 * Earlier revisions of this single-file application added several toolbars and
 * print handlers over time.  This guard gives the server page and monthly
 * temperature print exactly one source of truth, immediately after startup.
 */
function installStableServerModule(){
  const section=$('#server');
  if(!section||section.dataset.stableModule)return;
  section.dataset.stableModule='1';

  // Create the real controls once, bind their imports, then move them into a
  // hidden store.  The visible toolbar only proxies to these real controls.
  cleanServerActionToolbar();
  installRoomSpecificTemperatureUploads();
  enforceSingleServerToolbar();

  let queued=false;
  const normalize=()=>{
    queued=false;
    const title=section.querySelector('.section-title');
    const panel=section.querySelector('#serverActionPanel');
    const duplicatePanels=section.querySelectorAll('#serverActionPanel').length!==1;
    const legacy=section.querySelector('.legacy-server-actions');
    if(!panel||duplicatePanels||legacy||title?.querySelector('.server-actions')){
      enforceSingleServerToolbar();
    }
  };
  new MutationObserver(()=>{
    if(queued)return;
    queued=true;
    requestAnimationFrame(normalize);
  }).observe(section,{childList:true,subtree:true});

  installMonthlyTemperaturePrintControls();
}

/* Saved colour controls for the monthly temperature sheet and its printout. */
function installMonthlyTemperaturePrintControls(){
  const controls=$('#monthlyPeriodControls');
  if(!controls){setTimeout(installMonthlyTemperaturePrintControls,0);return}
  if($('#monthlyTemperaturePrintColors'))return;
  const key='ops-monthly-temperature-print-colors';
  const defaults={header:'#e9eef5',weekend:'#ff2020',leave:'#fff200',footer:'#ffffff'};
  let saved={};try{saved=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
  const colors={...defaults,...saved};
  const preview=next=>{
    const sheet=$('#monthlyTemperature');if(!sheet)return;
    sheet.style.setProperty('--temperature-print-header',next.header);
    sheet.style.setProperty('--temperature-print-weekend',next.weekend);
    sheet.style.setProperty('--temperature-print-leave',next.leave);
    sheet.style.setProperty('--temperature-print-footer',next.footer);
  };
  if(!$('#monthlyTemperaturePrintPreview'))document.head.insertAdjacentHTML('beforeend','<style id="monthlyTemperaturePrintPreview">#monthlyTemperature .monthly-table th{background:var(--temperature-print-header,#e9eef5)!important}#monthlyTemperature .monthly-table tr.weekend td,#monthlyTemperature .monthly-table tr.holiday-row td{background:var(--temperature-print-weekend,#ff2020)!important;color:#000!important}#monthlyTemperature .monthly-table tr.leave-row td{background:var(--temperature-print-leave,#fff200)!important;color:#000!important}#monthlyTemperature .monthly-approval th{background:var(--temperature-print-header,#e9eef5)!important}#monthlyTemperature .monthly-approval .note-row td{background:var(--temperature-print-footer,#fff)!important}</style>');
  preview(colors);
  controls.insertAdjacentHTML('beforeend',`<fieldset id="monthlyTemperaturePrintColors" style="display:inline-flex;align-items:center;gap:8px;margin:0;border:0;padding:0"><legend style="position:absolute;inline-size:1px;block-size:1px;overflow:hidden">Warna tabel cetak suhu</legend><label style="display:inline-flex;align-items:center;gap:4px">Header <input type="color" data-monthly-print-color="header" value="${colors.header}"></label><label style="display:inline-flex;align-items:center;gap:4px">Tanggal merah <input type="color" data-monthly-print-color="weekend" value="${colors.weekend}"></label><label style="display:inline-flex;align-items:center;gap:4px">Cuti / izin <input type="color" data-monthly-print-color="leave" value="${colors.leave}"></label><label style="display:inline-flex;align-items:center;gap:4px">Catatan <input type="color" data-monthly-print-color="footer" value="${colors.footer}"></label></fieldset>`);
  const fields=$('#monthlyTemperaturePrintColors').querySelectorAll('[data-monthly-print-color]');
  fields.forEach(input=>input.addEventListener('input',()=>{
    const next={...defaults};
    fields.forEach(field=>next[field.dataset.monthlyPrintColor]=field.value);
    preview(next);
    localStorage.setItem(key,JSON.stringify(next));
  }));
}

function monthlyTemperaturePrintColors(){
  const defaults={header:'#e9eef5',weekend:'#ff2020',leave:'#fff200',footer:'#ffffff'};
  try{
    const saved=JSON.parse(localStorage.getItem('ops-monthly-temperature-print-colors')||'{}');
    return Object.fromEntries(Object.entries({...defaults,...saved}).map(([name,value])=>[name,/^#[0-9a-f]{6}$/i.test(value)?value:defaults[name]]));
  }catch{return defaults}
}

function openStableMonthlyTemperaturePrint(){
  const sheet=$('#monthlyTemperature'),copy=sheet?.cloneNode(true);
  if(!copy)return;
  copy.querySelectorAll('[contenteditable]').forEach(node=>node.removeAttribute('contenteditable'));
  const genericHolidayLabel=value=>/^(?:tanggal merah\s*\/\s*libur|libur\s*\/\s*tanggal merah|hari libur nasional)$/i.test(String(value||'').trim());
  const restoreBlankHolidayCells=row=>{
    const prefix=[0,1,2].map(index=>row.cells[index]?.outerHTML||'').join('');
    row.innerHTML=`${prefix}<td></td><td></td><td></td><td></td><td></td><td></td>`;
  };
  // Cache UI lama pernah menyimpan teks "TANGGAL MERAH / LIBUR" sebagai
  // alasan. Pada cetak, itu harus kembali menjadi baris merah kosong.
  copy.querySelectorAll('.temperature-day-reason').forEach(cell=>{
    const text=compactCalendarLabel(cell.textContent.trim()),row=cell.closest('tr');
    if(genericHolidayLabel(text)){restoreBlankHolidayCells(row);return;}
    cell.innerHTML=text?`<strong>${esc(text)}</strong>`:'';
  });
  const year=Number($('#monthlyYear')?.value||2026),month=Number($('#monthlyMonth')?.value||10);
  const room=$('#monthlyRoom')?.value||'Lantai 5';
  const details=(()=>{try{return JSON.parse(localStorage.getItem('ops-monthly-day-details')||'{}')}catch{return{}}})();
  copy.querySelectorAll('tr[data-day]').forEach(row=>{
    const day=Number(row.dataset.day),detail=details[`${room}-${year}-${month}-${day}`];
    const date=new Date(year,month,Number(row.dataset.day));
    if([0,6].includes(date.getDay())&&!row.classList.contains('leave-row'))row.classList.add('weekend');
    // Izin mengikuti formulir contoh: digabung dari Jam sampai Kelembaban.
    const note=compactCalendarLabel(detail?.note||'');
    if(note&&!genericHolidayLabel(note)&&row.cells?.[5]&&!row.querySelector('.temperature-day-reason')){
      row.cells[3].colSpan=3;
      row.cells[3].textContent=note;
      row.cells[3].title=note;
      row.cells[4].remove();
      row.cells[4].remove();
      // Hapus nilai lama pada Normal/Abnormal agar alasan izin tidak tercetak dua kali.
      if(row.cells[4])row.cells[4].textContent='';
      if(row.cells[5])row.cells[5].textContent='';
    }
  });
  // Lapisan terakhir sebelum cetak: renderer lama tidak boleh meninggalkan
  // ceklis status bila Jam/Suhu/Kelembaban belum lengkap.
  copy.querySelectorAll('tr[data-day]').forEach(row=>{
    if(row.querySelector('.temperature-day-reason')||row.cells.length<9)return;
    const day=Number(row.dataset.day),key=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    const record=data.server.find(item=>String(item?.[1]||'').toLowerCase()===String(room).toLowerCase()&&String(item?.[0]||'').split('/').reverse().join('-')===key);
    const complete=Boolean(record)&&[record?.[2],record?.[3],record?.[4]].every(value=>String(value||'').trim()!=='');
    if(!complete){row.cells[6].textContent='';row.cells[7].textContent='';row.cells[8].replaceChildren();}
  });
  const reasons=Object.values(details).map(detail=>detail?.note).filter(Boolean);
  copy.querySelectorAll('.monthly-approval .note-row td:nth-child(2)').forEach(cell=>{
    if(reasons.some(reason=>cell.textContent.includes(reason)))cell.textContent='';
  });
  const printTable=copy.querySelector('.monthly-table');
  if(printTable){
    printTable.querySelector('colgroup')?.remove();
    printTable.insertAdjacentHTML('afterbegin','<colgroup><col style="width:5%"><col style="width:11%"><col style="width:27%"><col style="width:7%"><col style="width:13%"><col style="width:10%"><col style="width:9%"><col style="width:9%"><col style="width:9%"></colgroup>');
  }
  const approvalTable=copy.querySelector('.monthly-approval');
  if(approvalTable){
    approvalTable.querySelector('colgroup')?.remove();
    approvalTable.insertAdjacentHTML('afterbegin','<colgroup><col style="width:5%"><col style="width:43%"><col style="width:26%"><col style="width:26%"></colgroup>');
  }
  const win=open('','_blank');
  if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
  const table=copy.querySelector('.monthly-table-wrap')?.innerHTML||'';
  const approval=copy.querySelector('.monthly-approval')?.outerHTML||'';
  const colors=monthlyTemperaturePrintColors();
  win.document.write(`<!doctype html><html data-allow-print-colors><head><meta charset="utf-8"><title>Pengecekan Bulanan Suhu Ruang Server</title><style>@page{size:A4 portrait;margin:9mm 12mm 9mm}html,body{width:186mm;height:279mm;margin:0;overflow:hidden}*{box-sizing:border-box;color:#000!important}body{padding-top:1.5mm;font:7.15pt Arial,sans-serif;color:#000}.monthly-table,.monthly-approval{width:100%;border-collapse:collapse;table-layout:fixed}.monthly-table col:nth-child(1){width:5%}.monthly-table col:nth-child(2){width:11%}.monthly-table col:nth-child(3){width:27%}.monthly-table col:nth-child(4){width:7%}.monthly-table col:nth-child(5){width:13%}.monthly-table col:nth-child(6){width:10%}.monthly-table col:nth-child(7),.monthly-table col:nth-child(8){width:9%}.monthly-table col:nth-child(9){width:9%}.monthly-table th,.monthly-table td,.monthly-approval th,.monthly-approval td{border:1px solid #000;padding:.52mm .58mm;text-align:center;vertical-align:middle;line-height:1.08}.monthly-table th{height:6.2mm;background:${colors.header}!important;font-size:7.1pt;font-weight:700}.monthly-table th small{font-size:5.75pt}.monthly-table td{height:5.15mm;font-size:7pt;white-space:nowrap}.monthly-table th:nth-child(3),.monthly-table td:nth-child(3){font-size:6.45pt}.monthly-table td:nth-child(8){white-space:normal;font-size:6.4pt;overflow-wrap:anywhere}.weekend td,.holiday-row td{background:${colors.weekend}!important}.leave-row td{background:${colors.leave}!important}.monthly-approval{font-size:6.8pt;margin-top:2mm}.monthly-approval th{background:${colors.header}!important}.monthly-approval th,.monthly-approval td{padding:.52mm}.monthly-approval .note-row td{height:5.15mm;background:${colors.footer}!important}.monthly-approval td:nth-child(2){text-align:left}.monthly-approval .signature-cell{vertical-align:bottom}.monthly-approval .signature-cell b,.monthly-approval .signature-cell small{display:block;text-align:center}.monthly-approval .signature-cell b{margin-top:.8mm}.monthly-approval .signature-cell small{margin-top:1.5mm;font-size:6.5pt}.monthly-signature-space{display:block;height:12mm}.monthly-signature{display:block;max-width:25mm!important;max-height:12mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:auto}.monthly-table img.paraf-img,.monthly-table img.shared-signature{display:block;max-width:8mm!important;max-height:3.8mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:auto}h2{text-align:center;font-size:12.3pt;margin:0 0 2mm;white-space:nowrap}.monthly-legend{display:flex;justify-content:center;gap:15px;margin:0 0 2mm;font-size:6.8pt}.monthly-legend i{display:inline-block;width:8px;height:8px;border:1px solid #000}.weekend-key{background:${colors.weekend}!important}.leave-key{background:${colors.leave}!important}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}.monthly-table tr,.monthly-approval tr{break-inside:avoid;page-break-inside:avoid}}</style></head><body><h2>Pengecekan Bulanan Suhu Ruang Server (${esc(room)})</h2><div class="monthly-legend"><span><i class="weekend-key"></i> Sabtu, Minggu, dan hari libur</span><span><i class="leave-key"></i> Cuti / Izin</span></div>${table}${approval}</body></html>`);
  win.document.close();
  win.onafterprint=()=>setTimeout(()=>win.close(),120);
  setTimeout(()=>win.print(),250);
}

/*
 * Cetak suhu tidak lagi mengkloning tabel layar. Di halaman ini terdapat
 * beberapa renderer lama; kloning membuat class warna dapat tertimpa sebelum
 * jendela cetak terbuka. Dokumen berikut dibangun langsung dari sumber data,
 * marker hari, dan periode yang sedang dipilih.
 */
function openCanonicalTemperaturePrint(){
  const room=$('#monthlyRoom')?.value||'Lantai 5';
  const month=Number($('#monthlyMonth')?.value??new Date().getMonth());
  const year=Number($('#monthlyYear')?.value||new Date().getFullYear());
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const options={
    room,month,year,records:JSON.parse(JSON.stringify(data.server)),
    details:read('ops-monthly-day-details'),legacy:read('ops-monthly-leave-days'),
    holidays:window.opsIndonesianHolidays||{},assets:read('ops-shared-signatures'),
    notes:read('ops-monthly-footer-notes')[`${room}-${year}-${month}`]||[],
    styleHref:new URL('temperature-print.css?v=20261219-r64',location.href).href
  };
  const win=window.opsTemperaturePrint.openWindow();
  if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
  win.document.open();win.document.write('<!doctype html><html lang="id"><title>Pratinjau cetak</title><body><p class="print-status" role="status">Menyiapkan pratinjau cetak...</p></body></html>');win.document.close();
  const prepare=async()=>{
    try{
      const styleText=await window.opsTemperaturePrint.loadStyles(options.styleHref);
      if(win.closed)return;
      const html=window.opsTemperaturePrint.build({...options,styleText});
      win.document.open();win.document.write(html);win.document.close();
      win.onafterprint=()=>setTimeout(()=>win.close(),120);
      win.addEventListener('keydown',event=>{if(event.key==='Escape')win.close();});
      await Promise.all([...win.document.images].map(image=>image.decode()));
      await win.document.fonts.ready;
      if(win.closed)return;
      void win.document.body.offsetHeight;
      win.document.body.dataset.printReady='true';win.focus();win.print();
    }catch(error){
      if(win.closed)return;
      const message=win.document.querySelector('.print-status');
      message.hidden=false;message.textContent='Pratinjau belum siap: '+error.message+' Tutup pratinjau dan coba cetak kembali.';
    }
  };
  prepare();
}

function installFinalPrintAndUiGuards(){
  installStableServerModule();
  // Capture phase means no older onclick handler can replace this print layout.
  document.addEventListener('click',event=>{
    const button=event.target.closest?.('#temperatureReportSettings #monthlyPrint, #serverActionPanel [data-server-action="print"]');
    if(!button)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    try{
      openCanonicalTemperaturePrint();
    }catch(error){
      console.error('Gagal membuat dokumen cetak suhu:',error);
      toast('Cetak belum dapat dibuat. Periksa data suhu lalu coba lagi.');
    }
  },true);
}
queueMicrotask(installFinalPrintAndUiGuards);

function printReimbursementLetterPaper(value,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const safeColor=(color,fallback)=>/^#[0-9a-f]{6}$/i.test(String(color||''))?color:fallback;
  const header=safeColor(colors?.header,'#d9e2f3'),body=safeColor(colors?.body,'#ffffff'),totalColor=safeColor(colors?.total,'#e2f0d9');
  const date=new Date(`${value.letterDate||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?value.letterDate:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
  const items=value.items.map((item,n)=>`<tr><td class="center no-col">${n+1}</td><td class="name-col">${esc(item.name)}</td><td class="center quantity-col">${esc(item.quantity||'-')}</td><td class="price-col">${money(item.amount)}</td></tr>`).join('');
  openPrintWindow('Surat Permohonan Reimbursement',`<style>@page{size:A4 portrait;margin:30mm 30mm 30mm 40mm}body{padding-top:8mm}.rb-print-table{width:100%!important;max-width:100%;table-layout:fixed!important;margin:4mm 0 0!important}.rb-print-table th,.rb-print-table td{white-space:normal;overflow-wrap:anywhere}.rb-print-table th{background:${header}!important}.rb-print-table tbody tr:not(:last-child) td{background:${body}!important}.rb-print-table tbody tr:last-child td{background:${totalColor}!important}.rb-print-table .no-col{width:9%;text-align:center}.rb-print-table .name-col{width:48%}.rb-print-table .quantity-col{width:18%;text-align:center}.rb-print-table .price-col{width:25%;white-space:nowrap}.rb-print-table .total-label{text-align:right}.rb-letter-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12mm;margin:0 0 7mm}.rb-letter-head p{margin:0}.rb-letter-date{text-align:right;white-space:nowrap}.rb-identity{display:grid;grid-template-columns:25mm 4mm auto;gap:0;max-width:130mm}.rb-identity p{display:contents}.rb-identity span{grid-column:1}.rb-identity b{grid-column:2;font-weight:400}.rb-identity em{grid-column:3;font-style:normal}</style><h1 style="text-decoration:underline;margin-bottom:4mm">Surat Permohonan Reimbursement</h1><div class="rb-letter-head"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p></div><p class="rb-letter-date">${esc(value.city||'Jakarta')}, ${esc(dateText)}</p></div><p style="margin-top:6mm">Melalui surat ini saya :</p><div class="rb-identity"><p><span>Nama</span><b>:</b><em>${esc(value.requester)}</em></p><p><span>Jabatan</span><b>:</b><em>${esc(value.position)}</em></p></div><p style="margin-top:6mm">Sehubungan dengan kebutuhan kantor, dibawah ini rincian harganya :</p><table class="rb-print-table"><thead><tr><th style="width:9%">No</th><th style="width:48%">Nama</th><th style="width:18%">Jumlah</th><th style="width:25%">Harga</th></tr></thead><tbody>${items}<tr><td colspan="3" class="total-label"><b>TOTAL HARGA</b></td><td class="price-col"><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">${esc(value.closing)}</p><div class="signature">${esc(value.signLabel||'Hormat Kami,')}<br><b>${esc(value.position)}</b><div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);
}

function printReimbursementLetterPaperAdjusted(value,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const safeColor=(color,fallback)=>/^#[0-9a-f]{6}$/i.test(String(color||''))?color:fallback;
  const header=safeColor(colors?.header,'#d9e2f3'),body=safeColor(colors?.body,'#ffffff'),totalColor=safeColor(colors?.total,'#e2f0d9');
  const date=new Date(`${value.letterDate||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?value.letterDate:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
  const items=value.items.map((item,n)=>`<tr><td class="center no-col">${n+1}</td><td class="name-col">${esc(item.name)}</td><td class="center quantity-col">${esc(item.quantity||'-')}</td><td class="price-col">${money(item.amount)}</td></tr>`).join('');
  openPrintWindow('Surat Permohonan Reimbursement',`<style>@page{size:A4 portrait;margin:22mm 18mm}body{padding-top:0!important}.rb-print-table{width:100%!important;max-width:100%;table-layout:fixed!important;margin:4mm 0 0!important}.rb-print-table th,.rb-print-table td{white-space:normal;overflow-wrap:anywhere}.rb-print-table th{background:${header}!important}.rb-print-table tbody tr:not(:last-child) td{background:${body}!important}.rb-print-table tbody tr:last-child td{background:${totalColor}!important}.rb-print-table .no-col{width:9%;text-align:center}.rb-print-table .name-col{width:48%}.rb-print-table .quantity-col{width:18%;text-align:center}.rb-print-table .price-col{width:25%;white-space:nowrap;overflow-wrap:normal;text-align:right;font-size:9pt;font-variant-numeric:tabular-nums}.rb-print-table .total-label{text-align:right}.rb-letter-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12mm;margin:8mm 0 7mm}.rb-letter-head p{margin:0}.rb-letter-date{text-align:right;white-space:nowrap}.rb-identity{display:grid;grid-template-columns:25mm 4mm auto;gap:0;max-width:130mm}.rb-identity p{display:contents}.rb-identity span{grid-column:1}.rb-identity b{grid-column:2;font-weight:400}.rb-identity em{grid-column:3;font-style:normal}</style><h1 style="text-decoration:underline;margin:0">Surat Permohonan Reimbursement</h1><div class="rb-letter-head"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p></div><p class="rb-letter-date">${esc(value.city||'Jakarta')}, ${esc(dateText)}</p></div><p style="margin-top:6mm">Melalui surat ini saya :</p><div class="rb-identity"><p><span>Nama</span><b>:</b><em>${esc(value.requester)}</em></p><p><span>Jabatan</span><b>:</b><em>${esc(value.position)}</em></p></div><p style="margin-top:6mm">Sehubungan dengan kebutuhan kantor, dibawah ini rincian harganya :</p><table class="rb-print-table"><thead><tr><th style="width:9%">No</th><th style="width:48%">Nama</th><th style="width:18%">Jumlah</th><th style="width:25%">Harga</th></tr></thead><tbody>${items}<tr><td colspan="3" class="total-label"><b>TOTAL HARGA</b></td><td class="price-col"><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">${esc(value.closing)}</p><div class="signature">${esc(value.signLabel||'Hormat Kami,')}<br><b>${esc(value.position)}</b><div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);
}

function requestPaperColors(code){try{return{header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...(JSON.parse(localStorage.getItem('ops-request-table-colors')||'{}')[code]||{})}}catch{return{header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9'}}}
function printRequestPaper(value,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`,date=new Date(`${value.date||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?value.date:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}),c={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...colors};
  const items=value.items.map((item,n)=>{const qty=Number(String(item.quantity).replace(',','.'))||1,price=Number(String(item.price).replace(/[^\d]/g,''))||0;return `<tr><td class="center">${n+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(price)}</td><td>${money(qty*price)}</td></tr>`}).join('');
  openPrintWindow('Pengajuan Barang',`<style>@page{size:A4 portrait;margin:30mm 30mm 30mm 40mm}body{padding-top:0!important}.paper-head{display:flex;justify-content:space-between;gap:12mm;margin:8mm 0 7mm}.paper-head p{margin:0}.paper-date{text-align:right;white-space:nowrap}.paper-table{width:100%!important;table-layout:fixed!important;margin:4mm 0 0!important}.paper-table th,.paper-table td{white-space:normal;overflow-wrap:anywhere}.paper-table th{background:${c.header}!important}.paper-table tbody tr:not(:last-child) td{background:${c.body}!important}.paper-table tbody tr:last-child td{background:${c.total}!important}.paper-table td:first-child{width:9%;text-align:center}.paper-table td:nth-child(2){width:46%}.paper-table td:nth-child(3){width:15%;text-align:center}.paper-table td:nth-child(4),.paper-table td:nth-child(5){width:15%;white-space:nowrap}.total-label{text-align:right}</style><h1 style="text-decoration:underline;margin:0">Pengajuan Barang</h1><div class="paper-head"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.company?`<p>${esc(value.company)}</p>`:''}${value.address?`<p>${esc(value.address)}</p>`:''}</div><p class="paper-date">Jakarta, ${esc(dateText)}</p></div><p><b>Keperluan:</b> ${esc(value.purpose||'-')}</p><table class="paper-table"><thead><tr><th style="width:9%">No</th><th style="width:46%">Barang / jasa</th><th style="width:15%">Jumlah</th><th style="width:15%">Harga satuan</th><th style="width:15%">Subtotal</th></tr></thead><tbody>${items}<tr><td colspan="4" class="total-label"><b>ESTIMASI TOTAL</b></td><td><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">${esc(value.closingText)}</p><div class="signature">${esc(value.signatureLabel||'Pemohon')},<div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);
}
function printRequestPaperUnified(value,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`,date=new Date(`${value.date||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?value.date:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}),c={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...colors};
  const items=value.items.map((item,n)=>{const qty=Number(String(item.quantity).replace(',','.'))||1,price=Number(String(item.price).replace(/[^\d]/g,''))||0;return `<tr><td class="center">${n+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(price)}</td><td>${money(qty*price)}</td></tr>`}).join('');
  openPrintWindow('Pengajuan Barang',`<style>@page{size:A4 portrait;margin:30mm 30mm 30mm 40mm}body{padding-top:0!important}.paper-head{display:flex;justify-content:space-between;gap:12mm;margin:8mm 0 7mm}.paper-head p{margin:0}.paper-date{text-align:right;white-space:nowrap}.paper-table{width:100%!important;table-layout:fixed!important;margin:4mm 0 0!important}.paper-table th,.paper-table td{white-space:normal;overflow-wrap:anywhere}.paper-table th{background:${c.header}!important}.paper-table tbody tr:not(:last-child) td{background:${c.body}!important}.paper-table tbody tr:last-child td{background:${c.total}!important}.paper-table td:first-child{width:9%;text-align:center}.paper-table td:nth-child(2){width:46%}.paper-table td:nth-child(3){width:15%;text-align:center}.paper-table td:nth-child(4),.paper-table td:nth-child(5){width:15%;white-space:nowrap}.identity{display:grid;grid-template-columns:25mm 4mm auto;gap:0}.identity p{display:contents}.identity span{grid-column:1}.identity b{grid-column:2;font-weight:400}.identity em{grid-column:3;font-style:normal}.total-label{text-align:right}</style><h1 style="text-decoration:underline;margin:0">Pengajuan Barang</h1><div class="paper-head"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.company?`<p>${esc(value.company)}</p>`:''}${value.address?`<p>${esc(value.address)}</p>`:''}</div><p class="paper-date">Jakarta, ${esc(dateText)}</p></div><p style="margin-top:6mm">${esc(value.opening||'Melalui surat ini saya :')}</p><div class="identity"><p><span>Nama</span><b>:</b><em>${esc(value.requester||'')}</em></p></div><p style="margin-top:6mm"><b>Keperluan:</b> ${esc(value.purpose||'-')}</p><table class="paper-table"><thead><tr><th style="width:9%">No</th><th style="width:46%">Barang / jasa</th><th style="width:15%">Jumlah</th><th style="width:15%">Harga satuan</th><th style="width:15%">Subtotal</th></tr></thead><tbody>${items}<tr><td colspan="4" class="total-label"><b>ESTIMASI TOTAL</b></td><td><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">${esc(value.closingText)}</p><div class="signature">${esc(value.signatureLabel||'Pemohon')},<div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);
}

const requestCurrency=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
function requestCosts(items){
  const costs={main:[],optional:[],mainTotal:0,optionalTotal:0,total:0,valid:true};
  for(const item of items){
    const quantityText=String(item.quantity??'').trim(), priceText=String(item.price??'').trim();
    const quantity=quantityText?Number(quantityText.replace(',','.')):1;
    const price=Number(priceText.replace(/\D/g,''))||0;
    const amount=Math.round(quantity*price);
    if(!Number.isFinite(quantity)||quantity<=0||!Number.isSafeInteger(amount)||
       (priceText&&!/^(?:Rp\.?\s*)?(?:\d+|\d{1,3}(?:[., ]\d{3})+)$/i.test(priceText))){
      costs.valid=false;
      continue;
    }
    const group=item.optional===true?'optional':'main';
    costs[group].push({...item,quantity:quantityText||'1',price,amount});
    costs[group+'Total']+=amount;
    costs.total+=amount;
    if(!Number.isSafeInteger(costs.total))costs.valid=false;
  }
  return costs;
}

function requestCostRows(costs,format){
  const grouped=costs.optional.length>0;
  return [['main','A. Barang / jasa utama','Subtotal A'],['optional','B. Barang / jasa opsional','Subtotal B']]
    .filter(([group])=>costs[group].length)
    .map(([group,label,subtotal])=>{
      const rows=costs[group].map((item,index)=>`<tr data-request-cost-item="${group}"><td class="center">${index+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td class="request-money">${format(item.price)}</td><td class="request-money">${format(item.amount)}</td></tr>`).join('');
      if(!grouped)return rows;
      return `<tr class="request-cost-group"><th scope="row" colspan="5">${label}</th></tr>${rows}<tr class="request-cost-subtotal" data-request-cost-subtotal="${group}"><td colspan="4"><b>${subtotal}</b></td><td class="request-money">${format(costs[group+'Total'])}</td></tr>`;
    }).join('');
}

function printRequestPaperCustom(value,costs,colors){
  const money=amount=>requestCurrency.format(amount),date=new Date(`${value.date||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?value.date:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}),c={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...colors},title=value.title||'Pengajuan Barang';
  const items=requestCostRows(costs,money),total=costs.total;
  return openPrintWindow(esc(title),`<style>@page{size:A4 portrait;margin:22mm 18mm}body{padding-top:0!important}.paper-head{display:flex;justify-content:space-between;gap:12mm;margin:8mm 0 7mm}.paper-head p{margin:0}.paper-date{text-align:right;white-space:nowrap}.paper-table{width:100%!important;table-layout:fixed!important;margin:4mm 0 0!important}.paper-table th,.paper-table td{white-space:normal;overflow-wrap:anywhere}.paper-table th{background:${c.header}!important}.paper-table tbody tr:not(:last-child) td{background:${c.body}!important}.paper-table tbody tr:last-child td{background:${c.total}!important}.paper-table .request-money{white-space:nowrap;overflow-wrap:normal;text-align:right;font-size:9pt;font-variant-numeric:tabular-nums}.paper-table .request-cost-group th{text-align:left}.paper-table .request-cost-subtotal td{background:${c.header}!important}.paper-table thead{display:table-header-group}.paper-table tr{break-inside:avoid}.identity{display:grid;grid-template-columns:25mm 4mm auto;gap:0}.identity p{display:contents}.identity span{grid-column:1}.identity b{grid-column:2;font-weight:400}.identity em{grid-column:3;font-style:normal}.total-label{text-align:right}</style><h1 style="text-decoration:underline;margin:0">${esc(title)}</h1><div class="paper-head"><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.company?`<p>${esc(value.company)}</p>`:''}${value.address?`<p>${esc(value.address)}</p>`:''}</div><p class="paper-date">Jakarta, ${esc(dateText)}</p></div><p style="margin-top:6mm">${esc(value.opening||'Melalui surat ini saya :')}</p><div class="identity"><p><span>Nama</span><b>:</b><em>${esc(value.requester||'')}</em></p><p><span>No. Telp</span><b>:</b><em>${esc(value.phone||'-')}</em></p></div><p style="margin-top:6mm"><b>Keperluan:</b> ${esc(value.purpose||'-')}</p><table class="paper-table"><colgroup><col style="width:7%"><col style="width:37%"><col style="width:12%"><col style="width:22%"><col style="width:22%"></colgroup><thead><tr><th>No.</th><th>Barang / jasa</th><th>Jumlah</th><th>Harga satuan</th><th>Total harga</th></tr></thead><tbody>${items}<tr><td colspan="4" class="total-label"><b>${costs.optional.length?'TOTAL':'SUBTOTAL'}</b></td><td class="request-money"><b>${money(total)}</b></td></tr></tbody></table><p style="margin-top:7mm">${esc(value.closingText)}</p><div class="signature">${esc(value.signatureLabel||'Pemohon')},<div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);
}

function printInvoicePaper(doc,h,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`,c={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...colors},date=new Date(`${doc.date||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?doc.date:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}),items=(doc.items||[]).map((item,n)=>{const qty=Number(String(item.quantity).replace(',','.'))||1,price=Number(String(item.price).replace(/[^\d]/g,''))||0;return `<tr><td class="center">${n+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(price)}</td><td>${money(qty*price)}</td></tr>`}).join('');
  openPrintWindow('Invoice',`<style>@page{size:A4 portrait;margin:30mm 30mm 30mm 40mm}body{padding-top:0!important}.invoice-head{display:flex;justify-content:space-between;gap:12mm;margin:8mm 0 7mm}.invoice-head p{margin:0}.invoice-right{text-align:right;white-space:nowrap}.invoice-table,.bank-table{width:100%!important;table-layout:fixed!important;margin:4mm 0 0!important}.invoice-table th,.invoice-table td,.bank-table td{white-space:normal;overflow-wrap:anywhere}.invoice-table th{background:${c.header}!important}.invoice-table tbody tr:not(:last-child) td{background:${c.body}!important}.invoice-table tbody tr:last-child td{background:${c.total}!important}.invoice-table td:first-child{width:8%;text-align:center}.invoice-table td:nth-child(2){width:32%}.invoice-table td:nth-child(3){width:16%;text-align:center}.invoice-table td:nth-child(4),.invoice-table td:nth-child(5){width:22%;white-space:nowrap}.bank-table{table-layout:auto!important}.bank-table td{background:${c.body}!important}.bank-table td:first-child{width:34mm;white-space:nowrap}.bank-table td:nth-child(2){width:5mm;text-align:center}.total-label{text-align:right}.identity{display:grid;grid-template-columns:25mm 4mm auto;gap:0}.identity p{display:contents}.identity span{grid-column:1}.identity b{grid-column:2;font-weight:400}.identity em{grid-column:3;font-style:normal}</style><h1 style="text-decoration:underline;margin:0">INVOICE</h1><div class="invoice-head"><div><p>${esc(h.recipientLabel||'Kepada Yth.')}</p><p><b>${esc(doc.recipient||'Manajer terkait')}</b></p>${doc.company?`<p>${esc(doc.company)}</p>`:''}${doc.address?`<p>${esc(doc.address)}</p>`:''}</div><div class="invoice-right"><p>${esc(h.city||'Jakarta')}, ${esc(dateText)}</p><p><b>No. Invoice:</b> ${esc(doc.invoiceNumber||'-')}</p></div></div><p style="margin-top:6mm">${esc(h.opening||'Melalui surat ini saya :')}</p><div class="identity"><p><span>${esc(h.nameLabel||'Nama')}</span><b>:</b><em>${esc(doc.requester||'')}</em></p><p><span>${esc(h.phoneLabel||'No. Telp')}</span><b>:</b><em>${esc(h.phone||'-')}</em></p></div><p style="margin-top:6mm">${esc(h.detailIntro||'Terkait dengan kebutuhan operasional, berikut rincian biayanya :')}</p><table class="invoice-table"><thead><tr><th style="width:8%">No</th><th style="width:32%">Nama</th><th style="width:16%">Jumlah</th><th style="width:22%">Harga satuan</th><th style="width:22%">Harga total</th></tr></thead><tbody>${items}<tr><td colspan="4" class="total-label"><b>TOTAL HARGA</b></td><td><b>${money(total)}</b></td></tr></tbody></table><table class="bank-table"><tbody><tr><td>Nomor Rekening</td><td>:</td><td>${esc(doc.bankAccount||'-')}</td></tr><tr><td>Nama Bank</td><td>:</td><td>${esc(doc.bankName||'-')}</td></tr><tr><td>Atas Nama</td><td>:</td><td>${esc(doc.bankHolder||doc.requester||'-')}</td></tr></tbody></table><div class="signature">Hormat Kami,<div class="signature-space"></div><b>${esc(doc.requester||'')}</b></div>`);
}

function printInvoicePaperStandard(doc,h,total,colors){
  const money=amount=>`Rp${(Number(String(amount||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`,c={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9',...colors},date=new Date(`${doc.date||''}T00:00:00`),dateText=Number.isNaN(date.getTime())?doc.date:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}),items=(doc.items||[]).map((item,n)=>{const qty=Number(String(item.quantity).replace(',','.'))||1,price=Number(String(item.price).replace(/[^\d]/g,''))||0;return `<tr><td class="center">${n+1}</td><td>${esc(item.name)}</td><td class="center">${esc(item.quantity)} ${esc(item.unit)}</td><td>${money(price)}</td><td>${money(qty*price)}</td></tr>`}).join('');
  openPrintWindow('Invoice',`<style>@page{size:A4 portrait;margin:30mm 30mm 30mm 40mm}body{padding-top:0!important}.invoice-head{display:flex;justify-content:space-between;gap:12mm;margin:8mm 0 9mm}.invoice-head p{margin:0}.invoice-right{text-align:right;white-space:nowrap}.invoice-table{width:100%!important;table-layout:fixed!important;margin:4mm 0 0!important}.invoice-table th,.invoice-table td{white-space:normal;overflow-wrap:anywhere}.invoice-table th{background:${c.header}!important}.invoice-table tbody tr:not(:last-child) td{background:${c.body}!important}.invoice-table tbody tr:last-child td{background:${c.total}!important}.invoice-table td:first-child{width:8%;text-align:center}.invoice-table td:nth-child(2){width:32%}.invoice-table td:nth-child(3){width:16%;text-align:center}.invoice-table td:nth-child(4),.invoice-table td:nth-child(5){width:22%;white-space:nowrap}.total-label{text-align:right}.payment{margin-top:7mm;padding-top:4mm;border-top:1px solid #555}.payment h2{font-size:10pt;margin:0 0 3mm}.payment p{display:grid;grid-template-columns:34mm auto;gap:0;margin:1.5mm 0}.payment b{font-weight:400}.payment span{overflow-wrap:anywhere}</style><h1 style="text-decoration:underline;margin:0">INVOICE</h1><div class="invoice-head"><div><p>${esc(h.recipientLabel||'Kepada Yth.')}</p><p><b>${esc(doc.recipient||'Manajer terkait')}</b></p>${doc.company?`<p>${esc(doc.company)}</p>`:''}${doc.address?`<p>${esc(doc.address)}</p>`:''}</div><div class="invoice-right"><p>${esc(h.city||'Jakarta')}, ${esc(dateText)}</p><p><b>No. Invoice:</b> ${esc(doc.invoiceNumber||'-')}</p></div></div><p>Berikut rincian barang / jasa yang ditagihkan:</p><table class="invoice-table"><thead><tr><th style="width:8%">No</th><th style="width:32%">Nama</th><th style="width:16%">Jumlah</th><th style="width:22%">Harga satuan</th><th style="width:22%">Harga total</th></tr></thead><tbody>${items}<tr><td colspan="4" class="total-label"><b>TOTAL HARGA</b></td><td><b>${money(total)}</b></td></tr></tbody></table><section class="payment"><h2>Informasi Pembayaran</h2><p><b>Nomor Rekening</b><span>${esc(doc.bankAccount||'-')}</span></p><p><b>Nama Bank</b><span>${esc(doc.bankName||'-')}</span></p><p><b>Atas Nama</b><span>${esc(doc.bankHolder||doc.requester||'-')}</span></p></section><div class="signature">Hormat Kami,<div class="signature-space"></div><b>${esc(doc.requester||'')}</b></div>`);
}

/* Invoice uses a separate print layout and reads the current executor signature. */
function invoiceSignatureMode(value){
  return value==='wet'||value==='draw' ? value : 'settings';
}

function isInvoiceDrawing(value){
  return typeof value==='string'&&value.length<=200000&&/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(value);
}

function installInvoiceSignatureInput(invoiceDetails,doc){
  invoiceDetails.insertAdjacentHTML('beforeend',`<label class="full">Tanda tangan invoice
    <select id="fqInvoiceSignatureMode"><option value="settings">Gunakan tanda tangan dari Pengaturan</option><option value="wet">Tanda tangan basah setelah dicetak</option><option value="draw">Gambar tanda tangan di sini</option></select>
  </label><section class="full invoice-signature-drawing" hidden>
    <p>Gambar dengan mouse, pena, atau sentuhan.</p>
    <canvas width="600" height="160" aria-label="Bidang gambar tanda tangan"></canvas>
    <button type="button" class="outline">Hapus gambar</button>
    <input id="fqInvoiceSignatureDrawing" type="hidden">
  </section>`);
  const mode=invoiceDetails.querySelector('#fqInvoiceSignatureMode');
  const panel=invoiceDetails.querySelector('.invoice-signature-drawing');
  const image=panel.querySelector('input'),canvas=panel.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  ctx.strokeStyle=ctx.fillStyle='#18283c';
  ctx.lineWidth=3;
  ctx.lineJoin=ctx.lineCap='round';
  mode.value=invoiceSignatureMode(doc.invoiceSignatureMode);
  image.value=isInvoiceDrawing(doc.invoiceSignatureDrawing)?doc.invoiceSignatureDrawing:'';
  let pointer=null,drawVersion=0,loading=false;
  const syncVisibility=()=>{panel.hidden=mode.value!=='draw';};
  const restore=()=>{
    const version=++drawVersion;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    loading=isInvoiceDrawing(image.value);
    if(loading){
      const source=new Image();
      source.onload=()=>{
        if(version!==drawVersion)return;
        ctx.drawImage(source,0,0,canvas.width,canvas.height);
        loading=false;
      };
      source.onerror=()=>{if(version===drawVersion)loading=false;};
      source.src=image.value;
    }
    syncVisibility();
  };
  const position=event=>{
    const rect=canvas.getBoundingClientRect();
    return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height];
  };
  canvas.addEventListener('pointerdown',event=>{
    if(loading||pointer!==null||event.button!==0)return;
    event.preventDefault();
    pointer=event.pointerId;
    canvas.setPointerCapture(pointer);
    const [x,y]=position(event);
    ctx.beginPath();
    ctx.arc(x,y,1.5,0,2*Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x,y);
  });
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer)return;
    const [x,y]=position(event);
    ctx.lineTo(x,y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x,y);
  });
  const finish=event=>{
    if(event.pointerId!==pointer)return;
    pointer=null;
    image.value=canvas.toDataURL('image/png');
    image.dispatchEvent(new Event('input',{bubbles:true}));
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,finish);
  panel.querySelector('button').onclick=()=>{
    pointer=null;
    image.value='';
    restore();
    image.dispatchEvent(new Event('input',{bubbles:true}));
  };
  mode.addEventListener('change',syncVisibility);
  restore();
  return restore;
}

function printRequestInvoice(doc,header){
  const rupiah=new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
  const date=new Date(doc.date+'T00:00:00');
  const dateLabel=Number.isNaN(date.getTime())?'':date.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'});
  const optional=doc.invoiceSections||{};
  const selected=doc.includeOptionalItems!==false?doc.items:doc.items.filter(item=>item.optional!==true);
  const costs=requestCosts(selected);
  if((optional.items!==false||optional.total!==false)&&(!costs.valid||!selected.length)){
    toast(selected.length?'Periksa jumlah dan harga barang yang ditagihkan.':'Tambahkan barang utama atau sertakan item opsional sebelum mencetak invoice.');
    return null;
  }
  const total=costs.total;
  const rows=requestCostRows(costs,value=>rupiah.format(value));
  let signature='';
  const mode=invoiceSignatureMode(doc.invoiceSignatureMode);
  if(optional.signature!==false){
    if(mode==='wet'){
      signature='<div class="invoice-wet-space" aria-hidden="true"></div>';
    }else if(mode==='draw'){
      if(!isInvoiceDrawing(doc.invoiceSignatureDrawing)){
        toast('Gambar tanda tangan atau pilih metode tanda tangan lain.');
        return null;
      }
      signature=`<img src="${esc(doc.invoiceSignatureDrawing)}" alt="Tanda tangan yang digambar pada invoice">`;
    }else{
      try{
        const source=JSON.parse(localStorage.getItem('ops-shared-signatures')||'{}')?.pelaksana;
        if(typeof source==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(source)){
          signature=`<img src="${esc(source)}" alt="Tanda tangan pelaksana dari Pengaturan">`;
        }
      }catch{}
    }
  }
  const bits=(...values)=>values.filter(Boolean).map(value=>`<p>${esc(value)}</p>`).join('');
  const show=key=>optional[key]!==false;
  const paymentDetails=[
    [doc.bankName,'Bank'],
    [show('bankAccount')?doc.bankAccount:'','Nomor rekening'],
    [doc.bankHolder,'Atas nama']
  ].filter(([value])=>value).map(([value,label])=>`<p><b>${label}</b> <span>${esc(value)}</span></p>`).join('');
  const payment=show('payment')&&paymentDetails
    ?`<section data-invoice-payment><h2>Pembayaran</h2>${paymentDetails}</section>`:'';
  const recipient=show('recipient')
    ?`<section data-invoice-recipient><h2>${esc(header.recipientLabel||'Ditagihkan kepada')}</h2>${bits(doc.recipient,doc.company,doc.address)}</section>`:'';
  const notes=show('notes')&&(doc.invoiceNotes||doc.invoiceClosing)
    ?`<section data-invoice-notes><h2>Catatan</h2>${bits(doc.invoiceNotes,doc.invoiceClosing)}</section>`:'';
  const contact=show('contact')&&doc.phone
    ?`<section data-invoice-contact><h2>Kontak</h2>${bits(doc.phone)}</section>`:'';
  const title=show('title')?'<h1>INVOICE</h1>':'';
  const number=show('number')&&doc.invoiceNumber?`<span data-invoice-number>No. invoice ${esc(doc.invoiceNumber)}</span>`:'';
  const dateAndCity=show('date')&&(header.city||dateLabel)?`<span data-invoice-date>${esc([header.city,dateLabel].filter(Boolean).join(', '))}</span>`:'';
  const banner=title||number||dateAndCity?`<header class="invoice-hero">${title}${number||dateAndCity?`<div class="invoice-meta">${number}${dateAndCity}</div>`:''}</header>`:'';
  const signer=show('signature')&&(doc.requester||signature)?`<div class="invoice-signature">${signature}${doc.requester?`<b>${esc(doc.requester)}</b>`:''}</div>`:'';
  const footer=contact||signer?`<footer class="invoice-footer">${contact}${signer}</footer>`:'';
  const amount=show('total')?`<div class="invoice-amount"><b>Total tagihan</b><strong>${rupiah.format(total)}</strong></div>`:'';
  if(![banner,recipient,payment,show('items'),notes,amount,footer].some(Boolean)){
    toast('Tampilkan minimal satu bagian invoice sebelum mencetak.');
    return null;
  }
  return openPrintWindow('Invoice',`<style>
    @page{size:A4 portrait;margin:10mm}
    .invoice{font:10pt/1.45 Arial,sans-serif;color:#202832;overflow-wrap:anywhere}
    .invoice h1,.invoice h2,.invoice p{margin:0;text-align:left}
    .invoice h2{font-size:10pt;margin-bottom:2mm}
    .invoice-hero,.invoice-footer{background:#222a34;color:#fff;padding:6mm 7mm}
    .invoice-hero{border-radius:5mm 5mm 0 0}
    .invoice-hero h1{font-size:30pt;letter-spacing:.025em;line-height:1.1;margin-bottom:3mm}
    .invoice-meta,.invoice-address,.invoice-summary,.invoice-footer{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4mm}
    .invoice-meta [data-invoice-date],.invoice-address [data-invoice-payment]{grid-column:2;text-align:right}
    .invoice-address [data-invoice-payment] :is(h2,p){text-align:right}
    .invoice-address,.invoice-summary{padding:5mm 7mm;background:#f1f4f7;break-inside:avoid}
    .invoice-address p,.invoice-summary p{white-space:pre-wrap}
    .invoice-table{margin:0;border-collapse:collapse;table-layout:fixed}
    .invoice-table thead{display:table-header-group}
    .invoice-table tr{break-inside:avoid}
    .invoice .invoice-table :is(th,td){border:0;border-bottom:1px solid #d3dbe3;text-align:left;padding:2.6mm 2.4mm!important}
    .invoice-table th{background:#dde7f0;color:#14243a}
    .invoice .invoice-table .request-cost-group th{text-align:left}
    .invoice-table .request-cost-subtotal td{background:#f1f4f7}
    .invoice .invoice-table .request-money{white-space:nowrap;overflow-wrap:normal;text-align:right;font-size:9pt;font-variant-numeric:tabular-nums}
    .invoice-table :is(th,td):nth-last-child(-n+2){text-align:right}
    .invoice-summary{grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
    .invoice-amount{grid-column:2;align-self:start;display:flex;justify-content:space-between;gap:2mm;border-top:1px solid #6d7b8b;padding-top:2mm;font-size:12pt}
    .invoice-footer{align-items:end;min-height:27mm;border-radius:0 0 5mm 5mm;break-inside:avoid}
    .invoice-signature{grid-column:2;justify-self:end;max-width:100%;min-width:42mm;text-align:center}
    .invoice-signature img,.invoice-wet-space{display:block;width:33mm;height:13mm;margin:0 auto 2mm;padding:1mm;background:#fff;border-radius:1mm;object-fit:contain}
    .invoice-signature b{display:block;border-top:1px solid #c4cdd8;padding-top:2mm}
    @media print{.invoice,.invoice *{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style><article class="invoice">
    ${banner}
    ${recipient||payment?`<div class="invoice-address">${recipient}${payment}</div>`:''}
    ${show('items')?`<table class="invoice-table"><colgroup><col style="width:8%"><col style="width:32%"><col style="width:16%"><col style="width:22%"><col style="width:22%"></colgroup>
      <thead><tr><th scope="col">No.</th><th scope="col">Barang / jasa</th><th scope="col">Jumlah</th><th scope="col">Harga satuan</th><th scope="col">Total</th></tr></thead><tbody>${rows}</tbody></table>`:''}
    ${notes||amount?`<div class="invoice-summary">${notes}${amount}</div>`:''}
    ${footer}
  </article>`,{allowPrintColors:true});
}

/* Active reimbursement letter editor. Kept outside legacy editors so the capture handler below has one source of truth. */
function installReimbursementItemPicker(modal,appendItem){
  const panel=modal.querySelector('.reimbursement-items');
  panel.querySelector('#rbAdd').setAttribute('aria-expanded','false');
  panel.querySelector('.reimbursement-items-header').insertAdjacentHTML('afterend',`
    <div id="rbItemPicker" hidden>
      <div class="rb-item-options">
        <button type="button" class="outline" id="rbAddManual">Isi manual</button>
        <button type="button" class="outline" id="rbAddOvertime"${window.opsCanOpenPage?.('overtime')?'':' hidden'}>Dari Lemburan</button>
      </div>
      <div id="rbOvertimeOptions" hidden>
        <div class="rb-overtime-fields">
          <label>Karyawan<select id="rbOvertimeEmployee"></select></label>
          <label>Periode lembur<select id="rbOvertimePeriod"></select></label>
        </div>
        <div class="rb-overtime-footer">
          <output id="rbOvertimeTotal" aria-live="polite"></output>
          <button type="button" class="primary" id="rbUseOvertime">Masukkan total</button>
        </div>
      </div>
    </div>`);
  const picker=panel.querySelector('#rbItemPicker');
  const overtime=panel.querySelector('#rbOvertimeOptions');
  const add=panel.querySelector('#rbAdd');
  const employee=panel.querySelector('#rbOvertimeEmployee');
  const period=panel.querySelector('#rbOvertimePeriod');
  const output=panel.querySelector('#rbOvertimeTotal');
  const use=panel.querySelector('#rbUseOvertime');
  const dayText=date=>window.opsDataIntegrity.dateKey(date).split('-').reverse().join('/');
  const money=amount=>'Rp'+amount.toLocaleString('id-ID');
  const setOpen=open=>{picker.hidden=!open;add.setAttribute('aria-expanded',String(open));};
  let periods=new Map();
  function selectedItem(){
    const selected=periods.get(period.value);
    if(!selected||!employee.value)return null;
    const {start,end}=selected;
    const records=overtimeRecords(employee.value,selected);
    const amount=Math.round(records.reduce((sum,record)=>sum+record.amount,0));
    if(!records.length||amount<=0)return null;
    return {
      name:`Lembur ${dayText(start)} s/d ${dayText(end)} · ${employee.value}`,
      quantity:'1 periode',
      amount:String(amount),
      overtimeSource:{employee:employee.value,start:window.opsDataIntegrity.dateKey(start),end:window.opsDataIntegrity.dateKey(end)}
    };
  }
  function refreshTotal(){
    const item=selectedItem();
    use.disabled=!item;
    output.textContent=item?`Total lembur ${money(Number(item.amount))}`:'Tidak ada lembur dengan nominal positif pada periode ini.';
  }
  function loadPeriods(){
    periods=new Map();
    for(const row of data.attendance){
      if(row[0]!==employee.value)continue;
      const date=parseAttendanceDate(row[1]);
      if(Number.isNaN(date.getTime()))continue;
      const start=new Date(date.getFullYear(),date.getMonth()-(date.getDate()<16?1:0),16);
      const end=new Date(start.getFullYear(),start.getMonth()+1,15);
      periods.set(window.opsDataIntegrity.dateKey(start),{start,end});
    }
    period.replaceChildren(...[...periods.keys()].sort().reverse().map(id=>{
      const {start,end}=periods.get(id);
      const month=end.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
      return new Option(`${month} · ${dayText(start)}–${dayText(end)}`,id);
    }));
    if(!period.options.length)period.add(new Option('Belum ada periode absensi',''));
    refreshTotal();
  }
  add.onclick=()=>{setOpen(picker.hidden);if(!picker.hidden)panel.querySelector('#rbAddManual').focus();};
  panel.querySelector('#rbAddManual').onclick=()=>{
    const row=appendItem({name:'',quantity:'1 pcs',amount:''});
    setOpen(false);
    row.querySelector('[data-rb-name]').focus();
  };
  panel.querySelector('#rbAddOvertime').onclick=()=>{
    overtime.hidden=false;
    const people=[...new Set(data.attendance.map(record=>record[0]).filter(Boolean))];
    employee.replaceChildren(...people.map(name=>new Option(name,name)));
    const current=$('#otEmployee')?.value;
    if(people.includes(current))employee.value=current;
    loadPeriods();
    employee.focus();
  };
  employee.onchange=loadPeriods;
  period.onchange=refreshTotal;
  use.onclick=()=>{
    const item=selectedItem();
    if(!item)return refreshTotal();
    const source=JSON.stringify(item.overtimeSource);
    if([...panel.querySelectorAll('#rbItems tr')].some(row=>row.dataset.overtimeSource===source)){
      toast('Periode lembur karyawan ini sudah ditambahkan.');
      return;
    }
    appendItem(item);
    setOpen(false);
    add.focus();
  };
}

function nextLetterCode(prefix,rows,documents){
  const stem=`${prefix}-${new Date().getFullYear()}-`;
  const last=[...rows.map(row=>row[0]),...Object.keys(documents)]
    .filter(code=>String(code).startsWith(stem))
    .reduce((max,code)=>Math.max(max,Number(code.slice(stem.length))||0),0);
  return stem+String(last+1).padStart(3,'0');
}

function mountLetterColors(grid,prefix,colors){
  const fields={header:'Kepala tabel',body:'Isi tabel',total:'Total'};
  const defaults={header:'#d9e2f3',body:'#ffffff',total:'#e2f0d9'};
  const normalize=value=>{
    const hex=String(value??'').trim().replace(/^#/,'');
    return /^[a-f0-9]{6}$/i.test(hex)?'#'+hex.toLowerCase():'';
  };
  const control=document.createElement('section');
  control.className='full letter-colors';
  control.innerHTML=`<b>Warna tabel cetak</b><div class="letter-colors-grid">${Object.entries(fields).map(([key,label])=>{
    const id=prefix+key[0].toUpperCase()+key.slice(1)+'Color';
    const color=normalize(colors[key])||defaults[key];
    return `<div data-letter-color="${key}"><label for="${id}Hex">${label}</label><div class="letter-color-tools"><input id="${id}" type="color" value="${color}" aria-label="Pilih warna ${label}"><input id="${id}Hex" type="text" value="${color.toUpperCase()}" maxlength="7" spellcheck="false" aria-label="Kode HEX ${label}"><button type="button" class="outline" aria-label="Salin kode warna ${label}">Salin</button></div></div>`;
  }).join('')}</div>`;
  grid.append(control);
  const read=()=>Object.fromEntries([...control.querySelectorAll('[data-letter-color]')].map(field=>[field.dataset.letterColor,field.querySelector('input[type=color]').value]));
  control.querySelectorAll('[data-letter-color]').forEach(field=>{
    const swatch=field.querySelector('input[type=color]'),hex=field.querySelector('input[type=text]');
    const sync=()=>{hex.value=swatch.value.toUpperCase();hex.removeAttribute('aria-invalid');};
    swatch.addEventListener('input',sync);
    hex.addEventListener('input',()=>{
      const color=normalize(hex.value);
      if(color){swatch.value=color;hex.removeAttribute('aria-invalid');}
      else hex.setAttribute('aria-invalid','true');
    });
    hex.addEventListener('blur',sync);
    field.querySelector('button').onclick=async()=>{
      sync();
      try{await navigator.clipboard.writeText(hex.value);}
      catch{
        hex.focus();hex.select();
        if(!document.execCommand?.('copy'))return toast('Kode dipilih. Tekan Ctrl+C untuk menyalin.');
      }
      toast(`Kode ${hex.value} disalin.`);
    };
  });
  return read;
}

function openReimbursementLetter(index,isNew=false,copy=false){
  const money=value=>`Rp${(Number(String(value||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const dateText=value=>{const d=new Date(`${value||''}T00:00:00`);return Number.isNaN(d)?value:d.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})};
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const entry=isNew&&!copy?null:data.reimburse[index],storage='ops-reimbursement-letter';
  const documents=read(storage),code=isNew?nextLetterCode('RB',data.reimburse,documents):entry[0];
  const sourceCode=entry?.[0]||code;
  const saved=documents[sourceCode]||{},today=new Date().toISOString().slice(0,10);
  const doc={letterDate:today,city:'Jakarta',recipient:'Bapak Yuna Sukmana',requester:entry?.[2]||'Rifqi Muhammad Athallah',position:'Team Management Services',closing:'Demikian hal ini kami laporkan, mohon persetujuan Bapak. Terima kasih atas waktu dan perhatian Bapak.',signLabel:'Hormat Kami,',status:entry?.[5]||'Menunggu',items:[{name:entry?.[3]||'',quantity:'1 pcs',amount:String(entry?.[4]||'').replace(/[^\d]/g,'')}],...saved};
  const summaryCount=/^(\d+)\s+item reimbursement$/i;
  const isSummary=item=>summaryCount.test(String(item?.name||'').trim());
  const amountOf=value=>Number(String(value??'').replace(/[^\d]/g,''))||0;
  const accountTotal=amountOf(entry?.[4]);
  const expectedCount=Number(String(entry?.[3]||'').trim().match(summaryCount)?.[1]||0);
  const completeItems=items=>Array.isArray(items)&&items.length>0&&items.every(item=>item?.name?.trim()&&!isSummary(item));
  let missingBreakdown=false;
  if(expectedCount>1&&(!completeItems(doc.items)||doc.items.length!==expectedCount||doc.items.reduce((sum,item)=>sum+amountOf(item.amount),0)!==accountTotal)){
    const archived=['ops-reimbursement-breakdown-backup','ops-reimbursement-items','ops-reimbursement-final','ops-reimbursement-letter-v2']
      .map(key=>read(key)[sourceCode]?.items)
      .filter(Array.isArray)
      .map(items=>items.map(item=>({
        name:String(item?.name??item?.description??'').trim(),
        quantity:String(item?.quantity??''),
        amount:String(item?.amount??''),
        ...(item?.overtimeSource?{overtimeSource:item.overtimeSource}:{})
      })))
      .find(items=>items.length===expectedCount&&completeItems(items)&&items.reduce((sum,item)=>sum+amountOf(item.amount),0)===accountTotal);
    if(archived)doc.items=archived;
    else if(!completeItems(doc.items)||doc.items.every(isSummary)){
      missingBreakdown=true;
      doc.items=Array.from({length:Math.min(expectedCount,20)},()=>({name:'',quantity:'',amount:''}));
    }else missingBreakdown=true;
  }
  if(!['Menunggu','Disetujui','Ditolak'].includes(doc.status))doc.status='Menunggu';
  if(copy)doc.status='Menunggu';
  if(!Array.isArray(doc.items)||!doc.items.length)doc.items=[{name:'',quantity:'1 pcs',amount:''}];
  $('#finalReimbursementModal')?.remove();
  const row=(item,n)=>`<tr${item.overtimeSource?` data-overtime-source="${esc(JSON.stringify(item.overtimeSource))}"`:''}><td>${n+1}</td><td><textarea rows="2" data-rb-name aria-label="Nama item" placeholder="Nama barang / biaya">${esc(item.name)}</textarea></td><td><input data-rb-quantity aria-label="Jumlah" value="${esc(item.quantity)}" placeholder="1 pcs"></td><td><input data-rb-amount aria-label="Nominal" value="${esc(item.amount)}" inputmode="numeric" placeholder="Nominal"${item.overtimeSource?' readonly':''}></td><td><button type="button" class="remove-item">Hapus</button></td></tr>`;
  document.body.insertAdjacentHTML('beforeend',`<div id="finalReimbursementModal" class="modal reimburse-doc-modal"><div class="modal-card"><button class="close" type="button">&times;</button><p class="eyebrow">SURAT PERMOHONAN REIMBURSEMENT</p><h3>${isNew?'Buat Pengajuan Reimbursement':esc(code)}</h3><div class="reimburse-doc-grid"><label>Tanggal surat<input type="date" id="rbLetterDate" value="${esc(doc.letterDate)}"></label><label>Kota surat<input id="rbCity" value="${esc(doc.city)}"></label><label>Kepada Yth.<input id="rbRecipient" value="${esc(doc.recipient)}"></label><label>Nama pemohon / penandatangan<input id="rbRequester" value="${esc(doc.requester)}"></label><label>Jabatan / unit kerja<input id="rbPosition" value="${esc(doc.position)}"></label><label>Status pengajuan<select id="rbStatus"><option ${doc.status==='Menunggu'?'selected':''}>Menunggu</option><option ${doc.status==='Disetujui'?'selected':''}>Disetujui</option><option ${doc.status==='Ditolak'?'selected':''}>Ditolak</option></select></label><label>Label tanda tangan<input id="rbSignLabel" value="${esc(doc.signLabel)}"></label><label class="full">Teks penutup<textarea id="rbClosing" rows="2">${esc(doc.closing)}</textarea></label></div><section class="reimbursement-items"><div class="reimbursement-items-header"><div><b>Rincian pengeluaran</b><small>Isi Nama, Jumlah, dan Harga sesuai bukti transaksi.</small></div><button type="button" class="outline" id="rbAdd">+ Tambah item</button></div><div class="table-wrap"><table><thead><tr><th>No.</th><th>Nama</th><th>Jumlah</th><th>Harga</th><th></th></tr></thead><tbody id="rbItems">${doc.items.map(row).join('')}</tbody></table></div></section><div class="reimburse-doc-actions"><button type="button" class="outline" id="rbSave">Simpan</button><button type="button" class="primary" id="rbPrint">Cetak surat</button></div></div></div>`);
  const modal=$('#finalReimbursementModal'),close=()=>modal.remove();modal.querySelector('.close').onclick=close;modal.onclick=e=>{if(e.target===modal)close()};
  if(missingBreakdown){
    const warning=document.createElement('p');
    warning.className='doc-meta';
    warning.textContent=`Rincian asli belum lengkap. Ringkasan tersimpan menunjukkan ${expectedCount} item dengan total ${money(accountTotal)}. Isi rincian sesuai bukti transaksi sebelum menyimpan atau mencetak.`;
    modal.querySelector('.reimbursement-items-header').after(warning);
  }
  modal.dataset.receiptCode=code;
  if(isNew)modal.dataset.newLetter='1';
  if(copy)modal.querySelector('h3').textContent=`Salinan surat ${sourceCode}`;
  const colorStorage='ops-reimbursement-table-colors';
  const readColors=mountLetterColors(modal.querySelector('.reimburse-doc-grid'),'rb',read(colorStorage)[sourceCode]||{});
  const saveTableColors=()=>{const all=read(colorStorage);all[code]=readColors();localStorage.setItem(colorStorage,JSON.stringify(all));};
  const collect=()=>({letterDate:$('#rbLetterDate').value,city:$('#rbCity').value.trim(),recipient:$('#rbRecipient').value.trim(),requester:$('#rbRequester').value.trim(),position:$('#rbPosition').value.trim(),status:$('#rbStatus').value,signLabel:$('#rbSignLabel').value.trim(),closing:$('#rbClosing').value.trim(),items:[...$('#rbItems').rows].map(r=>({name:r.querySelector('[data-rb-name]').value.trim(),quantity:r.querySelector('[data-rb-quantity]').value.trim(),amount:r.querySelector('[data-rb-amount]').value.trim(),...(r.dataset.overtimeSource?{overtimeSource:JSON.parse(r.dataset.overtimeSource)}:{})})).filter(i=>i.name)});
  const validatedLetter=()=>{
    const value=collect();
    if(!completeItems(value.items)){toast('Isi rincian pengeluaran sesuai bukti transaksi.');return null;}
    const total=value.items.reduce((sum,item)=>sum+amountOf(item.amount),0);
    if(missingBreakdown&&(value.items.length!==expectedCount||total!==accountTotal||value.items.some(item=>!amountOf(item.amount)))){
      toast(`Isi ${expectedCount} rincian dengan total ${money(accountTotal)} sesuai pengajuan.`);
      return null;
    }
    return {value,total};
  };
  const save=()=>{
    const result=validatedLetter();
    if(!result)return null;
    const {value,total}=result;
    const currentIndex=data.reimburse.findIndex(record=>record[0]===code);
    if((isNew&&currentIndex!==-1)||(!isNew&&currentIndex===-1)){
      toast('Pengajuan sudah berubah. Buka kembali formulir sebelum menyimpan.');
      return null;
    }
    const summary=value.items.length===1?value.items[0].name:`${value.items.length} item reimbursement`;
    const record=[code,dateText(value.letterDate),value.requester||'Pemohon',summary,money(total),value.status||'Menunggu'];
    if(isNew){
      data.reimburse.unshift(record);
      isNew=false;
      delete modal.dataset.newLetter;
      modal.querySelector('h3').textContent=code;
    }else data.reimburse[currentIndex]=record;
    saveTableColors();
    const documents=read(storage);documents[code]=value;
    localStorage.setItem(storage,JSON.stringify(documents));
    const backupKey='ops-reimbursement-breakdown-backup';
    const backups=read(backupKey);
    backups[code]={items:value.items};
    localStorage.setItem(backupKey,JSON.stringify(backups));
    persist();
    render();
    window.opsSaveState().then(()=>toast('Pengajuan reimbursement tersimpan.')).catch(()=>{});
    return{value,total};
  };
  installReimbursementItemPicker(modal,item=>{
    const body=modal.querySelector('#rbItems');
    const blank=body.rows.length===1&&!body.rows[0].querySelector('[data-rb-name]').value.trim()&&!body.rows[0].querySelector('[data-rb-amount]').value.trim();
    if(blank&&item.overtimeSource)body.rows[0].remove();
    body.insertAdjacentHTML('beforeend',row(item,body.rows.length));
    return body.lastElementChild;
  });
  $('#rbItems').onclick=e=>{const button=e.target.closest('.remove-item');if(button){button.closest('tr').remove();[...$('#rbItems').rows].forEach((r,n)=>r.cells[0].textContent=n+1)}};
  $('#rbSave').onclick=save;
  $('#rbPrint').onclick=()=>{
    const result=validatedLetter();
    if(!result)return;
    printReimbursementLetterPaperAdjusted(result.value,result.total,readColors());
    close();
  };
}

/* Final document editors: one editable source for reimbursement and requests. */
function installFinalDocumentEditors(){
  const money=value=>`Rp${(Number(String(value||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const dateText=value=>{const d=new Date(`${value||''}T00:00:00`);return Number.isNaN(d)?value:d.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})};
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const write=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  const closeModal=id=>$('#'+id)?.remove();

  const openReimbursement=(index,isNew=false)=>{
    const entry=isNew?null:data.reimburse[index],code=entry?.[0]||`RB-${new Date().getFullYear()}-${String(data.reimburse.length+1).padStart(3,'0')}`;
    const storage='ops-reimbursement-final',saved=read(storage)[code]||{};
    const doc={recipient:'Manajer terkait',department:'',requester:entry?.[2]||'Rifqi Muhammad Athallah',signatureLabel:'Pemohon',closingText:'Demikian pengajuan ini dibuat untuk diproses. Terima kasih.',note:'',items:[{date:new Date().toISOString().slice(0,10),description:entry?.[3]||'',amount:String(entry?.[4]||'').replace(/[^\d]/g,'')}],...saved};
    if(!doc.items.length)doc.items=[{date:new Date().toISOString().slice(0,10),description:'',amount:''}];
    closeModal('finalReimbursementModal');
    const row=(item,n)=>`<tr><td>${n+1}</td><td><input type="date" data-rb-date value="${esc(item.date)}"></td><td><input data-rb-desc value="${esc(item.description)}" placeholder="Rincian pengeluaran"></td><td><input data-rb-amount value="${esc(item.amount)}" inputmode="numeric"></td><td><button type="button" class="remove-item">Hapus</button></td></tr>`;
    document.body.insertAdjacentHTML('beforeend',`<div id="finalReimbursementModal" class="modal reimburse-doc-modal"><div class="modal-card"><button class="close" type="button">×</button><p class="eyebrow">PENGAJUAN REIMBURSEMENT</p><h3>${isNew?'Buat pengajuan reimbursement':esc(code)}</h3><div class="reimburse-doc-grid"><label>Kepada Yth.<input id="frRecipient" value="${esc(doc.recipient)}"></label><label>Departemen / instansi<input id="frDepartment" value="${esc(doc.department)}"></label><label>Nama penandatangan<input id="frRequester" value="${esc(doc.requester)}"></label><label>Label tanda tangan<input id="frSignatureLabel" value="${esc(doc.signatureLabel)}"></label><label class="full">Teks penutup<textarea id="frClosing" rows="2">${esc(doc.closingText)}</textarea></label><label class="full">Catatan tambahan<textarea id="frNote" rows="2">${esc(doc.note)}</textarea></label></div><section class="reimbursement-items"><div class="reimbursement-items-header"><div><b>Rincian pengeluaran</b><small>Nomor pengajuan dan perihal tidak dicetak.</small></div><button type="button" class="outline" id="frAdd">+ Tambah item</button></div><div class="table-wrap"><table><thead><tr><th>No.</th><th>Tanggal</th><th>Keterangan</th><th>Nominal</th><th></th></tr></thead><tbody id="frItems">${doc.items.map(row).join('')}</tbody></table></div></section><div class="reimburse-doc-actions"><button type="button" class="outline" id="frSave">Simpan</button><button type="button" class="primary" id="frPrint">Cetak pengajuan</button></div></div></div>`);
    const modal=$('#finalReimbursementModal'),close=()=>closeModal('finalReimbursementModal');modal.querySelector('.close').onclick=close;modal.onclick=e=>{if(e.target===modal)close()};
    const collect=()=>({recipient:$('#frRecipient').value.trim(),department:$('#frDepartment').value.trim(),requester:$('#frRequester').value.trim(),signatureLabel:$('#frSignatureLabel').value.trim(),closingText:$('#frClosing').value.trim(),note:$('#frNote').value.trim(),items:[...$('#frItems').rows].map(r=>({date:r.querySelector('[data-rb-date]').value,description:r.querySelector('[data-rb-desc]').value.trim(),amount:r.querySelector('[data-rb-amount]').value.trim()})).filter(item=>item.description)});
    const save=()=>{const value=collect();if(!value.items.length){toast('Tambahkan minimal satu rincian pengeluaran.');return null}const total=value.items.reduce((a,b)=>a+(Number(String(b.amount).replace(/[^\d]/g,''))||0),0),summary=value.items.length===1?value.items[0].description:`${value.items.length} item reimbursement`,record=[code,dateText(value.items[0].date),value.requester||'Pemohon',summary,money(total),entry?.[5]||'Menunggu'];if(isNew)data.reimburse.unshift(record);else data.reimburse[index]=record;const all=read(storage);all[code]=value;write(storage,all);persist();render();toast('Pengajuan reimbursement tersimpan.');return{value,total}};
    $('#frAdd').onclick=()=>$('#frItems').insertAdjacentHTML('beforeend',row({date:new Date().toISOString().slice(0,10),description:'',amount:''},$('#frItems').rows.length));
    $('#frItems').onclick=e=>{const b=e.target.closest('.remove-item');if(b){b.closest('tr').remove();[...$('#frItems').rows].forEach((r,n)=>r.cells[0].textContent=n+1)}};
    $('#frSave').onclick=save;
    $('#frPrint').onclick=()=>{const result=save();if(!result)return;const {value,total}=result,items=value.items.map((i,n)=>`<tr><td class="center">${n+1}</td><td>${esc(dateText(i.date))}</td><td>${esc(i.description)}</td><td>${money(i.amount)}</td></tr>`).join('');openPrintWindow('Pengajuan Reimbursement',`<h1>Pengajuan Reimbursement</h1><div><p>Kepada Yth.</p><p><b>${esc(value.recipient||'Manajer terkait')}</b></p>${value.department?`<p>${esc(value.department)}</p>`:''}<p>di Tempat</p></div><p style="margin-top:7mm">Dengan hormat, berikut rincian pengajuan reimbursement untuk dapat diproses.</p><table><thead><tr><th>No.</th><th>Tanggal</th><th>Keterangan</th><th>Nominal</th></tr></thead><tbody>${items}<tr><td colspan="3" style="text-align:right"><b>TOTAL PENGAJUAN</b></td><td><b>${money(total)}</b></td></tr></tbody></table>${value.note?`<p><b>Catatan:</b> ${esc(value.note)}</p>`:''}<p style="margin-top:7mm">${esc(value.closingText)}</p><div class="signature">${esc(value.signatureLabel||'Pemohon')},<div class="signature-space"></div><b>${esc(value.requester)}</b></div>`);close();};
  };

  const openRequest=(index,isNew=false,copy=false,invoiceOpen=false)=>{
    const entry=isNew&&!copy?null:data.request[index],storage='ops-request-final';
    const documents=read(storage);
    // Title preferences retain identifiers of previously issued pengajuan after deletion.
    const code=isNew?nextLetterCode('PB',data.request,{...documents,...read('ops-request-titles')}):entry[0];
    const sourceCode=entry?.[0]||code,saved=documents[sourceCode]||{};
    const doc={date:entry?.[1]?toInput(entry[1]):new Date().toISOString().slice(0,10),requester:'Rifqi Muhammad Athallah',recipient:'Manajer terkait',company:'',address:'',purpose:entry?.[4]||'',closingText:'Demikian pengajuan ini dibuat untuk diproses dan disetujui.',signatureLabel:'Pemohon',invoiceNumber:'',bankAccount:'',bankName:'',bankHolder:'',invoiceNotes:'',invoiceSections:{},includeOptionalItems:true,items:[{name:entry?.[2]||'',quantity:'1',unit:'pcs',price:'0'}],...saved};
    doc.invoiceNumber=(!isNew&&String(doc.invoiceNumber||'').trim())||'INV-'+code;
    if(!Array.isArray(doc.items)||!doc.items.length)doc.items=[{name:'',quantity:'1',unit:'pcs',price:'0'}];closeModal('finalRequestModal');
    const row=(item,n)=>`<tr><td>${n+1}</td><td><input data-rq-name value="${esc(item.name)}"></td><td><input data-rq-qty value="${esc(item.quantity)}"></td><td><input data-rq-unit value="${esc(item.unit)}"></td><td><input data-rq-price aria-label="Harga satuan" value="${esc(item.price)}"></td><td><select data-rq-optional aria-label="Jenis item"><option value="main">Utama</option><option value="optional" ${item.optional===true?'selected':''}>Opsional</option></select></td><td><button type="button" class="remove-item">Hapus</button></td></tr>`;
    document.body.insertAdjacentHTML('beforeend',`<div id="finalRequestModal" class="modal request-doc-modal"><div class="modal-card"><button class="close" type="button">×</button><p class="eyebrow">PENGAJUAN BARANG & INVOICE</p><h3>${isNew?'Buat pengajuan barang':esc(code)}</h3><div class="request-doc-grid"><label>Tanggal pengajuan<input type="date" id="fqDate" value="${esc(doc.date)}"></label><label>Pemohon / penandatangan<input id="fqRequester" value="${esc(doc.requester)}"></label><label>Kepada Yth.<input id="fqRecipient" value="${esc(doc.recipient)}"></label><label>Perusahaan / instansi<input id="fqCompany" value="${esc(doc.company)}"></label><label class="full">Alamat penerima<input id="fqAddress" value="${esc(doc.address)}"></label><label class="full">Keperluan<textarea id="fqPurpose" rows="2">${esc(doc.purpose)}</textarea></label><label class="full">Teks penutup<textarea id="fqClosing" rows="2">${esc(doc.closingText)}</textarea></label><label>Label tanda tangan<input id="fqSignatureLabel" value="${esc(doc.signatureLabel)}"></label><label>Nomor invoice (otomatis)<input id="fqInvoiceNumber" value="${esc(doc.invoiceNumber)}" readonly></label><label>Nomor rekening<input id="fqBankAccount" value="${esc(doc.bankAccount)}"></label><label>Nama bank<input id="fqBankName" value="${esc(doc.bankName)}"></label><label>Atas nama rekening<input id="fqBankHolder" value="${esc(doc.bankHolder)}"></label><label class="full">Catatan pembayaran<textarea id="fqInvoiceNotes" rows="3">${esc(doc.invoiceNotes)}</textarea></label></div><section class="reimbursement-items"><div class="reimbursement-items-header"><div><b>Rincian barang / jasa</b><small>Tambahkan semua item dalam satu pengajuan.</small></div><div class="request-item-buttons"><button type="button" class="outline" id="fqAdd">+ Item utama</button><button type="button" class="outline" id="fqAddOptional">+ Item opsional</button></div></div><div class="table-wrap"><table><thead><tr><th>No.</th><th>Barang / jasa</th><th>Jumlah</th><th>Satuan</th><th>Harga satuan</th><th>Jenis</th><th scope="col">Aksi</th></tr></thead><tbody id="fqItems">${doc.items.map(row).join('')}</tbody></table></div><p id="fqCostSummary" aria-live="polite"></p></section><div class="request-doc-actions"><button type="button" class="outline" id="fqSave">Simpan</button><button type="button" class="outline" id="fqPrintRequest">Cetak pengajuan</button><button type="button" class="primary" id="fqPrintInvoice">Cetak invoice</button></div></div></div>`);
    const modal=$('#finalRequestModal'),close=()=>closeModal('finalRequestModal');modal.querySelector('.close').onclick=close;modal.onclick=e=>{if(e.target===modal)close()};
    modal.dataset.sourceCode=sourceCode;
    if(copy)modal.querySelector('h3').textContent=`Salinan pengajuan ${sourceCode}`;
    const openingStorage='ops-request-openings',savedOpenings=read(openingStorage),requestOpening=savedOpenings[sourceCode]||'Melalui surat ini saya :';
    const requestGrid=modal.querySelector('.request-doc-grid');requestGrid.insertAdjacentHTML('afterbegin',`<label class="full">Kalimat pembuka surat<textarea id="fqOpening" rows="2">${esc(requestOpening)}</textarea></label>`);requestGrid.insertAdjacentHTML('afterend','<details id="requestInvoiceSection" class="reimbursement-items"><summary>Pengaturan invoice</summary><div id="requestInvoiceDetails" class="request-doc-grid"></div></details>');const invoiceDetails=modal.querySelector('#requestInvoiceDetails');
    modal.querySelector('#requestInvoiceSection').open=invoiceOpen;
    const sectionOptions={
      title:'Judul invoice',number:'Nomor invoice',date:'Kota dan tanggal',recipient:'Penerima tagihan',
      payment:'Informasi pembayaran',bankAccount:'Nomor rekening',items:'Tabel barang / jasa',
      total:'Total tagihan',notes:'Catatan',contact:'Kontak',signature:'Nama dan tanda tangan'
    };
    invoiceDetails.insertAdjacentHTML('beforeend',`<details class="full invoice-print-dropdown"><summary><span>Bagian yang dicetak</span><span data-invoice-count></span></summary><fieldset class="invoice-print-options"><legend class="invoice-visually-hidden">Pilih bagian yang dicetak</legend>${Object.entries(sectionOptions).map(([key,label])=>`<label><input type="checkbox" data-invoice-section="${key}" ${doc.invoiceSections?.[key]!==false?'checked':''}> ${label}</label>`).join('')}</fieldset></details>`);
    invoiceDetails.insertAdjacentHTML('beforeend',`<label class="full invoice-optional-choice"><input type="checkbox" id="fqIncludeOptional" ${doc.includeOptionalItems!==false?'checked':''}> Sertakan item opsional dalam tagihan invoice</label>`);
    const refreshInvoiceDrawing=installInvoiceSignatureInput(invoiceDetails,copy?{...doc,invoiceSignatureDrawing:''}:doc);
    const printDropdown=invoiceDetails.querySelector('.invoice-print-dropdown');
    const printCheckboxes=[...printDropdown.querySelectorAll('input')];
    const updatePrintCount=()=>{
      printDropdown.querySelector('[data-invoice-count]').textContent=printCheckboxes.filter(input=>input.checked).length+'/'+printCheckboxes.length;
    };
    printDropdown.addEventListener('change',updatePrintCount);
    printDropdown.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!printDropdown.open)return;
      event.stopPropagation();
      printDropdown.open=false;
      printDropdown.querySelector('summary').focus();
    });
    modal.addEventListener('click',event=>{
      if(!printDropdown.contains(event.target))printDropdown.open=false;
    });
    updatePrintCount();
    ['fqInvoiceNumber','fqBankAccount','fqBankName','fqBankHolder','fqInvoiceNotes'].forEach(id=>invoiceDetails.append(modal.querySelector('#'+id).closest('label')));
    const saveRequestOpening=()=>{const openings=read(openingStorage);openings[code]=$('#fqOpening').value.trim();localStorage.setItem(openingStorage,JSON.stringify(openings));return openings[code]};
    const invoiceClosingStorage='ops-request-invoice-closings',invoiceClosing=read(invoiceClosingStorage)[sourceCode]||'';invoiceDetails.insertAdjacentHTML('beforeend',`<label class="full">Teks penutup Invoice<textarea id="fqInvoiceClosing" rows="2">${esc(invoiceClosing)}</textarea></label>`);const saveInvoiceClosing=()=>{const closings=read(invoiceClosingStorage);closings[code]=$('#fqInvoiceClosing').value.trim();localStorage.setItem(invoiceClosingStorage,JSON.stringify(closings));return closings[code]};
    let legacyInvoiceHeaders={};try{legacyInvoiceHeaders=JSON.parse(localStorage.getItem('ops-request-invoice-headers')||'{}')[sourceCode]||{}}catch{}const titleStorage='ops-request-titles',phoneStorage='ops-request-phones',requestTitle=(read(titleStorage)[sourceCode]||'Pengajuan Barang'),requestPhone=(read(phoneStorage)[sourceCode]??legacyInvoiceHeaders.phone??'');requestGrid.insertAdjacentHTML('afterbegin',`<label>Judul dokumen<input id="fqDocumentTitle" value="${esc(requestTitle)}" placeholder="Contoh: Pengajuan Barang"></label><label>Nomor telepon / WhatsApp<input id="fqPhone" value="${esc(requestPhone)}" placeholder="Contoh: 0812 3456 7890"></label>`);const saveRequestTitle=()=>{const titles=read(titleStorage);titles[code]=$('#fqDocumentTitle').value.trim()||'Pengajuan Barang';localStorage.setItem(titleStorage,JSON.stringify(titles));return titles[code]},saveRequestPhone=()=>{const phones=read(phoneStorage);phones[code]=$('#fqPhone').value.trim();localStorage.setItem(phoneStorage,JSON.stringify(phones));return phones[code]};
    const readColors=mountLetterColors(requestGrid,'rq',requestPaperColors(sourceCode));
    const saveRequestColors=()=>{const all=read('ops-request-table-colors');all[code]=readColors();write('ops-request-table-colors',all);};
    const readItems=()=>[...$('#fqItems').rows].map(r=>({name:r.querySelector('[data-rq-name]').value.trim(),quantity:r.querySelector('[data-rq-qty]').value.trim(),unit:r.querySelector('[data-rq-unit]').value.trim(),price:r.querySelector('[data-rq-price]').value.trim(),...(r.querySelector('[data-rq-optional]').value==='optional'?{optional:true}:{})}));
    const collect=()=>({date:$('#fqDate').value,requester:$('#fqRequester').value.trim(),recipient:$('#fqRecipient').value.trim(),company:$('#fqCompany').value.trim(),address:$('#fqAddress').value.trim(),purpose:$('#fqPurpose').value.trim(),closingText:$('#fqClosing').value.trim(),signatureLabel:$('#fqSignatureLabel').value.trim(),invoiceNumber:$('#fqInvoiceNumber').value.trim(),bankAccount:$('#fqBankAccount').value.trim(),bankName:$('#fqBankName').value.trim(),bankHolder:$('#fqBankHolder').value.trim(),invoiceNotes:$('#fqInvoiceNotes').value.trim(),items:readItems().filter(item=>item.name)});
    const draft=()=>{
      const value=collect();
      if(!value.items.length){toast('Tambahkan minimal satu barang atau jasa.');return null;}
      Object.assign(value,{
        invoiceSignatureMode:invoiceSignatureMode($('#fqInvoiceSignatureMode').value),
        invoiceSignatureDrawing:$('#fqInvoiceSignatureDrawing').value,
        includeOptionalItems:$('#fqIncludeOptional').checked,
        invoiceSections:Object.fromEntries([...invoiceDetails.querySelectorAll('[data-invoice-section]')].map(input=>[input.dataset.invoiceSection,input.checked])),
        opening:$('#fqOpening').value.trim(),title:$('#fqDocumentTitle').value.trim()||'Pengajuan Barang',
        phone:$('#fqPhone').value.trim(),invoiceClosing:$('#fqInvoiceClosing').value.trim()
      });
      return value;
    };
    const saveButton=$('#fqSave');
    const draftStatus=document.createElement('p');
    draftStatus.className='request-save-status';
    draftStatus.setAttribute('role','status');
    modal.querySelector('.request-doc-actions').before(draftStatus);
    const discardDraft=document.createElement('button');
    discardDraft.type='button';
    discardDraft.className='outline';
    discardDraft.textContent='Buang draf lokal';
    discardDraft.hidden=true;
    saveButton.before(discardDraft);
    let username='';
    try{username=JSON.parse(localStorage.getItem('ops-report-session')||'null')?.username||'';}catch{}
    const draftPrefix='opsReport.requestDraft.v1:'+encodeURIComponent(username)+':';
    let draftKey=draftPrefix+(copy?'copy:'+sourceCode:isNew?'new':code);
    const draftFields=()=>[...modal.querySelectorAll('input[id]:not([readonly]),textarea[id],select[id],[data-ih],[data-invoice-section]')];
    const fieldKey=field=>field.id||field.dataset.ih||field.dataset.invoiceSection;
    const draftSnapshot=()=>JSON.stringify({
      items:readItems(),fields:Object.fromEntries(draftFields().map(field=>[fieldKey(field),field.type==='checkbox'?field.checked:field.value]))
    });
    const keepDraft=()=>{
      try{localStorage.setItem(draftKey,draftSnapshot());return true;}
      catch{return false;}
    };
    const markDraft=()=>{
      const retained=keepDraft();
      discardDraft.hidden=!retained;
      draftStatus.textContent=retained?'Draf tersimpan di browser. Klik Simpan untuk mengirim ke server.':'Draf tidak dapat disimpan di browser. Biarkan formulir terbuka hingga penyimpanan berhasil.';
    };
    let initialDraft;
    const populateDraft=cached=>{
      $('#fqItems').innerHTML=cached.items.map(row).join('');
      for(const field of draftFields()){
        const value=cached.fields[fieldKey(field)];
        if(field.type==='checkbox'&&typeof value==='boolean')field.checked=value;
        else if(typeof value==='string')field.value=value;
      }
      updateCosts();
      updatePrintCount();
      refreshInvoiceDrawing();
    };
    const restoreDraft=()=>{
      if(!modal.isConnected)return;
      initialDraft=JSON.parse(draftSnapshot());
      try{
        const cached=JSON.parse(localStorage.getItem(draftKey)||'null');
        if(!cached||!Array.isArray(cached.items)||!cached.fields)return;
        populateDraft(cached);
        discardDraft.hidden=false;
        draftStatus.textContent='Draf dari browser dipulihkan. Klik Simpan untuk mengirim ke server.';
      }catch{}
    };
    // The existing invoice-header installer attaches its inputs in a microtask.
    setTimeout(restoreDraft,0);
    discardDraft.onclick=()=>{
      if(!initialDraft||!confirm('Buang draf di browser dan kembalikan isian awal formulir?'))return;
      try{localStorage.removeItem(draftKey);}catch{return toast('Draf belum dapat dibuang.');}
      populateDraft(initialDraft);
      discardDraft.hidden=true;
      draftStatus.textContent='Isian awal formulir dipulihkan.';
    };
    modal.addEventListener('input',markDraft);
    modal.addEventListener('change',markDraft);
    const save=async()=>{
      if(saveButton.disabled)return;
      markDraft();
      const value=draft();
      if(!value)return;
      if(!requestCosts(value.items).valid)return toast('Periksa jumlah dan harga barang sebelum menyimpan.');
      const idx=data.request.findIndex(record=>record[0]===code);
      if((isNew&&idx>=0)||(!isNew&&idx<0))return toast('Pengajuan sudah berubah. Buka kembali formulir.');
      const submitted=draftSnapshot(), submittedKey=draftKey;
      saveButton.disabled=true;
      discardDraft.disabled=true;
      draftStatus.textContent='Menyimpan ke server…';
      try{
      const summary=value.items.length===1?value.items[0].name:`${value.items.length} item pengajuan`;
      const record=[code,dateText(value.date),summary,`${value.items.length} item`,value.purpose,isNew?'Menunggu':data.request[idx][5]||'Menunggu'];
      if(isNew){
        data.request.unshift(record);
        isNew=false;
        modal.querySelector('h3').textContent=code;
      }else data.request[idx]=record;
      const all=read(storage);all[code]=value;write(storage,all);
      saveRequestColors();saveRequestOpening();saveRequestTitle();saveRequestPhone();saveInvoiceClosing();
      if(modal.readInvoiceHeader){
        const headers=read('ops-request-invoice-headers');
        headers[code]=modal.readInvoiceHeader();
        write('ops-request-invoice-headers',headers);
      }
      persist();render();
      await window.opsSaveState();
      const stillEditing=modal.isConnected&&draftSnapshot()!==submitted;
      try{localStorage.removeItem(submittedKey);}catch{}
      initialDraft=JSON.parse(submitted);
      draftKey=draftPrefix+code;
      if(stillEditing)markDraft();
      else{discardDraft.hidden=true;draftStatus.textContent='Pengajuan tersimpan di server.';}
      toast('Pengajuan dan rincian item tersimpan.');
      }catch(error){
        const retained=keepDraft();
        draftStatus.textContent=(retained?'Draf masih tersimpan di browser. ':'')+'Server belum menyimpan. '+error.message;
      }finally{saveButton.disabled=false;discardDraft.disabled=false;}
    };
    const updateCosts=()=>{
      const view=$('#fqCostSummary');
      const {items}=collect();
      const costs=requestCosts(items);
      view.textContent=costs.valid
        ?`Utama ${requestCurrency.format(costs.mainTotal)} ? Opsional ${requestCurrency.format(costs.optionalTotal)} ? Estimasi total ${requestCurrency.format(costs.total)}`
        :'Periksa jumlah dan harga barang.';
    };
    const addItem=optional=>{
      const items=$('#fqItems');
      items.insertAdjacentHTML('beforeend',row({name:'',quantity:'1',unit:'pcs',price:'0',optional},items.rows.length));
      items.lastElementChild.querySelector('[data-rq-name]').focus();
      updateCosts();
      markDraft();
    };
    $('#fqAdd').onclick=()=>addItem(false);
    $('#fqAddOptional').onclick=()=>addItem(true);
    $('#fqItems').addEventListener('input',updateCosts);
    $('#fqItems').addEventListener('change',updateCosts);
    $('#fqItems').onclick=event=>{
      const remove=event.target.closest('.remove-item');
      if(!remove)return;
      remove.closest('tr').remove();
      [...$('#fqItems').rows].forEach((item,index)=>item.cells[0].textContent=index+1);
      updateCosts();
      markDraft();
    };
    updateCosts();
    $('#fqSave').onclick=save;
    $('#fqPrintRequest').onclick=()=>{
      const value=draft();
      if(!value)return;
      const costs=requestCosts(value.items);
      if(!costs.valid)return toast('Periksa jumlah dan harga barang sebelum mencetak.');
      if(initialDraft&&draftSnapshot()!==JSON.stringify(initialDraft))markDraft();
      if(printRequestPaperCustom(value,costs,readColors()))close();
    };
    $('#fqPrintInvoice').onclick=()=>{
      const value=draft();
      if(!value)return;
      if(initialDraft&&draftSnapshot()!==JSON.stringify(initialDraft))markDraft();
      if(printRequestInvoice(value,modal.readInvoiceHeader?.()||{}))close();
    };
  };
  const modules=[
    {key:'reimburse',opener:openReimbursementLetter,selector:'#reimburse .add,[data-reimbursement-document],[data-edit^="reimburse:"],[data-copy-letter="reimburse"]'},
    {key:'request',opener:openRequest,selector:'#request .add,[data-request-document],[data-request-print],[data-request-invoice],[data-edit^="request:"],[data-copy-letter="request"]'}
  ];
  for(const {key} of modules){
    const rows=$('#'+key+'Rows');
    if(!rows)continue;
    const addCopyActions=()=>{
      for(const row of rows.rows){
        const code=row.cells[0]?.textContent.trim();
        if(!code||!row.querySelector('[data-edit],.request-actions'))continue;
        const actions=row.querySelector('.request-actions')||row.lastElementChild;
        if(!actions||actions.querySelector('[data-copy-letter]'))continue;
        const button=document.createElement('button');
        button.type='button';button.className='outline copy-letter-action';
        button.textContent='Salin';button.setAttribute('aria-label',`Salin surat ${code}`);
        button.dataset.copyLetter=key;button.dataset.letterCode=code;
        actions.append(button);
      }
    };
    new MutationObserver(addCopyActions).observe(rows,{childList:true,subtree:true});
    addCopyActions();
  }
  window.addEventListener('click',event=>{
    for(const {key,opener,selector} of modules){
      const button=event.target.closest(selector);
      if(!button)continue;
      event.preventDefault();event.stopImmediatePropagation();
      if(button.disabled)return;
      const copy=button.dataset.copyLetter===key;
      const isNew=copy||button.matches('#'+key+' .add');
      const code=button.closest('tr')?.cells[0]?.textContent.trim()||button.dataset.letterCode;
      button.disabled=true;
      window.opsConnectDatabase().then(()=>{
        const currentIndex=data[key].findIndex(row=>row[0]===code);
        if((copy||!isNew)&&(!code||currentIndex<0||data[key].some((row,i)=>i!==currentIndex&&row[0]===code)))return toast('Pengajuan tidak ada di data server. Pilih kembali dari daftar.');
        opener(currentIndex,isNew,copy,button.matches('[data-request-invoice]'));
      }).catch(()=>toast('Rincian pengajuan belum dapat dimuat. Coba buka kembali setelah tersambung.'))
        .finally(()=>{button.disabled=false;});
      return;
    }
  },true);
}
queueMicrotask(installFinalDocumentEditors);

/* Editable invoice header fields, kept separately so older saved requests stay compatible. */
function installEditableInvoiceHeaders(){
  const storage='ops-request-invoice-headers';
  const read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}};
  const enhance=()=>{
    const modal=$('#finalRequestModal');if(!modal||modal.dataset.headerEditable)return;
    modal.dataset.headerEditable='1';
    const grid=modal.querySelector('#requestInvoiceDetails')||modal.querySelector('.request-doc-grid');if(!grid)return;
    const defaults={recipientLabel:'Ditagihkan kepada',city:'Jakarta',opening:'Melalui surat ini saya :',nameLabel:'Nama',phoneLabel:'No. Telp',phone:'',detailIntro:'Terkait dengan kebutuhan operasional, berikut rincian biayanya :'};
    const values={...defaults,...(read()[modal.dataset.sourceCode]||{})};
    grid.insertAdjacentHTML('beforeend',`<label>Label penerima<input data-ih="recipientLabel" value="${esc(values.recipientLabel)}"></label><label>Kota penerbit<input data-ih="city" value="${esc(values.city)}"></label>`);
    modal.readInvoiceHeader=()=>({...values,...Object.fromEntries([...modal.querySelectorAll('[data-ih]')].map(el=>[el.dataset.ih,el.value.trim()]))});
  };
  new MutationObserver(()=>queueMicrotask(enhance)).observe(document.body,{childList:true,subtree:true});
  enhance();
}
queueMicrotask(installEditableInvoiceHeaders);

/* Overtime is calculated directly from attendance: work beyond 8 hours × Rp6.000. */
function parseAttendanceDate(value){
  const id=window.opsDataIntegrity.dateKey(value);
  return new Date(id? id+'T00:00:00':'invalid');
}

function attendanceWorkedMinutes(from,to){
  // The original attendance reports calculated from the HH:mm of each punch.
  // Keep that rule when the source also provides seconds.
  const minutes=value=>{
    const match=String(value??'').trim().match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/);
    if(!match||Number(match[1])>23)return null;
    return Number(match[1])*60+Number(match[2]);
  };
  const start=minutes(from),end=minutes(to);
  if(start===null||end===null)return 0;
  return end-start+(end<start?1440:0);
}

// Feed both Lemburan and reimbursement from the same rules and exclusions.
function overtimeRecords(employee,{start,end}){
  const manual=parseOvertimeNotes(localStorage.getItem('ops-attendance-day-markers'));
  const excluded=parseOvertimeNotes(localStorage.getItem('ops-overtime-exclusions'));
  const records=[];
  for(const row of data.attendance){
    if(row[0]!==employee)continue;
    const date=parseAttendanceDate(row[1]);
    if(Number.isNaN(date.getTime())||date<start||date>end)continue;
    const id=window.opsDataIntegrity.dateKey(date);
    if(excluded[`${employee}|${id}`])continue;
    const marker=manual[id]||window.opsIndonesianHolidays?.[id];
    const redDay=marker?.kind==='holiday';
    const nationalHoliday=redDay&&marker.source==='official'&&!/^Cuti bersama/i.test(marker.reason||'');
    const weekend=[0,6].includes(date.getDay());
    const worked=attendanceWorkedMinutes(row[2],row[3]);
    const overtime=nationalHoliday||weekend?worked:Math.max(0,worked-480);
    const amount=nationalHoliday?(worked?150000:0):overtime*100;
    const type=nationalHoliday?'Libur nasional':redDay?'Tanggal merah manual':weekend?'Sabtu/Minggu':'Hari kerja';
    records.push({row,date,id,worked,overtime,holiday:nationalHoliday,redDay,weekend,amount,type});
  }
  return records.sort((a,b)=>a.date-b.date);
}

const overtimeNotesKey='ops-overtime-notes';
function parseOvertimeNotes(raw){
  try{
    const notes=JSON.parse(raw);
    if(notes&&typeof notes==='object'&&!Array.isArray(notes))return notes;
  }catch{}
  return {};
}
const readOvertimeNotes=()=>parseOvertimeNotes(localStorage.getItem(overtimeNotesKey));

function installOvertimeNoteRecovery(refresh){
  const controls=$('#overtimeReport .overtime-controls');
  const button=document.createElement('button');
  button.type='button';
  button.className='outline';
  button.id='otRecoverNotes';
  button.textContent='Pulihkan keterangan';
  const input=document.createElement('input');
  input.type='file';
  input.accept='.json,application/json';
  input.hidden=true;
  controls.append(button,input);

  let target='';
  button.onclick=()=>{
    target=$('#otEmployee').value;
    if(!target)return toast('Pilih karyawan terlebih dahulu.');
    input.click();
  };
  input.onchange=async()=>{
    const file=input.files[0];
    input.value='';
    if(!file)return;
    button.disabled=true;
    try{
      if(file.size>256*1024)throw new Error('Ukuran cadangan melebihi 256 KB.');
      const backup=JSON.parse(await file.text());
      if(backup?.format!=='ops-overtime-notes-v1'||typeof backup.employee!=='string'||!backup.employee.trim()||
        !backup.notes||typeof backup.notes!=='object'||Array.isArray(backup.notes)){
        throw new Error('Pilih berkas cadangan keterangan lembur yang valid.');
      }
      const entries=Object.entries(backup.notes);
      if(entries.some(([date,note])=>window.opsDataIntegrity.dateKey(date)!==date||!date||typeof note!=='string')){
        throw new Error('Ada tanggal atau keterangan yang tidak valid di cadangan.');
      }
      await window.opsDatabaseReady;
      const dates=new Set(data.attendance.filter(row=>row[0]===target).map(row=>window.opsDataIntegrity.dateKey(row[1])));
      const notes=readOvertimeNotes();
      const missing=entries.filter(([date,note])=>dates.has(date)&&note.trim()&&!Object.hasOwn(notes,`${target}|${date}`));
      if(!missing.length)return toast('Tidak ada keterangan baru yang cocok dengan absensi karyawan ini.');
      const question=`Pulihkan ${missing.length} keterangan dari "${backup.employee}" untuk "${target}"? Entri yang sudah tersimpan tetap dipertahankan.`;
      if(!window.confirm(question))return;
      for(const [date,note] of missing)notes[`${target}|${date}`]=note;
      localStorage.setItem(overtimeNotesKey,JSON.stringify(notes));
      refresh();
      await window.opsSaveState();
      toast(`${missing.length} keterangan lembur dipulihkan dan tersimpan.`);
    }catch(error){
      toast(`Pemulihan keterangan: ${error.message}`);
    }finally{
      button.disabled=false;
    }
  };
}

function installOvertimeReport(){
  const section=$('#attendance');if(!section||$('#overtimeReport'))return;
  const style=document.createElement('style');style.id='ops-overtime-style';style.textContent='.overtime-report{margin-top:20px}.overtime-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-end;flex-wrap:wrap}.overtime-head h3{margin:0}.overtime-head p{margin:4px 0 0;color:#65758d}.overtime-controls{display:flex;gap:8px;align-items:end;flex-wrap:wrap}.overtime-controls label{display:grid;gap:4px;font-size:12px;font-weight:700;color:#344766}.overtime-controls select{min-width:112px;padding:9px;border:1px solid #cbd7e9;border-radius:8px;background:#fff}.overtime-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:13px 0}.overtime-summary div{border:1px solid #dce5ef;background:#f8fbff;border-radius:9px;padding:10px}.overtime-summary small{display:block;color:#65758d}.overtime-summary b{font-size:18px}.overtime-report table{min-width:980px}.overtime-report .money{text-align:right;font-weight:700}.overtime-report .ot-note-wrap{display:flex;gap:6px;align-items:center}.overtime-report .ot-note{width:100%;min-width:140px;border:1px solid #cbd7e9;border-radius:6px;padding:7px 8px;color:#14213d;background:#fff;font:inherit}.overtime-report .ot-note:focus{outline:2px solid #9dc0ff;border-color:#3974e8}.overtime-report .ot-exclude{flex:0 0 auto;min-height:32px;padding:5px 8px!important;border:1px solid #f0aaaa!important;border-radius:7px!important;background:#fff!important;color:#b42318!important;font-size:11px;box-shadow:none!important}@media(max-width:650px){.overtime-summary{grid-template-columns:1fr}.overtime-controls{width:100%}}';document.head.append(style);
  section.insertAdjacentHTML('beforeend',`<section id="overtimeReport" class="panel overtime-report"><div class="overtime-head"><div><h3>Perhitungan lembur</h3><p>Nilai awal periode adalah tanggal 16–15, tetapi tanggal mulai dan selesai dapat diubah manual. Hari kerja: di atas 8 jam × Rp6.000/jam. Sabtu/Minggu: seluruh jam kerja × Rp6.000/jam. Libur nasional: Rp150.000 per tanggal hadir.</p></div><div class="overtime-controls"><label>Karyawan<select id="otEmployee"></select></label><label>Mulai periode<select id="otMonth"></select></label><label>Tahun<select id="otYear"></select></label><label>Mulai<input id="otStart" type="date"></label><label>Sampai<input id="otEnd" type="date"></label><button type="button" class="outline" id="otPrint">Cetak daftar lembur</button></div></div><div class="overtime-summary"><div><small>Total jam kerja</small><b id="otWorkHours">0j 00m</b></div><div><small>Total lembur</small><b id="otHours">0j 00m</b></div><div><small>Nilai lembur</small><b id="otAmount">Rp0</b></div></div><p id="otCalculationNote" style="margin:0 0 12px;color:#52627d;font-size:12px"></p><div class="table-wrap"><table><thead><tr><th>No.</th><th>Kehadiran</th><th>Tanggal</th><th>Hari</th><th>Dari jam</th><th>S.D. jam</th><th>Jam kerja</th><th>Lembur</th><th>Keterangan kegiatan</th><th>Jumlah</th></tr></thead><tbody id="otRows"></tbody></table></div></section>`);
  const names=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],rate=6000;
  const parseDate=parseAttendanceDate;
  const time=total=>`${Math.floor(total/60)}j ${String(total%60).padStart(2,'0')}m`;
  const money=value=>`Rp${Math.round(value).toLocaleString('id-ID')}`;
  const dateValue=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const syncChoices=()=>{
    const people=[...new Set(data.attendance.map(row=>row[0]).filter(Boolean))];
    const dates=data.attendance.map(row=>parseDate(row[1])).filter(date=>!Number.isNaN(date.getTime()));
    const employee=$('#otEmployee'),month=$('#otMonth'),year=$('#otYear');
    const previousEmployee=employee.value;
    if(people.length!==employee.options.length||people.some((name,index)=>employee.options[index]?.value!==name)){
      employee.innerHTML=people.map(name=>`<option>${esc(name)}</option>`).join('');
      if(people.includes(previousEmployee))employee.value=previousEmployee;
    }
    const latest=dates.reduce((last,date)=>!last||date>last?date:last,null)||new Date();
    const start=new Date(latest.getFullYear(),latest.getMonth()-(latest.getDate()<16?1:0),16);
    const years=[...new Set([...dates.map(date=>date.getFullYear()),start.getFullYear(),Number(year.value)||start.getFullYear(),new Date().getFullYear()+1])].sort((a,b)=>a-b);
    if(!month.options.length)month.innerHTML=months.map((name,index)=>`<option value="${index}">${name}</option>`).join('');
    const previousYear=year.value;
    if(years.length!==year.options.length||years.some((value,index)=>year.options[index]?.value!==String(value))){
      year.innerHTML=years.map(value=>`<option>${value}</option>`).join('');
      if(previousYear)year.value=previousYear;
    }
    if(!month.dataset.periodReady){
      month.value=String(start.getMonth());year.value=String(start.getFullYear());
      $('#otStart').value=dateValue(start);
      $('#otEnd').value=dateValue(new Date(start.getFullYear(),start.getMonth()+1,15));
      month.dataset.periodReady='1';
    }
  };
  const period=()=>{const month=Number($('#otMonth').value),year=Number($('#otYear').value),fallbackStart=new Date(year,month,16),fallbackEnd=new Date(year,month+1,15),start=$('#otStart').value?new Date(`${$('#otStart').value}T00:00:00`):fallbackStart,end=$('#otEnd').value?new Date(`${$('#otEnd').value}T00:00:00`):fallbackEnd;return end<start?{start:fallbackStart,end:fallbackEnd}:{start,end}};
  const records=()=>overtimeRecords($('#otEmployee').value,period());
  const renderOvertime=()=>{syncChoices();const selectedPeriod=period(),list=records(),employee=$('#otEmployee').value,notes=readOvertimeNotes(),work=list.reduce((sum,item)=>sum+item.worked,0),overtime=list.reduce((sum,item)=>sum+item.overtime,0),amount=list.reduce((sum,item)=>sum+item.amount,0),weekday=list.filter(item=>!item.weekend&&!item.holiday).reduce((sum,item)=>sum+item.overtime,0),weekend=list.filter(item=>item.weekend&&!item.holiday).reduce((sum,item)=>sum+item.overtime,0),national=list.filter(item=>item.holiday).reduce((sum,item)=>sum+item.overtime,0);$('#otWorkHours').textContent=time(work);$('#otHours').textContent=time(overtime);$('#otAmount').textContent=money(amount);$('#otCalculationNote').textContent=`Periode aktif: ${selectedPeriod.start.toLocaleDateString('id-ID')} s/d ${selectedPeriod.end.toLocaleDateString('id-ID')}. Rincian total lembur: hari kerja ${time(weekday)} · Sabtu/Minggu ${time(weekend)} · libur nasional ${time(national)}. Hari peringatan yang bukan libur nasional dihitung sebagai hari kerja biasa.`;const displayed=opsTableSort.ordered('otRows',list.map((item,index)=>({item,index})),[
    r=>r.index,r=>+r.item.date,r=>names[r.item.date.getDay()],r=>opsTableSort.time(r.item.row[2]),r=>opsTableSort.time(r.item.row[3]),
    r=>r.item.worked,r=>r.item.overtime,r=>r.item.amount,r=>notes[employee+'|'+dateValue(r.item.date)]
  ]);
  $('#otRows').innerHTML=list.length?displayed.map(({item,index})=>{const key=`${employee}|${dateValue(item.date)}`;return `<tr title="${esc(item.type)}"><td>${index+1}</td><td>${index+1}</td><td>${item.date.toLocaleDateString('id-ID')}</td><td>${names[item.date.getDay()]}</td><td>${esc(item.row[2]||'—')}</td><td>${esc(item.row[3]||'—')}</td><td>${time(item.worked)}</td><td>${time(item.overtime)}</td><td><div class="ot-note-wrap"><input class="ot-note" data-note-key="${esc(key)}" value="${esc(notes[key]||'')}" placeholder="Kegiatan lembur"><button type="button" class="ot-exclude" data-exclude-key="${esc(key)}">Keluarkan</button></div></td><td class="money">${money(item.amount)}</td></tr>`}).join(''):'<tr><td colspan="10">Belum ada data absensi untuk periode ini.</td></tr>';$('#otRows').querySelectorAll('.ot-note').forEach(input=>input.onchange=async()=>{const saved=readOvertimeNotes();saved[input.dataset.noteKey]=input.value.trim();localStorage.setItem(overtimeNotesKey,JSON.stringify(saved));try{await window.opsSaveState();toast('Keterangan lembur tersimpan.');}catch{/* Status kegagalan ditampilkan oleh penyimpanan server. */}});$('#otRows').querySelectorAll('.ot-exclude').forEach(button=>button.onclick=()=>{const excluded=(()=>{try{return JSON.parse(localStorage.getItem('ops-overtime-exclusions')||'{}')}catch{return{}}})();excluded[button.dataset.excludeKey]=true;localStorage.setItem('ops-overtime-exclusions',JSON.stringify(excluded));renderOvertime();toast('Tanggal dikeluarkan dari hitungan lembur.');});};
  const print=()=>{const list=records(),employee=$('#otEmployee').value,period=`${months[Number($('#otMonth').value)]} ${$('#otYear').value}`,work=list.reduce((sum,item)=>sum+item.worked,0),overtime=list.reduce((sum,item)=>sum+item.overtime,0),amount=list.reduce((sum,item)=>sum+item.amount,0),rows=list.map((item,index)=>`<tr><td>${index+1}</td><td>${index+1}</td><td>${item.date.toLocaleDateString('id-ID')}</td><td>${names[item.date.getDay()]}</td><td>${esc(item.row[2]||'—')}</td><td>${esc(item.row[3]||'—')}</td><td>${time(item.worked)}</td><td>${time(item.overtime)}</td><td>${item.holiday?'Rp150.000/hari':money(rate)}</td><td>${money(item.amount)}</td></tr>`).join('')||'<tr><td colspan="10">Tidak ada data absensi.</td></tr>';openPrintWindow(`Daftar Lembur ${employee}`,`<h1>Daftar Lembur Karyawan</h1><p><b>Nama:</b> ${esc(employee)}<br><b>Periode:</b> ${esc(period)}<br><b>Ketentuan:</b> Hari kerja dihitung setelah 8 jam; Sabtu/Minggu seluruh jam kerja dihitung lembur; tanggal merah ${money(150000)} per tanggal hadir.</p><table><thead><tr><th>No.</th><th>Kehadiran</th><th>Tanggal</th><th>Hari</th><th>Dari jam</th><th>S.D. jam</th><th>Jam kerja</th><th>Lembur</th><th>Tarif</th><th>Jumlah</th></tr></thead><tbody>${rows}<tr><td colspan="6" style="text-align:right"><b>TOTAL</b></td><td><b>${time(work)}</b></td><td><b>${time(overtime)}</b></td><td></td><td><b>${money(amount)}</b></td></tr></tbody></table><p style="margin-top:8mm"><b>Catatan:</b> Total sudah termasuk tarif jam kerja Sabtu/Minggu dan tarif tetap tanggal merah.</p>`)};
  ['otEmployee','otStart','otEnd'].forEach(id=>$('#'+id).addEventListener('change',renderOvertime));['otMonth','otYear'].forEach(id=>$('#'+id).addEventListener('change',()=>{const month=Number($('#otMonth').value),year=Number($('#otYear').value);$('#otStart').value=dateValue(new Date(year,month,16));$('#otEnd').value=dateValue(new Date(year,month+1,15));renderOvertime()}));$('#otPrint').onclick=print;
  let refreshFrame=0;
  let lastOvertimeInputs='';
  window.refreshOvertime=()=>{
    cancelAnimationFrame(refreshFrame);
    refreshFrame=requestAnimationFrame(()=>{
      const inputs=JSON.stringify([
        data.attendance,
        localStorage.getItem('ops-attendance-day-markers'),
        localStorage.getItem('ops-overtime-exclusions'),
        localStorage.getItem(overtimeNotesKey)
      ]);
      if(inputs===lastOvertimeInputs)return;
      lastOvertimeInputs=inputs;
      renderOvertime();
    });
  };
  const renderBeforeOvertime=render;
  render=()=>{
    renderBeforeOvertime();
    window.refreshOvertime();
  };
  queueMicrotask(()=>opsTableSort.bind('otRows',renderOvertime));
  installOvertimeNoteRecovery(renderOvertime);
  renderOvertime();
}
queueMicrotask(installOvertimeReport);

/* Dedicated one-page overtime print: stable columns plus holiday/leave colours. */
function installOvertimePrintFinal(){
  const button=$('#otPrint');if(!button)return;
  const names=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'],months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],rate=6000;
  const parse=parseAttendanceDate;
  const time=value=>`${Math.floor(value/60)}j ${String(value%60).padStart(2,'0')}m`,money=value=>`Rp${Math.round(value).toLocaleString('id-ID')}`;
  button.onclick=()=>{
    const employee=$('#otEmployee')?.value||'',month=Number($('#otMonth')?.value||0),year=Number($('#otYear')?.value||new Date().getFullYear()),fallbackStart=new Date(year,month,16),fallbackEnd=new Date(year,month+1,15),start=$('#otStart')?.value?new Date(`${$('#otStart').value}T00:00:00`):fallbackStart,end=$('#otEnd')?.value?new Date(`${$('#otEnd').value}T00:00:00`):fallbackEnd;if(end<start){toast('Tanggal selesai tidak boleh sebelum tanggal mulai.');return}const notes=readOvertimeNotes();let manual={},excluded={};try{manual=JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{}try{excluded=JSON.parse(localStorage.getItem('ops-overtime-exclusions')||'{}')}catch{}
    const rows=[];
    for(let date=new Date(start);date<=end;date.setDate(date.getDate()+1)){
      const current=new Date(date),day=current.getDate(),id=`${current.getFullYear()}-${String(current.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,attendance=data.attendance.find(row=>{const parsed=parse(row[1]);return row[0]===employee&&!Number.isNaN(parsed.getTime())&&parsed.getFullYear()===current.getFullYear()&&parsed.getMonth()===current.getMonth()&&parsed.getDate()===day}),marker=manual[id]||window.opsIndonesianHolidays?.[id],redDay=marker?.kind==='holiday',holiday=redDay&&marker?.source==='official'&&!/^Cuti bersama/i.test(marker?.reason||''),leave=marker?.kind==='leave'||/^(izin|cuti)\b/i.test(String(attendance?.[2]||''))||/^(izin|cuti)\b/i.test(String(attendance?.[3]||''))||/^(izin|cuti)\b/i.test(String(attendance?.[4]||'')),weekend=[0,6].includes(current.getDay()),worked=attendanceWorkedMinutes(attendance?.[2],attendance?.[3]),isExcluded=Boolean(excluded[`${employee}|${id}`]),overtime=isExcluded?0:(holiday||weekend?worked:Math.max(0,worked-480)),amount=isExcluded?0:(holiday&&worked>0?150000:overtime/60*rate),rowClass=leave?'ot-leave':redDay||weekend?'ot-holiday':'';
      rows.push({date:current,id,attendance,worked,overtime,amount,holiday,redDay,leave,isExcluded,rowClass});
    }
    const present=rows.filter(row=>row.attendance&&!row.isExcluded),work=present.reduce((sum,row)=>sum+row.worked,0),overtime=present.reduce((sum,row)=>sum+row.overtime,0),amount=present.reduce((sum,row)=>sum+row.amount,0),table=rows.map((row,index)=>{const key=`${employee}|${row.id}`;return `<tr class="${row.rowClass}"><td>${index+1}</td><td>${row.attendance?index+1:'—'}</td><td>${row.date.toLocaleDateString('id-ID')}</td><td>${names[row.date.getDay()]}</td><td>${esc(row.leave?'IZIN':row.attendance?.[2]||'—')}</td><td>${esc(row.leave?'IZIN':row.attendance?.[3]||'—')}</td><td>${row.attendance?time(row.worked):'—'}</td><td>${row.attendance?time(row.overtime):'—'}</td><td class="description">${esc(notes[key]||'')}</td><td>${row.attendance&&row.worked>0?money(row.amount):'—'}</td></tr>`}).join('');
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Daftar Lembur ${esc(employee)}</title><style>@page{size:A4 landscape;margin:9mm 10mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#000;font-family:Arial,sans-serif}body{font-size:7.2pt}h1{text-align:center;font-size:14pt;margin:0 0 3mm}p{margin:1mm 0;line-height:1.25}.meta{display:grid;grid-template-columns:1fr 1fr;gap:2mm;margin:3mm 0}.meta b{display:inline-block;min-width:21mm}table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:3mm}th,td{border:1px solid #000;padding:.75mm .6mm;text-align:center;line-height:1.05;white-space:nowrap}th{background:#eee;font-weight:700}th:nth-child(1){width:4%}th:nth-child(2){width:6%}th:nth-child(3){width:10%}th:nth-child(4){width:11%}th:nth-child(5),th:nth-child(6){width:9%}th:nth-child(7),th:nth-child(8){width:9%}th:nth-child(9){width:14%}th:nth-child(10){width:10%}.description{white-space:normal;text-align:left}.ot-holiday td{background:#ff2020!important;color:#000!important;font-weight:700}.ot-leave td{background:#fff200!important;color:#000!important;font-weight:700}.total td{font-weight:700;background:#f0f0f0}.legend{margin-top:3mm;font-size:7pt}.legend span{display:inline-block;margin-right:5mm}.key{display:inline-block;width:8px;height:8px;border:1px solid #000;vertical-align:middle}.red{background:#ff2020}.yellow{background:#fff200}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>Daftar Lembur Karyawan</h1><div class="meta"><p><b>Nama</b>: ${esc(employee)}</p><p><b>Periode</b>: ${start.toLocaleDateString('id-ID')} s/d ${end.toLocaleDateString('id-ID')}</p><p><b>Jam kerja normal</b>: 8 jam / hari</p><p><b>Ketentuan</b>: Hari kerja di atas 8 jam; Sabtu/Minggu seluruh jam kerja; libur nasional Rp150.000 / hari hadir</p></div><table><thead><tr><th>No.</th><th>Kehadiran</th><th>Tanggal</th><th>Hari</th><th>Dari jam</th><th>S.D. jam</th><th>Jam kerja</th><th>Lembur</th><th>Keterangan kegiatan</th><th>Jumlah</th></tr></thead><tbody>${table}<tr class="total"><td colspan="6" style="text-align:right">TOTAL</td><td>${time(work)}</td><td>${time(overtime)}</td><td></td><td>${money(amount)}</td></tr></tbody></table><div class="legend"><span><i class="key red"></i> Sabtu, Minggu, dan tanggal merah</span><span><i class="key yellow"></i> Izin / cuti</span></div></body></html>`);
    const compact=win.document.createElement('style');compact.textContent='@page{size:A4 landscape;margin:4mm 5mm!important}html,body{font-size:5.5pt!important}h1{font-size:10pt!important;margin:0 0 1.5mm!important}.meta{margin:1mm 0!important;gap:.5mm!important}.meta p{margin:0!important}table{margin-top:1.5mm!important;break-inside:avoid!important;page-break-inside:avoid!important}th,td{padding:.28mm .32mm!important;line-height:1!important;font-size:5.2pt!important}th{font-size:5.4pt!important}.description{font-size:4.7pt!important;line-height:1!important;overflow-wrap:anywhere}.legend{margin-top:1mm!important;font-size:5pt!important}.key{width:6px!important;height:6px!important}';win.document.head.appendChild(compact);
    const printedTable=win.document.querySelector('table');printedTable?.querySelectorAll('tr').forEach(row=>{if(row.classList.contains('total')){row.cells[0].colSpan=5;row.insertBefore(row.cells[row.cells.length-1],row.cells[row.cells.length-2]);return}if(row.cells.length>1)row.deleteCell(1);if(row.cells.length===9)row.insertBefore(row.cells[8],row.cells[7])});
    const noteStyle=win.document.createElement('style');noteStyle.textContent='table{width:auto!important;max-width:100%!important;margin-left:auto!important;margin-right:auto!important;table-layout:auto!important}table th:nth-child(n),table td:nth-child(n){width:auto!important;white-space:nowrap!important}.description,table th:nth-child(8){width:22%!important;max-width:48mm!important;white-space:normal!important;overflow-wrap:anywhere}.description{font-size:6pt!important;line-height:1.1!important;color:#000!important;font-weight:400!important}table th,table td{font-size:6.1pt!important}';win.document.head.appendChild(noteStyle);
    const placementStyle=win.document.createElement('style');placementStyle.textContent='h1{width:fit-content!important;margin-left:auto!important;margin-right:auto!important}.meta{width:fit-content!important;max-width:100%!important;margin:1.5mm auto!important;grid-template-columns:auto auto!important;column-gap:16mm!important;justify-content:center!important}.meta p{white-space:nowrap}.legend{width:fit-content!important;margin:1.5mm auto 0!important}.total td{white-space:nowrap!important}';win.document.head.appendChild(placementStyle);
    const wrapStyle=win.document.createElement('style');wrapStyle.textContent='table td.description{white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important;vertical-align:middle!important}';win.document.head.appendChild(wrapStyle);
    const switchStyle=win.document.createElement('style');switchStyle.textContent='table th:nth-child(8),table td:nth-child(8){width:auto!important;max-width:none!important;white-space:nowrap!important}table th:nth-child(9){width:22%!important;max-width:48mm!important;white-space:normal!important}';win.document.head.appendChild(switchStyle);
    const readableStyle=win.document.createElement('style');readableStyle.textContent='@page{size:A4 landscape;margin:6mm 7mm!important}html,body{font-size:8.4pt!important}h1{display:block!important;width:100%!important;text-align:center!important;font-size:14pt!important;margin:0 0 2.2mm!important}.meta{margin:1.5mm auto!important;gap:1mm!important}.meta p{font-size:7.2pt!important}table{width:100%!important;max-width:none!important;table-layout:fixed!important;margin:2.2mm 0 0!important;break-inside:avoid!important;page-break-inside:avoid!important}table th,table td{font-size:7.9pt!important;padding:.82mm .62mm!important;line-height:1.13!important;vertical-align:middle!important}table th:nth-child(1){width:4%!important}table th:nth-child(2){width:10%!important}table th:nth-child(3){width:10%!important}table th:nth-child(4),table th:nth-child(5){width:8%!important}table th:nth-child(6),table th:nth-child(7){width:9%!important}table th:nth-child(8){width:9%!important}table th:nth-child(9){width:33%!important;max-width:none!important;white-space:normal!important}table td.description{font-size:7.3pt!important;line-height:1.15!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important;text-align:left!important}.legend{margin-top:1.6mm!important;font-size:6.8pt!important}';win.document.head.appendChild(readableStyle);
    const overtimeTitle=win.document.querySelector('h1');if(overtimeTitle)Object.assign(overtimeTitle.style,{display:'block',width:'100%',textAlign:'center',marginLeft:'0',marginRight:'0'});
    requestAnimationFrame(()=>{const content=win.document.body,limit=720,height=content.scrollHeight;if(height>limit){const ratio=Math.max(.72,limit/height);content.style.zoom=String(ratio);}});
    win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),260);
  };
}
queueMicrotask(installOvertimePrintFinal);

/* Keep the overtime controls visually consistent with the rest of the application. */
function polishOvertimeControls(){
  if($('#ops-overtime-polish'))return;
  const style=document.createElement('style');style.id='ops-overtime-polish';style.textContent='@media screen{.overtime-controls{padding:10px 12px;background:#f7faff;border:1px solid #d8e4f7;border-radius:12px}.overtime-controls input,.overtime-controls select{height:42px;min-width:140px;box-sizing:border-box;border:1px solid #c9d7ee;border-radius:9px;padding:0 11px;background:#fff;color:#17253d;font:inherit}.overtime-controls button{height:42px;white-space:nowrap}.overtime-report th{white-space:nowrap}.overtime-report td{vertical-align:middle}}';document.head.appendChild(style);
}
queueMicrotask(polishOvertimeControls);

function installOvertimeExclusionRecovery(){
  const note=$('#otCalculationNote'),rows=$('#otRows');if(!note||!rows||$('#otExcludedList'))return;
  const box=document.createElement('div');box.id='otExcludedList';box.style.cssText='display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:-4px 0 12px;font-size:12px;color:#52627d';note.after(box);
  const read=()=>{try{return JSON.parse(localStorage.getItem('ops-overtime-exclusions')||'{}')}catch{return{}}};
  const paint=()=>{const employee=$('#otEmployee')?.value||'',items=Object.keys(read()).filter(key=>key.startsWith(`${employee}|`));box.innerHTML=items.length?`<b>Tidak dihitung:</b>${items.map(key=>`<button type="button" class="ot-restore" data-key="${esc(key)}">↶ ${esc(key.split('|')[1])}</button>`).join('')}`:'';};
  box.onclick=event=>{const button=event.target.closest('.ot-restore');if(!button)return;const saved=read();delete saved[button.dataset.key];localStorage.setItem('ops-overtime-exclusions',JSON.stringify(saved));$('#otEmployee')?.dispatchEvent(new Event('change'));toast('Tanggal dikembalikan ke hitungan lembur.');};
  const style=document.createElement('style');style.textContent='.ot-restore{border:1px solid #c9d7ee;background:#fff;color:#27466f;border-radius:7px;padding:5px 8px;font:inherit;font-weight:700;cursor:pointer}';document.head.append(style);
  new MutationObserver(()=>requestAnimationFrame(paint)).observe(rows,{childList:true});paint();
}
queueMicrotask(installOvertimeExclusionRecovery);

function normalizeOvertimeColumns(){
  const report=$('#overtimeReport'),table=report?.querySelector('table'),body=$('#otRows');if(!report||!table||!body)return;
  const apply=()=>{const header=table.tHead?.rows[0];if(header?.cells[1]?.textContent.trim()==='Kehadiran')header.deleteCell(1);body.querySelectorAll('tr').forEach(row=>{if(row.cells.length===10)row.deleteCell(1);if(row.cells.length===1)row.cells[0].colSpan=9;});};
  const style=document.createElement('style');style.textContent='@media screen{.overtime-report table{min-width:900px}.overtime-report th:nth-child(1){width:4%}.overtime-report th:nth-child(2){width:10%}.overtime-report th:nth-child(3){width:11%}.overtime-report th:nth-child(4),.overtime-report th:nth-child(5){width:9%}.overtime-report th:nth-child(6),.overtime-report th:nth-child(7){width:10%}.overtime-report th:nth-child(8){width:25%}.overtime-report th:nth-child(9){width:10%}}';document.head.appendChild(style);
  new MutationObserver(()=>requestAnimationFrame(apply)).observe(body,{childList:true});apply();
}
queueMicrotask(normalizeOvertimeColumns);

function autoFitOvertimeTable(){
  if($('#ops-overtime-autofit'))return;
  const style=document.createElement('style');style.id='ops-overtime-autofit';style.textContent='@media screen{#overtimeReport table{width:auto!important;max-width:100%!important;table-layout:auto!important}#overtimeReport th:nth-child(n),#overtimeReport td:nth-child(n){width:auto!important;white-space:nowrap}#overtimeReport th:nth-child(8),#overtimeReport td:nth-child(8){width:22%!important;max-width:330px!important;white-space:normal}#overtimeReport .ot-note-wrap{min-width:220px}}';document.head.appendChild(style);
}
queueMicrotask(autoFitOvertimeTable);

function switchOvertimeAmountAndNotes(){
  const table=$('#overtimeReport table'),body=$('#otRows');if(!table||!body)return;
  const apply=()=>{const header=table.tHead?.rows[0];if(header?.cells.length===9&&header.cells[7]?.textContent.includes('Keterangan'))header.insertBefore(header.cells[8],header.cells[7]);body.querySelectorAll('tr').forEach(row=>{if(row.cells.length===9&&row.cells[7]?.querySelector('.ot-note-wrap'))row.insertBefore(row.cells[8],row.cells[7]);});};
  const style=document.createElement('style');style.textContent='@media screen{#overtimeReport th:nth-child(8),#overtimeReport td:nth-child(8){width:auto!important;max-width:none!important;white-space:nowrap!important}#overtimeReport th:nth-child(9),#overtimeReport td:nth-child(9){width:22%!important;max-width:330px!important;white-space:normal!important}}';document.head.append(style);
  new MutationObserver(()=>requestAnimationFrame(apply)).observe(body,{childList:true});apply();
}
queueMicrotask(switchOvertimeAmountAndNotes);

/* Attendance is a monthly calendar, not a paginated import list.  Keep every
   date visible, in chronological order, even when no machine record exists. */
function installFullAttendanceCalendar(){
  const section=$('#attendance'),oldBody=$('#attendanceRows');
  if(!section||!oldBody||section.dataset.fullCalendar)return;
  section.dataset.fullCalendar='1';

  // The legacy paginator observes the original tbody.  Replacing it once keeps
  // its generic 15-row pagination from rewriting this calendar afterwards.
  const body=oldBody.cloneNode(false);body.dataset.calendar='1';oldBody.replaceWith(body);
  const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const dayNames=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const parse=parseAttendanceDate;
  const id=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const label=date=>`${String(date.getDate()).padStart(2,'0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
  const markers=()=>{try{return JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{return{}}};
  const period=()=>({month:Number(section.querySelector('[data-period-month="attendance"]')?.value??10),year:Number(section.querySelector('[data-period-year="attendance"]')?.value??2026)});
  const draw=()=>{
    const {month,year}=period(),search=section.querySelector('[data-list-search="attendance"]')?.value.trim().toLowerCase()||'',records=data.attendance.map((row,index)=>({row,index,date:parse(row[1])})).filter(item=>!Number.isNaN(item.date)&&item.date.getMonth()===month&&item.date.getFullYear()===year),names=[...new Set(records.map(item=>item.row[0]).filter(Boolean))],selected=names.find(name=>name.toLowerCase().includes(search))||names[0]||data.attendance.find(row=>row[0])?.[0]||'â€”',byDate=new Map(records.filter(item=>item.row[0]===selected).map(item=>[id(item.date),item])),manual=markers(),last=new Date(year,month+1,0).getDate();
    const days=Array.from({length:last},(_,offset)=>{
      const date=new Date(year,month,offset+1),key=id(date),record=byDate.get(key),marker=manual[key]||window.opsIndonesianHolidays?.[key],leave=marker?.kind==='leave',holiday=marker?.kind==='holiday',weekend=[0,6].includes(date.getDay()),reason=marker?.reason||'',inText=leave?(marker.inText||reason||'IZIN'):(record?.row[2]||'â€”'),outText=leave?(marker.outText||reason||'IZIN'):(record?.row[3]||'â€”'),state=leave?'Izin':(holiday||weekend)?'Libur':record?.row[4]||'Belum ada absensi',note=leave||holiday?reason:(weekend?'Akhir pekan':'');
      const rowClass=leave?'attendance-leave':holiday||weekend?'attendance-public-holiday':'';
      const action=record?edit('attendance',record.index):'<span class="attendance-no-action">â€”</span>';
      return {name:record?.row[0]||selected,key,inText,outText,state,html:`<tr class="${rowClass}" data-attendance-date="${key}" title="${esc(note)}"><td>${esc(record?.row[0]||selected)}</td><td>${label(date)}<small class="attendance-calendar-day">${dayNames[date.getDay()]}</small></td><td>${esc(inText)}</td><td>${esc(outText)}</td><td>${status(state)}${note?`<small class="attendance-day-note">${esc(note)}</small>`:''}</td><td>${action}</td></tr>`};
    });
    body.innerHTML=opsTableSort.ordered('attendanceRows',days,[
      d=>d.name,d=>d.key,d=>opsTableSort.time(d.inText),d=>opsTableSort.time(d.outText),d=>d.state
    ]).map(d=>d.html).join('');
    section.querySelectorAll('.data-pagination').forEach(node=>node.remove());
  };
  const originalRender=render;
  render=()=>{originalRender();requestAnimationFrame(draw);};
  opsTableSort.bind('attendanceRows',draw);
  // Block only the old pagination handler; the capture listener runs before it.
  document.addEventListener('change',event=>{const target=event.target;if(target.dataset.periodMonth==='attendance'||target.dataset.periodYear==='attendance'){event.stopImmediatePropagation();draw();}},true);
  document.addEventListener('input',event=>{if(event.target.dataset.listSearch==='attendance'){event.stopImmediatePropagation();draw();}},true);
  if(!$('#ops-attendance-calendar-style')){const style=document.createElement('style');style.id='ops-attendance-calendar-style';style.textContent='@media screen{#attendanceRows tr.attendance-public-holiday td{background:#ff2020!important;color:#111!important;font-weight:700}#attendanceRows tr.attendance-leave td{background:#fff200!important;color:#111!important;font-weight:700}#attendanceRows .attendance-calendar-day{display:block;font-size:11px;font-weight:600;opacity:.82;margin-top:2px}#attendanceRows .attendance-day-note{display:block;margin-top:3px;font-size:11px;font-weight:800;color:inherit}#attendanceRows .attendance-no-action{color:#71809a;font-weight:700}#attendance .data-pagination{display:none!important}}';document.head.appendChild(style);}
  draw();
  // A queued legacy redraw can occur once during boot; apply the calendar after it.
  setTimeout(draw,30);setTimeout(draw,110);
}
queueMicrotask(installFullAttendanceCalendar);

/* Printouts are formal documents; the automatic print-date line is omitted everywhere. */
function removePrintedDateFromAllPrintouts(){
  if(window.__opsNoPrintedDate)return;
  window.__opsNoPrintedDate=true;
  const nativeWrite=Document.prototype.write;
  const strip=value=>typeof value==='string'?value
    .replace(/<p[^>]*>\s*Dicetak:\s*[^<]*<\/p>/gi,'')
    .replace(/<br\s*\/?>(\s*)Dicetak:\s*[^<]*/gi,''):value;
  Document.prototype.write=function(...parts){return nativeWrite.apply(this,parts.map(strip));};
}
queueMicrotask(removePrintedDateFromAllPrintouts);

/* Repair legacy mojibake once at the display boundary, including every popup
   print document.  This prevents placeholders such as â€” from leaking out. */
function installTextEncodingSafeguard(){
  if(window.__opsEncodingSafeguard)return;
  window.__opsEncodingSafeguard=true;
  const cp1252={8364:128,8218:130,402:131,8222:132,8230:133,8224:134,8225:135,710:136,8240:137,352:138,8249:139,338:140,381:142,8216:145,8217:146,8220:147,8221:148,8226:149,8211:150,8212:151,732:152,8482:153,353:154,8250:155,339:156,382:158,376:159};
  const repair=value=>{
    const text=String(value??'');if(!/[ÃÂâ]/.test(text))return text;
    const bytes=[];for(const char of text){const point=char.codePointAt(0),byte=cp1252[point]??point;if(byte>255)return text;bytes.push(byte);}
    try{return new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes));}catch{return text;}
  };
  window.opsRepairText=repair;
  const fixElement=element=>{
    for(const attribute of ['title','placeholder','aria-label','value'])if(element.hasAttribute?.(attribute)){const fixed=repair(element.getAttribute(attribute));if(fixed!==element.getAttribute(attribute))element.setAttribute(attribute,fixed);}
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){const fixed=repair(node.nodeValue);if(fixed!==node.nodeValue)node.nodeValue=fixed;}
  };
  fixElement(document.body);
  new MutationObserver(records=>records.forEach(record=>{if(record.type==='characterData'){const fixed=repair(record.target.nodeValue);if(fixed!==record.target.nodeValue)record.target.nodeValue=fixed;}else record.addedNodes.forEach(node=>{if(node.nodeType===Node.ELEMENT_NODE)fixElement(node);else if(node.nodeType===Node.TEXT_NODE){const fixed=repair(node.nodeValue);if(fixed!==node.nodeValue)node.nodeValue=fixed;}})})).observe(document.body,{subtree:true,childList:true,characterData:true});
  const write=Document.prototype.write;
  Document.prototype.write=function(...parts){return write.apply(this,parts.map(part=>typeof part==='string'?repair(part):part));};
}
queueMicrotask(installTextEncodingSafeguard);

/* A compact employee master-data window: rename an employee once and every
   attendance record, overtime key, calendar row, and printed report follows it. */
function installEmployeeDirectory(){
  const section=$('#attendance');if(!section||$('#manageEmployees'))return;
  const key='ops-employee-directory',read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}},write=value=>localStorage.setItem(key,JSON.stringify(value));
  const style=document.createElement('style');style.id='ops-employee-directory-style';style.textContent='@media screen{.employee-directory-modal .modal-card{width:min(980px,calc(100vw - 28px));max-height:90vh;overflow:auto}.employee-directory{display:grid;grid-template-columns:220px minmax(0,1fr);border:1px solid #d4dfef;border-radius:10px;overflow:hidden}.employee-directory aside{padding:14px;background:#f6f9fe;border-right:1px solid #d4dfef}.employee-directory aside b{display:block;margin-bottom:10px}.employee-directory aside button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:8px;border-radius:7px;color:#263f65;font:inherit;cursor:pointer}.employee-directory aside button.active,.employee-directory aside button:hover{background:#dce9ff;color:#174baf;font-weight:700}.employee-directory-main{padding:16px}.employee-directory-head{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:12px}.employee-directory-list{border:1px solid #dbe4f0;border-radius:8px;max-height:180px;overflow:auto;margin-bottom:14px}.employee-directory-person{width:100%;display:flex;justify-content:space-between;gap:10px;border:0;border-bottom:1px solid #e5ebf4;background:#fff;padding:10px 12px;text-align:left;cursor:pointer;font:inherit}.employee-directory-person:last-child{border-bottom:0}.employee-directory-person.active{background:#eaf2ff;color:#154aab;font-weight:700}.employee-directory-person small{color:#5d708c}.employee-directory-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.employee-directory-form label{display:grid;gap:5px;font-size:12px;font-weight:700;color:#344866}.employee-directory-form input,.employee-directory-form select{height:39px;border:1px solid #c9d7ee;border-radius:8px;padding:0 10px;background:#fff;font:inherit}.employee-directory-form .full{grid-column:1/-1}.employee-directory-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:16px}@media(max-width:640px){.employee-directory{grid-template-columns:1fr}.employee-directory aside{border-right:0;border-bottom:1px solid #d4dfef}.employee-directory-form{grid-template-columns:1fr}.employee-directory-form .full{grid-column:auto}}}';document.head.append(style);
  const host=section.querySelector('.section-title>div:last-child');if(host)host.insertAdjacentHTML('afterbegin','<button type="button" class="outline" id="manageEmployees">Kelola karyawan</button>');
  const people=()=>{const saved=read(),names=[...new Set([...Object.keys(saved),...data.attendance.map(row=>row[0]).filter(Boolean)])];return names.map(name=>({name,department:saved[name]?.department||'Operasional',shiftStart:saved[name]?.shiftStart||'08:00',shiftEnd:saved[name]?.shiftEnd||'17:00'})).sort((a,b)=>a.name.localeCompare(b.name,'id'));};
  const migrateNamedStorage=(storage,oldName,newName)=>{try{const saved=JSON.parse(localStorage.getItem(storage)||'{}'),next={};Object.entries(saved).forEach(([entry,value])=>{const replacement=entry.startsWith(`${oldName}|`)?`${newName}|${entry.slice(oldName.length+1)}`:entry;next[replacement]=value;});localStorage.setItem(storage,JSON.stringify(next));}catch{}};
  const openDirectory=()=>{
    $('#employeeDirectoryModal')?.remove();let selected=people()[0]?.name||'',departmentFilter='Semua departemen';
    document.body.insertAdjacentHTML('beforeend','<div id="employeeDirectoryModal" class="modal employee-directory-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">DATA KARYAWAN</p><h3>Kelola karyawan dan jadwal shift</h3><p class="doc-meta">Ubah nama satu kali; seluruh absensi dan hasil cetak akan ikut diperbarui.</p><div class="employee-directory"><aside id="employeeDepartments"></aside><main class="employee-directory-main"><div class="employee-directory-head"><b>Daftar karyawan</b><button type="button" class="outline" id="addEmployee">+ Tambah karyawan</button></div><div class="employee-directory-list" id="employeeDirectoryList"></div><div class="employee-directory-form"><label class="full">Nama karyawan<input id="employeeName" maxlength="80" autocomplete="off"></label><label>Departemen<input id="employeeDepartment" maxlength="60" list="employeeDepartmentOptions"></label><datalist id="employeeDepartmentOptions"></datalist><label>Mulai shift<input id="employeeShiftStart" type="time"></label><label>Selesai shift<input id="employeeShiftEnd" type="time"></label></div><div class="employee-directory-actions"><button type="button" class="outline" id="cancelEmployeeDirectory">Batal</button><button type="button" class="primary" id="saveEmployeeDirectory">Simpan perubahan</button></div></main></div></div></div>');
    const modal=$('#employeeDirectoryModal'),getCurrent=()=>people().find(person=>person.name===selected),departments=()=>['Semua departemen',...new Set(people().map(person=>person.department).filter(Boolean))];
    const fill=()=>{const person=getCurrent();$('#employeeName').value=person?.name||'';$('#employeeDepartment').value=person?.department||'';$('#employeeShiftStart').value=person?.shiftStart||'08:00';$('#employeeShiftEnd').value=person?.shiftEnd||'17:00';};
    const paint=()=>{const list=people(),visible=departmentFilter==='Semua departemen'?list:list.filter(person=>person.department===departmentFilter);if(!visible.some(person=>person.name===selected))selected=visible[0]?.name||'';$('#employeeDepartments').innerHTML='<b>Departemen</b>'+departments().map(department=>`<button type="button" data-department="${esc(department)}" class="${department===departmentFilter?'active':''}">${esc(department)}</button>`).join('');$('#employeeDirectoryList').innerHTML=visible.length?visible.map(person=>`<button type="button" class="employee-directory-person ${person.name===selected?'active':''}" data-employee="${esc(person.name)}"><span>${esc(person.name)}</span><small>${esc(person.department)}</small></button>`).join(''):'<p style="padding:12px;margin:0;color:#687990">Belum ada karyawan pada departemen ini.</p>';$('#employeeDepartmentOptions').innerHTML=departments().filter(value=>value!=='Semua departemen').map(value=>`<option value="${esc(value)}">`).join('');fill();};
    modal.onclick=event=>{if(event.target===modal)modal.remove();};modal.querySelector('.close').onclick=()=>modal.remove();$('#cancelEmployeeDirectory').onclick=()=>modal.remove();
    $('#employeeDepartments').onclick=event=>{const button=event.target.closest('[data-department]');if(!button)return;departmentFilter=button.dataset.department;paint();};
    $('#employeeDirectoryList').onclick=event=>{const button=event.target.closest('[data-employee]');if(!button)return;selected=button.dataset.employee;paint();};
    $('#addEmployee').onclick=()=>{const name=prompt('Nama karyawan baru:')?.trim();if(!name)return;const saved=read();if(saved[name]||data.attendance.some(row=>row[0]===name))return toast('Nama karyawan tersebut sudah ada.');saved[name]={department:'Operasional',shiftStart:'08:00',shiftEnd:'17:00'};write(saved);selected=name;departmentFilter='Semua departemen';paint();};
    $('#saveEmployeeDirectory').onclick=()=>{const current=getCurrent(),name=$('#employeeName').value.trim(),department=$('#employeeDepartment').value.trim()||'Operasional',shiftStart=$('#employeeShiftStart').value||'08:00',shiftEnd=$('#employeeShiftEnd').value||'17:00';if(!current)return toast('Pilih atau tambahkan karyawan terlebih dahulu.');if(!name)return toast('Nama karyawan wajib diisi.');if(name!==current.name&&people().some(person=>person.name===name))return toast('Nama karyawan sudah digunakan.');const saved=read(),profile={department,shiftStart,shiftEnd};if(name!==current.name){data.attendance.forEach(row=>{if(row[0]===current.name)row[0]=name;});delete saved[current.name];migrateNamedStorage('ops-overtime-notes',current.name,name);migrateNamedStorage('ops-overtime-exclusions',current.name,name);}saved[name]=profile;write(saved);persist();render();$('#otEmployee')?.dispatchEvent(new Event('change'));modal.remove();toast('Data karyawan tersimpan dan nama telah diperbarui di seluruh absensi.');};
    paint();
  };
  $('#manageEmployees')?.addEventListener('click',openDirectory);
}
queueMicrotask(installEmployeeDirectory);

/* Employee management is also a primary module: select a person to inspect
   attendance and overtime without leaving the employee directory. */
function installEmployeeManagementPage(){
  const main=document.querySelector('main'),nav=document.querySelector('.sidebar nav');if(!main||!nav||$('#employees'))return;
  const employeesSection=document.createElement('section');employeesSection.id='employees';employeesSection.className='page report-page';employeesSection.innerHTML='<div class="section-title"><div><h3>Kelola karyawan</h3><p>Pilih karyawan untuk melihat absensi dan lembur.</p></div><button type="button" class="primary" id="employeeDirectoryPageButton">Kelola data karyawan</button></div><div class="filter"><input id="employeePageSearch" class="search" placeholder="Cari nama atau departemen..."></div><div class="table-wrap"><table><thead><tr><th>Nama karyawan</th><th>Departemen</th><th>Jadwal shift</th><th scope="col">Aksi</th></tr></thead><tbody id="employeePageRows"></tbody></table></div>';
  main.append(employeesSection);nav.querySelector('[data-page="attendance"]')?.insertAdjacentHTML('beforebegin','<button class="nav" data-page="employees"><i>👥</i>Kelola karyawan</button>');
  const style=document.createElement('style');style.id='ops-employee-page-style';style.textContent='@media screen{#employees .employee-open{white-space:nowrap}.employee-detail-modal .modal-card{width:min(1060px,calc(100vw - 28px));max-height:90vh;overflow:auto}.employee-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:14px 0}.employee-detail-grid article{border:1px solid #dbe5f2;border-radius:10px;padding:11px;background:#f8fbff}.employee-detail-grid small{display:block;color:#63738d;margin-bottom:4px}.employee-detail-grid b{font-size:18px}.employee-detail-controls{display:flex;justify-content:space-between;align-items:end;gap:10px;flex-wrap:wrap;margin:12px 0}.employee-detail-controls label{display:grid;gap:5px;font-size:12px;font-weight:700;color:#344866}.employee-detail-controls input{height:38px;border:1px solid #c9d7ee;border-radius:8px;padding:0 10px;font:inherit}.employee-detail-table{font-size:13px}.employee-detail-table th,.employee-detail-table td{padding:8px!important}.employee-detail-empty{text-align:center;color:#6c7b91;padding:16px!important}@media(max-width:650px){.employee-detail-grid{grid-template-columns:1fr}.employee-detail-table{font-size:12px}}}';document.head.append(style);
  const profiles=()=>{let saved={};try{saved=JSON.parse(localStorage.getItem('ops-employee-directory')||'{}')}catch{}const names=[...new Set([...Object.keys(saved),...data.attendance.map(row=>row[0]).filter(Boolean)])];return names.map(name=>({name,department:saved[name]?.department||'Operasional',shiftStart:saved[name]?.shiftStart||'08:00',shiftEnd:saved[name]?.shiftEnd||'17:00'})).sort((a,b)=>a.name.localeCompare(b.name,'id'));};
  const parse=parseAttendanceDate;
  const time=minutes=>`${Math.floor(minutes/60)}j ${String(minutes%60).padStart(2,'0')}m`,money=value=>`Rp${Math.round(value).toLocaleString('id-ID')}`;
  const draw=()=>{const search=$('#employeePageSearch')?.value.trim().toLowerCase()||'',items=profiles().filter(person=>`${person.name} ${person.department}`.toLowerCase().includes(search));opsTableSort.bind('employeePageRows',draw);
  $('#employeePageRows').innerHTML=items.length?opsTableSort.ordered('employeePageRows',items,[p=>p.name,p=>p.department,p=>p.shiftStart+' '+p.shiftEnd]).map(person=>`<tr><td><b>${esc(person.name)}</b></td><td>${esc(person.department)}</td><td>${esc(person.shiftStart)} – ${esc(person.shiftEnd)}</td><td><button type="button" class="outline employee-open" data-employee-open="${esc(person.name)}">Lihat absensi & lembur</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty-table">Karyawan tidak ditemukan.</td></tr>';};
  const openDetail=name=>{
    const profile=profiles().find(item=>item.name===name);if(!profile)return;$('#employeeDetailModal')?.remove();const dates=data.attendance.filter(row=>row[0]===name).map(row=>parse(row[1])).filter(date=>!Number.isNaN(date)).sort((a,b)=>b-a),latest=dates[0]||new Date(),defaultPeriod=`${latest.getFullYear()}-${String(latest.getMonth()+1).padStart(2,'0')}`;
    document.body.insertAdjacentHTML('beforeend',`<div id="employeeDetailModal" class="modal employee-detail-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">PROFIL KARYAWAN</p><h3>${esc(name)}</h3><p class="doc-meta">${esc(profile.department)} · Shift ${esc(profile.shiftStart)} – ${esc(profile.shiftEnd)}</p><div class="employee-detail-controls"><label>Periode<input id="employeeDetailPeriod" type="month" value="${defaultPeriod}"></label><button type="button" class="outline" id="employeeDetailEdit">Edit data karyawan</button></div><div class="employee-detail-grid"><article><small>Hari tercatat</small><b id="employeeDetailDays">0</b></article><article><small>Total jam kerja</small><b id="employeeDetailWork">0j 00m</b></article><article><small>Nilai lembur</small><b id="employeeDetailAmount">Rp0</b></article></div><div class="table-wrap"><table class="employee-detail-table"><thead><tr><th>Tanggal</th><th>Masuk</th><th>Pulang</th><th>Status</th><th>Jam kerja</th><th>Lembur</th><th>Nilai</th></tr></thead><tbody id="employeeDetailRows"></tbody></table></div></div></div>`);
    const modal=$('#employeeDetailModal'),renderDetail=()=>{const [year,month]=$('#employeeDetailPeriod').value.split('-').map(Number);let manual={};try{manual=JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{}const id=date=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,rows=data.attendance.filter(row=>{const date=parse(row[1]);return row[0]===name&&!Number.isNaN(date)&&date.getFullYear()===year&&date.getMonth()===month-1;}).sort((a,b)=>parse(a[1])-parse(b[1])).map(row=>{const date=parse(row[1]),marker=manual[id(date)]||window.opsIndonesianHolidays?.[id(date)],leave=marker?.kind==='leave'||/^izin$/i.test(String(row[2]||'')),national=marker?.kind==='holiday'&&marker.source==='official'&&!/^Cuti bersama/i.test(marker.reason||''),weekend=[0,6].includes(date.getDay()),minutes=attendanceWorkedMinutes(row[2],row[3]),overtime=leave?0:(national||weekend?minutes:Math.max(0,minutes-480)),amount=leave?0:(national&&minutes>0?150000:overtime/60*6000),statusText=leave?`Izin${marker?.reason?` – ${marker.reason}`:''}`:row[4]||'Hadir';return{date,row,minutes,overtime,amount,statusText};});const totalWork=rows.reduce((sum,row)=>sum+row.minutes,0),totalAmount=rows.reduce((sum,row)=>sum+row.amount,0);$('#employeeDetailDays').textContent=String(rows.length);$('#employeeDetailWork').textContent=time(totalWork);$('#employeeDetailAmount').textContent=money(totalAmount);opsTableSort.bind('employeeDetailRows',renderDetail);
    $('#employeeDetailRows').innerHTML=rows.length?opsTableSort.ordered('employeeDetailRows',rows,[
      r=>+r.date,r=>opsTableSort.time(r.row[2]),r=>opsTableSort.time(r.row[3]),r=>r.statusText,r=>r.minutes,r=>r.overtime,r=>r.amount
    ]).map(row=>`<tr><td>${row.date.toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'})}</td><td>${esc(row.row[2]||'—')}</td><td>${esc(row.row[3]||'—')}</td><td>${esc(row.statusText)}</td><td>${time(row.minutes)}</td><td>${time(row.overtime)}</td><td>${money(row.amount)}</td></tr>`).join(''):'<tr><td colspan="7" class="employee-detail-empty">Belum ada absensi pada periode ini.</td></tr>';};
    modal.querySelector('.close').onclick=()=>modal.remove();modal.onclick=event=>{if(event.target===modal)modal.remove();};$('#employeeDetailPeriod').onchange=renderDetail;$('#employeeDetailEdit').onclick=()=>{$('#manageEmployees')?.click();};renderDetail();
  };
  const previousShow=show;show=page=>{if(page!=='employees')return previousShow(page);localStorage.setItem('ops-report-active-page','employees');$$('.page').forEach(item=>item.classList.toggle('active-page',item.id==='employees'));$$('.nav[data-page]').forEach(item=>item.classList.toggle('active',item.dataset.page==='employees'));$('#crumb').textContent='DATA MASTER';$('#pageTitle').textContent='Kelola karyawan';scrollTo(0,0);draw();};
  const employeeNav=nav.querySelector('[data-page="employees"]');if(employeeNav)employeeNav.onclick=()=>show('employees');$('#employeeDirectoryPageButton').onclick=()=>$('#manageEmployees')?.click();$('#employeePageSearch').oninput=draw;document.addEventListener('click',event=>{const button=event.target.closest('[data-employee-open]');if(button)openDetail(button.dataset.employeeOpen);});const priorRender=render;render=()=>{priorRender();requestAnimationFrame(draw);};draw();
}
queueMicrotask(installEmployeeManagementPage);

/* Group employee actions in the primary navigation and keep overtime separate
   from daily attendance so each workspace stays focused. */
function installEmployeeNavigationGroup(){
  const main=document.querySelector('main'),nav=document.querySelector('.sidebar nav'),employeeNav=nav?.querySelector('[data-page="employees"]'),attendanceNav=nav?.querySelector('[data-page="attendance"]'),report=$('#overtimeReport');
  if(!main||!nav||!employeeNav||!attendanceNav||!report||$('#overtime'))return;
  const overtime=document.createElement('section');overtime.id='overtime';overtime.className='page report-page';overtime.innerHTML='<div class="section-title"><div><p class="eyebrow">KELOLA KARYAWAN</p><h3>Lemburan</h3><p>Perhitungan dan rincian lembur dari data absensi.</p></div></div>';
  report.before(document.createComment('Laporan lembur dipindahkan ke halaman tersendiri.'));overtime.append(report);main.append(overtime);
  employeeNav.removeAttribute('data-page');employeeNav.id='employeeMenuToggle';employeeNav.classList.add('employee-menu-parent');employeeNav.innerHTML='<i>◫</i><span>Kelola karyawan</span><b class="employee-menu-caret">⌄</b>';
  const overtimeNav=document.createElement('button');overtimeNav.type='button';overtimeNav.className='nav employee-subnav';overtimeNav.dataset.page='overtime';overtimeNav.innerHTML='<i>◷</i>Lemburan';
  const group=document.createElement('div');group.className='employee-nav-group expanded';group.id='employeeNavGroup';const submenu=document.createElement('div');submenu.className='employee-nav-submenu';attendanceNav.classList.add('employee-subnav');attendanceNav.querySelector('i').textContent='▣';submenu.append(attendanceNav,overtimeNav);group.append(employeeNav,submenu);nav.prepend(group);if(!nav.querySelector('.sidebar-menu-label'))nav.insertAdjacentHTML('afterbegin','<p class="sidebar-menu-label">MENU UTAMA</p>');
  const style=document.createElement('style');style.id='ops-employee-navigation-style';style.textContent='@media screen{.sidebar-menu-label{margin:0 12px 10px;color:#95a4be;font-size:11px;letter-spacing:.9px;font-weight:800}.employee-nav-group{margin:0 0 8px}.employee-menu-parent{width:100%;display:flex;align-items:center;gap:10px;background:#152b4b;color:#dceaff;border:1px solid #2a4b76;border-radius:11px;padding:12px 13px;text-align:left;font-weight:800}.employee-menu-parent i{display:grid;width:28px;height:28px;place-items:center;border-radius:8px;background:#3978ff;color:#fff;font-style:normal;font-size:17px;box-shadow:0 4px 10px #2468f055}.employee-menu-parent span{flex:1}.employee-menu-caret{font-size:17px;color:#9cbcf6;transition:transform .18s ease}.employee-nav-group:not(.expanded) .employee-menu-caret{transform:rotate(-90deg)}.employee-nav-submenu{display:grid;gap:4px;margin:6px 0 0 26px;padding:4px 0 4px 11px;border-left:1px solid #3a5477}.employee-nav-group:not(.expanded) .employee-nav-submenu{display:none}.sidebar .employee-subnav{padding:9px 10px;color:#b7c8e4;font-size:13px}.sidebar .employee-subnav i{width:20px;color:#78a4ff}.sidebar .employee-subnav.active,.sidebar .employee-subnav:hover{background:#214475;color:#fff}.employee-nav-group.current .employee-menu-parent{background:linear-gradient(135deg,#245bc7,#3078ff);color:#fff;border-color:#4a86ff}.employee-nav-group.current .employee-menu-parent i{background:#fff;color:#245bc7}@media(max-width:1000px){.sidebar-menu-label,.employee-menu-parent span,.employee-menu-caret,.employee-nav-submenu{display:none!important}.employee-menu-parent{padding:13px!important;text-align:center!important}.employee-menu-parent i{margin:auto}.employee-nav-group{margin:0}.employee-nav-group.current .employee-menu-parent{background:#1d3155}}}';document.head.append(style);
  const activateGroup=page=>{const active=['employees','attendance','overtime'].includes(page);group.classList.toggle('current',active);if(active)group.classList.add('expanded');};
  const priorShow=show;show=page=>{if(page==='overtime'){localStorage.setItem('ops-report-active-page','overtime');$$('.page').forEach(item=>item.classList.toggle('active-page',item.id==='overtime'));$$('.nav[data-page]').forEach(item=>item.classList.toggle('active',item.dataset.page==='overtime'));$('#crumb').textContent='KELOLA KARYAWAN';$('#pageTitle').textContent='Lemburan';scrollTo(0,0);activateGroup(page);return;}priorShow(page);activateGroup(page);};
  employeeNav.onclick=()=>{if(group.classList.contains('current')){group.classList.toggle('expanded');return;}group.classList.add('expanded');show('employees');};overtimeNav.onclick=()=>show('overtime');
  const earlierPrint=$('#printAll')?.onclick;if($('#printAll'))$('#printAll').onclick=()=>$('.page.active-page')?.id==='overtime'?$('#otPrint')?.click():earlierPrint?.();
  activateGroup($('.page.active-page')?.id||'dashboard');
}
queueMicrotask(installEmployeeNavigationGroup);

/* Satu aturan warna untuk hasil impor dua spreadsheet: izin/cuti selalu
   kuning, libur/tanggal merah selalu merah. Paraf tidak pernah dipakai pada
   baris tersebut, walaupun sumber spreadsheet pernah menyimpan gambar paraf. */
function installTemperatureDayMarkerBridge(){
  if(window.__opsTemperatureMarkerBridge)return;
  window.__opsTemperatureMarkerBridge=true;
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const sync=rows=>{
    const details=read('ops-monthly-day-details'),legacy=read('ops-monthly-leave-days');
    let changed=false;
    rows.forEach(row=>{
      const match=String(row?.[0]||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/),statusText=String(row?.[5]||'').trim();
      if(!match||!/izin|cuti|libur|tanggal merah/i.test(statusText))return;
      const [,day,month,year]=match,room=String(row?.[1]||'').trim();
      if(!room)return;
      const kind=/izin|cuti/i.test(statusText)?'leave':'holiday',key=`${room}-${year}-${Number(month)-1}-${Number(day)}`;
      if(details[key]?.kind!==kind||details[key]?.note!==statusText){details[key]={kind,note:statusText};legacy[key]=kind==='leave'?true:'holiday';changed=true;}
    });
    if(changed){
      localStorage.setItem('ops-monthly-day-details',JSON.stringify(details));
      localStorage.setItem('ops-monthly-leave-days',JSON.stringify(legacy));
      $('#monthlyRoom')?.dispatchEvent(new Event('change',{bubbles:true}));
    }
  };
  const baseRender=render;
  render=(...args)=>{sync(data.server);return baseRender(...args);};
  sync(data.server);
}
queueMicrotask(installTemperatureDayMarkerBridge);

/* Warna tampilan lembur mengikuti kalender absensi, termasuk bila ada jam
   masuk/pulang pada tanggal merah atau izin. */
function installOvertimeDayColorPolicy(){
  const body=$('#otRows');if(!body||body.dataset.dayColorPolicy)return;
  body.dataset.dayColorPolicy='1';
  const apply=()=>body.querySelectorAll('tr').forEach(row=>{
    const text=row.textContent||'',holiday=/Sabtu|Minggu|Libur nasional|Tanggal merah/i.test(row.title||''),leave=/\bizin\b|\bcuti\b/i.test(text);
    row.classList.toggle('ot-leave',leave);
    row.classList.toggle('ot-holiday',!leave&&holiday);
  });
  new MutationObserver(()=>requestAnimationFrame(apply)).observe(body,{childList:true});
  const style=document.createElement('style');style.id='ops-overtime-day-color-policy';style.textContent='@media screen{#otRows tr.ot-holiday td{background:#ff2020!important;color:#111!important;font-weight:700}#otRows tr.ot-leave td{background:#fff200!important;color:#111!important;font-weight:700}}';document.head.append(style);
  apply();
}
queueMicrotask(installOvertimeDayColorPolicy);

/* Bright, high-contrast expandable navigation matching the requested layout. */
function polishExpandableEmployeeMenu(){
  if($('#ops-expandable-menu-polish'))return;
  const style=document.createElement('style');style.id='ops-expandable-menu-polish';style.textContent='@media screen{#app.erp-shell .sidebar{background:#fff!important;color:#455675!important;border-right:1px solid #e5eaf2;box-shadow:1px 0 10px rgba(42,64,96,.06)}#app.erp-shell .logo{color:#1e4389!important;border-bottom:1px solid #e4e9f1!important;padding-bottom:27px!important}#app.erp-shell .logo-icon{background:#2455ae!important;color:#fff!important;box-shadow:0 3px 10px rgba(36,85,174,.18)}#app.erp-shell .sidebar nav{gap:6px;padding-top:16px}#app.erp-shell .sidebar .nav{display:flex;align-items:center;gap:12px;color:#52627d!important;background:transparent!important;border-radius:12px!important;padding:8px 10px!important;font-weight:700!important}#app.erp-shell .sidebar .nav>i{width:43px;height:43px;display:grid;place-items:center;flex:0 0 43px;border-radius:12px;background:#f1f4f9;color:#355d9b;font-size:18px!important}#app.erp-shell .sidebar .nav:hover{color:#2455ae!important;background:#f7f9fd!important}#app.erp-shell .sidebar .nav.active{background:#edf3ff!important;color:#244e9d!important}#app.erp-shell .sidebar .nav.active>i{background:#2758b8!important;color:#fff!important;box-shadow:0 6px 12px rgba(39,88,184,.22)}#app.erp-shell .sidebar-menu-label{margin:0 12px 10px!important;color:#9aa7bb!important;letter-spacing:.9px!important;font-size:11px!important}.employee-nav-group{margin:0 0 4px!important}.employee-menu-parent{background:transparent!important;border:0!important;color:#52627d!important;padding:8px 10px!important;border-radius:12px!important}.employee-menu-parent i{width:43px!important;height:43px!important;border-radius:12px!important;background:#f1f4f9!important;color:#355d9b!important;box-shadow:none!important}.employee-menu-caret{color:#9aa7bb!important}.employee-nav-group.current .employee-menu-parent{background:#edf3ff!important;color:#244e9d!important;border:0!important}.employee-nav-group.current .employee-menu-parent i{background:#2758b8!important;color:#fff!important}.employee-nav-submenu{margin:0 0 5px 31px!important;padding:6px 0 6px 11px!important;border-left:1px solid #d9e3f1!important}.sidebar .employee-subnav{padding:8px 9px!important;color:#70809a!important;font-weight:700!important}.sidebar .employee-subnav i{width:18px!important;height:auto!important;background:transparent!important;color:#9aabc3!important;font-size:13px!important}.sidebar .employee-subnav.active,.sidebar .employee-subnav:hover{background:transparent!important;color:#2758b8!important}.side-bottom{padding-top:15px;border-top:1px solid #e5eaf2}.side-bottom #logout{color:#dc4055!important}.side-bottom #logout i{background:#fff0f2!important;color:#dc4055!important}@media(max-width:1000px){#app.erp-shell .sidebar .nav>i{width:auto;height:auto;background:transparent!important}.employee-menu-parent i{width:auto!important;height:auto!important;background:transparent!important}.sidebar-menu-label{display:none!important}}}';document.head.append(style);
}
queueMicrotask(polishExpandableEmployeeMenu);

/* Employee management must stay visible: make it a standalone item directly
   above Attendance, with Overtime as the following standalone workspace. */
function makeEmployeeMenuStandalone(){
  const group=$('#employeeNavGroup'),employee=$('#employeeMenuToggle'),nav=document.querySelector('.sidebar nav');if(!group||!employee||!nav)return;
  const attendance=group.querySelector('[data-page="attendance"]'),overtime=group.querySelector('[data-page="overtime"]');if(!attendance||!overtime)return;
  nav.insertBefore(attendance,group);nav.insertBefore(overtime,group);group.replaceWith(employee);employee.id='';employee.className='nav';employee.dataset.page='employees';employee.innerHTML='<i>◫</i>Kelola karyawan';attendance.classList.remove('employee-subnav');attendance.querySelector('i').textContent='▣';overtime.className='nav';overtime.innerHTML='<i>◷</i>Lemburan';attendance.before(employee);attendance.after(overtime);
  employee.onclick=()=>show('employees');overtime.onclick=()=>show('overtime');
}
queueMicrotask(makeEmployeeMenuStandalone);

/* Final sidebar information architecture.  Each workspace remains available
   after a refresh and only its own group is collapsed or expanded. */
function installGroupedSidebarNavigation(){
  const nav=document.querySelector('.sidebar nav');if(!nav||$('#employeeFolder')||$('#reportFolder'))return;
  const employeePages=['employees','attendance','overtime'],reportPages=['dashboard','work','server','reimburse','request','monthly'],employeeItems=employeePages.map(page=>nav.querySelector(`[data-page="${page}"]`)),reportItems=reportPages.map(page=>nav.querySelector(`[data-page="${page}"]`));
  if(employeeItems.some(item=>!item)||reportItems.some(item=>!item))return;
  const storage='ops-sidebar-folder-state';let saved={};try{saved=JSON.parse(localStorage.getItem(storage)||'{}')}catch{}
  const folder=(id,label,icon,items)=>{const node=document.createElement('section');node.id=id;node.className='sidebar-folder';const parent=document.createElement('button');parent.type='button';parent.className='sidebar-folder-toggle';parent.innerHTML=`<i>${icon}</i><span>${label}</span><b>⌄</b>`;const submenu=document.createElement('div');submenu.className='sidebar-folder-submenu';items.forEach(item=>submenu.append(item));node.append(parent,submenu);const set=open=>{node.classList.toggle('expanded',open);saved[id]=open;localStorage.setItem(storage,JSON.stringify(saved));};parent.onclick=()=>set(!node.classList.contains('expanded'));return{node,set};};
  const employeeFolder=folder('employeeFolder','Karyawan','◫',employeeItems),reportFolder=folder('reportFolder','Laporan Karyawan','▤',reportItems),label=nav.querySelector('.sidebar-menu-label');nav.append(employeeFolder.node,reportFolder.node);if(label){label.after(reportFolder.node);label.after(employeeFolder.node);}else nav.prepend(reportFolder.node),nav.prepend(employeeFolder.node);
  const paint=(page,openActive=false)=>{const employeeActive=employeePages.includes(page),reportActive=reportPages.includes(page);employeeFolder.node.classList.toggle('current',employeeActive);reportFolder.node.classList.toggle('current',reportActive);if(openActive&&employeeActive)employeeFolder.set(true);if(openActive&&reportActive)reportFolder.set(true);};
  const previousShow=show;show=page=>{previousShow(page);paint(page,true);};
  employeeFolder.set(saved.employeeFolder!==false);reportFolder.set(saved.reportFolder!==false);paint($('.page.active-page')?.id||'dashboard');
  const style=document.createElement('style');style.id='ops-grouped-sidebar-style';style.textContent='@media screen{.sidebar-folder{margin:0 0 7px}.sidebar-folder-toggle{width:100%;display:flex;align-items:center;gap:12px;padding:8px 10px;border:0;border-radius:12px;background:transparent;color:#52627d;font:inherit;font-weight:800;text-align:left}.sidebar-folder-toggle i{display:grid;place-items:center;width:43px;height:43px;border-radius:12px;background:#f1f4f9;color:#355d9b;font-style:normal;font-size:18px}.sidebar-folder-toggle span{flex:1}.sidebar-folder-toggle b{color:#98a7bd;font-size:17px;transition:transform .18s ease}.sidebar-folder:not(.expanded) .sidebar-folder-toggle b{transform:rotate(-90deg)}.sidebar-folder-submenu{display:grid;gap:4px;margin:1px 0 6px 31px;padding:6px 0 6px 11px;border-left:1px solid #d9e3f1}.sidebar-folder:not(.expanded) .sidebar-folder-submenu{display:none}.sidebar-folder-submenu .nav{padding:8px 9px!important;color:#70809a!important;font-size:13px!important}.sidebar-folder-submenu .nav i{width:18px!important;height:auto!important;flex:0 0 18px!important;border-radius:0!important;background:transparent!important;color:#9aabc3!important;font-size:13px!important;box-shadow:none!important}.sidebar-folder-submenu .nav.active,.sidebar-folder-submenu .nav:hover{background:transparent!important;color:#2758b8!important}.sidebar-folder.current .sidebar-folder-toggle{background:#edf3ff;color:#244e9d}.sidebar-folder.current .sidebar-folder-toggle i{background:#2758b8;color:#fff;box-shadow:0 6px 12px rgba(39,88,184,.22)}@media(max-width:1000px){.sidebar-folder-toggle span,.sidebar-folder-toggle b,.sidebar-folder-submenu{display:none!important}.sidebar-folder-toggle{justify-content:center!important}.sidebar-folder-toggle i{width:auto!important;height:auto!important;background:transparent!important;box-shadow:none!important}.sidebar-folder.current .sidebar-folder-toggle{background:#1d3155!important}.sidebar-folder.current .sidebar-folder-toggle i{color:#fff!important;background:transparent!important}}}';document.head.append(style);
}
queueMicrotask(installGroupedSidebarNavigation);

/* Attendance names come from Employee Management; the obsolete shortcut in
   Attendance is removed and work logs accept spreadsheet uploads. */
function installEmployeeLinkedWorkflows(){
  const directoryKey='ops-employee-directory';
  const profiles=()=>{let saved={};try{saved=JSON.parse(localStorage.getItem(directoryKey)||'{}')}catch{}const names=[...new Set([...Object.keys(saved),...data.attendance.map(row=>row[0]).filter(Boolean)])];return names.sort((a,b)=>a.localeCompare(b,'id'));};
  const ensureProfile=name=>{const clean=String(name||'').trim();if(!clean)return;let saved={};try{saved=JSON.parse(localStorage.getItem(directoryKey)||'{}')}catch{}if(!saved[clean]){saved[clean]={department:'Operasional',shiftStart:'08:00',shiftEnd:'17:00'};localStorage.setItem(directoryKey,JSON.stringify(saved));}};
  data.attendance.forEach(row=>ensureProfile(row[0]));
  const baseFields=fields;fields=(module,row=[])=>{if(module!=='attendance')return baseFields(module,row);const names=profiles(),selected=row[0]||names[0]||'';return `<label>Nama Karyawan<select required>${names.length?names.map(name=>`<option value="${esc(name)}" ${name===selected?'selected':''}>${esc(name)}</option>`).join(''):'<option value="">Belum ada karyawan</option>'}</select></label>`+input('Tanggal','date',window.opsDataIntegrity.dateKey(row[1]))+`<label>Jam Masuk<input type="time" step="1" value="${esc(row[2]||'')}" required></label><label>Jam Pulang<input type="time" step="1" value="${esc(row[3]||'')}" required></label>`;};
  const employeeShortcut=$('#manageEmployees');if(employeeShortcut){employeeShortcut.style.display='none';employeeShortcut.setAttribute('aria-hidden','true');}
  const work=$('#work'),actions=work?.querySelector('.section-title>div:last-child');if(actions&&!$('#workImportInput'))actions.insertAdjacentHTML('afterbegin','<label class="outline import" id="workImportLabel">⇧ Impor Laporan<input id="workImportInput" type="file" accept=".csv,.xls,.xlsx" multiple hidden></label>');
  const normalize=value=>String(value??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
  const readableDate=value=>{if(value instanceof Date&&!Number.isNaN(value))return human(`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`);if(typeof value==='number'&&window.XLSX?.SSF){const date=XLSX.SSF.parse_date_code(value);if(date)return human(`${date.y}-${String(date.m).padStart(2,'0')}-${String(date.d).padStart(2,'0')}`);}const text=String(value||'').trim();if(/^\d{1,2}\/\d{1,2}\/20\d{2}$/.test(text))return text;const parsed=new Date(text);return Number.isNaN(parsed)?text:human(`${parsed.getFullYear()}-${String(parsed.getMonth()+1).padStart(2,'0')}-${String(parsed.getDate()).padStart(2,'0')}`);};
  const importFile=async file=>{const XLSX=await window.opsEnsureXlsx();const workbook=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true}),records=[];workbook.SheetNames.forEach(sheetName=>{const sheet=workbook.Sheets[sheetName],rows=XLSX.utils.sheet_to_json(sheet,{header:1,defval:''}),headerIndex=rows.findIndex(row=>row.some(cell=>['tanggal','kategori','judul','detailpermasalahan','solusi'].includes(normalize(cell))));if(headerIndex<0)return;const header=rows[headerIndex].map(normalize),at=(row,...keys)=>{const index=header.findIndex(value=>keys.includes(value));return index<0?'':row[index];};rows.slice(headerIndex+1).forEach(row=>{const date=readableDate(at(row,'tanggal','date')),title=String(at(row,'judul','kegiatan','uraianpekerjaan')).trim();if(!date||!title)return;records.push([date,String(at(row,'kategori','category')||'Lain-lain').trim()||'Lain-lain',title,String(at(row,'detailpermasalahan','detail','permasalahan')).trim()||'—',String(at(row,'solusi','hasil','hasilketerangan')).trim()||'—']);});});return records;};
  $('#workImportInput')?.addEventListener('change',async event=>{const files=[...event.target.files];if(!files.length)return;try{const imported=(await Promise.all(files.map(importFile))).flat(),known=new Set(data.work.map(row=>row.join('|'))),fresh=imported.filter(row=>!known.has(row.join('|')));if(!fresh.length)return toast('Tidak ada baris baru yang dapat diimpor. Pastikan kolom Tanggal, Kategori, Judul, Detail Permasalahan, dan Solusi tersedia.');data.work.unshift(...fresh);persist();render();toast(`${fresh.length} laporan pekerjaan berhasil diimpor.`);}catch(error){toast(error.message||'File laporan pekerjaan tidak dapat dibaca.');}finally{event.target.value='';}});
  const replacements=[['Kelola karyawan','Kelola Karyawan'],['Kelola data karyawan','Kelola Data Karyawan'],['Laporan pekerjaan','Laporan Pekerjaan'],['Suhu server','Suhu Server'],['Pengajuan barang','Pengajuan Barang'],['Laporan bulanan','Laporan Bulanan'],['Absensi harian','Absensi Harian'],['Catat absensi','Catat Absensi'],['Impor absensi','Impor Absensi'],['Impor laporan','Impor Laporan'],['Laporan lembur','Laporan Lembur']];
  const titleCase=node=>{const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let text;while(text=walker.nextNode()){let value=text.nodeValue;replacements.forEach(([from,to])=>{value=value.replace(new RegExp(from,'gi'),to);});if(value!==text.nodeValue)text.nodeValue=value;}};
  titleCase(document.body);new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===Node.ELEMENT_NODE)titleCase(node);else if(node.nodeType===Node.TEXT_NODE){let value=node.nodeValue;replacements.forEach(([from,to])=>{value=value.replace(new RegExp(from,'gi'),to);});if(value!==node.nodeValue)node.nodeValue=value;}}))).observe(document.body,{childList:true,subtree:true});
}
queueMicrotask(installEmployeeLinkedWorkflows);

/* Stable employee-editor trigger, clean overtime heading, and consistent file
   upload support (PNG, JPG, PDF, XLSX) across operational modules. */
function installReliableUploadsAndPolish(){
  const managerShortcut=$('#manageEmployees');if(managerShortcut){managerShortcut.style.display='none';managerShortcut.setAttribute('aria-hidden','true');}
  const overtimeTitle=$('#overtime > .section-title');if(overtimeTitle)overtimeTitle.innerHTML='<div class="overtime-page-heading"><h3>Lemburan</h3><p>Perhitungan dan rincian lembur berdasarkan data absensi.</p></div>';
  const style=document.createElement('style');style.id='ops-reliable-upload-style';style.textContent='@media screen{#overtime>.section-title{display:block!important;margin:4px 0 18px!important}.overtime-page-heading h3{margin:0!important;font-size:22px!important;color:#122a50}.overtime-page-heading p{margin:6px 0 0!important;color:#60718d;font-size:13px}.universal-upload{display:inline-flex!important;align-items:center;gap:6px;white-space:nowrap}.upload-file-status{display:block;margin:7px 0 0;color:#61728d;font-size:11px;font-weight:600}.section-title>div:last-child{align-items:center;flex-wrap:wrap}.section-title .universal-upload{min-height:40px!important}}';document.head.append(style);
  const supported='.png,.jpg,.jpeg,.pdf,.xlsx',storage='ops-uploaded-file-metadata';
  const readMeta=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}};
  const writeMeta=value=>localStorage.setItem(storage,JSON.stringify(value));
  const note=(module,files)=>{const all=readMeta(),items=files.map(file=>({name:file.name,type:file.type||file.name.split('.').pop(),size:file.size,uploadedAt:new Date().toISOString()}));all[module]=[...(all[module]||[]),...items].slice(-25);writeMeta(all);const status=$(`#${module} .upload-file-status`);if(status)status.textContent=`Lampiran terakhir: ${items.map(item=>item.name).join(', ')}`;};
  const normal=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const serverDate=value=>{if(typeof value==='number'&&window.XLSX?.SSF){const parsed=XLSX.SSF.parse_date_code(value);if(parsed)return `${String(parsed.d).padStart(2,'0')}/${String(parsed.m).padStart(2,'0')}/${parsed.y}`;}const raw=String(value||'').trim(),numeric=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/);if(numeric)return `${numeric[1].padStart(2,'0')}/${numeric[2].padStart(2,'0')}/${numeric[3]}`;const date=new Date(raw);return Number.isNaN(date)?'':`${String(date.getDate()).padStart(2,'0')}/${String(date.getMonth()+1).padStart(2,'0')}/${date.getFullYear()}`;};
  const importServerExcel=async file=>{const XLSX=await window.opsEnsureXlsx();const book=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true}),output=[];book.SheetNames.forEach(sheetName=>{const rows=XLSX.utils.sheet_to_json(book.Sheets[sheetName],{header:1,defval:''}),headerIndex=rows.findIndex(row=>row.some(cell=>['tanggal','suhu','kelembaban','jam'].some(key=>normal(cell)===key||normal(cell).startsWith(key))));if(headerIndex<0)return;const header=rows[headerIndex].map(normal),at=(row,...keys)=>{const index=header.findIndex(item=>keys.some(key=>item===key||item.startsWith(key)));return index<0?'':row[index];};rows.slice(headerIndex+1).forEach(row=>{const date=serverDate(at(row,'tanggal','date')),temperature=String(at(row,'suhu','temperature')).trim(),humidity=String(at(row,'kelembaban','humidity')).trim();if(!date||!temperature)return;const room=String(at(row,'ruangan','room','lokasi')).trim()||'Lantai 5',time=String(at(row,'jam','time')).trim()||'—',description=String(at(row,'keterangan','status')).trim()||'Normal',signature=String(at(row,'paraf','signature')).trim();output.push([date,room,time,temperature.includes('°')?temperature:`${temperature}°C`,humidity.includes('%')?humidity:`${humidity}%`,description,signature]);});});if(!output.length)throw new Error(`${file.name}: tidak ada baris Suhu Server yang valid.`);return output;};
  const addUpload=module=>{const section=$('#'+module),title=section?.querySelector('.section-title');if(!section||!title||title.querySelector('[data-universal-upload]'))return;let actions=title.querySelector(':scope > div:last-child');if(!actions||!actions.querySelector('button,label')){actions=document.createElement('div');title.append(actions);}const inputId=`universalUpload${module[0].toUpperCase()+module.slice(1)}`;actions.insertAdjacentHTML('beforeend',`<label class="outline universal-upload" data-universal-upload="${module}">⇧ Unggah File<input id="${inputId}" type="file" accept="${supported}" multiple hidden></label>`);const status=document.createElement('small');status.className='upload-file-status';const old=readMeta()[module];if(old?.length)status.textContent=`Lampiran terakhir: ${old[old.length-1].name}`;title.after(status);$(`#${inputId}`).addEventListener('change',async event=>{const files=[...event.target.files];if(!files.length)return;try{if(files.some(file=>file.size>5*1024*1024))throw new Error('Batas lampiran 5 MB per file.');if(module==='server'){const excel=files.filter(file=>/\.xlsx$/i.test(file.name));if(excel.length){await window.opsDatabaseReady;const staged=[];for(const file of excel)staged.push(...await importServerExcel(file));const known=new Set(data.server.map(row=>row.slice(0,6).join('|'))),fresh=staged.filter(row=>{const key=row.slice(0,6).join('|');if(known.has(key))return false;known.add(key);return true;});data.server.unshift(...fresh);persist();render();await window.opsSaveState();toast(`${fresh.length} data Suhu Server baru tersimpan.`);}}await window.opsArchiveFiles(module,files);note(module,files);if(module!=='server'||!files.some(file=>/\.xlsx$/i.test(file.name)))toast(`${files.length} lampiran tersimpan di server untuk ${module==='work'?'Laporan Pekerjaan':module==='attendance'?'Absensi':'modul ini'}.`);}catch(error){toast(error.message||'File tidak dapat diproses.');}finally{event.target.value='';}});};
  ['employees','attendance','overtime','work','server','reimburse','request','monthly'].forEach(addUpload);
  const attendanceTitle=$('#attendance .section-title'),attendanceActions=attendanceTitle?.querySelector(':scope > div:last-child');
  if(attendanceActions&&!$('#attendancePrint')){
    attendanceActions.insertAdjacentHTML('beforeend','<button type="button" class="outline attendance-print" id="attendancePrint">⎙ Cetak Absensi</button>');
    $('#attendancePrint').addEventListener('click',()=>$('#printAll')?.click());
  }
}
queueMicrotask(installReliableUploadsAndPolish);

/* Readable single-page attendance print.  The layout starts large, uses the
   complete printable width, and lets the browser wrap long employee names or
   notes before reducing the type only when a page would otherwise overflow. */
function installReadableAttendancePrint(){
  const parseDate=value=>{const raw=String(value||'').trim(),numeric=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/),words=raw.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(20\d{2})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);if(words)return new Date(+words[3],months[words[2].toLowerCase().slice(0,3)],+words[1]);return new Date(raw);};
  const printAttendance=()=>{
    const section=$('#attendance'),month=Number(section?.querySelector('[data-period-month="attendance"]')?.value??new Date().getMonth()),year=Number(section?.querySelector('[data-period-year="attendance"]')?.value??new Date().getFullYear()),period=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(year,month,1)),weekdays=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
    const rows=data.attendance.filter(row=>{const date=parseDate(row[1]);return !Number.isNaN(date.getTime())&&date.getMonth()===month&&date.getFullYear()===year;}).map(row=>{const date=parseDate(row[1]),day=weekdays[date.getDay()],weekend=[0,6].includes(date.getDay()),leave=/^(izin|cuti)$/i.test(String(row[2]||''))||/^(izin|cuti)$/i.test(String(row[4]||'')),klass=leave?'leave':weekend?'holiday':'';return `<tr class="${klass}"><td>${esc(row[0])}</td><td>${esc(row[1])}<small>${day}</small></td><td>${esc(row[2]||'—')}</td><td>${esc(row[3]||'—')}</td></tr>`;}).join('')||'<tr><td colspan="4" class="empty">Tidak ada data pada periode ini.</td></tr>';
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Absensi ${esc(period)}</title><style>@page{size:A4 portrait;margin:7mm 10mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#000;font-family:Arial,sans-serif}body{font-size:9pt}h1{text-align:center;font-size:15pt;margin:0 0 2mm}p{margin:1mm 0;font-size:9pt}hr{border:0;border-top:1.5px solid #000;margin:3mm 0}table{border-collapse:collapse;width:100%;table-layout:fixed;margin:0}th,td{border:1px solid #000;padding:1.05mm 1.25mm;line-height:1.12;vertical-align:middle;overflow-wrap:anywhere;word-break:break-word}th{text-align:center;font-size:9.4pt;font-weight:700;background:#f1f1f1}th:nth-child(1){width:25%}th:nth-child(2){width:37%}th:nth-child(3),th:nth-child(4){width:19%;text-align:center}td:nth-child(3),td:nth-child(4){text-align:center;white-space:nowrap}td small{display:block;font-size:7pt;margin-top:.45mm;font-weight:600}.holiday td{background:#ff2020!important;font-weight:700}.leave td{background:#fff200!important;font-weight:700}.empty{text-align:center}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>Absensi</h1><p><b>Periode ${period}</b></p><hr><table><thead><tr><th>Nama</th><th>Tanggal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>${rows}</tbody></table><script>addEventListener('load',()=>{const table=document.querySelector('table'),content=document.body,limit=1020;if(!table)return;const height=content.getBoundingClientRect().height;if(height>limit){const ratio=Math.max(.72,limit/height),style=document.createElement('style');style.textContent='body{font-size:'+(9*ratio).toFixed(2)+'pt}th{font-size:'+(9.4*ratio).toFixed(2)+'pt}th,td{padding:'+(1.05*ratio).toFixed(2)+'mm '+(1.25*ratio).toFixed(2)+'mm}td small{font-size:'+(7*ratio).toFixed(2)+'pt}';document.head.append(style);}})<\/script></body></html>`);
    const attendanceStyle=win.document.createElement('style');attendanceStyle.textContent='@page{size:A4 portrait;margin:7mm 10mm!important}body{font-size:9.8pt!important}h1{font-size:15.5pt!important;margin-bottom:1.5mm!important}p{font-size:9.4pt!important;margin:.8mm 0!important}hr{margin:2.5mm 0!important}table{width:100%!important}th,td{padding:.98mm 1.1mm!important;line-height:1.1!important}th{font-size:10pt!important}th:nth-child(1){width:28%!important}th:nth-child(2){width:31%!important}th:nth-child(3),th:nth-child(4){width:20.5%!important}td small{font-size:7.3pt!important;margin-top:.3mm!important}';win.document.head.appendChild(attendanceStyle);
    win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),280);
  };
  const top=$('#printAll');if(top)top.onclick=()=>{const active=$('.report-page.active-page')?.id;if(active==='attendance')return printAttendance();if(active==='server')return $('#serverActionPanel [data-server-command="print"]')?.click();return printDoc(active);};
}
queueMicrotask(installReadableAttendancePrint);

/* Final attendance-print composition: a compact one-line date prevents the
   date column from creating unnecessary row height. */
function installFinalAttendancePrintLayout(){
  const toDate=value=>{const raw=String(value||'').trim(),m=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/),w=raw.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(20\d{2})$/i),map={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};if(m)return new Date(+m[3],+m[2]-1,+m[1]);if(w)return new Date(+w[3],map[w[2].toLowerCase().slice(0,3)],+w[1]);return new Date(raw);};
  const print=()=>{
    const section=$('#attendance'),month=Number(section?.querySelector('[data-period-month="attendance"]')?.value??new Date().getMonth()),year=Number(section?.querySelector('[data-period-year="attendance"]')?.value??new Date().getFullYear()),period=new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric'}).format(new Date(year,month,1)),days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
    const search=section?.querySelector('[data-list-search="attendance"]')?.value.trim().toLowerCase()||'',monthly=data.attendance.filter(row=>{const date=toDate(row[1]);return !Number.isNaN(date.getTime())&&date.getMonth()===month&&date.getFullYear()===year;}),employee=monthly.find(row=>row[0]?.toLowerCase().includes(search))?.[0]||monthly.find(row=>row[0])?.[0]||'',byDay=new Map(monthly.filter(row=>row[0]===employee).map(row=>{const date=toDate(row[1]);return [date.getDate(),row];}));let markers={};try{markers=JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{}const lastDay=new Date(year,month+1,0).getDate(),rows=Array.from({length:lastDay},(_,index)=>{const date=new Date(year,month,index+1),record=byDay.get(index+1),key=`${year}-${String(month+1).padStart(2,'0')}-${String(index+1).padStart(2,'0')}`,marker=markers[key]||window.opsIndonesianHolidays?.[key],isLeave=marker?.kind==='leave'||/^(izin|cuti)\b/i.test(String(record?.[2]||''))||/^(izin|cuti)\b/i.test(String(record?.[3]||''))||/^(izin|cuti)\b/i.test(String(record?.[4]||'')),isHoliday=marker?.kind==='holiday'||[0,6].includes(date.getDay()),klass=isLeave?'leave':isHoliday?'holiday':'',label=`${days[date.getDay()]}, ${String(date.getDate()).padStart(2,'0')} ${date.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}`,inText=isLeave?(marker?.inText||marker?.reason||record?.[2]||'IZIN'):(record?.[2]||'—'),outText=isLeave?(marker?.outText||marker?.reason||record?.[3]||'IZIN'):(record?.[3]||'—');return `<tr class="${klass}"><td>${esc(record?.[0]||employee)}</td><td class="date-cell">${esc(label)}</td><td>${esc(inText)}</td><td>${esc(outText)}</td></tr>`;}).join('');
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Absensi ${esc(period)}</title><style>@page{size:A4 portrait;margin:7mm 10mm}*{box-sizing:border-box}html,body{margin:0;padding:0;color:#000;font-family:Arial,sans-serif}body{font-size:9.7pt}h1{text-align:center;font-size:15.5pt;margin:0 0 1.5mm}p{text-align:center;font-size:9.4pt;margin:.8mm 0}hr{border:0;border-top:1.5px solid #000;margin:2.5mm 0}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #000;padding:.92mm 1.05mm;line-height:1.08;vertical-align:middle;overflow-wrap:anywhere}th{text-align:center;font-size:10pt;font-weight:700;background:#f1f1f1}th:nth-child(1){width:25%}th:nth-child(2){width:38%}th:nth-child(3),th:nth-child(4){width:18.5%;text-align:center}td:nth-child(3),td:nth-child(4),.date-cell{white-space:nowrap;text-align:center}.holiday td{background:#ff2020!important;font-weight:700}.leave td{background:#fff200!important;font-weight:700}.empty{text-align:center}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>Absensi</h1><p><b>Periode ${period}</b></p><hr><table><thead><tr><th>Nama</th><th>Tanggal</th><th>Masuk</th><th>Pulang</th></tr></thead><tbody>${rows}</tbody></table><script>addEventListener('load',()=>{const limit=1020,height=document.body.getBoundingClientRect().height;if(height>limit)document.body.style.zoom=String(Math.max(.74,limit/height));})<\/script></body></html>`);
    win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),280);
  };
  const top=$('#printAll');if(top)top.onclick=()=>{const active=$('.report-page.active-page')?.id;if(active==='attendance')return print();if(active==='server')return $('#serverActionPanel [data-server-command="print"]')?.click();return printDoc(active);};
}
queueMicrotask(installFinalAttendancePrintLayout);

/* Editable reimbursement letter, modelled after the operational letter format. */
function installEditableReimbursementLetter(){
  const section=$('#reimburse'),rows=$('#reimburseRows');if(!section||!rows)return;
  const storage='ops-reimbursement-letter-v2',read=()=>{try{return JSON.parse(localStorage.getItem(storage)||'{}')}catch{return{}}},write=value=>localStorage.setItem(storage,JSON.stringify(value)),today=()=>new Date().toISOString().slice(0,10),money=value=>`Rp${(Number(String(value||'').replace(/[^\d]/g,''))||0).toLocaleString('id-ID')}`;
  const readable=value=>{const date=new Date(`${value}T00:00:00`);return Number.isNaN(date)?value:date.toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});};
  const defaults=entry=>({number:entry?.[0]||'',placeDate:`Jakarta, ${new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})}`,recipient:'Bapak Yuna Sukmana',applicant:entry?.[2]||'Rifqi Muhammad Athallah',position:'Team Management Services',closing:'Hormat Kami,',team:'Team Management Services',intro:'Sehubungan dengan kebutuhan kantor, dibawah ini rincian harganya :',items:[{name:entry?.[3]||'',quantity:'1pcs',amount:String(entry?.[4]||'').replace(/[^\d]/g,'')} ]});
  const style=document.createElement('style');style.id='ops-reimbursement-letter-style';style.textContent='.rb-letter-modal .modal-card{width:min(940px,100%)}.rb-letter-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.rb-letter-grid label{display:grid;gap:6px;color:#31425f;font-size:13px;font-weight:700}.rb-letter-grid input,.rb-letter-grid textarea{width:100%;padding:10px;border:1px solid #cbd7e9;border-radius:8px;font:14px inherit}.rb-letter-grid .full{grid-column:1/-1}.rb-letter-items{margin-top:16px;border:1px solid #d7e1ec;border-radius:10px;padding:12px}.rb-letter-items table{width:100%;border-collapse:collapse}.rb-letter-items th,.rb-letter-items td{padding:8px;border-bottom:1px solid #e1e8f2}.rb-letter-items input{width:100%;border:1px solid #cbd7e9;border-radius:7px;padding:8px}.rb-letter-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}@media(max-width:620px){.rb-letter-grid{grid-template-columns:1fr}.rb-letter-grid .full{grid-column:auto}.rb-letter-actions button{flex:1}}';document.head.append(style);
  const decorate=()=>rows.querySelectorAll('tr').forEach(row=>{const button=row.querySelector('[data-reimbursement-document]');if(button)button.textContent='Surat';});
  const openEditor=(index,isNew=false)=>{
    const entry=isNew?null:data.reimburse[index],code=entry?.[0]||`RB-${new Date().getFullYear()}-${String(data.reimburse.length+1).padStart(3,'0')}`,saved=read()[code]||{},doc={...defaults(entry),...saved};if(!Array.isArray(doc.items)||!doc.items.length)doc.items=defaults(entry).items;
    $('#reimbursementLetterModal')?.remove();const item=(value,n)=>`<tr><td>${n+1}</td><td><input data-rbl-name value="${esc(value.name||'')}" placeholder="Nama barang / jasa"></td><td><input data-rbl-quantity value="${esc(value.quantity||'')}" placeholder="Contoh: 4pcs"></td><td><input data-rbl-amount inputmode="numeric" value="${esc(value.amount||'')}" placeholder="0"></td><td><button type="button" class="delete-row" data-rbl-remove>Hapus</button></td></tr>`;
    document.body.insertAdjacentHTML('beforeend',`<div id="reimbursementLetterModal" class="modal rb-letter-modal"><div class="modal-card"><button type="button" class="close" aria-label="Tutup">×</button><p class="eyebrow">SURAT PERMOHONAN REIMBURSEMENT</p><h3>${isNew?'Buat Surat Reimbursement':esc(code)}</h3><p class="doc-meta">Seluruh isi surat dapat diubah dan akan disimpan khusus untuk pengajuan ini.</p><div class="rb-letter-grid"><label>Nomor surat<input id="rblNumber" value="${esc(doc.number)}" placeholder="Contoh: 001/RB/TMS/XI/2026"></label><label>Tempat, tanggal surat<input id="rblPlaceDate" value="${esc(doc.placeDate)}" placeholder="Jakarta, 31 Agustus 2026"></label><label>Kepada Yth.<input id="rblRecipient" value="${esc(doc.recipient)}"></label><label>Nama pemohon<input id="rblApplicant" value="${esc(doc.applicant)}"></label><label>Jabatan<input id="rblPosition" value="${esc(doc.position)}"></label><label>Nama penandatangan<input id="rblSigner" value="${esc(doc.applicant)}"></label><label>Penutup<input id="rblClosing" value="${esc(doc.closing)}"></label><label>Nama tim / jabatan penutup<input id="rblTeam" value="${esc(doc.team)}"></label><label class="full">Kalimat pengantar<textarea id="rblIntro" rows="2">${esc(doc.intro)}</textarea></label></div><section class="rb-letter-items"><div class="reimbursement-items-header"><div><b>Rincian harga</b><small>Nama, jumlah, dan harga dapat diubah kapan saja.</small></div><button type="button" class="outline" id="rblAdd">+ Tambah item</button></div><div class="table-wrap"><table><thead><tr><th>No</th><th>Nama</th><th>Jumlah</th><th>Harga</th><th></th></tr></thead><tbody id="rblRows">${doc.items.map(item).join('')}</tbody></table></div></section><div class="rb-letter-actions"><button type="button" class="outline" id="rblSave">Simpan</button><button type="button" class="primary" id="rblPrint">Cetak Surat</button></div></div></div>`);
    const modal=$('#reimbursementLetterModal'),close=()=>modal.remove(),collect=()=>({number:$('#rblNumber').value.trim(),placeDate:$('#rblPlaceDate').value.trim(),recipient:$('#rblRecipient').value.trim(),applicant:$('#rblApplicant').value.trim(),position:$('#rblPosition').value.trim(),signer:$('#rblSigner').value.trim(),closing:$('#rblClosing').value.trim(),team:$('#rblTeam').value.trim(),intro:$('#rblIntro').value.trim(),items:[...$('#rblRows').querySelectorAll('tr')].map(row=>({name:row.querySelector('[data-rbl-name]').value.trim(),quantity:row.querySelector('[data-rbl-quantity]').value.trim(),amount:row.querySelector('[data-rbl-amount]').value.trim()})).filter(row=>row.name)});
    modal.querySelector('.close').onclick=close;modal.onclick=event=>{if(event.target===modal)close()};$('#rblAdd').onclick=()=>$('#rblRows').insertAdjacentHTML('beforeend',item({name:'',quantity:'',amount:''},$('#rblRows').children.length));$('#rblRows').onclick=event=>{const remove=event.target.closest('[data-rbl-remove]');if(remove){remove.closest('tr').remove();[...$('#rblRows').children].forEach((row,n)=>row.cells[0].textContent=n+1)}};
    const save=()=>{const value=collect();if(!value.items.length){toast('Tambahkan minimal satu rincian harga.');return null;}const total=value.items.reduce((sum,row)=>sum+(Number(String(row.amount).replace(/[^\d]/g,''))||0),0),summary=value.items.length===1?value.items[0].name:`${value.items.length} item reimbursement`,record=[value.number||code,readable(today()),value.applicant||entry?.[2]||'Rifqi Muhammad Athallah',summary,money(total),entry?.[5]||'Menunggu'];const all=read();all[code]=value;write(all);if(isNew)data.reimburse.unshift(record);else data.reimburse[index]=record;persist();render();setTimeout(decorate,0);toast('Surat reimbursement tersimpan.');return{value,total,record};};
    $('#rblSave').onclick=save;$('#rblPrint').onclick=()=>{const result=save();if(!result)return;const {value,total,record}=result,itemRows=value.items.map((row,n)=>`<tr><td class="center">${n+1}</td><td>${esc(row.name)}</td><td class="center">${esc(row.quantity)}</td><td>${money(row.amount)}</td></tr>`).join('');const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Surat Permohonan Reimbursement</title><style>@page{size:A4 portrait;margin:18mm}*{box-sizing:border-box}body{font:10.5pt Arial,sans-serif;color:#000;line-height:1.3}h1{text-align:center;font-size:16pt;text-decoration:underline;margin:0 0 8mm}.date{text-align:right;margin:0 0 7mm}.number{margin:0 0 5mm}.recipient p,.identity p{margin:0}.intro{margin:7mm 0 4mm}table{border-collapse:collapse;width:72%;margin:0 auto 6mm}th,td{border:1px solid #000;padding:1.2mm 2mm}th{text-align:center;background:#ddd}.center{text-align:center}.total td{font-weight:700}.closing{margin-top:7mm}.signature{width:62mm;margin:7mm 0 0 auto;text-align:center}.signature .space{height:25mm}.team{font-weight:700;font-style:italic}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>Surat Permohonan Reimbursement</h1><p class="date">${esc(value.placeDate)}</p><p class="number"><b>Nomor</b> : ${esc(value.number||record[0])}</p><div class="recipient"><p>Kepada Yth.</p><p><b>${esc(value.recipient)}</b></p></div><div class="identity"><p style="margin-top:7mm">Melalui surat ini saya :</p><p>Nama &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${esc(value.applicant)}</p><p>Jabatan &nbsp;&nbsp;&nbsp;&nbsp;: ${esc(value.position)}</p></div><p class="intro">${esc(value.intro)}</p><table><thead><tr><th style="width:10%">NO</th><th>NAMA</th><th style="width:18%">JUMLAH</th><th style="width:25%">HARGA</th></tr></thead><tbody>${itemRows}<tr class="total"><td colspan="3" style="text-align:right">TOTAL HARGA</td><td>${money(total)}</td></tr></tbody></table><p class="closing">Demikian hal ini kami laporkan, mohon persetujuan Bapak. Terima kasih atas waktu dan perhatian Bapak.</p><div class="signature"><p>${esc(value.closing)}</p><p class="team">${esc(value.team)}</p><div class="space"></div><b>${esc(value.signer||value.applicant)}</b></div></body></html>`);win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),280);close();};
  };
  window.__opsOpenReimbursementLetter=openEditor;
  const replaceLegacyModal=()=>{const legacy=$('#reimbursementDocumentModal');if(!legacy||$('#reimbursementLetterModal'))return;const code=legacy.querySelector('h3')?.textContent.trim()||'',index=data.reimburse.findIndex(row=>row[0]===code);legacy.remove();openEditor(index>=0?index:0,false);};
  new MutationObserver(()=>requestAnimationFrame(replaceLegacyModal)).observe(document.body,{childList:true,subtree:true});
  const openFrom=button=>{const edit=button.matches('[data-edit^="reimburse:"]')?button:button.closest('[data-edit^="reimburse:"]'),index=edit?Number(edit.dataset.edit.split(':')[1]):Number(button.dataset.reimbursementDocument);openEditor(Number.isFinite(index)?index:0,false);};
  window.addEventListener('click',event=>{const target=event.target.closest('#reimburse .add,#reimburse [data-reimbursement-document],#reimburse [data-edit^="reimburse:"]');if(!target)return;event.preventDefault();event.stopImmediatePropagation();if(target.matches('.add'))openEditor(0,true);else openFrom(target);},true);
  new MutationObserver(()=>requestAnimationFrame(decorate)).observe(rows,{childList:true});decorate();
}
queueMicrotask(installEditableReimbursementLetter);

/* Google Sheets sync for monthly temperature records. The spreadsheet owner
   deploys google-apps-script/suhu-server-sync.gs once, then enters its /exec URL. */
function installGoogleSheetsTemperatureSync(){
  const host=$('#server');
  if(!host||$('#googleSheetsTemperatureSync')){if(!host)setTimeout(installGoogleSheetsTemperatureSync,0);return;}
  const key='ops-google-sheets-temperature-sync',sheetId='R.610 Kaca + Lantai 5',currentEndpoint='https://script.google.com/macros/s/AKfycbyTjnlGNbY6Xf5ZU_PjRZtU6Wnqh3SgwWr80lzFbkbrCC7wDoN_T5wP78xNIZdBsAQ6/exec';
  const read=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return{}}};
  const stored=read();
  // Deployment awal hanya membaca sheet percobaan tiga baris. Ganti otomatis
  // hanya URL lama yang diketahui agar koneksi riwayat tab bulanan dipakai.
  if(!stored.endpoint||stored.endpoint.includes('AKfycbwdrWE97QcRVfuTtbMoXnV137Ffnfr-DG-IBgd_NvXpoMSpvBmDxBBY9SuBTCZ69X5g'))stored.endpoint=currentEndpoint;
  // Versi awal memulai tarik 30 detik sekali, padahal spreadsheet besar dapat
  // membutuhkan lebih lama. Matikan sekali saat migrasi; pengguna tetap dapat
  // mengaktifkannya kembali secara sadar setelah impor manual berhasil.
  if(!stored.syncThrottleV2){stored.auto=false;stored.syncThrottleV2=true;localStorage.setItem(key,JSON.stringify(stored));}
  const saved={auto:false,...stored};
  const anchor=host.querySelector('#serverActionPanel')||host.querySelector('.server-action-panel')||host.querySelector('.section-title')||host.firstElementChild;
  anchor.insertAdjacentHTML('afterend',`<details id="googleSheetsTemperatureSync" class="panel" style="margin:12px 0"><summary><b>Sinkronisasi Google Sheets — Suhu Server</b></summary><p style="margin:8px 0;color:#51627d">Membaca seluruh tab bulanan yang sudah ada di spreadsheet, termasuk data suhu, kelembaban, dan izin/cuti. Impor pertama dapat memerlukan hingga 90 detik karena seluruh riwayat dibaca.</p><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end"><label style="display:grid;gap:4px;min-width:360px">URL Web App Apps Script<input id="googleSheetsEndpoint" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(saved.endpoint||'')}"></label><label style="display:grid;gap:4px;min-width:220px">Token rahasia<input id="googleSheetsToken" type="password" autocomplete="off" value="${esc(saved.token||'')}"></label><label style="display:flex;gap:6px;align-items:center;padding:9px 0"><input id="googleSheetsAuto" type="checkbox" ${saved.auto?'checked':''}> Otomatis / 2 menit</label><button type="button" class="outline" id="googleSheetsSave">Simpan koneksi</button><button type="button" class="primary" id="googleSheetsSyncNow">Tarik semua data sekarang</button></div><small id="googleSheetsSyncStatus" style="display:block;margin-top:8px;color:#51627d">Target: seluruh tab bulanan pada spreadsheet ${sheetId}</small></details>`);
  const endpoint=()=>$('#googleSheetsEndpoint').value.trim().replace(/\/$/,'');
  const config=()=>({endpoint:endpoint(),token:$('#googleSheetsToken').value.trim(),auto:$('#googleSheetsAuto').checked});
  const status=text=>{const node=$('#googleSheetsSyncStatus');if(node)node.textContent=text;};
  const date=value=>{const match=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return match?`${match[1].padStart(2,'0')}/${match[2].padStart(2,'0')}/${match[3]}`:String(value||'');};
  const unit=(value,suffix)=>{const text=String(value||'').trim();return text&&!text.includes(suffix)?text+suffix:text;};
  const timeValue=value=>{const text=String(value||'').trim(),match=text.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);return match?`${match[1].padStart(2,'0')}:${match[2]}`:text;};
  const humidityValue=value=>{const text=String(value||'').trim();if(!text)return '';const numeric=Number(text.replace('%','').replace(',','.'));if(Number.isFinite(numeric)&&numeric>=0&&numeric<=1&&text.includes('.'))return `${Math.round(numeric*100)}%`;return unit(text,'%');};
  let pulling=false;
  const jsonp=query=>new Promise((resolve,reject)=>{
    const callback=`opsSheets_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script=document.createElement('script'),url=new URL(endpoint());
    Object.entries({...query,callback}).forEach(([name,value])=>url.searchParams.set(name,value));
    const timer=setTimeout(()=>done(new Error('Waktu respons Google Sheets habis setelah 90 detik.')),90000);
    const done=value=>{clearTimeout(timer);delete window[callback];script.remove();value instanceof Error?reject(value):resolve(value)};
    window[callback]=value=>done(value);script.onerror=()=>done(new Error('Koneksi Google Sheets gagal.'));script.src=url;document.head.append(script);
  });
  const pull=async()=>{
    if(pulling){status('Pengambilan data masih berjalan. Mohon tunggu hingga selesai.');return false;}
    const c=config();if(!c.endpoint||!c.token)return false;
    pulling=true;
    try{
    status('Mengambil seluruh data dari Google Sheets (maks. 90 detik)…');
    const result=await jsonp({token:c.token});if(!result?.ok)throw new Error(result?.error||'Respons Google Sheets tidak valid.');
    const sourceRows=(result.rows||[]).filter(row=>row?.date&&row?.room);
    const current=new Map(data.server.map(row=>[`${date(row[0])}|${row[1]}`,row]));
    const incoming=sourceRows.map(row=>{const prior=current.get(`${date(row.date)}|${row.room}`);return [date(row.date),row.room,String(row.time||''),unit(row.temperature,'°C'),unit(row.humidity,'%'),row.status||'Normal',String(row.paraf||prior?.[6]||'')];});
    incoming.forEach(row=>{row[2]=timeValue(row[2]);row[4]=humidityValue(row[4]);});
    const keys=new Set(incoming.map(row=>`${row[0]}|${row[1]}`));
    data.server=data.server.filter(row=>!keys.has(`${date(row[0])}|${row[1]}`));data.server.push(...incoming);
    const details=(()=>{try{return JSON.parse(localStorage.getItem('ops-monthly-day-details')||'{}')}catch{return{}}})();
    sourceRows.forEach(row=>{const match=date(row.date).match(/^(\d{2})\/(\d{2})\/(\d{4})$/),reason=String(row.status||'').trim();if(!match||!/izin|cuti/i.test(reason))return;const [,day,month,year]=match;details[`${row.room}-${year}-${Number(month)-1}-${Number(day)}`]={kind:'leave',note:reason};});
    localStorage.setItem('ops-monthly-day-details',JSON.stringify(details));
    persist();render();
    const periods=sourceRows.map(row=>date(row.date).match(/^(\d{2})\/(\d{2})\/(\d{4})$/)).filter(Boolean).map(match=>({day:Number(match[1]),month:Number(match[2])-1,year:Number(match[3])})).filter(value=>value.month>=0&&value.month<12);
    const years=[...new Set(periods.map(value=>value.year))].sort((a,b)=>a-b),yearSelect=$('#monthlyYear'),monthSelect=$('#monthlyMonth'),roomSelect=$('#monthlyRoom');
    if(yearSelect)years.forEach(year=>{if(![...yearSelect.options].some(option=>Number(option.value)===year))yearSelect.insertAdjacentHTML('beforeend',`<option value="${year}">${year}</option>`)});
    const latest=periods.sort((a,b)=>b.year-a.year||b.month-a.month||b.day-a.day)[0],latestRoom=sourceRows.find(row=>{const parsed=date(row.date).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);return latest&&parsed&&Number(parsed[1])===latest.day&&Number(parsed[2])-1===latest.month&&Number(parsed[3])===latest.year;})?.room;
    if(latest){if(yearSelect)yearSelect.value=String(latest.year);if(monthSelect)monthSelect.value=String(latest.month);if(roomSelect&&latestRoom)roomSelect.value=latestRoom;}
    $('#monthlyMonth')?.dispatchEvent(new Event('change'));status(`Data spreadsheet dimuat: ${incoming.length} baris dari ${new Set(sourceRows.map(row=>row.sheet||'tab bulanan')).size} tab • ${new Date().toLocaleTimeString('id-ID')}`);return true;
    }finally{pulling=false;}
  };
  const push=async()=>{
    const c=config();if(!c.endpoint||!c.token)return false;
    const rows=data.server.map(row=>({date:date(row[0]),room:String(row[1]||''),time:String(row[2]||''),temperature:String(row[3]||''),humidity:String(row[4]||''),status:String(row[5]||'Normal'),paraf:String(row[6]||'').slice(0,30000)})).filter(row=>row.date&&row.room);
    status('Mengirim data ke Google Sheets…');
    const response=await fetch(c.endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:new URLSearchParams({payload:JSON.stringify({token:c.token,spreadsheetId:sheetId,rows})})});
    if(!response.ok)throw new Error('Google Sheets menolak penyimpanan.');
    status(`Data dikirim: ${rows.length} baris • ${new Date().toLocaleTimeString('id-ID')}`);return true;
  };
  const save=()=>{const value=config();localStorage.setItem(key,JSON.stringify(value));status(value.endpoint?'Koneksi tersimpan.':'Masukkan URL Web App terlebih dahulu.');return value;};
  $('#googleSheetsSave').onclick=save;
  $('#googleSheetsSyncNow').onclick=async()=>{try{save();await pull();toast('Seluruh data suhu dari Google Sheets sudah dimuat.')}catch(error){status(`Gagal sinkron: ${error.message}`);toast('Sinkronisasi Google Sheets gagal. Periksa URL, token, dan deployment.')}};
  document.addEventListener('click',event=>{if(!event.target.closest('#saveEntry')||$('#modal')?.dataset.module!=='server')return;setTimeout(()=>{if(config().auto)push().catch(error=>status(`Kirim otomatis gagal: ${error.message}`));},250);},true);
  const syncLater=()=>{if(document.visibilityState==='visible'&&config().auto)pull().catch(error=>status(`Tarik otomatis gagal: ${error.message}`));};
  document.addEventListener('visibilitychange',syncLater);setInterval(syncLater,120000);setTimeout(syncLater,600);
}
/* Dua Web App terpisah: satu untuk R.610 Kaca, satu untuk Lantai 5. */
function installDualGoogleSheetsTemperatureSync(){
  const host=$('#server');if(!host||$('#googleSheetsTemperatureSyncDual')){if(!host)setTimeout(installDualGoogleSheetsTemperatureSync,0);return;}
  const key='ops-google-sheets-temperature-sync-dual',legacyKey='ops-google-sheets-temperature-sync';
  const r610PreviousDefault='https://script.google.com/macros/s/AKfycbyTjnlGNbY6Xf5ZU_PjRZtU6Wnqh3SgwWr80lzFbkbrCC7wDoN_T5wP78xNIZdBsAQ6/exec';
  const r610Default='https://script.google.com/macros/s/AKfycbwDUSuW_v67ryhm7IY_62LNG7VbC2DrF0Bvxvmx2g9Vg2JXSV2TwUKtQpTL9ZtLBCvO/exec';
  const lantai5Default='https://script.google.com/macros/s/AKfycbx2Jbwh_fI84BbON4UDrtSuXSpi2q3IWJ4MFJ2W3hRUazNf4BQ4nV67bgi6OzKgqckA/exec';
  const read=storageKey=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{return{}}};
  const legacy=read(legacyKey),stored=read(key),saved={r610Endpoint:legacy.endpoint||r610Default,r610Token:legacy.token||'',lantai5Endpoint:lantai5Default,lantai5Token:'',auto:false,...stored};
  // Browser yang pernah memakai deployment R.610 sebelumnya otomatis diarahkan
  // ke URL Web App terbaru, tanpa menimpa URL kustom yang sengaja diisi pengguna.
  if(!stored.r610Endpoint||stored.r610Endpoint===r610PreviousDefault)saved.r610Endpoint=r610Default;
  const anchor=host.querySelector('#serverActionPanel')||host.querySelector('.server-action-panel')||host.querySelector('.section-title')||host.firstElementChild;
  anchor.insertAdjacentHTML('afterend',`<details id="googleSheetsTemperatureSyncDual" class="work-sheet-sync temperature-sheet-sync" open><summary><span class="spreadsheet-logo" title="Spreadsheet" aria-label="Spreadsheet"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h10l4 4v16H5z"/><path d="M15 2v5h5M8 11h8M8 15h8M8 19h8M12 9v10"/></svg></span><b>Sinkronisasi Suhu Server</b><small id="googleSheetsDualStatus">Memeriksa koneksi database lokal…</small></summary><p class="temperature-sync-description">R.610 Kaca dan Lantai 5 memakai Web App terpisah. Satu token dapat dipakai untuk keduanya dan disimpan aman di database lokal.</p><div class="temperature-sheet-grid"><label>URL Web App — R.610 Kaca<input id="googleSheetsR610Endpoint" type="url" value="${esc(saved.r610Endpoint)}"></label><label>Token — R.610 Kaca<input id="googleSheetsR610Token" type="password" autocomplete="off" value="${esc(saved.r610Token)}" placeholder="Masukkan token Apps Script"></label><label>URL Web App — Lantai 5<input id="googleSheetsLantai5Endpoint" type="url" value="${esc(saved.lantai5Endpoint)}"></label><label>Token — Lantai 5<input id="googleSheetsLantai5Token" type="password" autocomplete="off" value="${esc(saved.lantai5Token)}" placeholder="Kosongkan untuk memakai token R.610"></label><label class="temperature-sheet-auto"><input id="googleSheetsDualAuto" type="checkbox" ${saved.auto?'checked':''}> Sinkron otomatis / 15 menit</label><div class="temperature-sheet-buttons"><button type="button" class="outline" id="googleSheetsDualSave">Simpan koneksi</button><button type="button" class="primary" id="googleSheetsDualSync">Tarik dari spreadsheet</button></div></div></details>`);
  const endpoint=id=>String($(id)?.value||'').trim().replace(/\/$/,'');
  const config=()=>{const r610Token=$('#googleSheetsR610Token').value.trim();return{r610Endpoint:endpoint('#googleSheetsR610Endpoint'),r610Token,lantai5Endpoint:endpoint('#googleSheetsLantai5Endpoint'),lantai5Token:$('#googleSheetsLantai5Token').value.trim()||r610Token,auto:$('#googleSheetsDualAuto').checked};};
  const status=text=>{const node=$('#googleSheetsDualStatus');if(node)node.textContent=text;};
  const date=value=>{const match=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return match?`${match[1].padStart(2,'0')}/${match[2].padStart(2,'0')}/${match[3]}`:String(value||'');};
  const unit=(value,suffix)=>{const text=String(value||'').trim();return text&&!text.includes(suffix)?text+suffix:text;};
  const timeValue=value=>{const match=String(value||'').match(/(\d{1,2}):(\d{2})(?::\d{2})?/);return match?`${match[1].padStart(2,'0')}:${match[2]}`:String(value||'').trim();};
  const humidityValue=value=>{const text=String(value||'').trim(),numeric=Number(text.replace('%','').replace(',','.'));if(Number.isFinite(numeric)&&numeric>=0&&numeric<=1&&text.includes('.'))return `${Math.round(numeric*100)}%`;return unit(text,'%');};
  const sources=c=>[{room:'R.610 Kaca',endpoint:c.r610Endpoint,token:c.r610Token},{room:'Lantai 5',endpoint:c.lantai5Endpoint,token:c.lantai5Token}].filter(source=>source.endpoint&&source.token);
  const jsonp=(target,query)=>new Promise((resolve,reject)=>{const callback=`opsSheets_${Date.now()}_${Math.random().toString(36).slice(2)}`,script=document.createElement('script'),url=new URL(target);Object.entries({...query,callback}).forEach(([name,value])=>url.searchParams.set(name,value));const done=value=>{clearTimeout(timer);delete window[callback];script.remove();value instanceof Error?reject(value):resolve(value)},timer=setTimeout(()=>done(new Error('Waktu respons habis.')),90000);window[callback]=value=>done(value);script.onerror=()=>done(new Error('Akses Web App ditolak atau URL tidak dapat dimuat. Deploy ulang sebagai Web app: Execute as Me, Who has access Anyone, lalu salin URL /exec.'));script.src=url;document.head.append(script);});
  let pulling=false;
  const pull=async()=>{if(pulling)return false;const c=config(),targets=sources(c);if(targets.length!==2)throw new Error('Lengkapi URL dan token untuk kedua spreadsheet.');pulling=true;try{status('Mengambil data R.610 Kaca dan Lantai 5…');const outcomes=await Promise.all(targets.map(async source=>{try{return{source,result:await jsonp(source.endpoint,{token:source.token})};}catch(error){return{source,error};}}));const succeeded=outcomes.filter(item=>item.result?.ok),failed=outcomes.filter(item=>!item.result?.ok);if(!succeeded.length)throw new Error(failed.map(item=>`${item.source.room}: ${item.error?.message||'respons tidak valid'}`).join(' • '));const merged=new Map();succeeded.forEach(({source,result})=>(result.rows||[]).filter(row=>row?.date).forEach(row=>{const room=String(row.room||source.room).trim(),normalized={...row,date:date(row.date),room};merged.set(`${normalized.date}|${room}`,normalized);}));const sourceRows=[...merged.values()],current=new Map(data.server.map(row=>[`${date(row[0])}|${row[1]}`,row])),incoming=sourceRows.map(row=>{const prior=current.get(`${row.date}|${row.room}`);return[row.date,row.room,timeValue(row.time),unit(row.temperature,'°C'),humidityValue(row.humidity),row.status||'Normal',String(row.paraf||prior?.[6]||'')];}),keys=new Set(incoming.map(row=>`${row[0]}|${row[1]}`));data.server=data.server.filter(row=>!keys.has(`${date(row[0])}|${row[1]}`));data.server.push(...incoming);persist();render();window.refreshServerTemperatureFilter?.();const warning=failed.length?` • ${failed.map(item=>`${item.source.room}: ${item.error?.message||'respons tidak valid'}`).join(' | ')}`:'';status(`Data dimuat: ${incoming.length} baris dari ${succeeded.map(item=>item.source.room).join(' dan ')}${warning}`);return!failed.length;}finally{pulling=false;}};
  const push=async()=>{const c=config(),targets=sources(c);if(targets.length!==2)return false;const rows=data.server.map(row=>({date:date(row[0]),room:String(row[1]||''),time:String(row[2]||''),temperature:String(row[3]||''),humidity:String(row[4]||''),status:String(row[5]||'Normal'),paraf:String(row[6]||'').slice(0,30000)})).filter(row=>row.date&&row.room);const matchRoom=(value,target)=>target==='Lantai 5'?/lantai\s*5/i.test(value):/r\.?\s*610|610.*kaca/i.test(value);status('Mengirim pembaruan ke kedua spreadsheet…');const written=await Promise.all(targets.map(async source=>{const payload=rows.filter(row=>matchRoom(row.room,source.room));if(!payload.length)return 0;const response=await fetch(source.endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:new URLSearchParams({payload:JSON.stringify({token:source.token,rows:payload})})});if(!response.ok)throw new Error(`Pengiriman ${source.room} ditolak.`);return payload.length;}));status(`Data dikirim: ${written.reduce((sum,value)=>sum+value,0)} baris ke dua spreadsheet.`);return true;};
  const save=()=>{const value=config();localStorage.setItem(key,JSON.stringify(value));status('Dua koneksi spreadsheet tersimpan di browser ini.');return value;};
  $('#googleSheetsDualSave').onclick=save;
  $('#googleSheetsDualSync').onclick=async()=>{try{save();const complete=await pull();toast(complete?'Dua spreadsheet berhasil dimuat.':'Sebagian data berhasil dimuat; lihat status koneksi.');}catch(error){status(`Gagal sinkron: ${error.message}`);toast('Sinkronisasi dua spreadsheet gagal.');}};
  document.addEventListener('click',event=>{if(!event.target.closest('#saveEntry')||$('#modal')?.dataset.module!=='server')return;setTimeout(()=>{if(config().auto)push().catch(error=>status(`Kirim otomatis gagal: ${error.message}`));},250);},true);
  // Token sengaja dikosongkan dari input setelah tersimpan aman di database.
  // Jangan jalankan jalur lama pada kondisi itu; tombol manual ditangani oleh
  // bridge database/JSONP di bawah tanpa mengekspos token ke browser.
  const syncLater=()=>{const c=config();if(document.visibilityState==='visible'&&c.auto&&c.r610Token&&c.lantai5Token)pull().catch(error=>status(`Tarik otomatis gagal: ${error.message}`));};document.addEventListener('visibilitychange',syncLater);setInterval(syncLater,120000);setTimeout(syncLater,700);
}
queueMicrotask(installDualGoogleSheetsTemperatureSync);

/* Tampilan daftar suhu: filter periode, nomor baris, dan paraf hanya hari kerja. */
function installServerTemperatureList(){
  const section=$('#server'),body=$('#serverRows');
  if(!section||!body||section.dataset.temperatureListReady)return;
  section.dataset.temperatureListReady='1';
  let filter=section.querySelector('.filter');
  if(!filter){filter=document.createElement('div');filter.className='filter';const cards=section.querySelector('.server-cards');(cards||section.firstElementChild)?.after(filter);}
  const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const parseDate=value=>{const match=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);return match?{day:Number(match[1]),month:Number(match[2])-1,year:Number(match[3])}:null};
  const renderFilter=()=>{
    const beforeMonth=filter.querySelector('[data-period-month="server"]')?.value;
    const beforeYear=filter.querySelector('[data-period-year="server"]')?.value;
    const beforeRoom=filter.querySelector('[data-server-room]')?.value??'';
    const periods=data.server.map(row=>parseDate(row[0])).filter(Boolean);
    const latest=periods.sort((a,b)=>b.year-a.year||b.month-a.month)[0]||{month:new Date().getMonth(),year:new Date().getFullYear()};
    const years=[...new Set([2025,2026,2027,2028,...periods.map(item=>item.year)])].sort((a,b)=>a-b);
    const selectedMonth=beforeMonth??String(latest.month),selectedYear=beforeYear??String(latest.year);
    const rooms=[...new Set(data.server.map(row=>String(row[1]||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
    filter.innerHTML=`<input type="hidden" data-list-search="server" value="${esc(beforeRoom)}"><label class="period-label">Bulan <select data-period-month="server">${months.map((name,index)=>`<option value="${index}" ${String(index)===selectedMonth?'selected':''}>${name}</option>`).join('')}</select></label><label class="period-label">Tahun <select data-period-year="server">${years.map(year=>`<option value="${year}" ${String(year)===selectedYear?'selected':''}>${year}</option>`).join('')}</select></label><label class="period-label">Ruangan <select data-server-room><option value="">Semua ruangan</option>${rooms.map(room=>`<option value="${esc(room)}" ${room===beforeRoom?'selected':''}>${esc(room)}</option>`).join('')}</select></label>`;
  };
  const decorate=()=>{
    const table=body.closest('table'),head=table?.tHead?.rows[0];
    if(head&&!table.dataset.serverNumberHeader){const number=document.createElement('th');number.textContent='No.';head.prepend(number);const action=document.createElement('th');action.scope='col';action.textContent='Aksi';head.append(action);table.dataset.serverNumberHeader='1';}
    let number=0;
    [...body.children].forEach(row=>{
      if(!row.matches('tr')||row.querySelector('.empty-table'))return;
      number++;
      if(!row.querySelector('.server-row-number')){const cell=document.createElement('td');cell.className='server-row-number';row.prepend(cell);}
      row.querySelector('.server-row-number').textContent=row.dataset.ordinal||number;
      const parsed=parseDate(row.cells[1]?.textContent),weekend=parsed&&[0,6].includes(new Date(parsed.year,parsed.month,parsed.day).getDay());
      const statusText=row.cells[6]?.textContent||'';
      const markedDay=/izin|cuti|libur|tanggal merah/i.test(statusText)||row.classList.contains('leave-row')||row.classList.contains('holiday-row');
      if(weekend||markedDay){const signature=row.cells[7];if(signature)signature.replaceChildren();}
    });
  };
  window.refreshServerTemperatureFilter=renderFilter;
  renderFilter();decorate();
  filter.addEventListener('change',event=>{if(!event.target.matches('[data-server-room]'))return;const hidden=filter.querySelector('[data-list-search="server"]');if(hidden){hidden.value=event.target.value;hidden.dispatchEvent(new Event('input',{bubbles:true}));}});
  if(!filter.dataset.serverInitialFilter){filter.dataset.serverInitialFilter='1';queueMicrotask(()=>filter.querySelector('[data-list-search="server"]')?.dispatchEvent(new Event('input',{bubbles:true})));}
  new MutationObserver(()=>requestAnimationFrame(()=>{renderFilter();decorate()})).observe(body,{childList:true});
  const style=document.createElement('style');style.textContent='#server .filter{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 18px}#server .server-row-number{width:56px;text-align:center;font-variant-numeric:tabular-nums}#server table th:last-child,#server table td:last-child{width:86px;text-align:center}';document.head.append(style);
}

/* Paraf tidak dicetak pada Sabtu/Minggu serta baris izin/cuti di laporan bulanan. */
function installMonthlyParafPolicy(){
  const rows=$('#monthlyTemperatureRows');if(!rows||rows.dataset.parafPolicyReady)return;rows.dataset.parafPolicyReady='1';
  const apply=()=>{
    const month=Number($('#monthlyMonth')?.value||0),year=Number($('#monthlyYear')?.value||new Date().getFullYear());
    rows.querySelectorAll('tr[data-day]').forEach(row=>{
      const day=Number(row.dataset.day),weekend=[0,6].includes(new Date(year,month,day).getDay());
      if(weekend||row.classList.contains('leave-row')||row.classList.contains('holiday-row'))row.lastElementChild?.replaceChildren();
    });
  };
  new MutationObserver(()=>requestAnimationFrame(apply)).observe(rows,{childList:true,attributes:true,attributeFilter:['class']});
  ['monthlyMonth','monthlyYear','monthlyRoom','applyMonthlyLeave'].forEach(id=>$('#'+id)?.addEventListener(id==='applyMonthlyLeave'?'click':'change',()=>setTimeout(apply,0)));
  apply();
}
queueMicrotask(installServerTemperatureList);
queueMicrotask(installMonthlyParafPolicy);

/* Pagination ringkas: tampilkan halaman penting saja, bukan seluruh nomor. */
function installCompactPagination(){
  const compact=pager=>{
    if(!pager||pager.dataset.compactPagerReady)return;
    pager.dataset.compactPagerReady='1';
    const pages=[...pager.querySelectorAll('button[data-page-number]')].filter(button=>/^\d+$/.test(button.textContent.trim())).map(button=>({button,number:Number(button.dataset.pageNumber)}));
    if(!pages.length)return;
    const current=pages.find(item=>item.button.classList.contains('active'))?.number||1;
    const total=pages.length;
    const visible=new Set([1,2,total-1,total,current-2,current-1,current,current+1,current+2].filter(number=>number>=1&&number<=total));
    pages.forEach(({button,number})=>button.hidden=!visible.has(number));
    [...pager.querySelectorAll('.pagination-ellipsis,.pagination-summary')].forEach(node=>node.remove());
    const shown=pages.filter(item=>visible.has(item.number)).sort((a,b)=>a.number-b.number);
    shown.forEach((item,index)=>{
      const next=shown[index+1];
      if(next && next.number - item.number > 1){const dots=document.createElement('span');dots.className='pagination-ellipsis';dots.textContent='…';item.button.after(dots);}
    });
    const summary=document.createElement('span');summary.className='pagination-summary';summary.textContent=`Halaman ${current} dari ${total}`;
    pager.prepend(summary);
  };
  const apply=()=>document.querySelectorAll('.data-pagination').forEach(compact);
  const style=document.createElement('style');style.id='ops-compact-pagination-style';style.textContent='.data-pagination{justify-content:center;gap:7px;padding:18px 0;overflow:visible}.data-pagination button{min-width:40px;height:40px;padding:0 12px;border-radius:10px}.data-pagination button[data-page-number]{padding:0;min-width:40px}.pagination-summary{margin-right:8px;color:#61708a;font-size:13px;font-weight:700;white-space:nowrap}.pagination-ellipsis{display:inline-grid;place-items:center;width:26px;height:40px;color:#71809a;font-size:20px;font-weight:800;letter-spacing:2px}@media(max-width:680px){.pagination-summary{display:none}.data-pagination button:first-of-type,.data-pagination button:last-of-type{font-size:0;min-width:40px}.data-pagination button:first-of-type::after{content:"‹";font-size:22px}.data-pagination button:last-of-type::after{content:"›";font-size:22px}}';document.head.append(style);
  apply();
  // Jangan mengamati seluruh body: setiap perubahan tabel besar sebelumnya
  // memicu pemindaian ulang semua pager dan membuat antarmuka terasa berat.
  // Paginator hanya berubah setelah sebuah tombol navigasi diklik.
  document.addEventListener('click',event=>{
    if(!event.target.closest('.data-pagination'))return;
    setTimeout(apply,0);
  });
  setTimeout(apply,0);
}
queueMicrotask(installCompactPagination);

/* Login lokal dengan pilihan beberapa pengguna. Untuk produksi gunakan SSO/server-side auth. */
function installLoginExperience(){
  const storageKey='ops-report-login-users';
  const defaults=[{id:'admin',username:'admin@banguntjipta.co.id',name:'Administrator',position:'Super Admin',password:'admin123',role:'Super Admin'}];
  const readUsers=()=>{try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(!Array.isArray(saved)||!saved.length)return defaults;return saved.map(user=>({...user,position:user.position||user.role||'Staf Operasional'}));}catch{return defaults}};
  let users=readUsers();
  const saveUsers=()=>localStorage.setItem(storageKey,JSON.stringify(users));
  /* Simpan akun awal agar modul hak akses membaca peran yang sama dengan
     layar login; tanpa ini Super Admin pertama dapat dianggap Operator. */
  if(!localStorage.getItem(storageKey))saveUsers();
  /* Migrasi pemilik instalasi lama agar tidak kehilangan akses Pengaturan
     ketika peran Super Admin mulai digunakan. */
  if(!users.some(user=>user.role==='Super Admin')){const owner=users.find(user=>user.role==='Administrator')||users[0];if(owner){owner.role='Super Admin';owner.position=owner.position||'Super Admin';saveUsers();}}
  const login=$('#login'),app=$('#app');if(!login||!app)return;
  if(!login.querySelector('#loginUser'))login.innerHTML=`<div class="login-scene" aria-hidden="true"></div><section class="login-card"><div class="login-card-top"><div class="brand-mark">OR</div><span class="login-status"><i></i>Sistem aktif</span></div><p class="login-kicker">BANGUN TJIPTA · INTERNAL ACCESS</p><h1>Masuk ke<br><em>ruang kendali.</em></h1><p class="login-lead">Pilih akun Anda untuk melanjutkan ke laporan operasional, pemeriksaan suhu, dan dokumen harian.</p><input id="email" type="hidden"><label class="login-field">Akun pengguna<select id="loginUser" autocomplete="username"></select></label><label class="login-field">Kata sandi<div class="password-control"><input id="password" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi"><button type="button" id="toggleLoginPassword" aria-label="Tampilkan kata sandi">◉</button></div></label><button id="loginBtn" class="primary wide">Masuk ke OPS Report <span>↗</span></button><p id="loginMessage" class="login-message">Akun pengguna dapat dikelola pada menu Pengaturan setelah masuk.</p><div class="login-footer"><span>PRIVATE WORKSPACE</span><span>v2.0</span></div></section>`;
  /* Slideshow latar bersifat lokal untuk browser ini; tidak menyentuh data OPS. */
  const legacyBackgroundKey='ops-report-login-background',slideshowKey='ops-report-login-background-slides',scene=login.querySelector('.login-scene'),card=login.querySelector('.login-card');
  let temporaryBackgroundUrls=[],slides=[],slideIndex=0,slideshowTimer=0;
  const showLoginMessage=(text,isError=false)=>{const message=$('#loginMessage');if(message){message.textContent=text;message.classList.toggle('error',isError);}const status=$('#loginMediaStatus');if(status)status.textContent=text;};
  const readSlides=()=>{try{const value=JSON.parse(localStorage.getItem(slideshowKey)||'[]');if(Array.isArray(value)&&value.length)return value;}catch{}try{const old=JSON.parse(localStorage.getItem(legacyBackgroundKey)||'null');return old?.src?[old]:[];}catch{return[]}};
  const updateSlideStatus=()=>{const status=$('#loginMediaStatus');if(status)status.textContent=slides.length?`Slide ${slideIndex+1} dari ${slides.length} · berganti otomatis setiap 12 detik`:'Belum ada media dipilih.';};
  const applyLoginBackground=index=>{
    if(!scene||login.classList.contains('hidden'))return;slideIndex=slides.length?((index%slides.length)+slides.length)%slides.length:0;
    let image=scene.querySelector('#loginBackgroundImage');if(!image){scene.insertAdjacentHTML('afterbegin','<img id="loginBackgroundImage" class="login-scene-media" alt="" aria-hidden="true">');image=scene.querySelector('#loginBackgroundImage');}
    let video=scene.querySelector('#loginBackgroundVideo');if(!video){scene.insertAdjacentHTML('afterbegin','<video id="loginBackgroundVideo" class="login-background-video" muted playsinline aria-hidden="true"></video>');video=scene.querySelector('#loginBackgroundVideo');}
    image.onload=image.onerror=null;image.removeAttribute('src');video.onended=video.onerror=null;video.pause();video.removeAttribute('src');video.load();scene.classList.remove('has-custom-background');const media=slides[slideIndex];if(!media?.src){updateSlideStatus();return;}
    const loaded=()=>{scene.classList.add('has-custom-background');updateSlideStatus();};
    const failed=()=>{scene.classList.remove('has-custom-background');showLoginMessage(`Media “${media.name||'background'}” tidak dapat dimuat dari server.`,true);};
    if(media.type==='video'){video.onloadeddata=loaded;video.onerror=failed;video.src=media.src;video.onended=()=>slides.length>1&&applyLoginBackground(slideIndex+1);video.play().catch(()=>{});}else{image.onload=loaded;image.onerror=failed;image.src=media.src;}
    updateSlideStatus();
  };
  const startSlideshow=()=>{clearInterval(slideshowTimer);if(slides.length>1&&!login.classList.contains('hidden'))slideshowTimer=setInterval(()=>applyLoginBackground(slideIndex+1),12000);};
  const persistSlides=()=>{const permanent=slides.filter(media=>!media.temporary&&!media.persistent);if(permanent.length)localStorage.setItem(slideshowKey,JSON.stringify(permanent));else localStorage.removeItem(slideshowKey);localStorage.removeItem(legacyBackgroundKey);};
  /* Berkas background disimpan sebagai Blob di IndexedDB, bukan sekadar URL
     sementara. Dengan demikian tampilan tetap ada setelah logout atau reload. */
  const mediaDbName='ops-report-login-media',mediaStoreName='slides',openMediaDb=()=>new Promise((resolve,reject)=>{if(!window.indexedDB)return reject(new Error('IndexedDB tidak tersedia.'));const request=indexedDB.open(mediaDbName,1);request.onupgradeneeded=()=>request.result.createObjectStore(mediaStoreName);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
  const mediaId=()=>`login-media-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
  const normalizeStoredMedia=value=>(Array.isArray(value)?value:[]).map((entry,index)=>{const file=entry?.file||entry;if(!(file instanceof Blob))return null;return{id:entry?.id||`legacy-login-media-${index}`,name:entry?.name||file.name||`Media ${index+1}`,file};}).filter(Boolean);
  const storedMedia=async()=>{try{const db=await openMediaDb();return await new Promise((resolve,reject)=>{const request=db.transaction(mediaStoreName,'readonly').objectStore(mediaStoreName).get('active');request.onsuccess=()=>{db.close();resolve(normalizeStoredMedia(request.result))};request.onerror=()=>{db.close();reject(request.error)}})}catch{return[]}};
  const saveMedia=async records=>{const db=await openMediaDb();return new Promise((resolve,reject)=>{const request=db.transaction(mediaStoreName,'readwrite').objectStore(mediaStoreName).put(normalizeStoredMedia(records),'active');request.onsuccess=()=>{db.close();resolve()};request.onerror=()=>{db.close();reject(request.error)}})};
  const clearStoredMedia=async()=>{try{const db=await openMediaDb();await new Promise((resolve,reject)=>{const request=db.transaction(mediaStoreName,'readwrite').objectStore(mediaStoreName).delete('active');request.onsuccess=()=>{db.close();resolve()};request.onerror=()=>{db.close();reject(request.error)}})}catch{}};
  const toDataUrl=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)});
  const readServerMedia=async()=>{const response=await fetch('/api/login-media',{cache:'no-store',signal:AbortSignal.timeout(10000)}),payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error||'Media server tidak tersedia.');return Array.isArray(payload.media)?payload.media:[];};
  const saveServerMedia=async record=>{const response=await fetch('/api/login-media',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:record.id,filename:record.name,mimeType:record.file.type,data:await toDataUrl(record.file)})}),payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error||'Media tidak dapat disimpan ke server.');return payload.media;};
  const deleteServerMedia=async id=>{const response=await fetch(`/api/login-media/${encodeURIComponent(id)}`,{method:'DELETE'}),payload=await response.json();if(!response.ok||!payload.ok)throw new Error(payload.error||'Media tidak dapat dihapus dari server.');};
  const clearServerMedia=async()=>{for(const media of await readServerMedia())await deleteServerMedia(media.id);};
  const restoreStoredMedia=async()=>{temporaryBackgroundUrls.forEach(url=>URL.revokeObjectURL(url));temporaryBackgroundUrls=[];try{const remote=await readServerMedia();if(remote.length){slides=remote.map(media=>({id:media.id,name:media.filename,type:media.mimeType.startsWith('video/')?'video':'image',src:media.url,persistent:true,server:true}));}else{const records=await storedMedia();slides=records.filter(record=>['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(record.file.type)).map(record=>{const src=URL.createObjectURL(record.file);temporaryBackgroundUrls.push(src);return{id:record.id,name:record.name,type:record.file.type.startsWith('video/')?'video':'image',src,persistent:true}});}}catch{const records=await storedMedia();slides=records.filter(record=>['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(record.file.type)).map(record=>{const src=URL.createObjectURL(record.file);temporaryBackgroundUrls.push(src);return{id:record.id,name:record.name,type:record.file.type.startsWith('video/')?'video':'image',src,persistent:true}});}slideIndex=0;applyLoginBackground(0);startSlideshow();window.renderLoginMediaLibrary?.();};
  if(scene&&card){
    const renderLoginMediaLibrary=()=>{
      const manager=$('#loginBackgroundManager');if(!manager)return;
      let library=$('#loginMediaLibrary');if(!library){manager.insertAdjacentHTML('beforeend','<div id="loginMediaLibrary" class="login-media-library" aria-live="polite"></div>');library=$('#loginMediaLibrary');}
      library.innerHTML=slides.length?`<p class="login-media-library-title">Media tersimpan <span>${slides.length}/4</span></p><div class="login-media-list">${slides.map((media,index)=>`<div class="login-media-item"><span class="login-media-kind">${media.type==='video'?'Video':'Foto'}</span><span class="login-media-name" title="${esc(media.name||`Media ${index+1}`)}">${esc(media.name||`Media ${index+1}`)}</span><button type="button" class="outline login-media-remove" data-remove-login-media="${esc(media.id||'')}" aria-label="Hapus ${esc(media.name||`media ${index+1}`)}">Hapus</button></div>`).join('')}</div>`:'<p class="login-media-empty">Belum ada media tersimpan. Unggah hingga 4 foto atau video untuk background login.</p>';
    };
    window.renderLoginMediaLibrary=renderLoginMediaLibrary;
    const settings=$('#settings');
    if(settings&&!$('#loginBackgroundManager'))settings.querySelector('.settings-grid')?.insertAdjacentHTML('beforeend','<section class="panel login-background-manager" id="loginBackgroundManager" aria-label="Pengaturan background login"><div class="login-background-heading"><div><p class="eyebrow">TAMPILAN LOGIN</p><h3>Background halaman masuk</h3><p>Unggah foto JPG, PNG, atau WebP untuk mengganti tampilan login. Foto tersimpan di server dan bisa diubah oleh Super Admin.</p></div><span class="badge neutral">Khusus Super Admin</span></div><div class="login-background-actions"><span id="loginMediaStatus">Memuat media dari server…</span><label class="login-background-upload">Upload foto / video<input id="loginBackgroundFiles" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple></label><button type="button" class="outline" id="loginBackgroundNext">Media berikutnya</button><button type="button" class="outline" id="clearLoginBackground">Reset</button></div></section>');
    slides=readSlides().filter(media=>media?.src&&['image','video'].includes(media.type));
    renderLoginMediaLibrary();
    window.addEventListener('ops:open-settings',()=>restoreStoredMedia());
    window.addEventListener('ops:logout',()=>{applyLoginBackground(slideIndex);restoreStoredMedia();});
    window.addEventListener('ops:login',()=>{
      clearInterval(slideshowTimer);
      const video=scene.querySelector('video');
      if(video){video.pause();video.removeAttribute('src');video.load();}
      scene.querySelector('img')?.removeAttribute('src');
    });
    setTimeout(()=>{if(!login.classList.contains('hidden'))restoreStoredMedia();},0);
    $('#loginBackgroundFiles')?.addEventListener('change',async event=>{if(activeUser()?.role!=='Super Admin'){event.target.value='';return toast('Hanya Super Admin yang dapat mengubah background login.');}const allowed={'image/jpeg':'image','image/png':'image','image/webp':'image','video/mp4':'video','video/webm':'video'},remote=await readServerMedia().catch(error=>{showLoginMessage(error.message,true);return null;}),slots=remote?Math.max(0,4-remote.length):0,files=[...event.target.files||[]].slice(0,slots);if(!remote){event.target.value='';return;}if(!files.length){event.target.value='';return toast(slots?'Pilih foto atau video untuk diunggah.':'Maksimal 4 media. Hapus salah satu media sebelum menambah.');}const invalid=files.find(file=>!allowed[file.type]||file.size>40*1024*1024);if(invalid){event.target.value='';return showLoginMessage('Gunakan JPG, PNG, WebP, MP4, atau WebM hingga 40 MB per media.',true);}try{const records=files.map(file=>({id:mediaId(),name:file.name,file}));for(const record of records)await saveServerMedia(record);await saveMedia([...(await storedMedia()),...records]);await restoreStoredMedia();renderLoginMediaLibrary();showLoginMessage(`${slides.length} media background tersimpan dan aktif pada halaman login.`);}catch(error){showLoginMessage(error.message||'Media tidak dapat disimpan ke server.',true);}finally{event.target.value='';}});
    $('#loginBackgroundNext')?.addEventListener('click',()=>{if(activeUser()?.role!=='Super Admin')return toast('Hanya Super Admin yang dapat mengubah background login.');if(slides.length>1)applyLoginBackground(slideIndex+1);});
    $('#loginBackgroundManager')?.addEventListener('click',async event=>{const remove=event.target.closest('[data-remove-login-media]');if(!remove)return;if(activeUser()?.role!=='Super Admin')return toast('Hanya Super Admin yang dapat mengubah background login.');try{await deleteServerMedia(remove.dataset.removeLoginMedia);await saveMedia((await storedMedia()).filter(record=>record.id!==remove.dataset.removeLoginMedia));await restoreStoredMedia();renderLoginMediaLibrary();showLoginMessage(slides.length?'Media dihapus dan background login diperbarui.':'Semua media dihapus; background bawaan dipulihkan.');}catch(error){showLoginMessage(error.message||'Media tidak dapat dihapus.',true);}});
    $('#clearLoginBackground')?.addEventListener('click',async()=>{if(activeUser()?.role!=='Super Admin')return toast('Hanya Super Admin yang dapat mengubah background login.');try{await clearServerMedia();temporaryBackgroundUrls.forEach(url=>URL.revokeObjectURL(url));temporaryBackgroundUrls=[];slides=[];clearInterval(slideshowTimer);persistSlides();await clearStoredMedia();applyLoginBackground(0);renderLoginMediaLibrary();showLoginMessage('Background bawaan dipulihkan.');}catch(error){showLoginMessage(error.message||'Media tidak dapat dihapus.',true);}});
    addEventListener('beforeunload',()=>temporaryBackgroundUrls.forEach(url=>URL.revokeObjectURL(url)),{once:true});
  }
  const settings=$('#settings');
  if(settings&&!$('#localUserManager'))settings.insertAdjacentHTML('beforeend',`<section id="localUserManager" class="panel user-manager"><div class="user-manager-heading"><div><p class="eyebrow">MANAJEMEN AKSES</p><h3>Pengguna, jabatan & peran</h3><p>Tambahkan akun berdasarkan jabatan. Super Admin mempunyai akses ke seluruh program dan pengaturan.</p></div><span class="badge neutral">Khusus Super Admin</span></div><form id="loginUserForm" class="user-form"><input id="loginUserId" type="hidden"><label>Nama pengguna<input id="managedUsername" required placeholder="mis. operator.pagi"></label><label>Nama tampilan<input id="managedName" required placeholder="mis. Operator Pagi"></label><label>Jabatan<input id="managedPosition" required placeholder="mis. Supervisor Operasional"></label><label>Kata sandi<input id="managedPassword" type="password" required minlength="8" placeholder="Minimal 8 karakter"></label><label>Peran<select id="managedRole"><option>Operator</option><option>Administrator</option><option>Viewer</option><option>Super Admin</option></select></label><button class="primary" id="saveLoginUser" type="submit">Tambah pengguna</button><button class="outline hidden" id="cancelLoginUser" type="button">Batal</button></form><div class="table-wrap user-table"><table><thead><tr><th>Pengguna / jabatan</th><th>Peran</th><th>Status</th><th scope="col">Aksi</th></tr></thead><tbody id="loginUserRows"></tbody></table></div><p class="user-security-note">Akun lokal digunakan untuk perangkat ini. Untuk lingkungan bersama/produksi, gunakan autentikasi server atau Cloudflare Access.</p></section>`);
  /* Sesi lokal tetap dipertahankan ketika browser/server direstart. Logout
     selalu menghapus kedua penyimpanan, sehingga pengguna tetap dapat keluar. */
  const getSession=()=>{try{return JSON.parse(localStorage.getItem('ops-report-session')||sessionStorage.getItem('opsAuth')||'null')}catch{return null}};
  const activeUser=()=>{const session=getSession();return users.find(user=>user.username===session?.username)||users[0]};
  const setChrome=()=>{const user=activeUser(),initials=(user?.name||'OP').split(/\s+/).map(part=>part[0]).join('').slice(0,2).toUpperCase();$$('.avatar').forEach(node=>node.textContent=initials);if($('#dashboard.active-page')&&$('#pageTitle')&&user)$('#pageTitle').textContent=`Selamat datang, ${user.name}`;};
  const renderUserChoices=()=>{const select=$('#loginUser');if(!select)return;const previous=select.value;select.innerHTML=users.map(user=>`<option value="${esc(user.id)}">${esc(user.name)} · ${esc(user.username)}</option>`).join('');if(users.some(user=>user.id===previous))select.value=previous;$('#email').value=users.find(user=>user.id===select.value)?.username||'';};
  const resetForm=()=>{const form=$('#loginUserForm');if(!form)return;form.reset();$('#loginUserId').value='';$('#saveLoginUser').textContent='Tambah pengguna';$('#cancelLoginUser').classList.add('hidden');};
  const renderManager=()=>{const tbody=$('#loginUserRows');if(!tbody)return;const current=activeUser();opsTableSort.bind('loginUserRows',renderManager);
    tbody.innerHTML=opsTableSort.ordered('loginUserRows',users,[u=>u.name,u=>u.role,u=>u.id===current?.id?1:0]).map(user=>`<tr><td><b>${esc(user.name)}</b><br><small>${esc(user.position||'Staf Operasional')} · ${esc(user.username)}</small></td><td>${esc(user.role)}</td><td>${user.id===current?.id?'<span class="badge good">Sedang digunakan</span>':'<span class="badge neutral">Aktif</span>'}</td><td><div class="login-user-actions"><button class="outline" type="button" data-edit-login-user="${esc(user.id)}">Ubah</button><button class="outline" type="button" data-delete-login-user="${esc(user.id)}">Hapus</button></div></td></tr>`).join('');};
  const refresh=()=>{users=readUsers();renderUserChoices();renderManager();setChrome();};
  $('#loginUser').onchange=()=>{$('#email').value=users.find(user=>user.id===$('#loginUser').value)?.username||'';$('#password').focus();};
  $('#toggleLoginPassword').onclick=()=>{const input=$('#password');input.type=input.type==='password'?'text':'password';};
  $('#loginBtn').onclick=()=>{const selected=users.find(user=>user.id===$('#loginUser').value),message=$('#loginMessage');if(!selected||$('#password').value!==selected.password){message.textContent='Kata sandi tidak sesuai. Periksa kembali akun yang dipilih.';message.classList.add('error');return;}const session=JSON.stringify({username:selected.username});sessionStorage.setItem('opsAuth',session);localStorage.setItem('ops-report-session',session);login.classList.add('hidden');app.classList.remove('hidden');setChrome();window.dispatchEvent(new Event('ops:login'));toast(`Selamat datang, ${selected.name}.`);};
  $('#password').addEventListener('keydown',event=>{if(event.key==='Enter')$('#loginBtn').click()});
  $('#logout').onclick=()=>{
    persist();window.dispatchEvent(new Event('ops:database-flush'));
    localStorage.setItem('ops-report-local-login-paused','1');
    sessionStorage.removeItem('opsAuth');localStorage.removeItem('ops-report-session');
    document.documentElement.classList.remove('ops-session-restored');
    document.body.classList.remove('ops-sidebar-open','document-editor-mode','document-focus');
    app.classList.add('hidden');login.classList.remove('hidden');
    document.querySelectorAll('.modal,.internet-modal').forEach(node=>node.classList.add('hidden'));
    document.querySelectorAll('.ai-overlay.open').forEach(node=>node.classList.remove('open'));
    const password=$('#password');password.value='';password.type='password';
    const message=$('#loginMessage');message.textContent='Anda sudah keluar. Pilih akun dan masukkan kata sandi untuk masuk kembali.';message.classList.remove('error');
    window.dispatchEvent(new Event('ops:logout'));window.scrollTo(0,0);password.focus({preventScroll:true});
  };
  $('#loginUserForm')?.addEventListener('submit',event=>{event.preventDefault();const id=$('#loginUserId').value,username=$('#managedUsername').value.trim().toLowerCase(),name=$('#managedName').value.trim(),position=$('#managedPosition').value.trim(),password=$('#managedPassword').value,role=$('#managedRole').value,currentRecord=users.find(user=>user.id===id);if(!username||!name||!position||password.length<8)return toast('Lengkapi pengguna, jabatan, dan gunakan kata sandi minimal 8 karakter.');if(users.some(user=>user.username===username&&user.id!==id))return toast('Nama pengguna sudah digunakan.');if(role==='Super Admin'&&activeUser()?.role!=='Super Admin')return toast('Hanya Super Admin yang dapat menetapkan peran Super Admin.');const access=event.currentTarget.getSelectedMenuAccess?.();if(access&&!access.length)return toast('Pilih minimal satu akses menu.');const record={id:id||`user-${Date.now()}`,username,name,position,password,role,...(access?{access}:{})};users=id?users.map(user=>user.id===id?record:user):[...users,record];saveUsers();if(currentRecord&&getSession()?.username===currentRecord.username&&currentRecord.username!==username){const session=JSON.stringify({username});localStorage.setItem('ops-report-session',session);sessionStorage.setItem('opsAuth',session);}refresh();resetForm();event.currentTarget.dispatchEvent(new Event('ops:user-saved'));toast(id?'Pengguna diperbarui.':'Pengguna ditambahkan.');});
  $('#cancelLoginUser')?.addEventListener('click',resetForm);
  $('#loginUserRows')?.addEventListener('click',event=>{const editButton=event.target.closest('[data-edit-login-user]'),deleteButton=event.target.closest('[data-delete-login-user]');if(editButton){const user=users.find(item=>item.id===editButton.dataset.editLoginUser);if(!user)return;$('#loginUserId').value=user.id;$('#managedUsername').value=user.username;$('#managedName').value=user.name;$('#managedPosition').value=user.position||'';$('#managedPassword').value=user.password;$('#managedRole').value=user.role;$('#saveLoginUser').textContent='Simpan perubahan';$('#cancelLoginUser').classList.remove('hidden');return;}if(deleteButton){const id=deleteButton.dataset.deleteLoginUser;if(users.length===1)return toast('Minimal satu pengguna harus tersedia.');const user=users.find(item=>item.id===id);if(!user||user.role==='Super Admin'||!confirm(`Hapus pengguna ${user.name}?`))return toast(user?.role==='Super Admin'?'Super Admin tidak dapat dihapus dari menu ini.':'');users=users.filter(item=>item.id!==id);saveUsers();if(getSession()?.username===user.username){sessionStorage.removeItem('opsAuth');localStorage.removeItem('ops-report-session');}refresh();toast('Pengguna dihapus.');}});
  window.addEventListener('ops:session-restored',()=>{refresh();setChrome();});
  refresh();
  $('#loginBtn').disabled=false;login.dataset.loginReady='true';
  if(getSession()){login.classList.add('hidden');app.classList.remove('hidden');setChrome();}else{login.classList.remove('hidden');app.classList.add('hidden');}
}
queueMicrotask(installLoginExperience);

/* Hak akses menu per pengguna untuk pengalaman aplikasi lokal. */
function installLocalAccessControl(){
  const storageKey='ops-report-login-users';
  const modules=[['dashboard','Ringkasan'],['employees','Kelola karyawan'],['attendance','Absensi'],['overtime','Lemburan'],['work','Pekerjaan'],['server','Suhu server'],['reimburse','Reimbursement'],['request','Pengajuan barang'],['monthly','Laporan bulanan'],['expenses','Catatan pengeluaran'],['academy','Oracle Academy'],['internet','Internet'],['settings','Pengaturan']];
  const presets={'Super Admin':modules.map(([id])=>id),Administrator:['dashboard','employees','attendance','overtime','work','server','reimburse','request','monthly'],Operator:['dashboard','employees','attendance','overtime','work','server','monthly'],Viewer:['dashboard','monthly']};
  const users=()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{return[]}};
  /* Pengguna yang dibuat sebelum dua menu ini tersedia menyimpan preset lama.
     Migrasi hanya dilakukan bila hak aksesnya tepat sama dengan preset lama,
     sehingga pilihan akses khusus yang pernah disetel manual tetap dihormati. */
  const migrateLegacyPermissions=()=>{
    const previous={
      Administrator:['dashboard','attendance','work','server','reimburse','request','monthly','settings'],
      Operator:['dashboard','attendance','work','server','monthly']
    };
    const list=users(); let changed=false;
    list.forEach(user=>{
      const old=previous[user.role];
      if(!old||!Array.isArray(user.access)||user.access.length!==old.length||!old.every(id=>user.access.includes(id)))return;
      user.access=(presets[user.role]||old).slice(); changed=true;
    });
    if(changed)localStorage.setItem(storageKey,JSON.stringify(list));
  };
  const current=()=>{try{const session=JSON.parse(localStorage.getItem('ops-report-session')||sessionStorage.getItem('opsAuth')||'null');return users().find(user=>user.username===session?.username)||null}catch{return null}};
  const allowed=user=>user?.role==='Super Admin'?presets['Super Admin']:(Array.isArray(user?.access)&&user.access.length?user.access:(presets[user?.role]||presets.Operator));
  window.opsCanOpenPage=page=>Boolean(current()&&allowed(current()).includes(page));
  const apply=()=>{
    const user=current(),access=allowed(user);
    $$('[data-page]').forEach(button=>button.classList.toggle('hidden',!access.includes(button.dataset.page)));
    $$('[data-new]').forEach(button=>button.classList.toggle('hidden',!access.includes(button.dataset.new)));
    $$('.report-page .add').forEach(button=>{const module=button.closest('.report-page')?.dataset.module;button.classList.toggle('hidden',!!module&&!access.includes(module));});
    $('#localUserManager')?.classList.toggle('hidden',user?.role!=='Super Admin');
    $('#loginBackgroundManager')?.classList.toggle('hidden',user?.role!=='Super Admin');
    const active=$('.page.active-page')?.id;if(user&&active&&!access.includes(active)){const next=modules.find(([id])=>access.includes(id))?.[0];if(next)show(next);}
  };
  const form=$('#loginUserForm');if(!form)return;
  /* Tombol tindakan selalu dikelompokkan; versi markup lama menaruhnya pada
     grid utama sehingga terlihat terlalu berjauhan. */
  let formActions=$('#loginUserForm .user-form-actions');
  const groupFormActions=()=>{
    const save=$('#saveLoginUser'),cancel=$('#cancelLoginUser');if(!save||!cancel)return;
    if(!formActions){formActions=document.createElement('div');formActions.className='user-form-actions';save.before(formActions);}
    /* Inline layout also repairs a form rebuilt before fresh CSS is loaded. */
    Object.assign(formActions.style,{display:'flex',alignItems:'center',justifyContent:'flex-start',gap:'12px',gridColumn:'1 / -1',paddingTop:'14px'});
    if(save.parentElement!==formActions||cancel.parentElement!==formActions)formActions.replaceChildren(save,cancel);
  };
  groupFormActions();
  new MutationObserver(groupFormActions).observe(form,{childList:true});
  const role=$('#managedRole');
  /* Satu sumber pilihan peran. Rilis lama pernah menambahkan Viewer dan
     Super Admin dari dua jalur sehingga dropdown dapat berisi duplikat. */
  const roleOptions=['Operator','Administrator','Viewer','Super Admin'];
  const normalizeRoleOptions=()=>{
    const selectedRole=role.value;
    const needsNormalization=role.options.length!==roleOptions.length||[...role.options].some((option,index)=>option.value!==roleOptions[index]||option.textContent!==roleOptions[index]);
    if(needsNormalization)role.replaceChildren(...roleOptions.map(value=>{const option=document.createElement('option');option.value=value;option.textContent=value;return option}));
    role.value=roleOptions.includes(selectedRole)?selectedRole:'Operator';
  };
  normalizeRoleOptions();
  /* Tangkap skrip/cache lama yang masih mencoba menyisipkan option kedua. */
  new MutationObserver(normalizeRoleOptions).observe(role,{childList:true});
  const roleLabel=role.closest('label');
  const accessControls=document.createElement('div');
  accessControls.className='user-access-controls';
  roleLabel.before(accessControls);
  accessControls.append(roleLabel);
  accessControls.insertAdjacentHTML('beforeend',`<div class="user-menu-access">
    <span id="managedPermissionsLabel">Akses menu</span>
    <details id="managedPermissions">
      <summary aria-labelledby="managedPermissionsLabel managedPermissionsCount"><span id="managedPermissionsCount"></span></summary>
      <div class="user-menu-options">${modules.map(([id,label])=>`<label><input type="checkbox" value="${id}"> ${label}</label>`).join('')}</div>
    </details>
  </div>`);
  const dropdown=$('#managedPermissions');
  const permissionInputs=()=>$$('#managedPermissions input');
  const selectedPermissions=()=>permissionInputs().filter(input=>input.checked).map(input=>input.value);
  const updateCount=()=>{$('#managedPermissionsCount').textContent=role.value==='Super Admin'?'Semua menu':`${selectedPermissions().length} menu dipilih`;};
  const setPermissions=values=>{
    const all=role.value==='Super Admin';
    permissionInputs().forEach(input=>{input.checked=all||values.includes(input.value);input.disabled=all;});
    updateCount();
  };
  const setRoleDefaults=()=>setPermissions(presets[role.value]||presets.Operator);
  setRoleDefaults();
  role.addEventListener('change',setRoleDefaults);
  form.addEventListener('reset',()=>queueMicrotask(()=>{dropdown.open=false;setRoleDefaults();}));
  dropdown.addEventListener('change',updateCount);
  form.getSelectedMenuAccess=selectedPermissions;
  form.addEventListener('ops:user-saved',apply);
  document.addEventListener('click',event=>{if(dropdown.open&&!dropdown.contains(event.target))dropdown.open=false;});
  dropdown.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&dropdown.open){event.preventDefault();dropdown.open=false;dropdown.querySelector('summary').focus();}
  });
  $('#loginUserRows')?.addEventListener('click',event=>{const edit=event.target.closest('[data-edit-login-user]');if(!edit)return;setTimeout(()=>{const user=users().find(item=>item.id===edit.dataset.editLoginUser);if(user)setPermissions(allowed(user));},0);});
  $('#loginBtn')?.addEventListener('click',()=>setTimeout(apply,0));
  window.addEventListener('ops:session-restored',apply);
  migrateLegacyPermissions();
  apply();
}
queueMicrotask(installLocalAccessControl);

/* Bersihkan nilai lama dari impor spreadsheet agar waktu dan kelembaban konsisten. */
function normalizeTemperatureDisplayValues(){
  let changed=false;
  data.server.forEach(row=>{
    const time=String(row[2]||''),timeMatch=time.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
    if(timeMatch){const normalized=`${timeMatch[1].padStart(2,'0')}:${timeMatch[2]}`;if(row[2]!==normalized){row[2]=normalized;changed=true;}}
    const humidity=String(row[4]||''),numeric=Number(humidity.replace('%','').replace(',','.'));
    if(Number.isFinite(numeric)&&numeric>=0&&numeric<=1&&humidity.includes('.')){const normalized=`${Math.round(numeric*100)}%`;if(row[4]!==normalized){row[4]=normalized;changed=true;}}
  });
  if(changed){persist();render();}
}
queueMicrotask(normalizeTemperatureDisplayValues);

/* Final synchronization guard: Google Sheets values are normalized before
   being matched to the active monthly template.  This avoids a blank report
   when the source contains a room spelling variation or a non-padded date. */
function installMonthlyTemperatureSynchronization(){
  if(window.__opsMonthlyTemperatureSynchronization)return;
  window.__opsMonthlyTemperatureSynchronization=true;
  const rows=$('#monthlyTemperatureRows');
  if(!rows)return;
  const roomKey=value=>String(value||'').toLowerCase().replace(/ruang|server|lantai/g,'').replace(/[^a-z0-9]/g,'');
  const dateKey=value=>{
    const match=String(value||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return match?`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`:'';
  };
  const localMarkers=()=>{try{return JSON.parse(localStorage.getItem('ops-monthly-day-details')||'{}')}catch{return{}}};
  const legacyMarkers=()=>{try{return JSON.parse(localStorage.getItem('ops-monthly-leave-days')||'{}')}catch{return{}}};
  const period=()=>({room:$('#monthlyRoom')?.value||'Lantai 5',month:Number($('#monthlyMonth')?.value||0),year:Number($('#monthlyYear')?.value||new Date().getFullYear())});
  const refresh=()=>{
    const p=period(),targetRoom=roomKey(p.room),records=new Map();
    data.server.forEach(record=>{if(roomKey(record?.[1])===targetRoom)records.set(dateKey(record?.[0]),record);});
    const details=localMarkers(),legacy=legacyMarkers(),official=window.opsIndonesianHolidays||{};
    rows.querySelectorAll('tr[data-day]').forEach(row=>{
      const day=Number(row.dataset.day),key=`${p.year}-${String(p.month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const record=records.get(key),statusText=String(record?.[5]||'').trim(),markerKey=`${p.room}-${p.year}-${p.month}-${day}`;
      const manual=details[markerKey],legacyMark=legacy[markerKey],officialMark=official[key];
      // Kalender resmi mengalahkan label lama yang pernah tersimpan dengan
      // awalan "LIBUR NASIONAL" atau "CUTI BERSAMA".
      const isLeave=manual?.kind==='leave'||legacyMark===true||legacyMark==='leave'||(!officialMark&&/izin|cuti/i.test(statusText));
      const isHoliday=!isLeave&&(manual?.kind==='holiday'||legacyMark==='holiday'||!!officialMark||/libur|tanggal merah/i.test(statusText));
      const cells=row.cells;if(cells.length<9)return;
      cells[3].textContent=isLeave||isHoliday?'':String(record?.[2]||'');
      cells[4].textContent=isLeave||isHoliday?'':String(record?.[3]||'');
      cells[5].textContent=isLeave||isHoliday?'':String(record?.[4]||'');
      cells[6].textContent=!isLeave&&!isHoliday&&record?.[5]==='Normal'?'✓':'';
      cells[7].textContent=!isLeave&&!isHoliday&&record&&record[5]!=='Normal'?'✓':'';
      cells[8].replaceChildren();
      if(!isLeave&&!isHoliday&&record?.[6])cells[8].innerHTML=paraf(record[6]);
      row.classList.toggle('leave-row',isLeave);
      row.classList.toggle('holiday-row',isHoliday);
      row.classList.toggle('weekend',[0,6].includes(new Date(p.year,p.month,day).getDay())&&!isLeave&&!isHoliday);
      row.title=isLeave?(manual?.note||officialMark?.reason||statusText||'Cuti / Izin'):isHoliday?(manual?.note||officialMark?.reason||statusText||'Hari libur nasional'):'';
    });
  };
  let scheduled=false;
  const schedule=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;refresh();});};
  window.refreshMonthlyTemperatureData=refresh;
  ['monthlyMonth','monthlyYear','monthlyRoom','applyMonthlyLeave'].forEach(id=>$('#'+id)?.addEventListener(id==='applyMonthlyLeave'?'click':'change',()=>setTimeout(schedule,0)));
  new MutationObserver(schedule).observe($('#serverRows'),{childList:true});
  new MutationObserver(schedule).observe(rows,{childList:true});
  refresh();
}
queueMicrotask(installMonthlyTemperatureSynchronization);

/* SKB Tiga Menteri 2026: libur nasional merah, cuti bersama kuning. */
function installOfficialHolidayCalendar2026(){
  const calendar=window.opsIndonesianHolidays;
  if(!calendar)return setTimeout(installOfficialHolidayCalendar2026,0);
  const label=reason=>String(reason||'').replace(/Hari Raya Waisak\s+2570\s+BE/i,'Hari Raya Waisak 2570').trim().toUpperCase();
  const publicHoliday=(date,reason)=>calendar[date]={kind:'holiday',reason:label(reason),source:'official'};
  const collectiveLeave=(date,reason)=>calendar[date]={kind:'leave',reason:label(reason),source:'official'};
  [
    ['2026-01-01','Tahun Baru 2026 Masehi'],['2026-01-16','Isra Mikraj Nabi Muhammad SAW'],['2026-02-17','Tahun Baru Imlek 2577 Kongzili'],['2026-03-19','Hari Suci Nyepi (Tahun Baru Saka 1948)'],['2026-03-21','Hari Raya Idulfitri 1447 H'],['2026-03-22','Hari Raya Idulfitri 1447 H'],['2026-04-03','Wafat Yesus Kristus'],['2026-04-05','Kebangkitan Yesus Kristus (Paskah)'],['2026-05-01','Hari Buruh Internasional'],['2026-05-14','Kenaikan Yesus Kristus'],['2026-05-27','Hari Raya Iduladha 1447 H'],['2026-05-31','Hari Raya Waisak 2570'],['2026-06-01','Hari Lahir Pancasila'],['2026-06-16','1 Muharam Tahun Baru Islam 1448 H'],['2026-08-17','Proklamasi Kemerdekaan RI'],['2026-08-25','Maulid Nabi Muhammad SAW'],['2026-12-25','Kelahiran Yesus Kristus']
  ].forEach(([date,reason])=>publicHoliday(date,reason));
  [
    ['2026-02-16','Tahun Baru Imlek 2577 Kongzili'],['2026-03-18','Hari Suci Nyepi (Tahun Baru Saka 1948)'],['2026-03-20','Hari Raya Idulfitri 1447 H'],['2026-03-23','Hari Raya Idulfitri 1447 H'],['2026-03-24','Hari Raya Idulfitri 1447 H'],['2026-05-15','Kenaikan Yesus Kristus'],['2026-05-28','Hari Raya Iduladha 1447 H'],['2026-12-24','Kelahiran Yesus Kristus']
  ].forEach(([date,reason])=>collectiveLeave(date,reason));
  /* Re-render all dependent workspaces so the corrected classifications are
     visible immediately in Absensi, Lemburan, and Laporan Bulanan. */
  render();
  window.refreshMonthlyTemperatureData?.();
  $('#monthlyRoom')?.dispatchEvent(new Event('change',{bubbles:true}));
  $('#otEmployee')?.dispatchEvent(new Event('change',{bubbles:true}));
}
queueMicrotask(installOfficialHolidayCalendar2026);

/* Keep the visual upload control operable in Chromium's embedded preview as
   well as a normal browser. */
function strengthenLoginMediaUpload(){
  const input=$('#loginBackgroundFiles'),label=input?.closest('.login-background-upload');
  if(!input||!label||label.dataset.uploadReady)return;
  label.dataset.uploadReady='1';
  label.tabIndex=0;label.setAttribute('role','button');
  label.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();input.click();}});
  input.addEventListener('change',()=>{const status=$('#loginMediaStatus');if(input.files?.length&&status)status.textContent=`Memproses ${input.files.length} media background…`;});
}
queueMicrotask(strengthenLoginMediaUpload);

/* Persistent server database bridge.  Browser storage is retained only as a
   short migration/offline cache; the canonical operational data lives in the
   local server database and is never refreshed from Google on page load. */
function installServerDatabaseBridge(){
  if(window.__opsServerDatabaseBridge)return;
  window.__opsServerDatabaseBridge=true;
  // Sesi login bukan preferensi aplikasi. Jangan ikut disalin ke database,
  // karena snapshot database yang lama dapat menimpa sesi lokal saat aplikasi
  // dibuka ulang dan memunculkan halaman login secara tidak semestinya.
  const preferenceKeys=()=>Object.keys(localStorage).filter(key=>key.startsWith('ops-')&&!['ops-internet-report-data','ops-internet-sheet-config','ops-report-data','ops-report-login-users','ops-report-login-background-slides','ops-report-session','ops-report-local-login-paused','ops-report-active-page','ops-google-sheets-temperature-sync','ops-google-sheets-temperature-sync-dual'].includes(key));
  const snapshotPreferences=()=>Object.fromEntries(preferenceKeys().map(key=>[key,localStorage.getItem(key)]));
  const request=async(path,options={})=>{
    try{
      const response=await fetch(path,{...options,headers:{'content-type':'application/json',...(options.headers||{})},signal:options.signal||AbortSignal.timeout(65000)});
      const payload=await response.json().catch(()=>({ok:false,error:'Respons database tidak valid.'}));
      if(!response.ok||!payload.ok){const error=new Error(payload.error||'Database tidak dapat dihubungi.');error.status=response.status;throw error;}
      return payload;
    }catch(error){if(error.name==='TimeoutError')throw new Error('Server belum merespons dalam 65 detik. Data browser dipertahankan; periksa koneksi lalu coba lagi.');throw error;}
  };
  let databaseReady=false,writeTimer=0,hydrating=false,baseline={},baselinePreferences={},lastSaved='',writeChain=Promise.resolve();
  const saveIndicator=document.createElement('button');saveIndicator.type='button';saveIndicator.className='database-save-indicator';saveIndicator.setAttribute('aria-live','polite');saveIndicator.textContent='Memeriksa data';saveIndicator.title='Status penyimpanan. Klik untuk mencoba menyimpan kembali.';
  document.querySelector('main > header .top-actions')?.prepend(saveIndicator);
  const savedStatus=(state,text)=>{document.documentElement.dataset.saveStatus=state;saveIndicator.textContent=text;};
  saveIndicator.onclick=()=>window.opsSaveState().catch(()=>{});
  let connecting=null;
  const status=text=>{const node=$('#googleSheetsDualStatus');if(node)node.textContent=text;};
  const snapshot=()=>JSON.parse(JSON.stringify(data));
  const sortedEntries=object=>Object.entries(object).sort(([a],[b])=>a.localeCompare(b));
  const stateFingerprint=(rows,preferences)=>JSON.stringify([sortedEntries(rows),sortedEntries(preferences)]);
  const savedFingerprint=()=>{
    const keys=preferenceKeys();
    const preferences=Object.fromEntries(keys.filter(key=>Object.hasOwn(baselinePreferences,key)).map(key=>[key,baselinePreferences[key]]));
    return stateFingerprint(baseline,preferences);
  };
  const initialBrowserData=snapshot();
  const initialBrowserPreferences=snapshotPreferences();
  const writeState=(keepalive=false)=>{
    writeChain=writeChain.catch(()=>{}).then(async()=>{
      if(!databaseReady||hydrating)return;
      const sent=snapshot(),preferences=snapshotPreferences(),fingerprint=stateFingerprint(sent,preferences);
      if(fingerprint===lastSaved){savedStatus('saved','Tersimpan');return baseline;}
      const body=JSON.stringify({data:sent,baseData:baseline,preferences,basePreferences:baselinePreferences});
      if(keepalive&&new TextEncoder().encode(body).byteLength>60*1024)return;
      savedStatus('saving','Menyimpan…');
      const result=await request('/api/state',{method:'POST',keepalive,body});
      // Retain changes made during the request and rows added by another device.
      if(result.data){
        const local=snapshot();
        const reconciled=window.opsDataIntegrity.mergeState(result.data,local,sent);
        baseline=structuredClone(result.data);
        if(JSON.stringify(local)!==JSON.stringify(reconciled)){
          Object.assign(data,reconciled);
          render();
        }
      }else baseline=sent;
      baselinePreferences=result.preferences||preferences;
      for(const [key,value] of Object.entries(baselinePreferences)){
        if(!window.opsDataIntegrity.isRequestDocumentPreference(key))continue;
        const local=localStorage.getItem(key);
        if(local===(preferences[key]??null)){originalSetItem.call(localStorage,key,value);continue;}
        if(local===null)continue;
        try{
          const pending=window.opsDataIntegrity.mergePreferences({[key]:value},{[key]:local},preferences);
          originalSetItem.call(localStorage,key,pending[key]);
        }catch{
          // Do not advance the merge base for a conflicting edit still pending in this tab.
          if(Object.hasOwn(preferences,key))baselinePreferences[key]=preferences[key];
          else delete baselinePreferences[key];
        }
      }
      const savedNotes=baselinePreferences[overtimeNotesKey];
      if(savedNotes!==undefined&&localStorage.getItem(overtimeNotesKey)===(preferences[overtimeNotesKey]??null)){
        originalSetItem.call(localStorage,overtimeNotesKey,savedNotes);
      }
      lastSaved=savedFingerprint();
      window.refreshOvertime?.();
      savedStatus('saved','Tersimpan');
      return baseline;
    }).catch(error=>{
      savedStatus('error','Belum tersimpan · Coba lagi');
      toast(`Data belum tersimpan di server: ${error.message}`);
      throw error;
    });
    return writeChain;
  };
  const queueWrite=()=>{
    if(!databaseReady||hydrating)return;
    clearTimeout(writeTimer);
    writeTimer=setTimeout(()=>writeState().catch(()=>{}),450);
  };
  window.opsSaveState=async()=>{if(!databaseReady)await connectDatabase();if(hydrating)await syncChain;clearTimeout(writeTimer);return writeState();};
  let syncChain=Promise.resolve();
  window.opsRunServerSync=path=>{
    const execute=async()=>{
      await window.opsSaveState();
      clearTimeout(writeTimer);
      const before=snapshot(),beforePreferences=snapshotPreferences();
      hydrating=true;
      try{
        const result=await request(path,{method:'POST',body:'{}'});
        const state=await request('/api/state');
        if(!state.data)throw new Error('Server tidak mengembalikan arsip hasil sinkronisasi.');
        const reconciled=window.opsDataIntegrity.mergeState(state.data,snapshot(),before);
        Object.assign(data,reconciled);
        baseline=JSON.parse(JSON.stringify(state.data));
        const localPreferences=snapshotPreferences();
        Object.entries(state.preferences||{}).forEach(([key,value])=>{
          if(preferenceKeys().includes(key)&&localPreferences[key]===beforePreferences[key])originalSetItem.call(localStorage,key,value);
        });
        baselinePreferences={...(state.preferences||{})};
        lastSaved=savedFingerprint();
        browserPersist();
        normalizeStoredCalendarLabels();
        render();window.refreshServerTemperatureFilter?.();window.refreshMonthlyTemperatureData?.();
        $('#otEmployee')?.dispatchEvent(new Event('change'));
        savedStatus('saved','Tersimpan');
        return result;
      }finally{hydrating=false;queueWrite();}
    };
    syncChain=syncChain.catch(()=>{}).then(execute);
    return syncChain;
  };
  const flushWrite=()=>{
    if(!databaseReady||hydrating)return;
    clearTimeout(writeTimer);
    writeState(true).catch(()=>{});
  };
  const browserPersist=persist;
  persist=()=>{browserPersist();queueWrite();};
  const originalSetItem=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){
    originalSetItem.call(this,key,value);
    if(this===localStorage&&key!=='ops-report-active-page'&&String(key).startsWith('ops-'))queueWrite();
  };
  window.addEventListener('pagehide',flushWrite);
  window.addEventListener('ops:database-flush',()=>window.opsSaveState().catch(()=>{}));
  const renderServerState=async()=>{
    const state=await request('/api/state');
    const serverData=state.data;
    let recoveredOvertimeNotes=false;
    if(state.initialized&&serverData){
      const pendingPreferences=snapshotPreferences();
      const reconciled=window.opsDataIntegrity.mergeState(serverData,snapshot(),initialBrowserData);
      Object.assign(data,reconciled);
      // Sesi dan pilihan logout bersifat khusus browser. Nilai lama dari
      // database tidak boleh mengembalikan/menimpa sesi saat startup.
      Object.entries(state.preferences||{}).forEach(([key,value])=>{
        if([overtimeNotesKey,'ops-internet-report-data','ops-internet-sheet-config','ops-report-session','ops-report-local-login-paused','ops-report-active-page'].includes(key))return;
        if(pendingPreferences[key]===initialBrowserPreferences[key])originalSetItem.call(localStorage,key,value);
      });
      const serverNotes=parseOvertimeNotes(state.preferences?.[overtimeNotesKey]);
      const browserNotes=readOvertimeNotes();
      recoveredOvertimeNotes=Object.keys(browserNotes).some(key=>!Object.hasOwn(serverNotes,key));
      if(recoveredOvertimeNotes||state.preferences?.[overtimeNotesKey]!==undefined){
        originalSetItem.call(localStorage,overtimeNotesKey,JSON.stringify({...browserNotes,...serverNotes}));
      }
      normalizeStoredCalendarLabels();
    }
    else await request('/api/state',{method:'POST',body:JSON.stringify({data,preferences:snapshotPreferences()})});
    // Merged rows can still reference the server response. Keep the comparison
    // snapshot independent so a local edit cannot change its own merge base.
    baseline=state.initialized&&serverData?structuredClone(serverData):snapshot();
    baselinePreferences=state.initialized?{...(state.preferences||{})}:snapshotPreferences();
    lastSaved=savedFingerprint();
    databaseReady=true;
    savedStatus('saved','Terhubung');
    window.dispatchEvent(new Event('ops:state-loaded'));
    render();window.refreshServerTemperatureFilter?.();window.refreshMonthlyTemperatureData?.();
    if(recoveredOvertimeNotes||stateFingerprint(snapshot(),snapshotPreferences())!==lastSaved)queueWrite();
    const sync=state.temperatureSync;
    $('#googleSheetsTemperatureSyncDual')?.classList.toggle('connection-ready',Boolean(sync?.configured));
    if(sync?.configured){
      if(sync.endpoints?.r610)$('#googleSheetsR610Endpoint').value=sync.endpoints.r610;
      if(sync.endpoints?.lantai5)$('#googleSheetsLantai5Endpoint').value=sync.endpoints.lantai5;
      $('#googleSheetsDualAuto').checked=Boolean(sync.automatic);
      $('#googleSheetsR610Token').value='';
      $('#googleSheetsLantai5Token').value='';
      // Token sengaja tidak pernah dikirim kembali ke browser. Placeholder ini
      // menjadi bukti visual bahwa token telah tersimpan di database lokal.
      $('#googleSheetsR610Token').placeholder=sync.sharedToken?'Token bersama sudah tersimpan di database lokal':'Token R.610 sudah tersimpan di database lokal';
      $('#googleSheetsLantai5Token').placeholder=sync.sharedToken?'Memakai token bersama R.610 yang tersimpan':'Token Lantai 5 sudah tersimpan di database lokal';
      status(sync.lastSyncAt?`Database lokal aktif • sinkron terakhir ${new Date(sync.lastSyncAt).toLocaleString('id-ID')}`:'Database lokal aktif. Belum ada sinkronisasi.');
    }else status('Database lokal aktif. Simpan koneksi sekali untuk mengaktifkan sinkronisasi server.');
  };
  const configFromForm=()=>({
    r610Endpoint:String($('#googleSheetsR610Endpoint')?.value||'').trim(),
    lantai5Endpoint:String($('#googleSheetsLantai5Endpoint')?.value||'').trim(),
    r610Token:String($('#googleSheetsR610Token')?.value||'').trim(),
    // Satu token dipakai oleh kedua Web App. Kolom kedua boleh kosong.
    lantai5Token:String($('#googleSheetsLantai5Token')?.value||'').trim()||String($('#googleSheetsR610Token')?.value||'').trim(),
    automatic:Boolean($('#googleSheetsDualAuto')?.checked),
    intervalMinutes:15
  });
  const saveConnection=async(showMessage=true)=>{
    const result=await request('/api/temperature/config',{method:'POST',body:JSON.stringify(configFromForm())});
    $('#googleSheetsR610Token').value='';$('#googleSheetsLantai5Token').value='';
    $('#googleSheetsTemperatureSyncDual')?.classList.toggle('connection-ready',Boolean(result.state?.configured));
    if(result.state?.configured){
      $('#googleSheetsR610Token').placeholder='✓ Token tersimpan di database lokal';
      $('#googleSheetsLantai5Token').placeholder='✓ Memakai token tersimpan untuk Lantai 5';
    }
    if(showMessage)status(`Token bersama untuk R.610 Kaca dan Lantai 5 tersimpan aman di database lokal. Jadwal server: ${result.state.automatic?'aktif setiap 15 menit':'manual'}.`);
    return result;
  };
  const sync=async()=>{
    const button=$('#googleSheetsDualSync');
    if(button)button.disabled=true;
    let stage='config_failed';
    reportDiagnostic('server','syncing');
    try{
      await saveConnection(false);
      stage='failed';
      status('Server database sedang mengambil data dua spreadsheet satu kali…');
      const result=await window.opsRunServerSync('/api/temperature/sync');
      reportDiagnostic('server',result.partial?'partial':'saved',result.rows);
      status(`Tersimpan di database: ${result.rows} baris • ${new Date(result.updatedAt).toLocaleString('id-ID')}${result.partial?' • sebagian sumber gagal':''}`);
      toast('Sinkronisasi selesai dan tersimpan di database.');
    }catch(error){reportDiagnostic('server',stage);status(`Sinkronisasi gagal: ${error.message}`);toast('Sinkronisasi database gagal.');}
    finally{if(button)button.disabled=false;}
  };
  window.opsSyncTemperature=sync;
  const bind=()=>{
    const auto=$('#googleSheetsDualAuto'),save=$('#googleSheetsDualSave'),syncButton=$('#googleSheetsDualSync');
    if(!auto||!save||!syncButton)return setTimeout(bind,0);
    /* Disable the legacy browser polling before its delayed handler runs. */
    auto.checked=false;
    save.onclick=()=>saveConnection().catch(error=>status(`Koneksi gagal disimpan: ${error.message}`));
    syncButton.onclick=sync;
    auto.addEventListener('change',()=>saveConnection().catch(error=>status(`Jadwal server gagal diperbarui: ${error.message}`)));
  };
  bind();
  function connectDatabase(){
    if(databaseReady)return Promise.resolve();
    if(connecting)return connecting;
    savedStatus('loading','Menghubungkan data…');
    connecting=renderServerState().catch(error=>{
      if(databaseReady){
        console.warn('Tampilan setelah koneksi tidak dapat diperbarui:',error.message);
        return;
      }
      savedStatus('error','Koneksi data gagal · Coba lagi');
      status(`Database belum dapat dihubungi: ${error.message}`);
      console.warn('Database lokal tidak tersedia:',error.message);
      throw error;
    }).finally(()=>{connecting=null;});
    window.opsDatabaseReady=connecting;
    connecting.catch(()=>{});
    return connecting;
  }
  window.opsConnectDatabase=connectDatabase;
  connectDatabase();
}
queueMicrotask(installServerDatabaseBridge);

/*
 * Final temperature-record contract.
 * A temperature row has one explicit status: Normal, Abnormal, Izin/Cuti, or
 * Libur/Tanggal merah.  Keeping this presentation in one final layer avoids
 * the older monthly renderers erasing the leave reason after a Sheets import.
 */
function installTemperatureRecordCompletion(){
  if(window.__opsTemperatureRecordCompletion)return;
  window.__opsTemperatureRecordCompletion=true;
  const detailsKey='ops-monthly-day-details';
  const readDetails=()=>{try{return JSON.parse(localStorage.getItem(detailsKey)||'{}')}catch{return{}}};
  // Kompatibilitas untuk penanda yang dibuat oleh kontrol lama. Data rinci
  // tetap menjadi sumber utama, namun warna tidak boleh hilang bila halaman
  // dimuat ulang sebelum migrasi penanda selesai.
  const readLegacyMarkers=()=>{try{return JSON.parse(localStorage.getItem('ops-monthly-leave-days')||'{}')}catch{return{}}};
  const removeLegacyHolidayLabels=()=>{
    const details=readDetails();let changed=false;
    Object.values(details).forEach(detail=>{
      if(detail?.kind==='holiday'&&/^(?:tanggal merah\s*\/\s*libur|libur\s*\/\s*tanggal merah|hari libur nasional)$/i.test(String(detail.note||'').trim())){
        detail.note='';changed=true;
      }
    });
    if(changed)localStorage.setItem(detailsKey,JSON.stringify(details));
  };
  const roomKey=value=>String(value||'').toLowerCase().replace(/ruang|server|lantai/g,'').replace(/[^a-z0-9]/g,'');
  const dateKey=value=>{
    const match=String(value||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return match?`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`:'';
  };
  const markerFor=(room,year,month,day)=>`${room}-${year}-${month}-${day}`;
  const labelFor=(year,month,day)=>new Date(year,month,day).toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const isLeave=status=>/izin|cuti/i.test(String(status||''));
  const isHoliday=status=>/libur|tanggal merah/i.test(String(status||''));
  const normalStatus=status=>String(status||'').trim().toLowerCase()==='normal';
  const visibleHolidayNote=value=>{
    const note=String(value||'').trim();
    return /^(?:tanggal merah\s*\/\s*libur|libur\s*\/\s*tanggal merah|hari libur nasional)$/i.test(note)?'':note;
  };
  const safeParaf=value=>String(value||'').startsWith('data:image')?paraf(value):esc(value||'');

  const renderMonthlyRows=()=>{
    const rows=$('#monthlyTemperatureRows');
    const room=$('#monthlyRoom')?.value||'Lantai 5';
    const month=Number($('#monthlyMonth')?.value||0),year=Number($('#monthlyYear')?.value||new Date().getFullYear());
    if(!rows||Number.isNaN(month)||Number.isNaN(year))return;
    const records=new Map();
    data.server.forEach(record=>{if(roomKey(record?.[1])===roomKey(room))records.set(dateKey(record?.[0]),record);});
    const details=readDetails(),legacy=readLegacyMarkers(),official=window.opsIndonesianHolidays||{};
    rows.querySelectorAll('tr[data-day]').forEach(row=>{
      const day=Number(row.dataset.day);if(!day)return;
      const key=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const record=records.get(key),marker=markerFor(room,year,month,day),manual=details[marker],legacyMark=legacy[marker],statusText=String(record?.[5]||'').trim(),officialMark=official[key];
      // Jangan tampilkan prefiks lama dari cache bila tanggal sudah ada pada
      // kalender resmi 2026.
      const leave=manual?.kind==='leave'||legacyMark===true||legacyMark==='leave'||(!officialMark&&isLeave(statusText));
      const holiday=!leave&&(manual?.kind==='holiday'||legacyMark==='holiday'||Boolean(officialMark)||isHoliday(statusText));
      const weekend=[0,6].includes(new Date(year,month,day).getDay());
      // Nama hari libur resmi tetap tersedia di kalender/internal tooltip,
      // tetapi tidak dicetak di baris merah kecuali pengguna memberi catatan.
      const note=leave?String(manual?.note||statusText||'').trim():visibleHolidayNote(manual?.note||(!officialMark&&statusText)||'');
      row.className='';
      row.classList.toggle('leave-row',leave);
      row.classList.toggle('holiday-row',holiday);
      row.classList.toggle('weekend',weekend&&!leave&&!holiday);
      row.title=leave||holiday?note:'';
      const prefix=`<td>${day}</td><td>${String(day).padStart(2,'0')}/${String(month+1).padStart(2,'0')}/${year}</td><td>${esc(labelFor(year,month,day))}</td>`;
      if(leave||(holiday&&note)){
        const reason=note||'Cuti / Izin';
        row.innerHTML=`${prefix}<td class="temperature-day-reason" colspan="3">${esc(reason)}</td><td></td><td></td><td></td>`;
      }else{
        // Status hanya boleh dicentang bila satu pemeriksaan benar-benar
        // lengkap. Baris impor parsial bukan hasil pemeriksaan valid.
        const hasRecord=Boolean(record)&&[record?.[2],record?.[3],record?.[4]].every(value=>String(value||'').trim()!==''),abnormal=hasRecord&&!normalStatus(statusText);
        row.innerHTML=`${prefix}<td>${esc(record?.[2]||'')}</td><td>${esc(record?.[3]||'')}</td><td>${esc(record?.[4]||'')}</td><td class="temperature-status-cell">${hasRecord&&!abnormal?'✓':''}</td><td class="temperature-status-cell">${abnormal?'✓':''}</td><td>${hasRecord?safeParaf(record?.[6]):''}</td>`;
      }
    });
  };

  const enhanceTemperatureModal=()=>{
    const modalNode=$('#modal'),fields=$('#formFields');
    if(!modalNode||modalNode.dataset.module!=='server'||!fields||fields.querySelector('#temperatureEntryStatus'))return;
    const index=modalNode.dataset.index,record=index===''?[]:data.server[Number(index)]||[];
    const priorStatus=String(record[5]||'Normal').trim();
    const leave=isLeave(priorStatus),holiday=isHoliday(priorStatus);
    const selected=leave?'Izin / Cuti':holiday?'Libur / Tanggal merah':normalStatus(priorStatus)?'Normal':'Abnormal';
    const reason=(leave||holiday)?priorStatus:'';
    fields.insertAdjacentHTML('beforeend',`<label>Status pemeriksaan<select id="temperatureEntryStatus" required><option ${selected==='Normal'?'selected':''}>Normal</option><option ${selected==='Abnormal'?'selected':''}>Abnormal</option><option ${selected==='Izin / Cuti'?'selected':''}>Izin / Cuti</option><option ${selected==='Libur / Tanggal merah'?'selected':''}>Libur / Tanggal merah</option></select></label><label id="temperatureReasonField" class="temperature-reason-field">Keterangan izin / libur<input id="temperatureEntryReason" type="text" maxlength="90" value="${esc(reason)}" placeholder="Contoh: IZIN KE DOKTER"></label>`);
    const statusField=$('#temperatureEntryStatus'),reasonField=$('#temperatureReasonField'),reasonInput=$('#temperatureEntryReason');
    const measurement=[...fields.querySelectorAll('input[type="time"],input[type="number"]')];
    const update=()=>{
      const marked=/izin|cuti|libur|tanggal merah/i.test(statusField.value);
      reasonField.hidden=!marked;
      reasonInput.required=marked;
      measurement.forEach(input=>{input.required=!marked;input.disabled=marked;if(marked)input.value='';});
    };
    statusField.addEventListener('change',update);update();
  };

  const baseModal=modal;
  modal=(module,index=null)=>{baseModal(module,index);if(module==='server')enhanceTemperatureModal();};

  document.addEventListener('click',event=>{
    if(!event.target.closest('#saveEntry')||$('#modal')?.dataset.module!=='server')return;
    event.preventDefault();event.stopImmediatePropagation();
    const modalNode=$('#modal'),index=modalNode.dataset.index,fields=$('#formFields');
    const dateInput=fields.querySelector('input[type="date"]'),roomInput=fields.querySelector('select'),timeInput=fields.querySelector('input[type="time"]'),numberInputs=[...fields.querySelectorAll('input[type="number"]')];
    const statusValue=$('#temperatureEntryStatus')?.value||'Normal',reason=$('#temperatureEntryReason')?.value.trim()||'';
    const marked=/izin|cuti|libur|tanggal merah/i.test(statusValue);
    const leaveStatus=/izin|cuti/i.test(statusValue);
    if(!dateInput?.value||!roomInput?.value||(!marked&&(!timeInput?.value||numberInputs.length<2||numberInputs.some(input=>!input.value)))||(leaveStatus&&!reason)){
      toast(leaveStatus?'Isi keterangan izin atau cuti terlebih dahulu.':'Lengkapi tanggal, ruangan, jam, suhu, dan kelembaban terlebih dahulu.');return;
    }
    const statusText=marked?reason:statusValue;
    const old=index===''?[]:data.server[Number(index)]||[];
    const row=[dateInput.value.split('-').reverse().join('/'),roomInput.value,marked?'':timeInput.value,marked?'':`${numberInputs[0].value}°C`,marked?'':`${numberInputs[1].value}%`,statusText,uploadedParaf||(old[6]||'')];
    if(index==='')data.server.unshift(row);else data.server[Number(index)]=row;
    const match=row[0].match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if(match&&marked){const [,day,month,year]=match,details=readDetails();details[markerFor(row[1],Number(year),Number(month)-1,Number(day))]={kind:/izin|cuti/i.test(statusText)?'leave':'holiday',note:statusText};localStorage.setItem(detailsKey,JSON.stringify(details));}
    uploadedParaf='';persist();window.dispatchEvent(new Event('ops:database-flush'));render();modalNode.classList.add('hidden');setTimeout(renderMonthlyRows,0);
    // Setelah database lokal sudah menerima perubahan, kirim ke spreadsheet
    // bila koneksi dua ruangan telah dikonfigurasi. Kegagalan koneksi tidak
    // membatalkan catatan lokal pengguna.
    setTimeout(()=>fetch('/api/temperature/push',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}).catch(()=>{}),250);
    toast('Pemeriksaan suhu tersimpan dan rekap bulanan diperbarui.');
  },true);

  const originalRender=render;
  render=(...args)=>{const value=originalRender(...args);persist();setTimeout(renderMonthlyRows,70);return value;};
  ['monthlyMonth','monthlyYear','monthlyRoom','applyMonthlyLeave'].forEach(id=>$('#'+id)?.addEventListener(id==='applyMonthlyLeave'?'click':'change',()=>setTimeout(renderMonthlyRows,30)));
  new MutationObserver(()=>requestAnimationFrame(renderMonthlyRows)).observe($('#monthlyTemperatureRows'),{childList:true});
  const style=document.createElement('style');style.id='ops-temperature-record-completion-style';style.textContent='#monthlyTemperature .temperature-day-reason{font-weight:800;letter-spacing:.15px;text-transform:uppercase;text-align:center;white-space:normal!important}#monthlyTemperature .temperature-status-cell{font-size:14px;font-weight:900;color:#0f5132}@media print{#monthlyTemperature .temperature-day-reason{font-size:6.4pt!important}.temperature-status-cell{font-size:7pt!important}}';document.head.append(style);
  removeLegacyHolidayLabels();
  renderMonthlyRows();
}
queueMicrotask(installTemperatureRecordCompletion);

/* Kontrol penghapusan suhu hanya menghapus salinan di database lokal OPS.
   Spreadsheet sumber tidak disentuh; data dapat ditarik kembali lewat tombol
   sinkronisasi apabila diperlukan. */
function installTemperatureDeletionControls(){
  if(window.__opsTemperatureDeletionControls)return;
  window.__opsTemperatureDeletionControls=true;
  const section=$('#server'),rows=$('#serverRows');
  if(!section||!rows)return;
  const tableWrap=section.querySelector('.table-wrap');
  if(tableWrap&&!$('#serverDataToolbar'))tableWrap.insertAdjacentHTML('beforebegin','<section id="serverDataToolbar" class="server-data-toolbar"><div><span class="server-data-toolbar-kicker">DATA LOKAL</span><b>Riwayat pemeriksaan suhu</b><small id="serverDataCount"></small></div><button type="button" class="outline danger-action" id="deleteAllServerData" title="Hanya menghapus data suhu dari database lokal">Hapus semua data lokal</button></section>');
  const decorateRows=()=>{
    const count=$('#serverDataCount');if(count)count.textContent=`${data.server.length} data tersimpan di database`;
    rows.querySelectorAll('[data-edit^="server:"]').forEach(editButton=>{
      const index=String(editButton.dataset.edit||'').split(':')[1];
      const cell=editButton.closest('td');
      if(index===undefined||!cell||cell.querySelector(`[data-server-delete-index="${index}"]`))return;
      const group=document.createElement('div');group.className='server-row-actions';
      cell.insertBefore(group,editButton);group.append(editButton);
      group.insertAdjacentHTML('beforeend',`<button type="button" class="outline danger-action server-delete-one" data-server-delete-index="${esc(index)}">Hapus</button>`);
    });
  };
  const removeAt=index=>{
    if(!Number.isInteger(index)||index<0||index>=data.server.length)return;
    const record=data.server[index],label=`${record[0]} — ${record[1]}`;
    if(!confirm(`Hapus pemeriksaan suhu ${label} dari database lokal? Spreadsheet sumber tidak diubah.`))return;
    data.server.splice(index,1);persist();render();window.refreshMonthlyTemperatureData?.();toast('Satu pemeriksaan suhu dihapus dari database lokal.');
  };
  document.addEventListener('click',event=>{
    const single=event.target.closest('[data-server-delete-index]');
    if(single){event.preventDefault();event.stopImmediatePropagation();removeAt(Number(single.dataset.serverDeleteIndex));return;}
    if(!event.target.closest('#deleteAllServerData'))return;
    event.preventDefault();event.stopImmediatePropagation();
    const total=data.server.length;
    if(!total)return toast('Tidak ada data suhu lokal yang perlu dihapus.');
    if(!confirm(`Hapus seluruh ${total} data suhu dari database lokal? Spreadsheet Google tidak dihapus dan dapat ditarik ulang.`))return;
    data.server=[];persist();render();window.refreshMonthlyTemperatureData?.();toast('Seluruh data suhu lokal telah dihapus.');
  },true);
  new MutationObserver(()=>requestAnimationFrame(decorateRows)).observe(rows,{childList:true,subtree:true});
  const style=document.createElement('style');style.id='ops-temperature-delete-style';style.textContent='.server-data-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:16px 0 10px;padding:13px 15px;border:1px solid #dfe7f2;border-radius:12px;background:linear-gradient(135deg,#fbfdff,#f4f8fe)}.server-data-toolbar>div{display:grid;gap:3px}.server-data-toolbar-kicker{color:#54709c;font-size:10px;font-weight:800;letter-spacing:.1em}.server-data-toolbar b{color:#152c50;font-size:14px}.server-data-toolbar small{color:#6d7e98;font-size:12px}.danger-action{color:#bd2438!important;border-color:#efbac2!important;background:#fffafb!important}.danger-action:hover{background:#fff0f2!important;border-color:#df8190!important}.server-row-actions{display:inline-flex;align-items:center;justify-content:flex-end;gap:7px;white-space:nowrap}.server-row-actions button{min-block-size:34px;margin:0!important;padding-inline:11px;font-size:12px}@media(max-width:620px){.server-data-toolbar{align-items:stretch;flex-direction:column}.server-data-toolbar .danger-action{inline-size:100%;min-block-size:42px}.server-row-actions{gap:5px}.server-row-actions button{padding-inline:8px}}';document.head.append(style);
  decorateRows();
}
queueMicrotask(installTemperatureDeletionControls);

/* Satu label resmi dipakai oleh Suhu, Absensi, dan Lemburan. Warna baris
   menunjukkan jenis hari sehingga awalan "Cuti bersama" tidak perlu dicetak. */
function normalizeOfficialCalendarLabels(){
  const calendar=window.opsIndonesianHolidays;
  if(!calendar)return setTimeout(normalizeOfficialCalendarLabels,0);
  Object.entries(calendar).forEach(([date,marker])=>{
    if(marker?.source!=='official')return;
    let label=String(marker.reason||'').replace(/^cuti bersama\s+/i,'').trim();
    if(date==='2026-05-31')label='Hari Raya Waisak 2570';
    marker.reason=label.toUpperCase();
  });
  render();window.refreshMonthlyTemperatureData?.();
}
queueMicrotask(normalizeOfficialCalendarLabels);

/* Final monthly paraf and work-log workflow.  The signature is deliberately
   small so it behaves as a paraf in the table, not as a full signature. */
function installMonthlyParafAndWorkReport(){
  if(window.__opsMonthlyParafAndWorkReport)return;
  window.__opsMonthlyParafAndWorkReport=true;
  // Jangan gunakan Date.parse untuk nama bulan Indonesia (mis. "Mei"),
  // karena hasilnya berbeda antar-browser dan membuat periode menghilang.
  const parseDate=value=>{const text=String(value||'').trim(),m=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return new Date(+m[3],+m[2]-1,+m[1]);const named=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+(\d{4})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11};return named?new Date(+named[3],months[named[2].toLowerCase().slice(0,3)],+named[1]):new Date('invalid');};
  const stamp=value=>{const d=parseDate(value);return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const sharedParaf=()=>{try{return JSON.parse(localStorage.getItem('ops-shared-signatures')||'{}').paraf||''}catch{return''}};
  const addMonthlyParaf=()=>{
    const body=$('#monthlyTemperatureRows'),room=$('#monthlyRoom')?.value||'Lantai 5',year=Number($('#monthlyYear')?.value||new Date().getFullYear()),month=Number($('#monthlyMonth')?.value||0);
    if(!body)return;
    body.querySelectorAll('tr[data-day]').forEach(row=>{
      if(row.querySelector('.temperature-day-reason'))return;
      const key=`${year}-${String(month+1).padStart(2,'0')}-${String(row.dataset.day).padStart(2,'0')}`;
      const record=data.server.find(item=>String(item?.[1]||'').toLowerCase()===String(room).toLowerCase()&&stamp(item?.[0])===key);
      const cell=row.cells?.[row.cells.length-1],source=String(record?.[6]||sharedParaf()||''),date=new Date(year,month,Number(row.dataset.day)),nonWorking=[0,6].includes(date.getDay())||/izin|cuti|libur|tanggal merah/i.test(String(record?.[5]||''));
      if(!cell)return;
      if(nonWorking){cell.replaceChildren();return;}
      if(record&&source.startsWith('data:image')&&!cell.querySelector('img'))cell.innerHTML=paraf(source);
    });
  };
  new MutationObserver(()=>requestAnimationFrame(addMonthlyParaf)).observe($('#monthlyTemperatureRows'),{childList:true,subtree:true});
  ['monthlyMonth','monthlyYear','monthlyRoom'].forEach(id=>$('#'+id)?.addEventListener('change',()=>setTimeout(addMonthlyParaf,30)));
  const work=$('#work');if(!work)return;
  const title=work.querySelector('.section-title'),filter=work.querySelector('.filter');
  const defaultWorkEndpoint='https://script.google.com/macros/s/AKfycbwIzjFsHRBY832OgFQ3tgcQRpeD8gHNTqUkCvwR5ahuT5VGCHf3jwNTV6nfOD4to6t1/exec';
  const isWorkWebApp=value=>/^https:\/\/script\.google\.com\/macros\/s\/[^/?#]+\/exec\/?$/i.test(String(value||'').trim());
  if(title&&!$('#workSheetSync'))title.insertAdjacentHTML('afterend',`<details id="workSheetSync" class="work-sheet-sync"><summary><span class="spreadsheet-logo" title="Spreadsheet" aria-label="Spreadsheet"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h10l4 4v16H5z"/><path d="M15 2v5h5M8 11h8M8 15h8M8 19h8M12 9v10"/></svg></span><b>Sinkronisasi Laporan Pekerjaan</b><small id="workSheetStatus">Memeriksa koneksi…</small></summary><div class="work-sheet-sync-body"><label>URL Web App<input id="workSheetEndpoint" type="url" value="${defaultWorkEndpoint}"></label><label>Token rahasia<input id="workSheetToken" type="password" autocomplete="off" placeholder="Masukkan token Apps Script"></label><div class="work-sheet-buttons"><button type="button" class="outline" id="workSheetSave">Simpan koneksi</button><button type="button" class="outline" id="workSheetPull">Tarik dari spreadsheet</button><button type="button" class="primary" id="workSheetPush">Kirim ke spreadsheet</button></div></div></details>`);
  if(filter){filter.innerHTML=`<label>Cari<input id="workFilterSearch" placeholder="Judul, detail, atau solusi" oninput="window.__opsApplyWorkFilter?.()"></label><label>Kategori<select id="workFilterCategory" onchange="window.__opsApplyWorkFilter?.()"><option value="">Semua kategori</option><option>Server</option><option>Network</option><option>Access Control</option><option>IP-PBX</option><option>CCTV</option><option>Lain-lain</option></select></label><label>Periode<select id="workFilterPeriod" onchange="window.__opsApplyWorkFilter?.()"><option value="">Semua periode</option></select></label><button type="button" class="outline" id="workPrintFiltered">Cetak sesuai filter</button>`;filter.insertAdjacentElement('afterend',Object.assign(document.createElement('p'),{id:'workFilterResult',className:'work-filter-result work-filter-summary','aria-live':'polite',textContent:'Menampilkan data…'}));}
  const call=async(path,options={})=>{const response=await fetch(path,{headers:{'content-type':'application/json',...(options.headers||{})},...options}),payload=await response.json().catch(()=>({ok:false,error:'Respons server tidak valid.'}));if(!response.ok||!payload.ok)throw new Error(payload.error||'Koneksi database gagal.');return payload;};
  const status=text=>{const node=$('#workSheetStatus');if(node)node.textContent=text;};
  const workTokenSessionKey='ops-work-sheet-token-session';
  const jsonpWork=(endpoint,token)=>new Promise((resolve,reject)=>{
    if(!endpoint||!token)return reject(new Error('Masukkan token sekali lagi, lalu klik Simpan koneksi.'));
    let url;
    try{url=new URL(endpoint);}catch{return reject(new Error('URL Web App tidak valid.'));}
    const callback=`opsWork_${Date.now()}_${Math.random().toString(36).slice(2)}`,script=document.createElement('script');
    const finish=value=>{clearTimeout(timer);delete window[callback];script.remove();value instanceof Error?reject(value):resolve(value);};
    const timer=setTimeout(()=>finish(new Error('Web App tidak merespons dalam 30 detik.')),30000);
    url.searchParams.set('token',token);url.searchParams.set('callback',callback);
    window[callback]=value=>finish(value);
    script.onerror=()=>finish(new Error('Web App tidak dapat dimuat oleh browser. Periksa deployment /exec.'));
    script.src=url.toString();document.head.append(script);
  });
  const displayWorkDate=value=>{const match=String(value||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!match)return String(value||'').trim();const months=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];return `${Number(match[1])} ${months[Number(match[2])-1]} ${match[3]}`;};
  const pullViaBrowser=async()=>{
    const endpoint=$('#workSheetEndpoint')?.value.trim(),token=sessionStorage.getItem(workTokenSessionKey)||$('#workSheetToken')?.value.trim();
    status('Server lokal tidak dapat menjangkau Google. Mencoba penarikan aman melalui browser…');
    const payload=await jsonpWork(endpoint,token);
    if(!payload?.ok||!Array.isArray(payload.rows))throw new Error(payload?.message||'Respons Web App tidak valid. Pastikan deployment /exec memakai kode terbaru.');
    const imported=payload.rows.map(row=>[displayWorkDate(row.date),String(row.category||'Lain-lain').trim()||'Lain-lain',String(row.title||'').trim(),String(row.detail||'—').trim()||'—',String(row.solution||'—').trim()||'—']).filter(row=>row[0]&&row[2]);
    const merged=new Map(data.work.map(row=>[row.slice(0,3).join('|'),row]));imported.forEach(row=>merged.set(row.slice(0,3).join('|'),row));data.work=[...merged.values()];
    persist();await window.opsSaveState();render();
    status(`${imported.length} laporan dibaca melalui browser dan tersimpan di database.`);toast('Laporan pekerjaan berhasil dimuat dari spreadsheet.');
  };
  const periods=()=>{const select=$('#workFilterPeriod');if(!select)return;const current=select.value,values=[...new Set(data.work.map(row=>{const d=parseDate(row[0]);return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`} ).filter(Boolean))].sort().reverse();select.innerHTML='<option value="">Semua periode</option>'+values.map(value=>{const [year,month]=value.split('-');return `<option value="${value}">${new Date(+year,+month-1,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</option>`}).join('');select.value=values.includes(current)?current:'';};
  const filtered=()=>{const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase(),category=$('#workFilterCategory')?.value||'',period=$('#workFilterPeriod')?.value||'';return data.work.map((row,index)=>({row,index})).filter(({row})=>{const date=parseDate(row[0]),month=Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;return(!category||row[1]===category)&&(!period||month===period)&&(!search||row.join(' ').toLowerCase().includes(search));}).sort((a,b)=>parseDate(b.row[0])-parseDate(a.row[0]));};
  const renderWork=()=>{periods();if(window.__opsRenderFilteredWorkPage){window.__opsRenderFilteredWorkPage();return;}const rows=$('#workRows');if(!rows)return;const list=filtered();rows.innerHTML=list.length?list.map(({row,index})=>`<tr><td>${esc(row[0])}</td><td><span class="work-category">${esc(row[1])}</span></td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td><button class="edit-row" data-edit="work:${index}">Edit</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">Tidak ada laporan yang sesuai dengan filter.</td></tr>';const result=$('#workFilterResult');if(result)result.textContent=`Menampilkan ${list.length} dari ${data.work.length} laporan`;};
  window.__opsApplyWorkFilter=()=>{renderWork();setTimeout(renderWork,0);};
  const printWork=()=>{const list=filtered(),period=$('#workFilterPeriod')?.selectedOptions?.[0]?.textContent||'Semua periode',category=$('#workFilterCategory')?.value||'Semua kategori';const rows=list.map(({row},index)=>{const d=parseDate(row[0]),month=Number.isNaN(d.getTime())?'—':d.toLocaleDateString('id-ID',{month:'short',year:'2-digit'});return `<tr><td>${index+1}</td><td>${esc(month)}</td><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td></tr>`}).join('')||'<tr><td colspan="7">Tidak ada data sesuai filter.</td></tr>';const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laporan Pekerjaan</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:8pt Arial;color:#000}h1{text-align:center;font-size:15pt;margin:0 0 2mm}p{text-align:center;margin:0 0 5mm}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #222;padding:1.4mm;vertical-align:top;overflow-wrap:anywhere}th{background:#c9c9c9;text-align:center;font-weight:700}th:nth-child(1){width:5%}th:nth-child(2){width:8%}th:nth-child(3){width:10%}th:nth-child(4){width:10%}th:nth-child(5){width:22%}th:nth-child(6),th:nth-child(7){width:22.5%}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><h1>LAPORAN PEKERJAAN</h1><p><b>Periode:</b> ${esc(period)} &nbsp; | &nbsp; <b>Kategori:</b> ${esc(category)}</p><table><thead><tr><th>No.</th><th>Bulan</th><th>Tanggal</th><th>Kategori</th><th>Judul</th><th>Detail Permasalahan</th><th>Solusi</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);win.document.close();setTimeout(()=>win.print(),250);};
  const showSavedTokenState=state=>{const panel=$('#workSheetSync'),input=$('#workSheetToken');panel?.classList.toggle('connection-ready',Boolean(state?.configured));if(input&&state?.configured){input.value='';input.placeholder='✓ Token tersimpan di database lokal';}status(state?.configured?(state.lastSyncAt?`Token tersimpan · sinkron terakhir ${new Date(state.lastSyncAt).toLocaleString('id-ID')}`:'Token tersimpan di database lokal. Koneksi siap digunakan.'):'Masukkan token lalu simpan koneksi.');};
  const saveConfig=async()=>{const endpoint=$('#workSheetEndpoint').value.trim(),token=$('#workSheetToken').value.trim();if(!isWorkWebApp(endpoint))throw new Error('Gunakan URL Web App yang berakhiran /exec, bukan URL Library (/macros/library/).');const result=await call('/api/work/config',{method:'POST',body:JSON.stringify({endpoint,token})});if(token)sessionStorage.setItem(workTokenSessionKey,token);showSavedTokenState(result.state);return result;};
  const pull=async()=>{
    const button=$('#workSheetPull');if(button.disabled)return;button.disabled=true;
    reportDiagnostic('work','syncing');
    try{
      status('Mengambil laporan dari spreadsheet...');
      const result=await window.opsRunServerSync('/api/work/sync');
      reportDiagnostic('work','saved',result.rows);
      status(`${result.rows} laporan dibaca dan tersimpan di database.`);toast('Laporan pekerjaan berhasil dimuat dari spreadsheet.');
    }catch(error){reportDiagnostic('work','failed');status(`Gagal: ${error.message}`);toast('Sinkronisasi laporan pekerjaan gagal. Data sebelumnya dipertahankan.');}
    finally{button.disabled=false;}
  };
  const push=async(silent=false)=>{try{const result=await call('/api/work/push',{method:'POST',body:'{}'});status(`${result.written} laporan dikirim ke spreadsheet.`);if(!silent)toast('Laporan pekerjaan berhasil dikirim ke spreadsheet.');}catch(error){status(`Gagal: ${error.message}`);if(!silent)toast('Pengiriman laporan pekerjaan gagal.');}};
  $('#workSheetSave')?.addEventListener('click',()=>saveConfig().catch(error=>status(`Gagal: ${error.message}`)));
  $('#workSheetPull')?.addEventListener('click',pull);$('#workSheetPush')?.addEventListener('click',push);$('#workPrintFiltered')?.addEventListener('click',printWork);
  $('#printAll')?.addEventListener('click',event=>{if(!$('#work')?.classList.contains('active-page'))return;event.preventDefault();event.stopImmediatePropagation();printWork();},true);
  ['workFilterSearch','workFilterCategory','workFilterPeriod'].forEach(id=>$('#'+id)?.addEventListener(id==='workFilterSearch'?'input':'change',renderWork));
  document.addEventListener('click',event=>{if(!event.target.closest('#saveEntry')||$('#modal')?.dataset.module!=='work')return;setTimeout(()=>push(true),100);});
  $('#workImportInput')?.addEventListener('change',()=>setTimeout(()=>push(true),500));
  const baseRender=render;render=(...args)=>{const output=baseRender(...args);setTimeout(()=>{renderWork();addMonthlyParaf();},0);return output;};
  call('/api/work/status').then(result=>{const state=result.state;if(state.endpoint&&isWorkWebApp(state.endpoint))$('#workSheetEndpoint').value=state.endpoint;else if(state.endpoint){$('#workSheetEndpoint').value=defaultWorkEndpoint;status('URL Library lama terdeteksi dan diganti dengan URL Web App /exec. Masukkan token lalu simpan koneksi.');return;}showSavedTokenState(state);}).catch(error=>status(`Database lokal belum siap: ${error.message}`));
  const style=document.createElement('style');style.id='ops-work-report-style';style.textContent='.work-sheet-sync{margin:0 0 14px;border:1px solid #d8e4f4;border-radius:13px;background:linear-gradient(135deg,#fbfdff,#f3f8ff)}.work-sheet-sync.connection-ready{border-color:#9ed8bd;background:linear-gradient(135deg,#fbfffd,#effbf4)}.work-sheet-sync summary{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;padding:12px 15px;cursor:pointer;color:#173c73}.spreadsheet-logo{display:inline-grid!important;place-items:center;width:25px;height:25px;color:#188038}.spreadsheet-logo svg{width:23px;height:23px;fill:#dff5e6;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.work-sheet-sync.connection-ready .spreadsheet-logo{color:#137a46}.work-sheet-sync summary small{grid-column:2;color:#6d7f9c;font-weight:500}.work-sheet-sync-body{display:grid;grid-template-columns:minmax(250px,1fr) minmax(190px,.6fr) auto;gap:10px;align-items:end;padding:0 15px 15px}.work-sheet-sync label,.filter label,.temperature-sheet-grid label{display:grid;gap:5px;font-size:12px;font-weight:700;color:#465977}.work-sheet-sync input,.filter input,.filter select{min-height:39px;padding:8px 10px;border:1px solid #cdd9ea;border-radius:8px;background:#fff;font:inherit}.work-sheet-sync input::placeholder{color:#16824f;opacity:1}.work-sheet-buttons,.temperature-sheet-buttons{display:flex;gap:8px;flex-wrap:wrap}.work-sheet-buttons button,.temperature-sheet-buttons button,.filter button{min-height:39px;white-space:nowrap}.temperature-sync-description{margin:0;padding:0 15px 12px;color:#51627d;line-height:1.5}.temperature-sheet-grid{display:grid;grid-template-columns:repeat(2,minmax(220px,1fr));gap:10px;padding:0 15px 15px;align-items:end}.temperature-sheet-auto{display:flex!important;grid-template-columns:none!important;align-items:center;gap:7px;padding:9px 0}.temperature-sheet-auto input{min-height:auto!important;width:auto}.temperature-sheet-buttons{justify-content:flex-end}.work-category{display:inline-block;padding:4px 8px;border-radius:999px;background:#edf4ff;color:#28559d;font-size:12px;font-weight:700}.filter{display:flex!important;align-items:end!important;gap:10px!important;flex-wrap:wrap}.filter label:first-child{min-width:220px;flex:1}@media(max-width:850px){.work-sheet-sync-body,.temperature-sheet-grid{grid-template-columns:1fr}.work-sheet-buttons button,.temperature-sheet-buttons button{flex:1}}#monthlyTemperature .paraf-img{display:block;max-width:8mm!important;max-height:3.5mm!important;width:auto!important;height:auto!important;object-fit:contain;margin:auto}@media print{#monthlyTemperature .paraf-img{max-width:7mm!important;max-height:3mm!important}}';document.head.append(style);
  renderWork();addMonthlyParaf();
}
queueMicrotask(installMonthlyParafAndWorkReport);

// Pengaturan warna khusus cetak laporan pekerjaan. Disimpan lokal bersama
// preferensi OPS Report agar tidak hilang saat halaman dimuat ulang.
function installWorkPrintPresentation(){
  const work=$('#work'),filter=work?.querySelector('.filter');
  if(!work||!filter){setTimeout(installWorkPrintPresentation,0);return;}
  if($('#workPrintColors'))return;
  const parseDate=value=>{const text=String(value||'').trim(),numeric=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);const named=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+(\d{4})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11};return named?new Date(+named[3],months[named[2].toLowerCase().slice(0,3)],+named[1]):new Date('invalid');};
  const storageKey='ops-work-print-colors';
  const validColor=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value):fallback;
  const readColors=()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
      return {title:validColor(saved.title,'#ffffff'),header:validColor(saved.header,'#c9c9c9'),body:validColor(saved.body,'#ffffff')};
    }catch(_){return {title:'#ffffff',header:'#c9c9c9',body:'#ffffff'};}
  };
  const initial=readColors();
  const printButton=$('#workPrintFiltered');
  printButton?.insertAdjacentHTML('beforebegin',`<fieldset id="workPrintColors" class="work-print-colors"><legend>Warna tabel cetak</legend><label>Header tabel<input id="workPrintHeaderColor" type="color" value="${initial.header}" title="Warna untuk No., Bulan, Tanggal, Judul, Detail Permasalahan, dan Solusi"></label><label>Isi tabel<input id="workPrintBodyColor" type="color" value="${initial.body}" title="Warna seluruh isi tabel"></label></fieldset>`);
  const saveColors=()=>{
    const colors={title:'#ffffff',header:validColor($('#workPrintHeaderColor')?.value,'#c9c9c9'),body:validColor($('#workPrintBodyColor')?.value,'#ffffff')};
    localStorage.setItem(storageKey,JSON.stringify(colors));
  };
  ['workPrintHeaderColor','workPrintBodyColor'].forEach(id=>$('#'+id)?.addEventListener('input',saveColors));
  const printStyledWork=()=>{
    const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase();
    const category=$('#workFilterCategory')?.value||'';
    const periodValue=$('#workFilterPeriod')?.value||'';
    const list=(data.work||[]).map((row,index)=>({row,index})).filter(({row})=>{
      const date=parseDate(row[0]);
      const month=Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
      return (!category||row[1]===category)&&(!periodValue||month===periodValue)&&(!search||row.join(' ').toLowerCase().includes(search));
    }).sort((a,b)=>parseDate(b.row[0])-parseDate(a.row[0]));
    const period=$('#workFilterPeriod')?.selectedOptions?.[0]?.textContent||'Semua periode';
    const categoryLabel=category||'Semua kategori';
    const rows=list.map(({row},index)=>{
      const date=parseDate(row[0]);
      const month=Number.isNaN(date.getTime())?'—':date.toLocaleDateString('id-ID',{month:'short',year:'2-digit'});
      return `<tr><td>${index+1}</td><td>${esc(month)}</td><td>${esc(row[0])}</td><td>${esc(row[1])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td></tr>`;
    }).join('')||'<tr><td colspan="7" class="empty">Tidak ada data sesuai filter.</td></tr>';
    const colors=readColors();
    const win=open('','_blank');
    if(!win){toast('Izinkan pop-up browser untuk mencetak.');return;}
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laporan Pekerjaan</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:8.3pt Arial;color:#000}.report-title{background:${colors.title};border:1px solid #222;padding:3mm 4mm;margin:0 0 3mm;text-align:center}h1{font-size:15pt;margin:0 0 1.4mm}p{margin:0;font-size:8.5pt}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #222;padding:1.4mm;vertical-align:top;overflow-wrap:anywhere;background:${colors.body}}th{background:${colors.header};text-align:center;font-weight:700}th:nth-child(1),td:nth-child(1){width:4.5%;text-align:center;vertical-align:middle;font-size:7pt;padding:1mm .5mm;white-space:nowrap}th:nth-child(2){width:8%}th:nth-child(3){width:10%}th:nth-child(4){width:10%}th:nth-child(5){width:22%}th:nth-child(6),th:nth-child(7){width:22.75%}.empty{text-align:center!important;font-size:8pt!important}tr{break-inside:avoid}tbody tr:nth-child(50n+1):not(:first-child){break-before:page}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><section class="report-title"><h1>LAPORAN PEKERJAAN</h1><p><b>Periode:</b> ${esc(period)} &nbsp; | &nbsp; <b>Kategori:</b> ${esc(categoryLabel)}</p></section><table><thead><tr><th>No.</th><th>Bulan</th><th>Tanggal</th><th>Kategori</th><th>Judul</th><th>Detail Permasalahan</th><th>Solusi</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    win.document.close();setTimeout(()=>win.print(),250);
  };
  // Listener capture mencegah template cetak lama terbuka sebelum format baru.
  printButton?.addEventListener('click',event=>{event.preventDefault();event.stopImmediatePropagation();printStyledWork();},true);
  const style=document.createElement('style');
  style.id='ops-work-print-colors-style';
  style.textContent='.work-print-colors{display:flex;align-items:center;gap:7px;margin:0;padding:6px 9px;border:1px solid #d4dfef;border-radius:9px;background:#f8fbff}.work-print-colors legend{padding:0 3px;font-size:11px;font-weight:800;color:#465977}.work-print-colors label{display:flex!important;align-items:center;gap:4px;min-width:auto!important;flex:none!important;font-size:11px!important}.work-print-colors input[type="color"]{width:29px!important;min-height:29px!important;padding:2px!important;border-radius:6px!important;cursor:pointer}@media(max-width:850px){.work-print-colors{width:100%;justify-content:flex-start}}';
  document.head.append(style);
}
queueMicrotask(installWorkPrintPresentation);

// Filter laporan pekerjaan harus selalu merender ulang isi tabel. Handler ini
// bersifat delegasi sehingga tetap aktif jika halaman/modul dirender kembali.
// Pagination khusus di bawah sudah menangani filter ini secara tersegmentasi.
// Penanda dipasang sebelum queueMicrotask berjalan agar renderer lama tidak
// pernah menulis seluruh ratusan baris kembali saat pengguna berpindah halaman.
window.__opsUsePagedWorkTable=true;
function installReliableWorkFilters(){
  if(window.__opsUsePagedWorkTable)return;
  let tableObserver=null,queued=false;
  // Parser mandiri: laporan lama menggunakan "16 Nov 2026", sedangkan hasil
  // sinkronisasi dapat menggunakan "16/11/2026". Jangan bergantung pada
  // parser milik modul lain karena setiap modul dimuat terpisah.
  const parseWorkDate=value=>{
    const text=String(value||'').trim();
    const numeric=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);
    const words=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(\d{4})$/i);
    const months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};
    return words?new Date(+words[3],months[words[2].toLowerCase().slice(0,3)],+words[1]):new Date(text);
  };
  const renderFilteredRows=()=>{
    const tableBody=$('#workRows');
    if(!tableBody)return;
    const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase();
    const category=$('#workFilterCategory')?.value||'';
    const period=$('#workFilterPeriod')?.value||'';
    const records=(data.work||[]).map((row,index)=>({row,index})).filter(({row})=>{
      const date=parseWorkDate(row[0]);
      const rowPeriod=Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
      return (!category||row[1]===category)&&(!period||rowPeriod===period)&&(!search||row.join(' ').toLowerCase().includes(search));
    }).sort((a,b)=>parseWorkDate(b.row[0])-parseWorkDate(a.row[0]));
    // Render lama menjalankan ulang render() setelah event filter. Hindari
    // penulisan ulang jika tabel sudah benar agar observer tidak berputar.
    const expected=records.map(({index})=>String(index)).join('|');
    const actual=[...tableBody.querySelectorAll('[data-edit^="work:"]')].map(button=>button.dataset.edit.split(':')[1]).join('|');
    const hasEmpty=Boolean(tableBody.querySelector('.empty'));
    if(actual===expected&&(records.length>0||hasEmpty)){
      const existingCount=$('#workFilterResult');
      if(existingCount)existingCount.textContent=`Menampilkan ${records.length} dari ${(data.work||[]).length} laporan`;
      return;
    }
    tableBody.innerHTML=records.length?records.map(({row,index})=>`<tr><td>${esc(row[0])}</td><td><span class="work-category">${esc(row[1])}</span></td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td><button class="edit-row" data-edit="work:${index}">Edit</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">Tidak ada laporan yang sesuai dengan filter.</td></tr>';
    const count=$('#workFilterResult');
    if(count)count.textContent=`Menampilkan ${records.length} dari ${(data.work||[]).length} laporan`;
  };
  const isWorkFilter=target=>['workFilterSearch','workFilterCategory','workFilterPeriod'].includes(target?.id);
  const applyAfterPageRender=()=>{
    if(queued)return;
    queued=true;
    requestAnimationFrame(()=>{queued=false;renderFilteredRows();});
  };
  const bindDirect=()=>{
    const filter=$('#work .filter');
    if(!filter)return;
    if(!$('#workFilterResult'))filter.insertAdjacentHTML('beforeend','<span id="workFilterResult" class="work-filter-result" aria-live="polite"></span>');
    $('#workFilterSearch').oninput=applyAfterPageRender;
    $('#workFilterCategory').onchange=applyAfterPageRender;
    $('#workFilterPeriod').onchange=applyAfterPageRender;
    applyAfterPageRender();
    const body=$('#workRows');
    if(body&&body!==tableObserver?.target){
      tableObserver?.observer.disconnect();
      const observer=new MutationObserver(()=>applyAfterPageRender());
      observer.observe(body,{childList:true,subtree:true});
      tableObserver={target:body,observer};
    }
  };
  // Handler langsung diperlukan karena modul lama memasang ulang render tabel.
  // Delegasi tetap dipakai sebagai lapisan cadangan untuk elemen yang dibuat ulang.
  document.addEventListener('input',event=>{if(isWorkFilter(event.target))applyAfterPageRender();});
  document.addEventListener('change',event=>{if(isWorkFilter(event.target))applyAfterPageRender();});
  bindDirect();
  const filter=$('#work .filter');
  if(filter)new MutationObserver(bindDirect).observe(filter,{childList:true,subtree:true});
  const style=document.createElement('style');style.id='ops-work-filter-result-style';style.textContent='.work-filter-result{align-self:center;color:#55708f;font-size:12px;font-weight:700;white-space:nowrap}';document.head.append(style);
}
queueMicrotask(installReliableWorkFilters);

// Pagination Laporan Pekerjaan memakai daftar yang sudah difilter. Paginator
// generik lama membaca semua data sehingga jumlah halamannya salah saat
// kategori/periode aktif.
function installFilteredWorkPagination(){
  const section=$('#work'),oldBody=$('#workRows');
  if(!section||!oldBody||section.dataset.filteredPagerReady)return;
  section.dataset.filteredPagerReady='1';
  // Lepas observer paginator generik yang menempel pada tbody lama agar tidak
  // bisa menimpa tabel hasil filter.
  const body=oldBody.cloneNode(false);oldBody.replaceWith(body);
  let page=1,scheduled=false,searchTimer=0;
  const pageSize=50;
  const parseDate=value=>{
    const text=String(value||'').trim(),numeric=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);
    const words=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(\d{4})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};
    return words?new Date(+words[3],months[words[2].toLowerCase().slice(0,3)],+words[1]):new Date(text);
  };
  const filtered=()=>{
    const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase(),category=$('#workFilterCategory')?.value||'',period=$('#workFilterPeriod')?.value||'';
    return (data.work||[]).map((row,index)=>({row,index})).filter(({row})=>{
      const date=parseDate(row[0]),stamp=Number.isNaN(date)?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
      return (!category||row[1]===category)&&(!period||stamp===period)&&(!search||row.join(' ').toLowerCase().includes(search));
    }).sort((a,b)=>parseDate(b.row[0])-parseDate(a.row[0]));
  };
  const render=()=>{
    const list=orderedReportRows('work',filtered()),totalPages=Math.max(1,Math.ceil(list.length/pageSize));
    page=Math.min(Math.max(1,page),totalPages);
    const first=(page-1)*pageSize,shown=list.slice(first,first+pageSize);
    const signature=JSON.stringify(shown);
    const expected=shown.map(({index})=>String(index)).join('|');
    const actual=[...body.querySelectorAll('[data-edit^="work:"]')].map(button=>button.dataset.edit.split(':')[1]).join('|');
    const hasEmpty=Boolean(body.querySelector('.empty'));
    if(signature!==body.workSignature||actual!==expected||(!shown.length&&!hasEmpty))body.innerHTML=shown.length?shown.map(({row,index})=>`<tr><td>${esc(row[0])}</td><td><span class="work-category">${esc(row[1])}</span></td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td><td><button class="edit-row" data-edit="work:${index}">Edit</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">Tidak ada laporan yang sesuai dengan filter.</td></tr>';
    body.workSignature=signature;
    const result=$('#workFilterResult');
    if(result)result.textContent=list.length?`Menampilkan ${first+1}–${first+shown.length} dari ${list.length} laporan`:'Menampilkan 0 dari 0 laporan';
    section.querySelector('.work-filter-pagination')?.remove();
    if(totalPages>1){
      const nav=document.createElement('nav');nav.className='data-pagination work-filter-pagination';nav.setAttribute('aria-label','Navigasi halaman laporan pekerjaan');
      const pages=[...new Set([1,2,page-1,page,page+1,totalPages-1,totalPages].filter(item=>item>=1&&item<=totalPages))].sort((a,b)=>a-b);
      nav.innerHTML=`<button type="button" data-work-filter-page="${page-1}" ${page===1?'disabled':''}>‹ Sebelumnya</button>${pages.map((number,index)=>`${index&&number-pages[index-1]>1?'<span class="pagination-ellipsis">…</span>':''}<button type="button" data-work-filter-page="${number}" class="${number===page?'active':''}" aria-label="Halaman ${number}">${number}</button>`).join('')}<button type="button" data-work-filter-page="${page+1}" ${page===totalPages?'disabled':''}>Berikutnya ›</button>`;
      section.querySelector('.table-wrap')?.after(nav);
    }
  };
  const schedule=()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;render();});};
  // Filter lama juga dipanggil dari atribut inline pada kontrol. Setelah pager
  // siap, arahkan panggilan itu ke renderer halaman ini agar tidak kembali
  // membuat DOM untuk seluruh daftar laporan.
  window.__opsApplyWorkFilter=()=>{page=1;render();};
  window.__opsRenderFilteredWorkPage=()=>render();
  opsTableSort.bind('workRows',window.__opsApplyWorkFilter);
  document.addEventListener('input',event=>{if(event.target?.id==='workFilterSearch'){page=1;event.stopImmediatePropagation();clearTimeout(searchTimer);if(data.work.length<=pageSize)render();else searchTimer=setTimeout(render,140);}},true);
  document.addEventListener('change',event=>{if(['workFilterCategory','workFilterPeriod'].includes(event.target?.id)){page=1;event.stopImmediatePropagation();render();}},true);
  document.addEventListener('click',event=>{const button=event.target.closest('[data-work-filter-page]');if(!button||button.disabled)return;event.preventDefault();event.stopImmediatePropagation();event.stopPropagation();page=Number(button.dataset.workFilterPage)||1;render();},true);
  new MutationObserver(schedule).observe(body,{childList:true});
  const style=document.createElement('style');style.id='ops-work-filter-pagination-style';style.textContent='#work .data-pagination:not(.work-filter-pagination){display:none!important}#work .work-filter-pagination{display:flex!important}.work-filter-pagination .pagination-ellipsis{display:inline-grid;place-items:center;width:28px}';document.head.append(style);
  render();
}
queueMicrotask(installFilteredWorkPagination);

// Aplikasi ini dipakai secara lokal pada perangkat admin. Simpan sesi di
// localStorage agar restart server/tab tidak kembali ke login. Logout tetap
// disengaja: penanda pause membuat halaman login tetap tampil sampai masuk lagi.
function installLocalAdminAutoLogin(){
  const sessionKey='ops-report-session',pauseKey='ops-report-local-login-paused';
  const readUsers=()=>{try{return JSON.parse(localStorage.getItem('ops-report-login-users')||'[]')}catch{return[]}};
  const validSession=()=>{try{return JSON.parse(localStorage.getItem(sessionKey)||'null')}catch{return null}};
  const enter=()=>{
    const session=validSession();
    if(!session?.username||localStorage.getItem(pauseKey)==='1')return;
    sessionStorage.setItem('opsAuth',JSON.stringify(session));
    $('#login')?.classList.add('hidden');
    $('#app')?.classList.remove('hidden');
    window.dispatchEvent(new Event('ops:session-restored'));
  };
  if(!validSession()&&localStorage.getItem(pauseKey)!=='1'){
    const users=readUsers();
    const admin=users.find(user=>user.role==='Administrator')||users[0];
    if(admin?.username){
      const session=JSON.stringify({username:admin.username});
      localStorage.setItem(sessionKey,session);
      sessionStorage.setItem('opsAuth',session);
    }
  }
  $('#logout')?.addEventListener('click',()=>localStorage.setItem(pauseKey,'1'),true);
  $('#loginBtn')?.addEventListener('click',()=>{
    // Jalankan setelah validasi kredensial milik login handler selesai.
    setTimeout(()=>{if(localStorage.getItem(sessionKey))localStorage.removeItem(pauseKey);},0);
  });
  enter();
}
queueMicrotask(installLocalAdminAutoLogin);

/* Receipt attachments are uploaded separately from application state so a
   photo never inflates the MySQL JSON state or blocks normal save/sync. OCR is
   loaded only after the user asks to read a receipt. */
function installReimbursementReceiptUpload(){
  const maxInputBytes=12*1024*1024;
  const receiptCode=modal=>String(modal.querySelector('#rblNumber')?.value||modal.dataset.receiptCode||modal.querySelector('h3')?.textContent.match(/RB-\d{4}-\d+/)?.[0]||'').trim();
  const generatedCode=()=>`RB-${new Date().getFullYear()}-${String((data.reimburse||[]).length+1).padStart(3,'0')}`;
  const setStatus=(modal,message)=>{const node=modal.querySelector('.receipt-upload-status');if(node)node.textContent=message;};
  const fileToData=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('Foto tidak dapat dibaca.'));reader.onload=()=>resolve(String(reader.result));reader.readAsDataURL(blob);});
  const compactImage=async file=>{
    if(!file?.type.startsWith('image/'))throw new Error('Pilih foto struk berformat gambar (JPG, PNG, atau foto kamera).');
    if(file.size>maxInputBytes)throw new Error('Foto awal maksimal 12 MB. Ambil foto ulang dengan resolusi lebih kecil.');
    const source=URL.createObjectURL(file);
    try{
      const image=typeof createImageBitmap==='function'?await createImageBitmap(file):await new Promise((resolve,reject)=>{const fallback=new Image();fallback.onload=()=>resolve(fallback);fallback.onerror=()=>reject(new Error('Format foto tidak didukung browser. Gunakan JPG atau PNG.'));fallback.src=source;}),scale=Math.min(1,1600/Math.max(image.width,image.height));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext('2d',{alpha:false}).drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));
      image.close?.();
      if(!blob||blob.size>2*1024*1024)throw new Error('Foto masih terlalu besar setelah dikompresi. Gunakan foto yang lebih dekat atau lebih terang.');
      return blob;
    }finally{URL.revokeObjectURL(source);}
  };
  const upload=async modal=>{
    const pending=modal._receiptBlob;if(!pending)return;
    const id=receiptCode(modal);if(!/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(id))throw new Error('Isi nomor reimbursement terlebih dahulu sebelum menyimpan struk.');
    const panel=modal.querySelector('.receipt-upload');panel?.classList.add('working');setStatus(modal,'Menyimpan foto struk dengan aman…');
    try{
      const response=await fetch('/api/reimbursements/receipt',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,filename:`${id}-struk.jpg`,mimeType:'image/jpeg',data:await fileToData(pending)})});
      const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||'Foto struk gagal disimpan.');
      modal._receiptBlob=null;setStatus(modal,'Foto struk tersimpan di database lokal.');
    }finally{panel?.classList.remove('working');}
  };
  const numberFromText=text=>{const lines=String(text||'').split(/\n+/).map(line=>line.trim()).filter(Boolean);const totalLine=[...lines].reverse().find(line=>/(grand\s*total|total\s*(bayar|akhir|harga)?|jumlah\s*bayar)/i.test(line));const source=totalLine||lines.slice(-8).join(' ');const values=[...source.matchAll(/(?:rp\.?\s*)?([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]{4,})/gi)].map(match=>Number(match[1].replace(/[^0-9]/g,''))).filter(value=>value>0);return values.at(-1)||0;};
  const readReceipt=async modal=>{
    const blob=modal._receiptBlob;if(!blob)throw new Error('Pilih foto struk terlebih dahulu.');
    const panel=modal.querySelector('.receipt-upload');panel?.classList.add('working');setStatus(modal,'Menyiapkan pembaca struk (hanya saat digunakan)…');
    let worker;
    try{
      const {createWorker}=await import('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js');
      worker=await createWorker('eng');setStatus(modal,'Membaca teks pada struk…');
      const result=await worker.recognize(blob);const text=result?.data?.text||'',amount=numberFromText(text);
      const date=text.match(/\b(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\b/)?.[1];
      const amountInput=modal.querySelector('[data-rb-amount],[data-rbl-amount]');if(amount&&amountInput)amountInput.value=String(amount);
      if(date)setStatus(modal,`Teks terbaca. Total ${amount?`Rp${amount.toLocaleString('id-ID')}`:'tidak terdeteksi'}${date?`, tanggal ${date}`:''}. Periksa sebelum simpan.`);
      else setStatus(modal,`Teks terbaca. Total ${amount?`Rp${amount.toLocaleString('id-ID')}`:'belum terdeteksi'} — periksa dan isi manual bila perlu.`);
    }finally{await worker?.terminate?.();panel?.classList.remove('working');}
  };
  const enhance=modal=>{
    if(!modal||(!modal.matches('.rb-letter-modal')&&modal.id!=='finalReimbursementModal')||modal.dataset.receiptReady)return;
    modal.dataset.receiptReady='1';modal.dataset.receiptCode=receiptCode(modal)||generatedCode();
    const items=modal.querySelector('.rb-letter-items,.reimbursement-items');if(!items)return;
    items.insertAdjacentHTML('beforebegin',`<section class="receipt-upload"><div class="receipt-upload-head"><div><h4>Foto struk</h4><p>Pilih file dari desktop, atau gunakan kamera langsung di HP. Foto diperkecil di perangkat Anda sebelum disimpan.</p></div></div><div class="receipt-upload-actions"><label class="outline">Pilih foto<input data-receipt-source="file" type="file" accept="image/*"></label><label class="outline receipt-camera">Foto kamera<input data-receipt-source="camera" type="file" accept="image/*" capture="environment"></label><button type="button" class="outline" id="rblReadReceipt" disabled>Baca otomatis</button></div><small class="receipt-upload-status">Pilih foto struk terlebih dahulu.</small><img class="receipt-preview" alt="Pratinjau foto struk"></section>`);
    const inputs=[...modal.querySelectorAll('[data-receipt-source]')],readButton=modal.querySelector('#rblReadReceipt'),preview=modal.querySelector('.receipt-preview');
    const existing=receiptCode(modal);if(!modal.dataset.newLetter&&/^[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/.test(existing)){preview.src=`/api/reimbursements/${encodeURIComponent(existing)}/receipt`;preview.onload=()=>{preview.classList.add('visible');setStatus(modal,'Foto struk tersimpan di database lokal.');};}
    inputs.forEach(input=>input.onchange=async()=>{try{const file=input.files?.[0];if(!file)return;modal._receiptBlob=await compactImage(file);preview.src=URL.createObjectURL(modal._receiptBlob);preview.classList.add('visible');readButton.disabled=false;setStatus(modal,'Foto siap dibaca. Klik Baca otomatis untuk mengisi total, lalu Simpan.');}catch(error){input.value='';readButton.disabled=true;setStatus(modal,error.message);toast(error.message);}});
    readButton.onclick=()=>readReceipt(modal).catch(error=>{setStatus(modal,`Tidak dapat membaca otomatis: ${error.message}`);toast('Pembacaan struk gagal; periksa koneksi lalu coba lagi, atau isi manual.');});
    ['#rblSave','#rblPrint','#rbSave'].forEach(selector=>{const button=modal.querySelector(selector),original=button?.onclick;if(!button||!original)return;button.onclick=async()=>{try{await upload(modal);}catch(error){setStatus(modal,error.message);toast(error.message);return;}return original();};});
  };
  new MutationObserver(()=>document.querySelectorAll('.rb-letter-modal,#finalReimbursementModal').forEach(enhance)).observe(document.body,{childList:true,subtree:true});
  document.querySelectorAll('.rb-letter-modal,#finalReimbursementModal').forEach(enhance);
}
queueMicrotask(installReimbursementReceiptUpload);

/* Format cetak absensi mengikuti lembar DAILY ATTENDANCE operasional:
   empat kolom tetap, satu baris per tanggal, dan tanpa kolom status yang
   membuat hasil cetak melebar atau sulit dibaca. */
function installReferenceAttendancePrint(){
  const parseDate=value=>{const raw=String(value||'').trim(),numeric=raw.match(/^(\d{1,2})\/(\d{1,2})\/(20\d{2})$/),words=raw.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)[a-z]*\s+(20\d{2})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);if(words)return new Date(+words[3],months[words[2].toLowerCase().slice(0,3)],+words[1]);return new Date(raw);};
  const time=value=>{const match=String(value||'').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);return match?`${match[1].padStart(2,'0')}:${match[2]}:${match[3]||'00'}`:'';};
  const markerMap=()=>{try{return JSON.parse(localStorage.getItem('ops-attendance-day-markers')||'{}')}catch{return{}}};
  const print=()=>{
    const section=$('#attendance'),month=Number(section?.querySelector('[data-period-month="attendance"]')?.value??new Date().getMonth()),year=Number(section?.querySelector('[data-period-year="attendance"]')?.value??new Date().getFullYear()),search=section?.querySelector('[data-list-search="attendance"]')?.value.trim().toLowerCase()||'',records=data.attendance.map(row=>({row,date:parseDate(row[1])})).filter(item=>!Number.isNaN(item.date)&&item.date.getFullYear()===year&&item.date.getMonth()===month),employee=records.find(item=>item.row[0]?.toLowerCase().includes(search))?.row[0]||records.find(item=>item.row[0])?.row[0]||'',firstName=String(employee||'').trim().split(/\s+/)[0]||'-',byDay=new Map(records.filter(item=>item.row[0]===employee).map(item=>[item.date.getDate(),item.row])),markers=markerMap(),lastDay=new Date(year,month+1,0).getDate();
    const rows=Array.from({length:lastDay},(_,offset)=>{const day=offset+1,date=new Date(year,month,day),key=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`,record=byDay.get(day),marker=markers[key]||window.opsIndonesianHolidays?.[key],leave=marker?.kind==='leave'||/^(izin|cuti)\b/i.test(String(record?.[2]||''))||/^(izin|cuti)\b/i.test(String(record?.[3]||''))||/^(izin|cuti)\b/i.test(String(record?.[4]||'')),holiday=marker?.kind==='holiday'||[0,6].includes(date.getDay()),klass=leave?'leave':holiday?'holiday':'',dateText=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      if(leave){const reason=String(marker?.reason||marker?.inText||record?.[2]||'IZIN').toUpperCase();return `<tr class="${klass}"><td>${esc(firstName)}</td><td>${dateText}</td><td colspan="2" class="leave-reason">${esc(reason)}</td></tr>`;}
      return `<tr class="${klass}"><td>${esc(firstName)}</td><td>${dateText}</td><td>${esc(time(record?.[2]))}</td><td>${esc(time(record?.[3]))}</td></tr>`;
    }).join('');
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Daily Attendance</title><style>@page{size:A4 portrait;margin:12mm 13mm}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff;color:#000;font-family:Arial,Helvetica,sans-serif}body{font-size:10.3pt}h1{margin:0 0 1.8mm;text-align:center;font-size:12pt;letter-spacing:.2px}table{width:100%;border-collapse:collapse;table-layout:fixed}col{width:25%}th,td{border:1px solid #000;padding:1mm 1.2mm;height:7mm;text-align:center;vertical-align:middle;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}th{font-weight:400;background:#fff}.holiday td{background:#ff1717!important}.leave td{background:#fff900!important;font-weight:700}.leave-reason{font-weight:700;letter-spacing:.1px;white-space:normal!important;overflow-wrap:anywhere}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><h1>DAILY ATTENDANCE</h1><table><colgroup><col><col><col><col></colgroup><thead><tr><th>First Name</th><th>Record Date</th><th>Earliest Time</th><th>Latest Time</th></tr></thead><tbody>${rows}</tbody></table><script>addEventListener('load',()=>{const usable=1045,height=document.body.getBoundingClientRect().height;if(height>usable)document.body.style.zoom=String(Math.max(.82,usable/height));})<\/script></body></html>`);
    win.document.close();win.onafterprint=()=>setTimeout(()=>win.close(),120);setTimeout(()=>win.print(),280);
  };
  const top=$('#printAll');if(top)top.onclick=()=>{const active=$('.report-page.active-page')?.id;if(active==='attendance')return print();if(active==='server')return $('#serverActionPanel [data-server-command="print"]')?.click();return printDoc(active);};
}
queueMicrotask(installReferenceAttendancePrint);

/* Import Daily Attendance accepts the legacy XLS exports from the attendance
   machine.  These exports may have a title row before the header and may put
   a leave reason in the time column, so a generic fixed-row parser loses data. */
function reportDiagnostic(module,stage,parsed){
  window.dispatchEvent(new CustomEvent('ops:diagnosis',{detail:{module,stage,parsed}}));
}

function installDailyAttendanceImporter(){
  const input=$('#attendanceImportFile');if(!input)return;
  input.accept='.xls,.xlsx,.csv';input.multiple=true;
  if(!window.__opsAttendanceArchiveSummary){
    window.__opsAttendanceArchiveSummary=true;
    const summary=document.createElement('p');summary.id='attendanceArchiveSummary';summary.className='attendance-archive-summary';summary.setAttribute('aria-live','polite');
    $('#attendance .section-title')?.after(summary);
    const update=()=>{const rows=data.attendance||[],periods=new Set(rows.map(row=>window.opsDataIntegrity.dateKey(row[1]).slice(0,7)).filter(Boolean));summary.textContent=`Arsip: ${rows.length} absensi dalam ${periods.size} periode. Filter bulan hanya membatasi tampilan.`;};
    const baseRender=render;render=(...args)=>{const value=baseRender(...args);update();return value;};update();
  }
  const months={jan:0,feb:1,mar:2,apr:3,mei:4,jun:5,jul:6,agu:7,sep:8,okt:9,nov:10,des:11};
  const compact=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const isoDate=value=>window.opsDataIntegrity.dateKey(value);
  const displayDate=value=>{const date=isoDate(value);return date?human(date):'';};
  const time=value=>{if(value instanceof Date)return [value.getHours(),value.getMinutes(),value.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':');if(typeof value==='number'&&value>=0&&value<1){const seconds=Math.round(value*86400)%86400;return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');}const match=String(value??'').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);return match?`${match[1].padStart(2,'0')}:${match[2]}${match[3] ? ':'+match[3] : ''}`:'';};
  const ensureXlsx=()=>window.opsEnsureXlsx();
  const parseFile=async(file,XLSX)=>{
    if(file.size>10*1024*1024)throw new Error(`${file.name}: batas ukuran 10 MB per file.`);
    const book=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true,raw:false});const output=[];
    book.SheetNames.forEach(sheetName=>{
      const rows=XLSX.utils.sheet_to_json(book.Sheets[sheetName],{header:1,defval:'',raw:true});
      const headerIndex=rows.findIndex(row=>row.some(cell=>['recorddate','tanggal','date'].includes(compact(cell)))&&row.some(cell=>['firstname','nama','name','employeename','namakaryawan','namapegawai'].includes(compact(cell))));
      if(headerIndex<0)return;
      const header=rows[headerIndex].map(compact),indexOf=(...keys)=>header.findIndex(cell=>keys.includes(cell));const nameIndex=indexOf('firstname','nama','name','employeename','namakaryawan','namapegawai'),lastNameIndex=indexOf('lastname','namabelakang'),dateIndex=indexOf('recorddate','tanggal','date'),inIndex=indexOf('earliesttime','jammulai','jammasuk','masuk','timein','checkin','intime'),outIndex=indexOf('latesttime','jampulang','pulang','timeout','checkout','outtime');
      if(nameIndex<0||dateIndex<0)return;
      rows.slice(headerIndex+1).forEach(row=>{const name=[row[nameIndex],lastNameIndex<0?'':row[lastNameIndex]].map(value=>String(value??'').trim()).filter(Boolean).join(' '),date=isoDate(row[dateIndex]);if(!name||!date)return;const rawIn=String(row[inIndex]??'').trim(),rawOut=String(row[outIndex]??'').trim(),leave=/\b(izin|cuti|sakit|dinas)\b/i.test(`${rawIn} ${rawOut}`),reason=leave?(rawIn||rawOut).replace(/\s+/g,' ').trim():'';const inTime=time(row[inIndex]),outTime=time(row[outIndex]),status=leave?'Izin':inTime||outTime?(inTime.slice(0,5)>'08:15'?'Terlambat':'Hadir'):'Tidak hadir';output.push({record:[name,displayDate(date),leave?reason:inTime,leave?reason:outTime,status],date,leave,reason});});
    });
    if(!output.length)throw new Error(`${file.name}: header Daily Attendance atau baris data tidak ditemukan.`);return output;
  };
  const supported=files=>files.length>0&&files.length<=30&&files.every(file=>/\.(csv|xls|xlsx)$/i.test(file.name));
  const mergeImport=records=>window.opsDataIntegrity.mergeAttendance(data.attendance,records);
  window.opsPreviewAttendance=async files=>{
    if(!supported(files))throw new Error('Pilih 1–30 file CSV, XLS atau XLSX.');
    if(files.some(file=>file.size>10*1024*1024))throw new Error('Batas ukuran 10 MB per file.');
    const XLSX=await ensureXlsx(),records=[];
    for(const file of files){
      records.push(...(await parseFile(file,XLSX)).map(item=>item.record));
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    const existing=new Set(data.attendance.map(row=>JSON.stringify(row)));
    return {stage:'preview',parsed:records.length,withSeconds:records.filter(row=>row.slice(2,4).every(value=>/^\d{2}:\d{2}:\d{2}$/.test(value))).length,
      changes:mergeImport(records).filter(row=>!existing.has(JSON.stringify(row))).length};
  };
  const importFiles=async event=>{
    const control=event.target,files=[...control.files];if(!files.length)return;
    if(window.__opsAttendanceImportBusy){toast('Tunggu impor absensi sebelumnya selesai.');return;}
    window.__opsAttendanceImportBusy=true;control.disabled=true;
    const label=$('#attendanceImportButton');
    let stage='invalid_file', parsed;
    reportDiagnostic('attendance','reading');
    try{
      if(files.length>30)throw new Error('Pilih maksimal 30 file per impor.');
      if(files.some(file=>!/[.](csv|xls|xlsx)$/i.test(file.name)))throw new Error('Impor absensi memerlukan CSV, XLS atau XLSX. PDF dan gambar tidak dibaca sebagai tabel absensi.');
      stage='database_unavailable';
      await window.opsConnectDatabase();
      stage='reader_unavailable';
      const XLSX=await ensureXlsx(),imported=[];
      stage='read_failed';
      for(const [index,file] of files.entries()){
        if(label)label.firstChild.textContent=`Membaca ${index+1}/${files.length} file...`;
        imported.push(...await parseFile(file,XLSX));
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      parsed=imported.length;
      stage='save_unconfirmed';
      reportDiagnostic('attendance','saving',parsed);
      const merged=mergeImport(imported.map(item=>item.record));
      data.attendance=merged.sort((a,b)=>isoDate(b[1]).localeCompare(isoDate(a[1]))||String(a[0]).localeCompare(String(b[0])));
      persist();render();
      await window.opsSaveState?.();
      const latest=imported.map(item=>item.date).sort().at(-1);
      if(latest){
        const [year,month]=latest.split('-'),yearSelect=$('#attendance [data-period-year="attendance"]'),monthSelect=$('#attendance [data-period-month="attendance"]');
        if(yearSelect){if(![...yearSelect.options].some(option=>option.value===year))yearSelect.add(new Option(year,year));yearSelect.value=year;}
        if(monthSelect){monthSelect.value=String(Number(month)-1);monthSelect.dispatchEvent(new Event('change',{bubbles:true}));}
      }
      toast(`${imported.length} baris dari ${files.length} file diproses. Total ${data.attendance.length} absensi; arsip sebelumnya dipertahankan.`);
      reportDiagnostic('attendance','saved',parsed);
    }catch(error){reportDiagnostic('attendance',stage,parsed);toast(`Gagal impor Absensi: ${error.message||'format file tidak didukung.'}`);}
    finally{control.value='';control.disabled=false;window.__opsAttendanceImportBusy=false;if(label)label.firstChild.textContent='Impor Absensi';}
  };
  input.onchange=importFiles;
  // Capture replaces the generic metadata-only upload listener for this module.
  const extra=$('#universalUploadAttendance');
  if(extra&&!extra.dataset.attendanceReader){
    extra.accept='.csv,.xls,.xlsx';extra.multiple=true;extra.dataset.attendanceReader='1';
    extra.addEventListener('change',event=>{event.stopImmediatePropagation();importFiles(event);},true);
  }
}
queueMicrotask(installDailyAttendanceImporter);

// Seluruh peningkatan UI telah dipasang. Penanda ini dilepas pada frame
// berikutnya agar halaman dasar lama tidak sempat terlihat setelah reload.
// The shared layout marks the UI ready after all page actions are grouped.
window.__opsAppInitialized=true;

// Dokumen formal bulanan berisi banyak halaman dan tabel yang mahal untuk
// dirender. Dashboard tidak perlu membuatnya; siapkan tepat saat menu bulanan
// dipilih agar navigasi pertama dan reload tetap ringan.
(()=>{
  let monthlyWorkspaceReady=false;
  const prepareMonthlyWorkspace=()=>{
    if(monthlyWorkspaceReady)return;
    monthlyWorkspaceReady=true;
    buildMonthlyDocument();
    addMonthlyEditor();
    detailedMonthlyReport();
    upgradeDocumentEditor();
  };
  const currentShow=show;
  show=page=>{
    if(page==='monthly')prepareMonthlyWorkspace();
    return currentShow(page);
  };
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-page="monthly"], [data-new="monthly"]'))prepareMonthlyWorkspace();
  },true);
})();

/* Diletakkan paling akhir agar tidak ditimpa stylesheet integrasi yang dibuat
   saat aplikasi memuat modul suhu. */
setTimeout(()=>{
  if(document.querySelector('#ops-temperature-action-layout'))return;
  const style=document.createElement('style');
  style.id='ops-temperature-action-layout';
  style.textContent='.temperature-sheet-buttons{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-column:1/-1!important;inline-size:100%!important;gap:10px!important}.temperature-sheet-buttons button{inline-size:100%!important}@media(max-width:560px){.temperature-sheet-buttons{grid-template-columns:1fr!important}}';
  document.head.append(style);
},0);

/* Fallback cetak Chrome: bila opsi browser “Background graphics” dimatikan,
   warna isi sel memang tidak diizinkan browser. Garis dan teks header tetap
   menggunakan warna pilihan pengguna sehingga perubahan tetap terlihat. */
setTimeout(()=>{
  const parse=value=>{const text=String(value||'').trim(),m=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return new Date(+m[3],+m[2]-1,+m[1]);const named=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+(\d{4})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11};return named?new Date(+named[3],months[named[2].toLowerCase().slice(0,3)],+named[1]):new Date('invalid');};
  const print=()=>{
    const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase(),selected=$('#workFilterPeriod')?.value||'',period=$('#workFilterPeriod')?.selectedOptions?.[0]?.textContent||'Semua periode',category=$('#workFilterCategory')?.value||'';
    const rows=(data.work||[]).filter(row=>{const d=parse(row[0]),key=Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return(!category||row[1]===category)&&(!selected||key===selected)&&(!search||row.join(' ').toLowerCase().includes(search));}).sort((a,b)=>parse(b[0])-parse(a[0])).map((row,index)=>{const d=parse(row[0]),month=Number.isNaN(d.getTime())?'—':d.toLocaleDateString('id-ID',{month:'short',year:'2-digit'});return `<tr><td>${index+1}</td><td>${esc(month)}</td><td>${esc(row[0])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td></tr>`;}).join('')||'<tr><td colspan="6">Tidak ada data sesuai filter.</td></tr>';
    let colors={};try{colors=JSON.parse(localStorage.getItem('ops-work-print-colors')||'{}')}catch{}const color=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?value:'#c9c9c9',header=color(colors.header),title='#ffffff',body=color(colors.body);
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laporan Pekerjaan</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:8.3pt Arial;color:#000}.report-title{background-color:${title}!important;border:1.2pt solid #222;padding:3mm 4mm;margin:0 0 3mm;text-align:center}h1{font-size:15pt;margin:0 0 1.4mm}p{margin:0;font-size:8.5pt}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th,td{border:1px solid #222;padding:1.4mm;vertical-align:top;overflow-wrap:anywhere;background-color:${body}!important}th{background-color:${header}!important;box-shadow:inset 0 0 0 999px ${header};border:1.8px solid ${header}!important;outline:1px solid ${header};color:#000!important;text-shadow:0 0 .2px #fff;text-align:center;font-weight:700}th:nth-child(1),td:nth-child(1){width:5%;text-align:center}th:nth-child(2){width:9%}th:nth-child(3){width:12%}th:nth-child(4){width:24%}th:nth-child(5),th:nth-child(6){width:25%}@media print{*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}}</style></head><body><section class="report-title"><h1>LAPORAN PEKERJAAN</h1><p><b>Periode:</b> ${esc(period)}</p></section><table><thead><tr><th>No.</th><th>Bulan</th><th>Tanggal</th><th>Judul</th><th>Detail Permasalahan</th><th>Solusi</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    win.document.close();setTimeout(()=>win.print(),250);
  };
  window.addEventListener('click',event=>{const button=event.target.closest?.('#workPrintFiltered,#printAll');if(!button)return;if(button.id==='printAll'&&!$('#work')?.classList.contains('active-page'))return;event.preventDefault();event.stopImmediatePropagation();print();},true);
},0);

/* Cetak laporan pekerjaan yang final: header tabel selalu dicetak ulang pada
   tiap halaman dan kategori tidak masuk ke dokumen cetak. */
setTimeout(()=>{
  const parse=value=>{const text=String(value||'').trim(),numeric=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(numeric)return new Date(+numeric[3],+numeric[2]-1,+numeric[1]);const named=text.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)[a-z]*\s+(\d{4})$/i),months={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11};return named?new Date(+named[3],months[named[2].toLowerCase().slice(0,3)],+named[1]):new Date('invalid');};
  const printWorkFinal=()=>{
    const search=String($('#workFilterSearch')?.value||'').trim().toLowerCase(),periodValue=$('#workFilterPeriod')?.value||'',period=$('#workFilterPeriod')?.selectedOptions?.[0]?.textContent||'Semua periode',category=$('#workFilterCategory')?.value||'';
    const rows=(data.work||[]).filter(row=>{const date=parse(row[0]),month=Number.isNaN(date.getTime())?'':`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;return(!category||row[1]===category)&&(!periodValue||month===periodValue)&&(!search||row.join(' ').toLowerCase().includes(search));}).sort((a,b)=>parse(b[0])-parse(a[0])).map((row,index)=>{const date=parse(row[0]),month=Number.isNaN(date.getTime())?'—':date.toLocaleDateString('id-ID',{month:'short',year:'2-digit'});return `<tr><td>${index+1}</td><td>${esc(month)}</td><td>${esc(row[0])}</td><td>${esc(row[2])}</td><td>${esc(row[3])}</td><td>${esc(row[4])}</td></tr>`;}).join('')||'<tr><td colspan="6" class="empty">Tidak ada data sesuai filter.</td></tr>';
    const colors=(()=>{try{return JSON.parse(localStorage.getItem('ops-work-print-colors')||'{}')}catch{return{}}})(),title=/^#[0-9a-f]{6}$/i.test(colors.title||'')?colors.title:'#fff',header=/^#[0-9a-f]{6}$/i.test(colors.header||'')?colors.header:'#c9c9c9',body=/^#[0-9a-f]{6}$/i.test(colors.body||'')?colors.body:'#fff';
    const win=open('','_blank');if(!win)return toast('Izinkan pop-up browser untuk mencetak.');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laporan Pekerjaan</title><style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:8.3pt Arial;color:#000}.report-title{background:${title};border:1px solid #222;padding:3mm 4mm;margin:0 0 3mm;text-align:center}h1{font-size:15pt;margin:0 0 1.4mm}p{margin:0;font-size:8.5pt}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}th,td{border:1px solid #222;padding:1.4mm;vertical-align:top;overflow-wrap:anywhere;background:${body}}th{background:${header};text-align:center;font-weight:700}th:nth-child(1),td:nth-child(1){width:5%;text-align:center}th:nth-child(2){width:9%}th:nth-child(3){width:12%}th:nth-child(4){width:24%}th:nth-child(5),th:nth-child(6){width:25%}.empty{text-align:center!important}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><section class="report-title"><h1>LAPORAN PEKERJAAN</h1><p><b>Periode:</b> ${esc(period)}</p></section><table><thead><tr><th>No.</th><th>Bulan</th><th>Tanggal</th><th>Judul</th><th>Detail Permasalahan</th><th>Solusi</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    win.document.close();setTimeout(()=>win.print(),250);
  };
  document.addEventListener('click',event=>{const button=event.target.closest('#workPrintFiltered,#printAll');if(!button)return;if(button.id==='printAll'&&!$('#work')?.classList.contains('active-page'))return;event.preventDefault();event.stopImmediatePropagation();printWorkFinal();},true);
},0);

/* Pelindung pasca-render: beberapa modul lama menggambar ulang tabel setelah
   tombol/para f ditambahkan. Jalankan kebijakan akhir ini setelah setiap redraw
   supaya tombol Hapus dan paraf hanya ada pada baris yang memang berhak. */
setTimeout(()=>{
  const requestRows=$('#requestRows');
  const decorateRequests=()=>requestRows?.querySelectorAll('.request-actions').forEach(actions=>{
    const documentButton=actions.querySelector('[data-request-document]');
    if(!documentButton||actions.querySelector('[data-delete-request]'))return;
    const index=Number(documentButton.dataset.requestDocument);
    if(Number.isInteger(index))actions.insertAdjacentHTML('beforeend',`<button type="button" class="outline request-delete" data-delete-request="${index}">Hapus</button>`);
  });
  if(requestRows){
    new MutationObserver(()=>requestAnimationFrame(decorateRequests)).observe(requestRows,{childList:true,subtree:true});
    decorateRequests();
  }
  const temperatureRows=$('#monthlyTemperatureRows');
  const clearRestrictedParaf=()=>{
    const year=Number($('#monthlyYear')?.value||new Date().getFullYear()),month=Number($('#monthlyMonth')?.value||0);
    temperatureRows?.querySelectorAll('tr[data-day]').forEach(row=>{
      const date=new Date(year,month,Number(row.dataset.day));
      const blocked=[0,6].includes(date.getDay())||row.classList.contains('leave-row')||row.classList.contains('holiday-row')||!!row.querySelector('.temperature-day-reason');
      if(blocked)row.lastElementChild?.replaceChildren();
    });
  };
  if(temperatureRows){
    new MutationObserver(()=>requestAnimationFrame(clearRestrictedParaf)).observe(temperatureRows,{childList:true,subtree:true});
    clearRestrictedParaf();
  }
  const colors=$('#workPrintColors');
  if(colors&&!$('#workPrintColorNote'))colors.insertAdjacentHTML('afterend','<p id="workPrintColorNote" class="work-filter-result">Agar warna latar header ikut tercetak di Chrome, buka <b>More settings</b> lalu aktifkan <b>Background graphics</b>.</p>');
},0);

/* One home for period, leave, colour, room and print settings: the Server
   page.  The monthly sheet remains the print source, but no longer forces
   operators to hunt through the monthly report just to configure a reading. */
setTimeout(()=>{
  const server=$('#server'),controls=$('#monthlyPeriodControls');
  if(!server||!controls||server.querySelector('#temperatureReportSettings'))return;
  const panel=document.createElement('section');panel.id='temperatureReportSettings';panel.className='temperature-report-settings panel';
  panel.innerHTML='<div class="temperature-report-heading"><h3>Pengaturan suhu</h3><p>Atur periode, tandai hari libur atau izin, dan cetak laporan bulanan.</p></div>';
  const printControls=$('.monthly-print-controls')||document.createElement('div');
  printControls.classList.add('monthly-print-controls');
  const footer=document.createElement('div');
  footer.className='temperature-report-footer';
  const labelControl=(id,title)=>{
    const control=$('#'+id);
    if(!control)return null;
    const label=control.closest('label')||document.createElement('label');
    const caption=document.createElement('span');
    caption.textContent=title;
    label.replaceChildren(caption,control);
    return label;
  };
  const colors=$('#monthlyTemperaturePrintColors');
  if(colors){
    const options=document.createElement('details');
    options.className='temperature-preview-colors';
    options.innerHTML='<summary>Warna pratinjau</summary>';
    options.append(colors);
    footer.append(options);
  }
  const fields=[
    ['monthlyRoom','Ruangan'],['monthlyMonth','Bulan'],['monthlyYear','Tahun'],
    ['monthlyLeaveDay','Tanggal'],['monthlyLeaveStatus','Status hari'],['monthlyLeaveNote','Keterangan']
  ].map(([id,title])=>labelControl(id,title)).filter(Boolean);
  const apply=$('#applyMonthlyLeave'),print=$('#monthlyPrint');
  controls.prepend(...fields);
  if(apply)fields.at(-1)?.after(apply);
  if(print)printControls.append(print);
  footer.append(printControls);
  panel.append(controls,footer);
  server.querySelector('.temperature-upload-hint')?.after(panel);
  const monthly=$('#monthly');
  if(monthly){monthly.hidden=true;monthly.setAttribute('aria-hidden','true');document.querySelector('[data-page="monthly"]')?.remove();}
},120);

/* The former detailed monthly document is intentionally retired.  Temperature
   printing is configured from the Server page, while work reports stay in the
   dedicated Laporan Pekerjaan page. */
function buildMonthlyDocument(){}

/*
 * Penarikan suhu final. Handler ini dipasang di window (capture phase), jadi
 * hanya ada satu transaksi untuk sebuah klik; handler lama tidak lagi dapat
 * menjalankan sinkronisasi kedua atau saling menimpa status tombol.
 */
window.addEventListener('click',event=>{
  const button=event.target.closest?.('#googleSheetsDualSync');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(button.disabled)return;
  window.opsSyncTemperature();
},true);

/* Detailed receipt extraction for reimbursement.  This is deliberately
   separate from normal loading: OCR is fetched only after Baca otomatis. */
(()=>{
  const moneyOnLine=line=>[...String(line||'').matchAll(/(?:rp\.?\s*)?(\d{1,3}(?:[., ]\d{3})+|\d{4,})/gi)].map(m=>Number(m[1].replace(/\D/g,''))).filter(v=>v>=100).at(-1)||0;
  const parse=text=>{const lines=String(text||'').split(/\r?\n/).map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean),flat=lines.join('\n'),total=/\b(?:grand\s*total|total\s*paid|total\s*(?:bayar|akhir|belanja)?|jumlah\s*bayar)\b/i,bad=/total|subtotal|diskon|pajak|ppn|cashier|kasir|tunai|kembali|change|receipt|invoice|tanggal|date|pos\s*id|rci\s*no/i;const totalLine=[...lines].reverse().find(x=>total.test(x)),amount=moneyOnLine(totalLine)||[...lines].reverse().filter(x=>/\brp\.?\s*/i.test(x)).map(moneyOnLine).find(Boolean)||0,date=flat.match(/\b([0-3]?\d)[\/.\-]([01]?\d)[\/.\-]((?:20)?\d{2})\b/);const named=lines.find(x=>/(?:^|\b)(?:store|toko|outlet|merchant|cabang)\s*[:\-]/i.test(x));let merchant=String(named||'').replace(/^.*?(?:store|toko|outlet|merchant|cabang)\s*[:\-]?\s*/i,'').replace(/[|_~].*$/,'').trim();if(!merchant)merchant=lines.slice(0,10).find(x=>x.length>=3&&x.length<=46&&/[a-z]/i.test(x)&&!bad.test(x)&&!/\d{3,}/.test(x))||'';const receiptAt=lines.findIndex(x=>/sales\s*receipt|detail\s*belanja|daftar\s*belanja/i.test(x)),product=lines.slice(Math.max(0,receiptAt+1),receiptAt>=0?receiptAt+7:lines.length).find(x=>x.length>=4&&/[a-z]/i.test(x)&&!bad.test(x)&&!/(store|cashier|bca|debit|kartu)/i.test(x)&&!/^\d[\d., x]+$/i.test(x))||merchant||'Item reimbursement';return{amount,date:date?`${date[3].length===2?'20'+date[3]:date[3]}-${date[2].padStart(2,'0')}-${date[1].padStart(2,'0')}`:'',merchant,product};};
  const enhance=async blob=>{const image=await new Promise((resolve,reject)=>{const img=new Image(),src=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(src);resolve(img);};img.onerror=()=>{URL.revokeObjectURL(src);reject(new Error('Foto tidak dapat diproses.'));};img.src=src;}),scale=Math.min(1,2000/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.filter='grayscale(1) contrast(1.7) brightness(1.12)';ctx.drawImage(image,0,0,canvas.width,canvas.height);return new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));};
  document.addEventListener('click',async event=>{const button=event.target.closest('#rblReadReceipt');if(!button)return;const modal=button.closest('.modal'),blob=modal?._receiptBlob;if(!modal||!blob)return;event.preventDefault();event.stopImmediatePropagation();const status=modal.querySelector('.receipt-upload-status');try{button.disabled=true;if(status)status.textContent='Membaca toko, tanggal, item, dan total pembayaran…';const prepared=await enhance(blob),{createWorker}=await import('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js'),worker=await createWorker('eng+ind'),result=await worker.recognize(prepared,{tessedit_pageseg_mode:'6'});await worker.terminate();const found=parse(result?.data?.text||''),row=modal.querySelector('#rblRows tr,#frItems tr'),name=row?.querySelector('[data-rbl-name],[data-rb-name]'),amount=row?.querySelector('[data-rbl-amount],[data-rb-amount]'),date=row?.querySelector('[data-rb-date]');if(name)name.value=found.product+(found.merchant&&found.product!==found.merchant?` — ${found.merchant}`:'');if(amount&&found.amount)amount.value=String(found.amount);if(date&&found.date)date.value=found.date;if(status)status.textContent=`Hasil scan: ${found.merchant||'toko tidak terbaca'} · ${found.amount?`Rp${found.amount.toLocaleString('id-ID')}`:'total belum terbaca'}. Periksa sebelum simpan.`;}catch(error){if(status)status.textContent=`OCR gagal: ${error.message}. Isi rincian secara manual.`;}finally{button.disabled=false;}},true);
})();
