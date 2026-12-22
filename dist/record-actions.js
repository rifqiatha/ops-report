/* One owner for row-delete affordances.  Re-rendered/paginated tables used to
   lose a delete action, while other tables could append it more than once. */
(() => {
  const modules=['attendance','work','reimburse','request'];
  const label='Hapus Semua';
  function normalize(module) {
    const body=document.querySelector(`#${module}Rows`);
    if (!body) return;
    body.querySelectorAll(`[data-edit^="${module}:"]`).forEach(edit => {
      const index=String(edit.dataset.edit).split(':')[1],cell=edit.closest('td');
      if (!cell || !index) return;
      const deletes=[...cell.querySelectorAll(`[data-delete^="${module}:"]`)];
      let control=deletes.shift();
      deletes.forEach(button=>button.remove());
      if (!control) {
        control=document.createElement('button');
        control.type='button';control.className='delete-row';control.title='Hapus data ini';
        edit.insertAdjacentElement('afterend',control);
      }
      control.dataset.delete=`${module}:${index}`;
      if(control.textContent!=='Hapus')control.textContent='Hapus';
      cell.classList.add('record-action-cell');
    });
    const page=document.querySelector(`.report-page[data-module="${module}"]`),title=page?.querySelector('.section-title');
    if (title) {
      let all=title.querySelector(`[data-delete-all="${module}"]`);
      if (!all) { all=document.createElement('button');all.type='button';all.className='delete-all';all.dataset.deleteAll=module;title.append(all); }
      all.textContent=label;all.title=`Hapus semua data pada modul ini dari arsip OPS Report`;
    }
  }
  function apply(){modules.forEach(normalize);document.querySelectorAll('[data-delete-all]').forEach(button=>{button.textContent=label;});const server=document.querySelector('#deleteAllServerData');if(server)server.textContent=label;const save=document.querySelector('#googleSheetsDualSave'),pull=document.querySelector('#googleSheetsDualSync');if(save&&pull){pull.textContent='Tarik Data';save.parentElement?.prepend(save);}}
  modules.forEach(module=>{const body=document.querySelector(`#${module}Rows`);if(body)new MutationObserver(()=>requestAnimationFrame(()=>normalize(module))).observe(body,{childList:true,subtree:true});});
  const serverRows=document.querySelector('#serverRows');if(serverRows)new MutationObserver(()=>requestAnimationFrame(apply)).observe(serverRows,{childList:true,subtree:true});
  document.addEventListener('click',event=>{if(event.target.closest('.data-pagination'))setTimeout(apply,0);});
  queueMicrotask(apply);setTimeout(apply,100);setTimeout(apply,600);
})();
