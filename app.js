(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const books = [];
  const timing = {
    insert: { last: null, total: 0, runs: 0 },
    search: { last: null, total: 0, runs: 0 },
    delete: { last: null, total: 0, runs: 0 },
    sort: { last: null, total: 0, runs: 0 }
  };
  const log = [];
  let busy = false;
  let scanIndex = -1;
  let foundIndex = -1;
  let insertedIndex = -1;
  let deletedShiftIndex = -1;
  let visualOverride = null;
  let toastHandle;

  const SAMPLE_BOOKS = [
    { isbn: '9780131103627', title: 'The C Programming Language', author: 'Brian W. Kernighan' },
    { isbn: '9780262033848', title: 'Introduction to Algorithms', author: 'Thomas H. Cormen' },
    { isbn: '9780132350884', title: 'Clean Code', author: 'Robert C. Martin' },
    { isbn: '9780201633610', title: 'Design Patterns', author: 'Erich Gamma' },
    { isbn: '9781492056355', title: 'Fluent Python', author: 'Luciano Ramalho' }
  ];

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function formatMs(ms) { return `${ms.toFixed(4)} ms`; }
  function prettyTime(ms) {
    if (ms === null || !Number.isFinite(ms)) return '—';
    return ms < 1 ? `${(ms * 1000).toFixed(2)} µs` : `${ms.toFixed(4)} ms`;
  }

  function showToast(message) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastHandle);
    toastHandle = setTimeout(() => toast.classList.remove('show'), 2300);
  }

  function setStatus(message, kind = '') {
    const element = $('operationStatus');
    element.className = `operation-status ${kind}`.trim();
    element.innerHTML = `<span class="status-dot"></span><span>${escapeHtml(message)}</span>`;
  }

  function setBusy(value) {
    busy = value;
    document.querySelectorAll('button, input').forEach((element) => {
      if (element.id !== 'resetBtn') element.disabled = value;
    });
    $('resetBtn').disabled = value;
  }

  function recordTiming(type, elapsed, description) {
    const item = timing[type];
    item.last = elapsed;
    item.total += elapsed;
    item.runs += 1;
    log.unshift({ type, description, elapsed, at: new Date() });
    if (log.length > 8) log.pop();
    renderTiming();
    renderLog();
    $('lastOperation').textContent = type === 'sort' ? 'A–Z Sort' : type[0].toUpperCase() + type.slice(1);
    $('lastOperationTime').textContent = `${prettyTime(elapsed)} · latest run`;
  }

  function renderTiming() {
    for (const type of Object.keys(timing)) {
      const item = timing[type];
      $(`${type}Last`).textContent = prettyTime(item.last);
      $(`${type}Total`).textContent = formatMs(item.total);
      $(`${type}Runs`).textContent = `${item.runs} ${item.runs === 1 ? 'run' : 'runs'}`;
    }
  }

  function renderLog() {
    if (!log.length) {
      $('operationLog').innerHTML = '<div class="log-empty">No operations recorded yet.</div>';
      return;
    }
    $('operationLog').innerHTML = log.map((entry) => `
      <div class="log-row">
        <span class="log-type ${entry.type}">${entry.type.toUpperCase()}</span>
        <span class="log-desc" title="${escapeHtml(entry.description)}">${escapeHtml(entry.description)}</span>
        <span class="log-time">${prettyTime(entry.elapsed)}</span>
      </div>`).join('');
  }

  function renderBooks() {
    const visibleBooks = visualOverride || books;
    $('bookCount').textContent = books.length;
    $('arrayLength').innerHTML = `${books.length} <small>/ dynamic</small>`;
    $('nextIndex').textContent = books.length;
    $('metaLength').textContent = books.length;
    $('insertIndexHint').textContent = books.length;

    if (!visibleBooks.length) {
      $('arrayStage').innerHTML = `
        <div class="empty-array">
          <div class="empty-stack"><span>＋</span></div>
          <strong>No books in the array yet</strong>
          <p>Add your first book above. It will appear at index 0.</p>
        </div>`;
      return;
    }

    $('arrayStage').innerHTML = `<div class="array-cells">${visibleBooks.map((book, index) => {
      let stateClass = '';
      let tag = '';
      if (index === scanIndex) { stateClass = 'scanning'; tag = 'CHECKING'; }
      if (index === foundIndex) { stateClass = 'found'; tag = 'MATCH'; }
      if (index === insertedIndex) { stateClass = 'inserted'; tag = 'ADDED'; }
      if (index === deletedShiftIndex) { stateClass = 'deleted-shift'; tag = 'SHIFTED'; }
      return `<article class="array-cell ${stateClass}">
        <span class="array-index">INDEX ${index}</span><span class="cell-tag">${tag}</span>
        <div class="cell-title">${escapeHtml(book.title)}</div>
        <div class="cell-meta">ISBN ${escapeHtml(book.isbn)}</div>
        <div class="cell-author">${escapeHtml(book.author)}</div>
      </article>`;
    }).join('')}</div>`;
  }

  function renderAll() {
    renderBooks();
    renderTiming();
    renderLog();
  }

  function linearSearch(isbn, list = books) {
    const steps = [];
    for (let i = 0; i < list.length; i += 1) {
      steps.push(i);
      if (list[i].isbn.toLowerCase() === isbn.toLowerCase()) {
        return { index: i, steps };
      }
    }
    return { index: -1, steps };
  }

  async function replayScan(source, steps, matchIndex = -1, keepSnapshot = false) {
    visualOverride = keepSnapshot ? source : null;
    scanIndex = -1;
    foundIndex = -1;
    insertedIndex = -1;
    deletedShiftIndex = -1;
    renderBooks();
    for (const index of steps) {
      scanIndex = index;
      setStatus(`Linear search: checking index ${index} · ISBN ${source[index].isbn}`);
      renderBooks();
      await wait(360);
    }
    scanIndex = -1;
    foundIndex = matchIndex;
    renderBooks();
    if (matchIndex >= 0) await wait(420);
    if (keepSnapshot) visualOverride = null;
    scanIndex = -1;
    foundIndex = -1;
    renderBooks();
  }

  function resetSearchResult() {
    $('searchResult').className = 'result-box';
    $('searchResult').innerHTML = '<div class="result-placeholder"><span class="result-symbol">⌕</span><span>Search result will appear here.</span></div>';
  }
  function resetDeleteResult() {
    $('deleteResult').className = 'result-box result-box-muted';
    $('deleteResult').innerHTML = '<div class="result-placeholder"><span class="result-symbol">−</span><span>Deletion status will appear here.</span></div>';
  }

  $('addForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const isbn = $('addIsbn').value.trim();
    const title = $('addTitle').value.trim();
    const author = $('addAuthor').value.trim();
    if (!isbn || !title || !author) return;

    setBusy(true);
    const start = performance.now();
    const duplicate = books.some((book) => book.isbn.toLowerCase() === isbn.toLowerCase());
    if (!duplicate) books.push({ isbn, title, author });
    const elapsed = performance.now() - start;
    recordTiming('insert', elapsed, duplicate ? `Duplicate ISBN · ${isbn}` : `${title} · index ${books.length - 1}`);

    if (duplicate) {
      setStatus(`Insert cancelled: ISBN ${isbn} already exists in the array.`, 'warning');
      showToast('A book with this ISBN already exists.');
      setBusy(false);
      return;
    }

    const addedAt = books.length - 1;
    renderBooks();
    insertedIndex = addedAt;
    renderBooks();
    setStatus(`Inserted “${title}” at index ${addedAt}. Array length is now ${books.length}.`);
    $('addForm').reset();
    $('alphabeticalTable').innerHTML = '<div class="table-empty">The book list changed. Choose “Display A–Z” to refresh the alphabetical view.</div>';
    $('searchIsbn').value = isbn;
    $('deleteIsbn').value = isbn;
    await wait(550);
    insertedIndex = -1;
    renderBooks();
    resetSearchResult();
    resetDeleteResult();
    setBusy(false);
  });

  $('searchForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const isbn = $('searchIsbn').value.trim();
    if (!isbn) return;
    setBusy(true);
    const start = performance.now();
    const result = linearSearch(isbn);
    const elapsed = performance.now() - start;
    recordTiming('search', elapsed, result.index >= 0 ? `Found ${isbn} at index ${result.index}` : `Not found · ${isbn}`);

    await replayScan([...books], result.steps, result.index);
    const box = $('searchResult');
    if (result.index >= 0) {
      const book = books[result.index];
      box.className = 'result-box success';
      box.innerHTML = `<div class="result-title">Book found at index ${result.index}</div><div class="result-detail"><strong>${escapeHtml(book.title)}</strong> · ${escapeHtml(book.author)}<br>ISBN: ${escapeHtml(book.isbn)}</div>`;
      setStatus(`Search successful. Matching book found at array index ${result.index}.`);
    } else {
      box.className = 'result-box error';
      box.innerHTML = `<div class="result-title">No book found</div><div class="result-detail">No record with ISBN ${escapeHtml(isbn)} exists in the current array.</div>`;
      setStatus(`Search complete: no book found for ISBN ${isbn}.`, 'error');
    }
    setBusy(false);
  });

  $('deleteForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const isbn = $('deleteIsbn').value.trim();
    if (!isbn) return;
    setBusy(true);
    const before = [...books];
    const start = performance.now();
    const result = linearSearch(isbn);
    let removed = null;
    if (result.index >= 0) removed = books.splice(result.index, 1)[0];
    const elapsed = performance.now() - start;
    recordTiming('delete', elapsed, removed ? `Deleted ${isbn} from index ${result.index}` : `Not found · ${isbn}`);

    const box = $('deleteResult');
    if (!removed) {
      await replayScan(before, result.steps, -1, true);
      box.className = 'result-box error';
      box.innerHTML = `<div class="result-title">No book found — nothing deleted</div><div class="result-detail">ISBN ${escapeHtml(isbn)} is not present in the array.</div>`;
      setStatus(`Delete stopped: no book found for ISBN ${isbn}. The array was not changed.`, 'error');
    } else {
      await replayScan(before, result.steps, result.index, true);
      deletedShiftIndex = result.index < books.length ? result.index : -1;
      renderBooks();
      if (deletedShiftIndex >= 0) await wait(420);
      deletedShiftIndex = -1;
      renderBooks();
      const shiftMessage = result.index < books.length ? 'Later entries shifted left to fill the gap.' : 'It was the last entry, so no shifting was needed.';
      box.className = 'result-box success';
      box.innerHTML = `<div class="result-title">Book deleted successfully</div><div class="result-detail"><strong>${escapeHtml(removed.title)}</strong> was removed from index ${result.index}. ${shiftMessage} Array length: ${books.length}.</div>`;
      setStatus(`Deleted “${removed.title}” from index ${result.index}. ${shiftMessage} Array length is now ${books.length}.`);
      $('searchIsbn').value = isbn;
      $('alphabeticalTable').innerHTML = '<div class="table-empty">The book list changed. Choose “Display A–Z” to refresh the alphabetical view.</div>';
    }
    $('deleteIsbn').value = '';
    setBusy(false);
  });

  $('sortBtn').addEventListener('click', () => {
    if (busy) return;
    const start = performance.now();
    const sorted = [...books].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
    const elapsed = performance.now() - start;
    recordTiming('sort', elapsed, `Displayed ${sorted.length} book${sorted.length === 1 ? '' : 's'} A–Z`);
    if (!sorted.length) {
      $('alphabeticalTable').innerHTML = '<div class="table-empty">There are no books to display. Add books to the array first.</div>';
      setStatus('A–Z display is empty because there are no books in the array.', 'warning');
      return;
    }
    $('alphabeticalTable').innerHTML = `
      <table class="book-table"><thead><tr><th>NO.</th><th>ISBN</th><th>BOOK TITLE</th><th>AUTHOR</th></tr></thead>
      <tbody>${sorted.map((book, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(book.isbn)}</td><td><strong>${escapeHtml(book.title)}</strong></td><td>${escapeHtml(book.author)}</td></tr>`).join('')}</tbody></table>`;
    setStatus(`Displayed ${sorted.length} book${sorted.length === 1 ? '' : 's'} in alphabetical order. The stored array order is unchanged.`);
  });

  $('loadSamplesBtn').addEventListener('click', () => {
    if (busy) return;
    if (books.length) {
      showToast('Example books can be loaded only into an empty array.');
      return;
    }
    books.push(...SAMPLE_BOOKS.map((book) => ({ ...book })));
    renderBooks();
    setStatus('Loaded 5 example books. They were inserted into the unsorted array in the order shown.');
    $('alphabeticalTable').innerHTML = '<div class="table-empty">Choose “Display A–Z” to arrange the current books by title.</div>';
    showToast('5 example books added.');
  });

  $('resetBtn').addEventListener('click', () => {
    if (busy) return;
    books.splice(0, books.length);
    for (const item of Object.values(timing)) { item.last = null; item.total = 0; item.runs = 0; }
    log.splice(0, log.length);
    scanIndex = -1; foundIndex = -1; insertedIndex = -1; deletedShiftIndex = -1; visualOverride = null;
    $('addForm').reset(); $('searchForm').reset(); $('deleteForm').reset();
    $('alphabeticalTable').innerHTML = '<div class="table-empty">Choose “Display A–Z” to arrange the current books by title.</div>';
    $('lastOperation').textContent = '—';
    $('lastOperationTime').textContent = 'No operation measured yet';
    resetSearchResult(); resetDeleteResult();
    renderAll();
    setStatus('Reset complete. The array is empty and timing totals are cleared.');
  });

  renderAll();
})();
