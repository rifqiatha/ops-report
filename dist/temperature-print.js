/* One versioned monthly temperature form, independent of dashboard styles. */
(function(root){
  const nativeOpen=typeof window!=='undefined'?window.open.bind(window):null;
  const styleCache=new Map();
  function loadStyles(url){
    if(!styleCache.has(url))styleCache.set(url,fetch(url,{signal:AbortSignal.timeout(20000)}).then(async response=>{
      const text=await response.text();
      if(!response.ok||!text.includes('Reference-v1')||!text.includes('@page'))throw new Error('Template cetak belum berhasil dimuat.');
      return text;
    }).catch(error=>{styleCache.delete(url);throw error;}));
    return styleCache.get(url);
  }
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const days=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const roomKey=value=>String(value||'').toLowerCase().replace(/ruang|server|lantai/g,'').replace(/[^a-z0-9]/g,'');
  const image=(value,label)=>/^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(String(value||''))?`<img src="${escape(value)}" alt="${escape(label)}">`:'';
  function build(options){
    const {room,month,year,records=[],details={},legacy={},holidays={},assets={},notes=[]}=options;
    if(!['Lantai 5','R.610 Kaca'].includes(room)||!Number.isInteger(month)||month<0||month>11||!Number.isInteger(year)||year<2000||year>2199)throw new Error('Ruangan atau periode cetak tidak valid.');
    const byDay=new Map();
    records.forEach(row=>{
      const match=String(row?.[0]||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if(match&&roomKey(row[1])===roomKey(room))byDay.set(`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`,row);
    });
    const count=new Date(year,month+1,0).getDate();
    const rows=Array.from({length:count},(_,index)=>{
      const day=index+1,date=new Date(year,month,day),id=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const manual=details[`${room}-${year}-${month}-${day}`],old=legacy[`${room}-${year}-${month}-${day}`],record=byDay.get(id),status=String(record?.[5]||'').trim(),official=holidays[id];
      const leave=manual?.kind==='leave'||old===true||old==='leave'||(!official&&/izin|cuti/i.test(status));
      const holiday=!leave&&(manual?.kind==='holiday'||old==='holiday'||Boolean(official)||/libur|tanggal merah/i.test(status)||[0,6].includes(date.getDay()));
      const prefix=`<td>${day}</td><td>${String(day).padStart(2,'0')}/${String(month+1).padStart(2,'0')}/${year}</td><td>${days[date.getDay()]}, ${months[month]} ${day}, ${year}</td>`;
      if(leave)return `<tr class="leave-row">${prefix}<td class="reason" colspan="3">${escape(manual?.note||status||'IZIN / CUTI')}</td><td></td><td></td><td></td></tr>`;
      if(holiday)return `<tr class="holiday-row">${prefix}<td></td><td></td><td></td><td></td><td></td><td></td></tr>`;
      const complete=Boolean(record)&&[record[2],record[3],record[4]].every(value=>String(value??'').trim()!=='');
      const abnormal=complete&&!/^normal$/i.test(status);
      const textParaf=String(record?.[6]||'').startsWith('data:')?'':escape(record?.[6]||'');
      const paraf=image(record?.[6],'Paraf pemeriksa')||image(assets.paraf,'Paraf pemeriksa')||textParaf;
      return `<tr>${prefix}<td>${escape(record?.[2])}</td><td>${escape(record?.[3])}</td><td>${escape(record?.[4])}</td><td>${complete?`<span${abnormal?' class="not-selected"':''}>Normal</span>`:''}</td><td>${complete?`<span${!abnormal?' class="not-selected"':''}>Abnormal</span>`:''}</td><td class="paraf">${complete?paraf:''}</td></tr>`;
    }).join('');
    const noteRows=Array.from({length:4},(_,index)=>`<tr class="note-row"><td>${index+1}</td><td class="note-text">${escape(notes[index]||'')}</td>${index===0?`<td rowspan="4" class="signature-slot">${image(assets.pelaksana,'Tanda tangan pelaksana')}</td><td rowspan="4" class="signature-slot">${image(assets.approval,'Tanda tangan approval')}</td>`:''}</tr>`).join('');
    const title=`Pengecekan Bulanan Suhu Ruang Server (${room==='R.610 Kaca'?'R.610 - Kaca':room})`;
    return `<!doctype html><html lang="id" data-allow-print-colors data-temperature-template="reference-v1"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)}</title>${options.styleText?`<style>${options.styleText.replace(/<\/style/gi,"<\\/style")}</style>`:`<link rel="stylesheet" href="${escape(options.styleHref)}">`}</head><body><main class="temperature-report"><h1>${escape(title)}</h1><table class="temperature" aria-label="${escape(title)}"><colgroup><col style="width:4.6%"><col style="width:8.7%"><col style="width:21.5%"><col style="width:8.6%"><col style="width:15.3%"><col style="width:10.9%"><col style="width:10.9%"><col style="width:10.9%"><col style="width:8.6%"></colgroup><thead><tr><th>No.</th><th>Tanggal</th><th>Tanggal</th><th>Jam</th><th>Suhu (Low = 18&deg;C,<br>High = 27&deg;C)</th><th>Kelembaban</th><th colspan="2">Keterangan</th><th>Paraf</th></tr></thead><tbody>${rows}</tbody></table><table class="approval" aria-label="Catatan dan persetujuan"><colgroup><col style="width:4.6%"><col style="width:38.8%"><col style="width:26.2%"><col style="width:30.4%"></colgroup><thead><tr><th colspan="2">Catatan</th><th>Pengecekan di Server</th><th>Approval</th></tr></thead><tbody>${noteRows}<tr class="name-row"><td rowspan="2">5</td><td rowspan="2" class="note-text">${escape(notes[4]||'')}</td><td><b>Rifqi Muhammad A</b></td><td><b>Yuna Sukmana</b></td></tr><tr class="date-row"><td>Tgl : ................................</td><td>Tgl : ................................</td></tr></tbody></table></main><p class="print-status" role="status" hidden></p></body></html>`;
  }
  const api={build,loadStyles,openWindow:()=>nativeOpen?.('','_blank','popup=yes,width=980,height=900,resizable=yes,scrollbars=yes')};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.opsTemperaturePrint=api;
})(typeof globalThis!=='undefined'?globalThis:this);
