// Pure data helpers, shared by the app and local tests. No browser or Firebase dependency.
export const ZONE = 'Asia/Kuala_Lumpur';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dayKey(value = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {timeZone:ZONE, year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
}
export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value && value >= '1900-01-01' && value <= '2100-12-31';
}
export function nextDue(value, repeat, anchor = Number(value.slice(-2))) {
  if (!validDate(value) || !['daily','weekly','monthly'].includes(repeat)) throw new Error('A repeating task needs a valid due date.');
  const d = new Date(value + 'T00:00:00Z');
  if (repeat === 'monthly') {
    const m = d.getUTCMonth() + 1;
    const last = new Date(Date.UTC(d.getUTCFullYear(), m + 1, 0)).getUTCDate();
    d.setUTCDate(1); d.setUTCMonth(m); d.setUTCDate(Math.min(Math.max(1, anchor), last));
  } else d.setUTCDate(d.getUTCDate() + (repeat === 'weekly' ? 7 : 1));
  const result = d.toISOString().slice(0,10);
  if (!validDate(result)) throw new Error('The next due date is outside the supported range.');
  return result;
}
export function daysTogether(start, today = dayKey()) {
  if (!validDate(start) || start > today) return null;
  return Math.round((Date.parse(today+'T00:00:00Z') - Date.parse(start+'T00:00:00Z')) / 86400000);
}
export function moneyToSen(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) throw new Error('Enter a bill amount with up to two decimal places.');
  const [whole, fraction = ''] = text.split('.');
  const sen = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (sen <= 0 || sen > 999999999) throw new Error('The bill amount must be between RM0.01 and RM9,999,999.99.');
  return sen;
}
export function validateTask(input, allowedAssignees) {
  const title = String(input.title ?? '').trim(), note = String(input.note ?? '').trim();
  if (!title || title.length > 160) throw new Error('Give this task a title, up to 160 characters.');
  if (note.length > 2000) throw new Error('Keep the note within 2,000 characters.');
  const dueDate = String(input.dueDate ?? '');
  if (dueDate && !validDate(dueDate)) throw new Error('Choose a valid due date.');
  const repeat = String(input.repeat ?? 'none');
  if (!['none','daily','weekly','monthly'].includes(repeat)) throw new Error('Choose a repeat option from the list.');
  if (repeat !== 'none' && !dueDate) throw new Error('Add a due date so this task knows when to repeat.');
  if (!allowedAssignees.includes(input.assignee)) throw new Error('Choose one of the two of you.');
  return {title, note, dueDate, repeat, assignee:input.assignee, priority:input.priority === true,
    amountSen:moneyToSen(input.amount), anchorDay:dueDate ? Number(dueDate.slice(-2)) : null};
}
export function taskGroup(t, today = dayKey()) {
  if (t.done) return 'Done';
  if (!t.dueDate) return 'Anytime';
  if (t.dueDate < today) return 'Overdue';
  if (t.dueDate === today) return 'Today';
  const days = (Date.parse(t.dueDate+'T00:00:00Z') - Date.parse(today+'T00:00:00Z')) / 86400000;
  return t.repeat !== 'daily' && days > 0 && days <= 2 ? 'Coming up' : 'Scheduled';
}
export function settingsPatch(input, baseline) {
  const patch = {}, name = String(input.name ?? '').trim(), date = String(input.relationshipStart ?? '');
  if (name !== baseline.name) patch.name = name;
  if (date !== baseline.relationshipStart) patch.relationshipStart = date;
  return patch;
}
export function millis(t) {
  if (t && typeof t.toMillis === 'function') return t.toMillis();
  if (t && typeof t.seconds === 'number') return t.seconds * 1000;
  return typeof t === 'number' && Number.isFinite(t) ? t : 0;
}
export function weekStart(today = dayKey()) {
  const d = new Date(today+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay()+6)%7));
  return d.toISOString().slice(0,10);
}
export function friendlyError(error) {
  const code = error?.code ?? '';
  const known = {
    'auth/popup-blocked':'Your browser blocked the Google window. Allow pop-ups for this site, then tap Sign in again.',
    'auth/popup-closed-by-user':'The Google window was closed. Tap Sign in whenever you’re ready.',
    'auth/cancelled-popup-request':'A sign-in window is already open. Please finish that one.',
    'auth/unauthorized-domain':'This website address needs to be added in Firebase → Authentication → Settings → Authorized domains.',
    'auth/operation-not-allowed':'Google sign-in needs to be enabled in Firebase Authentication.',
    'auth/network-request-failed':'We couldn’t reach Google. Check your connection and try again.',
    'auth/web-storage-unsupported':'Your browser is blocking sign-in storage. Open this site in Safari or Chrome with normal browsing enabled.',
    'permission-denied':'This account cannot open our shared space. Use one of your two approved Google accounts.',
    'unavailable':'We couldn’t reach our space. Check your connection and try again.',
    'resource-exhausted':'Firebase’s usage limit has been reached. Please try again later or check the project’s usage.',
    'failed-precondition':'This update needs a fresh connection. Reload the app and try again.'
  };
  return known[code] || (error?.safe ? error.message : 'Something didn’t go through. Check your connection and try again.');
}
export function safeError(message) { return Object.assign(new Error(message), {safe:true}); }
