// Browser behavior for searching, filtering, and printing admin marksheets.
(() => {
  const root = document.querySelector('.admin-marksheet-page');
  if (!root) return;

  const classSelect = root.querySelector('[data-sheet-class]');
  const sectionSelect = root.querySelector('[data-sheet-section]');
  const searchInput = root.querySelector('[data-sheet-search]');
  const printSectionButton = root.querySelector('[data-print-section]');
  const count = root.querySelector('[data-sheet-count]');
  const rows = [...root.querySelectorAll('[data-sheet-row]')];
  const sheets = [...root.querySelectorAll('[data-print-sheet]')];

  function matches(row, includeSearch = true) {
    const classMatches = !classSelect.value || row.dataset.class === classSelect.value;
    const sectionMatches = !sectionSelect.value || row.dataset.section === sectionSelect.value;
    const term = includeSearch ? searchInput.value.trim().toLocaleLowerCase() : '';
    return classMatches && sectionMatches && (!term || row.dataset.search.includes(term));
  }

  function update() {
    let shown = 0;
    rows.forEach((row) => {
      const visible = matches(row);
      row.hidden = !visible;
      if (visible) shown += 1;
    });
    count.textContent = `Showing ${shown} result${shown === 1 ? '' : 's'}. Choose a class and section to print all results for that section.`;
    const sectionCount = sheets.filter((sheet) => matches(sheet, false)).length;
    printSectionButton.disabled = !classSelect.value || !sectionSelect.value || sectionCount === 0;
    printSectionButton.textContent = sectionCount
      ? `Print all in selected section (${sectionCount})`
      : 'Print all in selected section';
  }

  function printSheets(selected) {
    sheets.forEach((sheet) => sheet.classList.remove('is-print-target', 'is-last-print-target'));
    selected.forEach((sheet) => sheet.classList.add('is-print-target'));
    if (!selected.length) return;
    selected[selected.length - 1].classList.add('is-last-print-target');
    window.print();
  }

  root.addEventListener('click', (event) => {
    const oneButton = event.target.closest('[data-print-one]');
    if (oneButton) {
      const sheet = sheets.find((item) => item.dataset.printSheet === oneButton.dataset.printOne);
      printSheets(sheet ? [sheet] : []);
      return;
    }
    if (event.target.closest('[data-print-section]')) {
      printSheets(sheets.filter((sheet) => matches(sheet, false)));
    }
  });

  [classSelect, sectionSelect].forEach((select) => select.addEventListener('change', update));
  searchInput.addEventListener('input', update);
  window.addEventListener('afterprint', () => sheets.forEach((sheet) => sheet.classList.remove('is-print-target', 'is-last-print-target')));
  update();
})();
