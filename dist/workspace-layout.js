/* Preserve existing controls/listeners while giving page actions one layout owner. */
(() => {
  const normalize = heading => {
    const title = [...heading.children].find(node=>node.matches('div')&&node.querySelector('h3,h2'));
    if(!title)return;
    title.classList.add('workspace-page-heading');
    let actions=heading.querySelector(':scope > .workspace-page-actions');
    if(!actions){actions=document.createElement('div');actions.className='workspace-page-actions';actions.setAttribute('role','group');actions.setAttribute('aria-label','Tindakan halaman');heading.append(actions);}
    for(const node of [...heading.children]){
      if(node===title||node===actions)continue;
      if(node.matches('button,label')||node.querySelector('button,label,input[type="file"]'))actions.append(node);
    }
    heading.classList.add('workspace-page-header');
    actions.querySelectorAll('[data-delete-all],.delete-all,#deleteAllServerData').forEach(button=>button.classList.add('workspace-danger-action'));
  };
  const refresh=()=>document.querySelectorAll('.page > .section-title').forEach(normalize);
  refresh();
  requestAnimationFrame(()=>document.documentElement.classList.add('ops-ui-ready'));
  // Only react to structural changes in page headings, never table rows.
  const observer=new MutationObserver(records=>{
    const headings=new Set(records.map(record=>record.target.closest?.('.section-title')).filter(Boolean));
    headings.forEach(normalize);
  });
  document.querySelectorAll('.page > .section-title').forEach(heading=>observer.observe(heading,{childList:true}));
  window.addEventListener('ops:logout',()=>{
    document.querySelector('.responsive-nav-toggle')?.setAttribute('aria-expanded','false');
  });
})();
