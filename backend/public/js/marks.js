// Admin marks-entry form behavior, validation, and save requests.
(() => {
  const root = document.querySelector('[data-marks-app]');
  if (!root) return;
  const one = (selector) => root.querySelector(selector);
  const csrf = root.dataset.csrf || '';
  const state = { students: [], loaded: false, allowEdit: false, subjects: [], rosterSections: new Set() };
  const fields = { year: one('[data-year]'), exam: one('[data-exam]'), klass: one('[data-class]'), section: one('[data-section]'), subject: one('[data-subject]'), credit: one('[data-credit]') };
  const pickers = new Map();
  const rosterDialog = one('[data-roster-required]');
  let overviewRequest = 0;
  let sectionsRequest = 0;
  let subjectsRequest = 0;
  let studentsRequest = 0;
  const setMessage = (message, kind = '') => { const node = one('[data-message]'); node.textContent = message; node.className = `kmark-notice ${kind}`; };
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  function updatePicker(field) {
    const picker = pickers.get(field);
    if (!picker) return;
    const selected = field.selectedOptions[0];
    picker.label.textContent = selected?.value ? selected.textContent : (selected?.textContent || picker.placeholder);
    picker.trigger.disabled = field.disabled;
    picker.options.innerHTML = [...field.options].filter((option) => option.value && !option.disabled).map((option, index) => `<div id="${picker.id}-option-${index}" class="kmark-picker-option${option.selected ? ' is-selected' : ''}" role="option" aria-selected="${option.selected}" data-value="${escape(option.value)}">${escape(option.textContent)}</div>`).join('');
    updatePickerActive(picker);
  }
  function updatePickerActive(picker) {
    const options = [...picker.options.querySelectorAll('[role="option"]')];
    options.forEach((option, index) => option.classList.toggle('is-active', index === picker.active));
    if (options[picker.active]) picker.trigger.setAttribute('aria-activedescendant', options[picker.active].id);
    else picker.trigger.removeAttribute('aria-activedescendant');
    options[picker.active]?.scrollIntoView({ block: 'nearest' });
  }
  function closePicker(picker, returnFocus = false) {
    picker.menu.hidden = true;
    picker.trigger.setAttribute('aria-expanded', 'false');
    picker.trigger.removeAttribute('aria-activedescendant');
    if (returnFocus) picker.trigger.focus();
  }
  function closeAllPickers(except) { pickers.forEach((picker) => { if (picker !== except && !picker.menu.hidden) closePicker(picker); }); }
  function openPicker(picker) {
    if (picker.trigger.disabled) return;
    closeAllPickers(picker);
    picker.menu.hidden = false;
    picker.trigger.setAttribute('aria-expanded', 'true');
    const options = [...picker.options.querySelectorAll('[role="option"]')];
    const selectedIndex = options.findIndex((option) => option.dataset.value === picker.field.value);
    picker.active = selectedIndex >= 0 ? selectedIndex : 0;
    updatePickerActive(picker);
  }
  async function choosePickerOption(picker, option) {
    if (!option) return;
    try {
      if (picker.field === fields.section && !state.rosterSections.has(option.dataset.value.trim().toUpperCase())) {
        closePicker(picker);
        showRosterDialog(fields.klass.value, option.dataset.value);
        return;
      }
      picker.field.value = option.dataset.value;
      picker.field.dispatchEvent(new Event('change', { bubbles: true }));
      closePicker(picker, true);
    } catch (error) { closePicker(picker); setMessage(error.message, 'is-error'); }
  }
  function createPicker(field, name) {
    field.classList.add('kmark-native-select');
    field.tabIndex = -1;
    field.setAttribute('aria-hidden', 'true');
    const id = `kmark-${name}`;
    const shell = document.createElement('div');
    shell.className = 'kmark-picker';
    shell.innerHTML = `<button type="button" class="kmark-picker-trigger" aria-label="${escape(name)}" aria-haspopup="listbox" aria-controls="${id}-options" aria-expanded="false"><span></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5"/></svg></button><div class="kmark-picker-menu" hidden><div id="${id}-options" class="kmark-picker-options" role="listbox" aria-label="${escape(name)}"></div></div>`;
    field.insertAdjacentElement('afterend', shell);
    const picker = { id, field, shell, trigger: shell.querySelector('button'), label: shell.querySelector('button span'), menu: shell.querySelector('.kmark-picker-menu'), options: shell.querySelector('[role="listbox"]'), active: 0, placeholder: field.selectedOptions[0]?.textContent || `Choose ${name.toLowerCase()}` };
    pickers.set(field, picker);
    picker.trigger.addEventListener('click', () => picker.menu.hidden ? openPicker(picker) : closePicker(picker));
    picker.trigger.addEventListener('keydown', (event) => {
      const options = [...picker.options.querySelectorAll('[role="option"]')];
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (picker.menu.hidden) openPicker(picker);
        else { picker.active = (picker.active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % Math.max(1, options.length); updatePickerActive(picker); }
      } else if (event.key === 'Enter' && !picker.menu.hidden) { event.preventDefault(); choosePickerOption(picker, options[picker.active]); }
      else if (event.key === 'Escape' && !picker.menu.hidden) { event.preventDefault(); closePicker(picker, true); }
    });
    picker.options.addEventListener('click', (event) => { const option = event.target.closest('[role="option"]'); if (option) choosePickerOption(picker, option); });
    field.addEventListener('change', () => updatePicker(field));
    updatePicker(field);
  }
  [fields.exam, fields.klass, fields.section, fields.subject].forEach((field, index) => createPicker(field, ['Examination', 'Class', 'Section', 'Subject'][index]));
  document.addEventListener('pointerdown', (event) => { pickers.forEach((picker) => { if (!picker.shell.contains(event.target) && !picker.menu.hidden) closePicker(picker); }); });
  async function get(url) { const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } }); const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Could not load data.'); return body; }
  async function post(url, body) { const response = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Accept: 'application/json' }, body: JSON.stringify(body) }); const data = await response.json(); if (!response.ok) { const error = new Error(data.error || 'Request failed.'); error.data = data; throw error; } return data; }
  function showRosterDialog(className = '', section = '') {
    const copy = one('[data-roster-copy]');
    copy.textContent = className && section
      ? `Add student details for ${className}, Section ${section} before entering marks.`
      : className
        ? `Add student details to ${className} before entering marks.`
        : 'Add student details to the roster before selecting an examination or entering marks.';
    if (!rosterDialog.open) rosterDialog.showModal();
  }
  function resetBelow(level) {
    if (level <= 1) { sectionsRequest += 1; subjectsRequest += 1; studentsRequest += 1; }
    else if (level <= 2) { subjectsRequest += 1; studentsRequest += 1; }
    if (level <= 1) { state.rosterSections = new Set(); fields.section.innerHTML = '<option value="">Select class first</option>'; fields.section.disabled = true; updatePicker(fields.section); }
    if (level <= 2) { fields.subject.innerHTML = '<option value="">Select section first</option>'; fields.subject.disabled = true; updatePicker(fields.subject); }
    state.students = []; state.loaded = false; state.allowEdit = false; renderRows();
  }
  async function loadSections() {
    resetBelow(1);
    const requestId = ++sectionsRequest;
    const className = fields.klass.value;
    if (!className) return;
    fields.section.disabled = true;
    fields.section.innerHTML = '<option value="">Loading sections…</option>';
    updatePicker(fields.section);
    try {
      const data = await get(`/admin/api/marks/sections?class=${encodeURIComponent(className)}`);
      if (requestId !== sectionsRequest || fields.klass.value !== className) return;
      state.rosterSections = new Set((data.rosterSections || []).map((value) => String(value).trim().toUpperCase()));
      fields.section.innerHTML = '<option value="">Choose section</option>' + data.sections.map((value) => `<option value="${escape(value)}">${escape(value)}</option>`).join('');
      fields.section.disabled = !data.sections.length;
      updatePicker(fields.section);
      if (!data.sections.length) setMessage('No sections are configured for this class yet.', 'is-warning');
    } catch (error) { if (requestId === sectionsRequest && fields.klass.value === className) setMessage(error.message, 'is-error'); }
  }
  async function loadSubjects() {
    resetBelow(2);
    const requestId = ++subjectsRequest;
    const className = fields.klass.value;
    const section = fields.section.value;
    if (!className || !section) return;
    fields.subject.disabled = true;
    fields.subject.innerHTML = '<option value="">Loading subjects…</option>';
    updatePicker(fields.subject);
    try {
      const data = await get(`/admin/api/marks/subjects?class=${encodeURIComponent(className)}&section=${encodeURIComponent(section)}`);
      if (requestId !== subjectsRequest || fields.klass.value !== className || fields.section.value !== section) return;
      state.subjects = data.subjects;
      fields.subject.innerHTML = '<option value="">Choose subject</option>' + data.subjects.map((value) => `<option value="${escape(value.name)}">${escape(value.name)}</option>`).join('');
      fields.subject.disabled = !data.subjects.length;
      updatePicker(fields.subject);
      if (!data.subjects.length) setMessage(`No subjects have been saved for ${className}, Section ${section} yet.`, 'is-warning');
    } catch (error) {
      if (requestId === subjectsRequest) { updatePicker(fields.subject); setMessage(error.message, 'is-error'); }
    }
  }
  function renderRows() {
    const body = one('[data-rows]');
    const selectedSubject = state.subjects.find((subject) => subject.name === fields.subject.value);
    const markLimits = selectedSubject?.mode === '50-50'
      ? { theory: 50, practical: 50 }
      : { theory: 75, practical: 25 };
    if (!state.students.length) body.innerHTML = fields.klass.value && fields.section.value
      ? `<tr><td colspan="7" class="kmark-empty">No students are registered in ${escape(fields.klass.value)}, Section ${escape(fields.section.value)}. <a href="/admin/students">Import or manage students</a>.</td></tr>`
      : '<tr><td colspan="7" class="kmark-empty">Choose a class and section to load students.</td></tr>';
    else body.innerHTML = state.students.map((student) => { const mark = student.mark; const total = mark ? Number(mark.theory) + Number(mark.practical) : ''; return `<tr data-student-row data-search="${escape(`${student.rollNumber} ${student.symbolNumber} ${student.studentName}`.toLowerCase())}"><td>${escape(student.rollNumber)}</td><td><strong>${escape(student.symbolNumber)}</strong></td><td>${escape(student.studentName || '—')}</td><td><input class="kmark-score" type="number" min="0" max="${markLimits.theory}" step="0.01" aria-label="Theory for ${escape(student.symbolNumber)} (maximum ${markLimits.theory})" data-theory value="${mark ? escape(mark.theory) : ''}" /></td><td><input class="kmark-score" type="number" min="0" max="${markLimits.practical}" step="0.01" aria-label="Practical for ${escape(student.symbolNumber)} (maximum ${markLimits.practical})" data-practical value="${mark ? escape(mark.practical) : ''}" /></td><td data-total>${total === '' ? '—' : total}</td><td><span class="kmark-status ${mark ? 'is-saved' : 'is-pending'}">${mark ? escape(mark.status === 'edited' ? 'Edited' : 'Saved') : 'Missing'}</span><input type="hidden" data-id value="${escape(student.id)}"/></td></tr>`; }).join('');
    one('[data-save]').disabled = !state.students.length;
    one('[data-search]').disabled = !state.students.length;
    one('[data-total]').textContent = state.students.length || '—';
    one('[data-entered]').textContent = state.students.filter((item) => item.mark).length;
    one('[data-completion]').textContent = `${state.students.length ? Math.round(state.students.filter((item) => item.mark).length / state.students.length * 100) : 0}%`;
    one('[data-table-meta]').textContent = state.students.length ? `${state.students.length} students · ${state.students.filter((item) => !item.mark).length} missing marks` : 'Choose all filters to load this section.';
  }
  async function loadStudents(showExistingDialog = true) {
    if (![fields.year, fields.exam, fields.klass, fields.section, fields.subject].every((field) => field.value.trim())) { resetBelow(3); return; }
    const requestId = ++studentsRequest;
    const selection = { year: fields.year.value.trim(), exam: fields.exam.value, className: fields.klass.value, section: fields.section.value, subject: fields.subject.value };
    one('[data-save]').disabled = true;
    setMessage('Loading student roster and saved marks…');
    const params = new URLSearchParams({ class: selection.className, section: selection.section, academicYear: selection.year, examType: selection.exam, subject: selection.subject });
    try {
      const data = await get(`/admin/api/marks/students?${params}`);
      if (requestId !== studentsRequest || fields.year.value.trim() !== selection.year || fields.exam.value !== selection.exam || fields.klass.value !== selection.className || fields.section.value !== selection.section || fields.subject.value !== selection.subject) return;
      state.students = data.students; state.loaded = true; state.allowEdit = false;
      const savedCredit = data.students.find((student) => student.mark && Number.isFinite(Number(student.mark.credit)))?.mark.credit;
      if (savedCredit !== undefined) fields.credit.value = savedCredit;
      renderRows();
      one('[data-teacher]').textContent = data.teacher || '—';
      setMessage(data.totalStudents ? `${data.enteredCount} of ${data.totalStudents} marks saved for this selection.` : 'No imported students found in this class and section.', data.enteredCount ? 'is-success' : '');
      if (showExistingDialog && data.enteredCount) showEditDialog(data.enteredCount, data.totalStudents, data.completion, data.teacher, data.updatedAt);
    } catch (error) {
      if (requestId === studentsRequest) {
        one('[data-save]').disabled = !state.students.length;
        setMessage(error.message, 'is-error');
      }
    }
  }
  async function loadOverview() {
    const requestId = ++overviewRequest;
    const selection = { year: fields.year.value.trim(), exam: fields.exam.value.trim(), className: fields.klass.value, section: fields.section.value };
    if (!selection.year || !selection.exam || !selection.className || !selection.section) {
      one('[data-overview]').hidden = true;
      return;
    }
    one('[data-overview]').hidden = true;
    try {
      const params = new URLSearchParams({ class: selection.className, section: selection.section, academicYear: selection.year, examType: selection.exam });
      const data = await get(`/admin/api/marks/overview?${params}`);
      if (requestId !== overviewRequest || fields.year.value.trim() !== selection.year || fields.exam.value !== selection.exam || fields.klass.value !== selection.className || fields.section.value !== selection.section || !data.ready) return;
      one('[data-overview]').hidden = false;
      one('[data-overview-caption]').textContent = `${selection.className} · Section ${selection.section} · ${selection.exam} · ${selection.year}`;
      one('[data-overview-students]').textContent = data.totalStudents;
      one('[data-overview-subjects]').textContent = data.totalSubjects;
      one('[data-overview-completed]').textContent = data.completedSubjects;
      one('[data-overview-pending]').textContent = data.pendingSubjects;
      one('[data-overview-incomplete]').textContent = data.incompleteEntries;
      const total = data.subjects.length;
      const completion = total ? Math.round(data.subjects.reduce((sum, subject) => sum + subject.completion, 0) / total) : 0;
      one('[data-ring-value]').textContent = `${completion}%`;
      one('[data-ring]').style.setProperty('--completion', `${completion}%`);
      one('[data-overview-rows]').innerHTML = data.subjects.map((subject) => `<tr><td>${escape(subject.className)}</td><td>${escape(subject.section || '—')}</td><td><strong>${escape(subject.name)}</strong></td><td>${subject.entered}/${subject.total}</td><td><div class="kmark-progress"><span style="width:${subject.completion}%"></span></div>${subject.completion}%</td><td><span class="kmark-status ${subject.status === 'Completed' ? 'is-saved' : 'is-pending'}">${escape(subject.status)}</span></td></tr>`).join('') || '<tr><td colspan="6" class="kmark-empty">No subjects are configured for the selected classes and sections.</td></tr>';
    } catch (error) { if (requestId === overviewRequest) setMessage(error.message, 'is-error'); }
  }
  function showEditDialog(entered, total, percent, teacher, updatedAt) {
    const dialog = one('[data-confirm]'); one('[data-dialog-title]').textContent = entered === total ? 'Marks already entered' : 'Incomplete marks entry';
    one('[data-dialog-copy]').textContent = `${fields.subject.value} marks for ${fields.klass.value}, Section ${fields.section.value}, ${fields.exam.value} have saved records.`;
    one('[data-dialog-meta]').innerHTML = `<span>Academic year <b>${escape(fields.year.value)}</b></span><span>Students <b>${entered}/${total}</b></span><span>Completion <b>${percent}%</b></span><span>Entered by <b>${escape(teacher || 'Unknown admin')}</b></span><span>Updated <b>${updatedAt ? new Date(updatedAt).toLocaleString() : '—'}</b></span>`;
    const confirm = dialog.querySelector('[value="confirm"]'); confirm.textContent = 'Edit marks'; confirm.hidden = false;
    dialog.showModal();
    dialog.addEventListener('close', () => { if (dialog.returnValue === 'confirm') { state.allowEdit = true; setMessage('Edit mode enabled. Changes will be recorded with your admin account.', 'is-warning'); } }, { once: true });
  }
  async function init() {
    try {
      const [classes, exams] = await Promise.all([get('/admin/api/marks/classes'), get('/admin/api/marks/examinations')]);
      fields.klass.innerHTML = '<option value="">Choose class</option>' + classes.classes.map((value) => `<option value="${escape(value)}">${escape(value)}</option>`).join('');
      fields.exam.innerHTML = '<option value="">Choose examination</option>' + exams.examinations.map((value) => `<option value="${escape(value)}"${value.toLowerCase() === 'first term' ? ' selected' : ''}>${escape(value)}</option>`).join('');
      fields.klass.disabled = !classes.classes.length; fields.exam.disabled = !exams.examinations.length;
      updatePicker(fields.klass); updatePicker(fields.exam);
    } catch (error) { setMessage(error.message, 'is-error'); }
  }
  fields.klass.addEventListener('change', () => { loadSections(); loadOverview(); });
  fields.section.addEventListener('change', () => { loadSubjects(); loadOverview(); });
  fields.subject.addEventListener('change', () => { updatePicker(fields.subject); const subject = state.subjects.find((item) => item.name === fields.subject.value); fields.credit.value = subject?.credit ?? 4; loadStudents(true); });
  fields.exam.addEventListener('change', () => { loadOverview(); if (fields.subject.value) loadStudents(true); });
  fields.year.addEventListener('change', () => { loadOverview(); if (fields.subject.value) loadStudents(true); });
  one('[data-rows]').addEventListener('input', (event) => { if (event.target.matches('[data-theory], [data-practical]')) { const row = event.target.closest('tr'); const theory = Number(row.querySelector('[data-theory]').value || 0); const practical = Number(row.querySelector('[data-practical]').value || 0); row.querySelector('[data-total]').textContent = row.querySelector('[data-theory]').value || row.querySelector('[data-practical]').value ? theory + practical : '—'; row.classList.add('is-dirty'); } });
  one('[data-search]').addEventListener('input', (event) => { const query = event.target.value.trim().toLowerCase(); root.querySelectorAll('[data-student-row]').forEach((row) => { row.hidden = !row.dataset.search.includes(query); }); });
  one('[data-save]').addEventListener('click', async () => {
    const entries = [...root.querySelectorAll('[data-student-row]')].map((row) => ({ studentId: row.querySelector('[data-id]').value, theory: row.querySelector('[data-theory]').value.trim(), practical: row.querySelector('[data-practical]').value.trim() }));
    if (entries.some((entry) => Boolean(entry.theory) !== Boolean(entry.practical))) return setMessage('Enter both theory and practical marks for each student, or leave both blank.', 'is-error');
    const marks = entries.filter((entry) => entry.theory !== '' && entry.practical !== '').map((entry) => ({ ...entry, theory: Number(entry.theory), practical: Number(entry.practical) }));
    if (!marks.length) return setMessage('Enter marks for at least one student before saving.', 'is-error');
    const selectedSubject = state.subjects.find((subject) => subject.name === fields.subject.value);
    const markLimits = selectedSubject?.mode === '50-50' ? { theory: 50, practical: 50 } : { theory: 75, practical: 25 };
    if (marks.some((entry) => !Number.isFinite(entry.theory) || !Number.isFinite(entry.practical) || entry.theory < 0 || entry.theory > markLimits.theory || entry.practical < 0 || entry.practical > markLimits.practical)) {
      return setMessage(`Marks must be within 0–${markLimits.theory} for theory and 0–${markLimits.practical} for practical.`, 'is-error');
    }
    const credit = Number(fields.credit.value);
    if (!Number.isFinite(credit) || credit < 0 || credit > 10) return setMessage('Credit hours must be between 0 and 10.', 'is-error');
    const button = one('[data-save]'); button.disabled = true; button.textContent = 'Saving…';
    try { const result = await post('/admin/api/marks/save', { academicYear: fields.year.value.trim(), examType: fields.exam.value, class: fields.klass.value, section: fields.section.value, subject: fields.subject.value, credit, marks, editExisting: state.allowEdit }); state.allowEdit = false; await loadStudents(false); await loadOverview(); setMessage(`${result.saved} marks saved. Public results calculated and stored; search using the student symbol number.`, 'is-success'); }
    catch (error) { if (error.data?.duplicate) showEditDialog(state.students.filter((student) => student.mark).length, state.students.length, Number(one('[data-completion]').textContent.replace('%', '')) || 0, one('[data-teacher]').textContent, null); setMessage(error.message, 'is-warning'); }
    finally { button.textContent = 'Save marks'; button.disabled = !state.students.length; }
  });
  pickers.forEach((picker) => updatePicker(picker.field));
  init();
})();
