import {esc, moneyToSen, safeError, validDate} from './core.js';
import {EXPENSE_CATEGORIES, validateExpense} from './expenses.js';

const assets = new URL('./ocr/', import.meta.url);
const monthNumbers = new Map('jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').map((name, index) => [name, index + 1]));
for (const [name, month] of [['mac', 3], ['mei', 5], ['ogo', 8], ['okt', 10], ['dis', 12]]) monthNumbers.set(name, month);
const amountAtEnd = /(?:^|\s)(?:([+−–—-])\s*)?RM\s*(?:([+−–—-])\s*)?((?:\d{1,3}(?:,\d{3})+|\d{1,7})\s*\.\s*\d{2})\s*$/i;
const maximumRows = 40;

export const statementImportContent = `
  <section class="statement-import" data-statement-import>
    <div class="statement-pick">
      <p>Choose a bank transaction history screenshot. It stays on this device.</p>
      <label class="ols-field statement-file-field">Transaction screenshot
        <input type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" data-statement-file>
      </label>
      <button type="button" class="ols-secondary statement-sample" data-statement-sample>Try a fictional sample</button>
      <p class="quiet">The sample uses fictional transactions, so you can try the review without choosing a personal screenshot.</p>
    </div>
    <p class="statement-status" data-statement-status role="status" aria-live="polite" hidden></p>
    <div data-statement-review hidden></div>
  </section>`;

function dateHeading(text) {
  const match = /^(\d{1,2})[\s./-]+([a-z]{3,9})(?:[\s,./-]+(\d{4}))?$/i.exec(text);
  if (!match) return null;
  const month = monthNumbers.get(match[2].slice(0, 3).toLowerCase());
  if (!month) return null;
  if (!match[3]) return '';
  const date = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  return validDate(date) ? date : '';
}

function description(parts) {
  return parts.join(' ')
    .replace(/^\s*DUITNOW\s+QR\b/i, '')
    .replace(/\s*\*[A-Za-z0-9-]+/g, ' ')
    .replace(/\b(?:QR|MBBQR|REF)[- :]*\d[A-Za-z0-9-]{3,}\b/gi, ' ')
    .replace(/\b[A-Za-z]*\d{5,}[A-Za-z0-9-]*\b/g, ' ')
    .replace(/^[\s,.*:;/-]+|[\s,.*:;/-]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 160);
}

function suggestedCategory(title) {
  if (/\b(?:cafe|coffee|food|restaurant|restoran|bakery|bistro|kopi|makan|pizza)\b/i.test(title)) return 'Food';
  if (/\b(?:toll|petrol|fuel|parking|transit|rail|train|bus)\b/i.test(title)) return 'Transport';
  if (/\b(?:baby|diaper|nappy)\b/i.test(title)) return 'Baby';
  return 'Other';
}

function visualLines(blocks) {
  const words = (blocks || []).flatMap(block => (block.paragraphs || []).flatMap(paragraph =>
    (paragraph.lines || []).flatMap(line => line.words || [])));
  const positions = words.filter(word => word.text?.trim() && word.bbox).map(({text, bbox}) => ({
    text: text.trim(), x: bbox.x0, y: (bbox.y0 + bbox.y1) / 2, height: bbox.y1 - bbox.y0
  })).sort((a, b) => a.y - b.y);
  const lines = [];
  for (const word of positions) {
    const line = lines.at(-1);
    if (line && word.y - line.y <= Math.max(5, Math.min(word.height, line.height) * 0.45)) {
      line.words.push(word);
    } else {
      lines.push({y: word.y, height: word.height, words: [word]});
    }
  }
  return lines.map(({y, height, words: lineWords}) => ({
    text: lineWords.sort((a, b) => a.x - b.x).map(word => word.text).join(' '), y, height
  }));
}

function readGroup(lines, date) {
  const amounts = [];
  const labels = [];
  for (const line of lines) {
    const match = amountAtEnd.exec(line.text);
    if (match) {
      const debit = [match[1], match[2]].some(sign => sign && sign !== '+') && match[1] !== '+' && match[2] !== '+';
      const amount = match[3].replace(/[,\s]/g, '');
      amounts.push({debit, amount, height: line.height, y: line.y, labels: []});
    }
    const label = line.text.slice(0, match?.index ?? line.text.length).trim();
    if (label && !/^(?:Transactions?|(?:Bank )?Transaction history|Sample Bank|Example only\b.*|\d{1,2}:\d{2})$/i.test(label)) {
      labels.push({...line, text: label});
    }
  }
  if (!amounts.length) return [];

  let nearest = 0;
  for (const label of labels) {
    while (nearest < amounts.length - 1 && Math.abs(label.y - amounts[nearest + 1].y) < Math.abs(label.y - amounts[nearest].y)) {
      nearest++;
    }
    const amount = amounts[nearest];
    if (Math.abs(label.y - amount.y) <= Math.max(16, (label.height + amount.height) * 1.5)) amount.labels.push(label.text);
  }
  return amounts.filter(row => row.debit && Number(row.amount) > 0).map(row => {
    const title = description(row.labels);
    return {title, date, amount: row.amount, category: suggestedCategory(title)};
  });
}

export function parseStatementLines(lines, today) {
  const rows = [];
  let date = '', group = [];
  for (const line of lines) {
    const nextDate = dateHeading(line.text.trim());
    if (nextDate !== null) {
      rows.push(...readGroup(group, date));
      date = nextDate <= today ? nextDate : '';
      group = [];
    } else {
      group.push(line);
    }
  }
  rows.push(...readGroup(group, date));
  return rows;
}

async function prepareImage(blob, signal) {
  if (!blob?.size || blob.size > 12 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp', ''].includes(blob.type)) {
    throw safeError('Choose a PNG, JPEG or WebP screenshot up to 12 MB.');
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw safeError('This image could not be opened. Try a PNG or JPEG screenshot.'); });
    if (signal.aborted) throw signal.reason;
    const width = image.naturalWidth, height = image.naturalHeight;
    if (!width || !height || width * height > 32_000_000) throw safeError('This screenshot is too large. Crop it to a shorter list and try again.');
    const scale = Math.min(1, 1800 / width, 6000 / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw safeError('This device could not prepare the screenshot.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const prepared = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!prepared) throw safeError('This device could not prepare the screenshot.');
    return prepared;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function recognizeScreenshot(blob, today, signal, progress) {
  const prepared = await prepareImage(blob, signal);
  const {default: tesseract} = await import('./ocr/tesseract.esm.min.js');
  if (signal.aborted) throw signal.reason;
  let rejectScan;
  const scanError = new Promise((resolve, reject) => { rejectScan = reject; });
  const abort = () => rejectScan(signal.reason);
  signal.addEventListener('abort', abort, {once: true});
  let worker;
  const started = tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
    workerPath: new URL('worker.min.js', assets).href,
    corePath: assets.href,
    langPath: assets.href,
    workerBlobURL: false,
    cacheMethod: 'none',
    errorHandler: reason => rejectScan(new Error(String(reason))),
    logger: ({status, progress: fraction}) => {
      if (status === 'recognizing text' && !signal.aborted) {
        progress(`Reading screenshot on this device… ${Math.round(fraction * 100)}%`);
      }
    }
  });
  try {
    worker = await Promise.race([started, scanError]);
    await Promise.race([worker.setParameters({tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT}), scanError]);
    const {data} = await Promise.race([worker.recognize(prepared, {}, {text: false, blocks: true}), scanError]);
    return parseStatementLines(visualLines(data.blocks), today);
  } finally {
    signal.removeEventListener('abort', abort);
    if (worker) await worker.terminate();
    else started.then(lateWorker => lateWorker.terminate()).catch(() => {});
  }
}

async function fictionalScreenshot(today) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 650;
  const context = canvas.getContext('2d');
  if (!context) throw safeError('This device could not prepare the sample screenshot.');
  context.fillStyle = '#f7f7f9';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#20212a';
  context.font = '700 42px Arial';
  context.fillText('Sample transaction history', 56, 80);
  context.font = '26px Arial';
  context.fillStyle = '#666875';
  context.fillText('Fictional records for the portfolio demo', 56, 126);
  const format = date => new Intl.DateTimeFormat('en-GB', {
    day:'2-digit', month:'short', year:'numeric', timeZone:'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
  const previous = offset => new Date(Date.parse(today + 'T00:00:00Z') - offset * 86_400_000).toISOString().slice(0, 10);
  const groups = [
    {date:previous(1), rows:['DUITNOW QR Sunny Cafe -RM 18.50','DUITNOW QR Green Grocer -RM 42.30']},
    {date:previous(2), rows:['DUITNOW QR Metro Petrol -RM 30.00']},
  ];
  let y = 195;
  for (const group of groups) {
    context.fillStyle = '#6d3150';
    context.font = '700 30px Arial';
    context.fillText(format(group.date), 56, y);
    y += 55;
    context.fillStyle = '#20212a';
    context.font = '28px Arial';
    for (const row of group.rows) {
      context.fillText(row, 56, y);
      y += 54;
    }
    y += 18;
  }
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(safeError('This device could not prepare the sample screenshot.'));
  }, 'image/png'));
}

function duplicateKey(date, amount) {
  if (!validDate(date)) return '';
  try {
    const sen = moneyToSen(amount);
    return sen ? `${date}/${sen}` : '';
  } catch {
    return '';
  }
}

function matchingExpenses(expenses) {
  return new Set(expenses.filter(expense => !expense.removed).map(expense => `${expense.date}/${expense.amountSen}`));
}

function reviewRow(row, index, options, duplicate) {
  const categoryOptions = EXPENSE_CATEGORIES.map(category =>
    `<option${category === row.category ? ' selected' : ''}>${esc(category)}</option>`).join('');
  const profiles = options.profiles.map(profile =>
    `<option value="${esc(profile.id)}"${profile.id === options.uid ? ' selected' : ''}>${esc(profile.name)}</option>`).join('');
  return `<article class="statement-row" data-statement-row>
    <div class="statement-row-heading">
      <label class="statement-row-check"><input type="checkbox" name="include-${index}" aria-label="Include transaction"${duplicate ? '' : ' checked'}></label>
      <div class="statement-row-copy"><strong data-statement-name>${esc(row.title || 'Add a description')}</strong><small data-statement-meta></small></div>
      <strong class="statement-amount" data-statement-amount>RM ${esc(row.amount)}</strong>
    </div>
    <p class="statement-row-warning" data-statement-warning hidden></p>
    <details ${row.date && row.title ? '' : 'open'}>
      <summary>Edit details</summary>
      <div class="statement-fields">
        <label class="ols-field statement-description">Description<input name="title-${index}" type="text" value="${esc(row.title)}" maxlength="160"></label>
        <label class="ols-field">Date spent<input name="date-${index}" type="date" value="${esc(row.date)}" min="1900-01-01" max="${esc(options.today)}"></label>
        <label class="ols-field">Amount (RM)<input name="amount-${index}" type="text" value="${esc(row.amount)}" inputmode="decimal" maxlength="10"></label>
        <label class="ols-field">Category<select name="category-${index}">${categoryOptions}</select></label>
        <label class="ols-field">Who paid?<select name="paidBy-${index}">${profiles}</select></label>
      </div>
    </details>
  </article>`;
}

export function mountStatementImport(form, options) {
  const root = form.querySelector('[data-statement-import]');
  const file = root.querySelector('[data-statement-file]');
  const sample = root.querySelector('[data-statement-sample]');
  const status = root.querySelector('[data-statement-status]');
  const review = root.querySelector('[data-statement-review]');
  const submit = form.querySelector('[type="submit"]');
  const lifetime = new AbortController();
  const {signal} = lifetime;
  const dateFormat = new Intl.DateTimeFormat('en-MY', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
  let rows = [], cards = [], busy = false;

  function syncReview() {
    const existing = matchingExpenses(options.getExpenses());
    const seen = new Set();
    let selected = 0;
    cards.forEach((card, index) => {
      const input = key => form.elements.namedItem(key + '-' + index);
      const title = input('title').value.trim(), date = input('date').value, amount = input('amount').value;
      const key = duplicateKey(date, amount);
      const duplicate = key && (existing.has(key) || seen.has(key));
      if (key) seen.add(key);
      const warning = card.querySelector('[data-statement-warning]');
      warning.textContent = !date ? 'Choose the date shown on your statement.' :
        duplicate ? 'Possible duplicate · same date and amount.' : '';
      warning.hidden = !warning.textContent;
      card.querySelector('[data-statement-name]').textContent = title || 'Add a description';
      card.querySelector('[data-statement-meta]').textContent = `${validDate(date) ? dateFormat.format(new Date(date + 'T00:00:00Z')) : 'Date needed'} · ${input('category').value}`;
      card.querySelector('[data-statement-amount]').textContent = amount ? 'RM ' + amount : 'Amount needed';
      if (input('include').checked) selected++;
    });
    review.querySelector('[data-statement-count]').textContent = `${selected} of ${rows.length} selected`;
    submit.disabled = selected === 0;
  }

  function setStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function showRows(scanned) {
    const saved = matchingExpenses(options.getExpenses());
    rows = scanned;
    review.innerHTML = `<div class="statement-review-head">
      <h3 tabindex="-1">Review transactions</h3>
      <p>Check each row before saving. Skip transfers, credit card payments and anything you already logged.</p>
      <p data-statement-count role="status"></p>
    </div>` + rows.map((row, index) => {
      const key = duplicateKey(row.date, row.amount);
      const duplicate = key && saved.has(key);
      if (key) saved.add(key);
      return reviewRow(row, index, options, duplicate);
    }).join('');
    cards = [...review.querySelectorAll('[data-statement-row]')];
    review.hidden = false;
    root.querySelector('.statement-pick').hidden = true;
    syncReview();
    review.querySelector('h3').focus({preventScroll: true});
  }

  async function scan(load) {
    if (busy || signal.aborted) return;
    busy = true;
    file.disabled = true;
    sample.disabled = true;
    setStatus('Loading scanner…');
    const job = new AbortController();
    const abort = () => job.abort(signal.reason);
    signal.addEventListener('abort', abort, {once: true});
    const timeout = setTimeout(() => job.abort(safeError('The scan took too long. Crop to a shorter list and try again.')), 70_000);
    try {
      const blob = await load(job.signal);
      const scanned = await recognizeScreenshot(blob, options.today, job.signal, setStatus);
      if (signal.aborted) return;
      if (!scanned.length) throw safeError('No debits with a readable RM amount were found. Try a clearer screenshot of the transaction list.');
      if (scanned.length > maximumRows) throw safeError('This screenshot has more than 40 debit rows. Crop it to a shorter list and try again.');
      setStatus('');
      showRows(scanned);
    } catch (error) {
      if (!signal.aborted) setStatus(error?.safe ? error.message : 'Couldn’t read this screenshot. Try cropping to the transactions and scan again.');
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
      file.value = '';
      file.disabled = false;
      sample.disabled = false;
      busy = false;
    }
  }

  submit.textContent = 'Save selected';
  submit.disabled = true;
  form.noValidate = true;
  file.addEventListener('change', () => {
    const screenshot = file.files?.[0];
    if (screenshot) void scan(async () => screenshot);
  }, {signal});
  sample.addEventListener('click', () => void scan(() => fictionalScreenshot(options.today)), {signal});
  review.addEventListener('input', syncReview, {signal});
  review.addEventListener('change', syncReview, {signal});

  return {
    selected(values) {
      const selected = [];
      rows.forEach((_, index) => {
        if (!values.has('include-' + index)) return;
        const entry = Object.fromEntries(['title', 'date', 'amount', 'category', 'paidBy'].map(name => [name, values.get(name + '-' + index)]));
        try {
          validateExpense(entry, options.today);
          if (!options.profiles.some(profile => profile.id === entry.paidBy)) throw safeError('Choose who paid.');
        } catch (error) {
          cards[index].querySelector('details').open = true;
          throw safeError(`Transaction ${index + 1}. ${error.message}`);
        }
        selected.push({...entry, note: ''});
      });
      if (!selected.length) throw safeError('Select at least one transaction first.');
      return selected;
    },
    destroy() {
      lifetime.abort();
    }
  };
}
