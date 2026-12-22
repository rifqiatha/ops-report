/* Shared by the browser and server: imports and concurrent saves must preserve archives. */
(function (root) {
  const modules = ['attendance', 'work', 'server', 'reimburse', 'request', 'expenses'];
  const signature = row => JSON.stringify(row);
  function mergeState(current, submitted, baseline) {
    const result = { ...current };
    for (const module of modules) {
      if (!Object.hasOwn(submitted, module)) continue;
      const incoming = submitted[module];
      if (!Array.isArray(incoming)) throw new Error(`Data ${module} harus berupa daftar.`);
      if (!baseline || !Object.hasOwn(baseline, module)) {
        result[module] = incoming;
        continue;
      }
      result[module] = mergeRows(current[module] || [], incoming, baseline[module] || [], module);
    }
    return result;
  }
  function mergeRows(current, incoming, baseline, label='data') {
      if (label === 'request' && [current,incoming,baseline].every(rows=>rows.every(row=>typeof row[0]==='string'&&row[0].trim()))) {
        return mergeRequestRows(current,incoming,baseline);
      }
      const before = new Map(baseline.map(row => [signature(row), row]));
      const after = new Map(incoming.map(row => [signature(row), row]));
      const live = new Map(current.map(row => [signature(row), row]));
      for (const key of before.keys()) {
        if (after.has(key)) continue;
        if (!live.has(key)) {
          const error = new Error(`Data ${label} sudah berubah di perangkat lain. Muat ulang sebelum menyimpan perubahan yang sama.`);
          error.status = 409;
          throw error;
        }
        live.delete(key);
      }
      for (const [key, row] of after) if (!before.has(key)) live.set(key, row);
      // Editing a row changes its signature. Keep the submitted display order
      // without resurrecting rows removed by another device.
      const ordered = [];
      for (const key of after.keys()) {
        if (!live.has(key)) continue;
        ordered.push(live.get(key));
        live.delete(key);
      }
      return ordered.concat([...live.values()]);
  }
  function mergeRequestRows(current,incoming,baseline) {
    const index=rows=>{
      const result=new Map();
      for(const row of rows){
        const code=row[0];
        if(!result.has(code))result.set(code,[]);
        result.get(code).push(row);
      }
      return result;
    };
    const before=index(baseline),after=index(incoming),live=index(current);
    const same=(left,right)=>signature(left)===signature(right);
    const conflict=code=>{
      const error=new Error(`Pengajuan ${code} sudah berubah pada bagian yang sama. Muat ulang daftar sebelum menyimpan lagi.`);
      error.status=409;
      throw error;
    };
    for(const code of new Set([...before.keys(),...after.keys()])){
      const previous=before.get(code)||[], edit=after.get(code)||[], server=live.get(code)||[];
      if(same(previous,edit)||same(server,edit))continue;
      if(previous.length>1||edit.length>1||server.length>1)conflict(code);
      if(same(previous,server)){
        if(edit.length)live.set(code,edit);
        else live.delete(code);
        continue;
      }
      // A deletion or two new records with the same number require review.
      if(!previous.length||!edit.length||!server.length)conflict(code);
      const [original]=previous,[local]=edit,[remote]=server;
      const row=[...remote];
      // Item description and quantity form a single summary. Status can change independently.
      const groups=[[1],[2,3],[4],[5]];
      for(let i=6;i<Math.max(original.length,local.length,remote.length);i++)groups.push([i]);
      for(const fields of groups){
        const values=(record)=>fields.map(i=>record[i]);
        const originalValues=values(original), localValues=values(local), remoteValues=values(remote);
        if(same(originalValues,localValues))continue;
        if(!same(originalValues,remoteValues)&&!same(localValues,remoteValues))conflict(code);
        for(const field of fields)row[field]=local[field];
      }
      live.set(code,[row]);
    }
    return [...new Set([...after.keys(),...live.keys()])].flatMap(code=>live.get(code)||[]);
  }
  function dateKey(value) {
    if (value instanceof Date) return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
    const raw = String(value || '').trim();
    const months = {jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
    let year, month, day, match;
    if ((match = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/))) [,year,month,day] = match;
    else if ((match = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/))) [,day,month,year] = match;
    else if ((match = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/))) { [,day,month,year] = match; month = months[month.toLowerCase().slice(0,3)]; }
    else return '';
    const date = new Date(+year, +month-1, +day);
    return date.getFullYear() === +year && date.getMonth() === +month-1 && date.getDate() === +day ? dateKey(date) : '';
  }
  function mergeAttendance(existing, incoming) {
    const key = row => `${String(row[0]).trim().replace(/\s+/g,' ').toLowerCase()}|${dateKey(row[1])}`;
    const merged = new Map(existing.map(row => [key(row), row]));
    const meaningful = value => value && !/^(?:—|-|–)$/.test(String(value).trim());
    const clock = value => /^\d{2}:\d{2}(?::\d{2})?$/.test(String(value));
    for (const row of incoming) {
      const old = merged.get(key(row));
      if (!old) { merged.set(key(row), row); continue; }
      const next = [...old];
      for (const i of [2,3]) {
        if (!meaningful(row[i])) continue;
        if (clock(old[i]) && clock(row[i])) {
          const previous = old[i], received = row[i];
          if (previous.slice(0, 5) === received.slice(0, 5) && previous.length !== received.length) {
            // A minute-only value has unknown seconds, including in older archives.
            next[i] = previous.length > received.length ? previous : received;
          } else {
            const sorted = [previous, received].sort();
            next[i] = sorted[i === 2 ? 0 : 1];
          }
        } else if (!meaningful(old[i]) || !clock(row[i])) next[i] = row[i];
      }
      next[4] = /izin|cuti|sakit|dinas/i.test(`${next[2]} ${next[3]}`) ? 'Izin' : clock(next[2]) ? (next[2].slice(0,5) > '08:15' ? 'Terlambat' : 'Hadir') : clock(next[3]) ? 'Hadir' : (old[4] || row[4]);
      merged.set(key(row), next);
    }
    return [...merged.values()];
  }
  function mergePreferences(current = {}, submitted = {}, baseline) {
    const merged = { ...current };
    for (const [key, value] of Object.entries(submitted)) {
      if (baseline && value === baseline[key]) continue;
      if (baseline && current[key] !== baseline[key] && current[key] !== value) {
        if (isRequestDocumentPreference(key)) {
          const before = parseDocuments(baseline[key]);
          const incoming = parseDocuments(value);
          const live = parseDocuments(current[key]);
          const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
          for (const id of new Set([...Object.keys(before), ...Object.keys(incoming)])) {
            if (same(before[id],incoming[id])) continue;
            if (!same(before[id],live[id]) && !same(incoming[id],live[id])) throw preferenceConflict();
            if (Object.hasOwn(incoming,id)) Object.defineProperty(live,id,{value:incoming[id],enumerable:true,configurable:true,writable:true});
            else delete live[id];
          }
          merged[key] = JSON.stringify(live);
          continue;
        }
        throw preferenceConflict();
      }
      if (key === 'ops-reimbursement-letter' && current[key] !== value) {
        const saved = parseDocuments(current[key]);
        const incoming = parseDocuments(value);
        for (const [id, document] of Object.entries(saved)) {
          if (!hasItemBreakdown(document) || !Object.hasOwn(incoming, id) || hasItemBreakdown(incoming[id])) continue;
          const error = new Error('Rincian reimbursement sudah tersimpan. Muat ulang pengajuan sebelum menyimpan salinan lama.');
          error.status = 409;
          throw error;
        }
      }
      merged[key] = value;
    }
    return merged;
  }
  function isRequestDocumentPreference(key) {
    return /^ops-request-(?:final|openings|invoice-closings|invoice-headers|titles|phones|table-colors)$/.test(key);
  }
  function preferenceConflict() {
    const error = new Error('Pengaturan sudah berubah di perangkat lain. Muat ulang sebelum mengubah pengaturan yang sama.');
    error.status = 409;
    return error;
  }
  function parseDocuments(value) {
    try {
      const documents = JSON.parse(value);
      if (documents && typeof documents === 'object' && !Array.isArray(documents)) return documents;
    } catch {}
    return {};
  }
  function hasItemBreakdown(document) {
    return Array.isArray(document?.items) && document.items.length > 0 && document.items.every(item => {
      const name = String(item?.name ?? '').trim();
      return name && !/^\d+\s+item reimbursement$/i.test(name);
    });
  }
  const api = { mergeRows, mergeState, mergePreferences, mergeAttendance, dateKey, isRequestDocumentPreference };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.opsDataIntegrity = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
