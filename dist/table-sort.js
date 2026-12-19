/* Screen-only ordering. Renderers pass filtered records before pagination.
   The original records, their action indices and print builders stay untouched. */
window.opsTableSort=(()=>{
  const states=new Map();
  const collator=new Intl.Collator('id-ID',{numeric:true,sensitivity:'base'});
  function number(value){
    if(typeof value==='number')return value;
    const raw=String(value??'').match(/-?\d[\d.,]*/)?.[0];
    if(!raw)return null;
    return Number(raw.replace(/\.(?=\d{3}(?:[.,]|$))/g,'').replace(',','.'));
  }
  function time(value){
    const m=String(value).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3]||0):null;
  }
  function ordered(key,items,columns){
    const state=states.get(key);
    if(!state)return items;
    const {column,direction}=state;
    const get=columns[column];
    if(!get)return items;
    const values=items.map((item,index)=>{
      const value=get(item,index);
      const empty=value==null||value===''||value==='—'||Number.isNaN(value);
      return {item,value,empty};
    });
    values.sort((a,b)=>{
      if(a.empty||b.empty)return Number(a.empty)-Number(b.empty);
      const diff=typeof a.value==='number'&&typeof b.value==='number'
        ?a.value-b.value:collator.compare(a.value,b.value);
      return direction*diff;
    });
    return values.map(entry=>entry.item);
  }
  function bind(bodyId,redraw,key=bodyId){
    const head=document.getElementById(bodyId)?.closest('table')?.tHead;
    if(!head)return;
    const state=states.get(key);
    for(const th of head.rows[0]?.cells||[]){
      const label=th.textContent.trim();
      if(!label||/^(aksi|paraf|bukti)$/i.test(label))continue;
      const active=state?.column===th.cellIndex;
      if(active)th.setAttribute('aria-sort',state.direction===1?'ascending':'descending');
      else th.removeAttribute('aria-sort');
      th.title=label+' · '+(!active?'Urutkan naik':state.direction===1?'Urutkan turun':'Kembalikan urutan awal');
      if(th.classList.contains('ops-sort'))continue;
      th.classList.add('ops-sort');
      th.tabIndex=0;
      const toggle=()=>{
        const column=th.cellIndex,previous=states.get(key);
        if(previous?.column!==column)states.set(key,{column,direction:1});
        else if(previous.direction===1)states.set(key,{column,direction:-1});
        else states.delete(key);
        redraw();
        bind(bodyId,redraw,key);
        document.getElementById(bodyId)?.closest('table')?.tHead?.rows[0]?.cells[column]?.focus({preventScroll:true});
      };
      th.addEventListener('click',toggle);
      th.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();if(!event.repeat)toggle();}
      });
    }
  }
  const date=value=>window.opsDataIntegrity.dateKey(value);
  return {bind,ordered,date,number,time};
})();
