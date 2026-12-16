// Admin student roster search, paging, import preview, and import actions.
(() => {
  const root = document.querySelector('[data-student-import]'); if (!root) return;
  const csrf = root.dataset.csrf || '';
  const form = root.querySelector('[data-upload]'); const message = root.querySelector('[data-import-message]');
  const preview = root.querySelector('[data-preview]'); const tbody = root.querySelector('[data-preview-rows]');
  let previewId = '';
  let rosterPage = 1; let rosterSearch = ''; let searchTimer;
  let pendingDelete = null;
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  function setMessage(text, kind = '') { message.textContent = text; message.className = `kmark-notice ${kind}`; }
  async function loadRoster() {
    const params = new URLSearchParams({ page: rosterPage, search: rosterSearch });
    const response = await fetch(`/admin/api/students?${params}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not load the student roster.');
    root.querySelector('[data-roster-rows]').innerHTML = result.students.map((student) => `<tr><td>${escape(student.rollNumber)}</td><td><strong>${escape(student.symbolNumber)}</strong></td><td>${escape(student.studentName || '—')}</td><td>${escape(student.class)}</td><td>${escape(student.section)}</td><td><button class="btn-ghost kstudent-delete-one" type="button" data-delete-student="${escape(student._id)}" data-student-symbol="${escape(student.symbolNumber)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6" class="kmark-empty">No student records found.</td></tr>';
    root.querySelector('[data-roster-count]').textContent = `${result.total} registered students`;
    root.querySelector('[data-roster-page]').textContent = `Page ${result.page} of ${result.pages}`;
    root.querySelector('[data-roster-prev]').disabled = result.page <= 1;
    root.querySelector('[data-roster-next]').disabled = result.page >= result.pages;
    root.querySelector('[data-delete-all]').disabled = result.rosterTotal === 0;
  }
  function openDeleteDialog(action) {
    pendingDelete = action;
    const dialog = root.querySelector('[data-delete-dialog]');
    const all = action.type === 'all';
    root.querySelector('[data-delete-title]').textContent = all ? 'Delete every student?' : 'Delete this student?';
    root.querySelector('[data-delete-copy]').textContent = all
      ? 'This removes every registered student and all saved marks linked to them. This cannot be undone.'
      : `This removes student ${action.symbol} and all saved marks linked to that student. This cannot be undone.`;
    const confirmWrap = root.querySelector('[data-delete-confirm-wrap]');
    const confirmInput = root.querySelector('[data-delete-confirm-input]');
    confirmWrap.hidden = !all;
    confirmInput.value = '';
    root.querySelector('[data-delete-confirm-button]').disabled = all;
    dialog.showModal();
  }
  root.querySelector('[data-delete-cancel]').addEventListener('click', () => root.querySelector('[data-delete-dialog]').close());
  root.querySelector('[data-delete-confirm-input]').addEventListener('input', (event) => {
    root.querySelector('[data-delete-confirm-button]').disabled = event.target.value !== 'DELETE';
  });
  root.querySelector('[data-delete-all]').addEventListener('click', () => openDeleteDialog({ type: 'all' }));
  root.querySelector('[data-roster-rows]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-delete-student]');
    if (button) openDeleteDialog({ type: 'one', id: button.dataset.deleteStudent, symbol: button.dataset.studentSymbol });
  });
  root.querySelector('[data-delete-confirm-button]').addEventListener('click', async (event) => {
    if (!pendingDelete) return;
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = 'Deleting...';
    try {
      const endpoint = pendingDelete.type === 'all' ? '/admin/api/students/delete-all' : `/admin/api/students/${encodeURIComponent(pendingDelete.id)}/delete`;
      const response = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf, Accept: 'application/json' } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete student records.');
      root.querySelector('[data-delete-dialog]').close();
      if (pendingDelete.type === 'all') {
        rosterPage = 1;
        rosterSearch = '';
        root.querySelector('[data-roster-search]').value = '';
      } else if (root.querySelectorAll('[data-delete-student]').length <= 1 && rosterPage > 1) rosterPage -= 1;
      pendingDelete = null;
      await loadRoster();
      setMessage(`${result.deleted} student record${result.deleted === 1 ? '' : 's'} deleted. ${result.deletedMarks} saved mark record${result.deletedMarks === 1 ? '' : 's'} also removed.`, 'is-success');
    } catch (error) {
      setMessage(error.message, 'is-error');
    } finally {
      button.textContent = 'Delete';
      button.disabled = pendingDelete?.type === 'all' && root.querySelector('[data-delete-confirm-input]').value !== 'DELETE';
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault(); preview.hidden = true; setMessage('Reading workbook and checking student records…');
    const data = new FormData(form);
    try {
      const response = await fetch('/admin/api/students/preview', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf, Accept: 'application/json' }, body: data });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Could not preview this workbook.');
      previewId = result.previewId;
      tbody.innerHTML = result.records.map((row) => `<tr><td>${row.rowNumber}</td><td>${escape(row.symbolNumber)}</td><td>${escape(row.studentName)}</td><td>${escape(row.rollNumber)}</td><td>${escape(row.class)}</td><td>${escape(row.section)}</td><td>${row.valid ? '<span class="kmark-status is-saved">Valid</span>' : `<span class="kmark-status is-pending">${escape(row.errors.join(' '))}</span>`}</td></tr>`).join('') || '<tr><td colspan="7">No student records found.</td></tr>';
      root.querySelector('[data-counts]').textContent = `${result.validCount} valid · ${result.invalidCount} need correction`;
      const importButton = root.querySelector('[data-import]'); importButton.disabled = !result.validCount;
      preview.hidden = false; setMessage('Review the validation results, then import the valid rows.', result.invalidCount ? 'is-warning' : 'is-success');
    } catch (error) { setMessage(error.message, 'is-error'); }
  });
  root.querySelector('[data-import]').addEventListener('click', async (event) => {
    const button = event.currentTarget; button.disabled = true; button.textContent = 'Importing…';
    try {
      const response = await fetch('/admin/api/students/import', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Accept: 'application/json' }, body: JSON.stringify({ previewId }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Import failed.');
      setMessage(`${result.imported} student records imported successfully.`, 'is-success'); preview.hidden = true; form.reset(); rosterPage = 1; await loadRoster();
    } catch (error) { setMessage(error.message, 'is-error'); button.disabled = false; }
    finally { button.textContent = 'Import valid records'; }
  });
  root.querySelector('[data-roster-search]').addEventListener('input', (event) => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { rosterSearch = event.target.value.trim(); rosterPage = 1; loadRoster().catch((error) => setMessage(error.message, 'is-error')); }, 220); });
  root.querySelector('[data-roster-prev]').addEventListener('click', () => { rosterPage = Math.max(1, rosterPage - 1); loadRoster().catch((error) => setMessage(error.message, 'is-error')); });
  root.querySelector('[data-roster-next]').addEventListener('click', () => { rosterPage += 1; loadRoster().catch((error) => setMessage(error.message, 'is-error')); });
  loadRoster().catch((error) => setMessage(error.message, 'is-error'));
})();
