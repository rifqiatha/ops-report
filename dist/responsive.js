/* Compact navigation for tablet and phone.  The content keeps most of the
   viewport; the full menu is available explicitly from the rail button. */
(()=>{
  const sidebar=document.querySelector('.sidebar');
  if(!sidebar)return;
  const button=document.createElement('button');
  button.type='button';button.className='responsive-nav-toggle';button.setAttribute('aria-label','Buka menu');button.setAttribute('aria-expanded','false');button.innerHTML='<span aria-hidden="true">☰</span>';
  sidebar.prepend(button);
  const query=window.matchMedia('(max-width: 1100px)');
  const sync=()=>{
    const compact=query.matches;
    document.body.classList.toggle('ops-compact-sidebar',compact);
    if(!compact)document.body.classList.remove('ops-sidebar-open');
    const open=compact&&document.body.classList.contains('ops-sidebar-open');
    button.setAttribute('aria-expanded',String(open));
    button.setAttribute('aria-label',open?'Tutup menu':'Buka menu');
    button.firstElementChild.textContent=open?'×':'☰';
  };
  button.addEventListener('click',event=>{
    event.stopPropagation();
    if(!query.matches)return;
    document.body.classList.toggle('ops-sidebar-open');
    sync();
  });
  document.addEventListener('click',event=>{
    if(query.matches&&!sidebar.contains(event.target)){
      document.body.classList.remove('ops-sidebar-open');sync();
    }
  });
  sidebar.addEventListener('click',event=>{
    if(query.matches&&event.target.closest('.nav[data-page]')){
      document.body.classList.remove('ops-sidebar-open');sync();
    }
  });
  if(query.addEventListener)query.addEventListener('change',sync);else query.addListener(sync);
  sync();
})();
