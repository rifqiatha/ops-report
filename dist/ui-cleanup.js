/* Rendered-control guardrails only; source records are never changed here. */
(() => {
  const rows = document.querySelector('#serverRows');
  if (!rows) return;
  let queued = false;
  function normalizeServerActions() {
    queued = false;
    rows.querySelectorAll('td').forEach(cell => {
      const edit = cell.querySelector('[data-edit^="server:"]');
      if (!edit) return;
      const index = String(edit.dataset.edit || '').split(':')[1];
      const existing = cell.querySelector('[data-server-delete-index]');
      if (!index || !existing) return;
      const correct = cell.dataset.serverActionsNormalized === index && cell.querySelectorAll('[data-server-delete-index]').length === 1 && !cell.querySelector('[data-delete^="server:"]');
      if (correct) return;
      /* Old generic and temperature handlers both appended Hapus controls. */
      const editControl = edit.cloneNode(true);
      const deleteControl = existing.cloneNode(true);
      deleteControl.textContent = 'Hapus';
      deleteControl.className = 'delete-row';
      cell.replaceChildren(editControl, deleteControl);
      cell.dataset.serverActionsNormalized = index;
    });
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(normalizeServerActions); } }
  new MutationObserver(schedule).observe(rows, { childList: true, subtree: true });
  schedule();
})();
