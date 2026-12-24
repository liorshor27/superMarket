(function () {
  'use strict';
  const L = window.Logic, $ = id => document.getElementById(id), KEY = 'supermarket.expenses.v1';
  const DEFAULT_STORES = ['שופרסל', 'רמי לוי', 'ויקטורי', 'יוחננוף', 'אושר עד', 'קרפור', 'טיב טעם'];
  const TITLES = { add: 'רישום קנייה', list: 'הוצאות', compare: 'השוואה בין סופרים' };
  const money = n => new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS' }).format(n);
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const showDate = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('he-IL', o);

  let expenses = [], editing = null, qty = 1, view = 'add', month = today().slice(0, 7), pair = [];

  /* Builds elements with text nodes only, so names typed or imported are never treated as HTML. */
  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.filter(k => k != null));
    return n;
  }

  // ---------- storage ----------
  function load() {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    try {
      const all = JSON.parse(raw);
      expenses = all.map(L.normalize).filter(Boolean);
      if (expenses.length !== all.length) localStorage.setItem(KEY + '.damaged', raw);
    } catch (e) {
      localStorage.setItem(KEY + '.damaged', raw);
    }
  }
  function commit(next) {
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch (e) { toast('השמירה נכשלה. ייתכן שאין מקום פנוי בטלפון.'); return false; }
    expenses = next;
    return true;
  }

  // ---------- toast ----------
  let timer;
  function toast(text, action, fn) {
    const t = $('toast');
    t.firstChild.textContent = text;
    t.lastChild.textContent = action || '';
    t.lastChild.onclick = () => { t.hidden = true; fn && fn(); };
    t.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { t.hidden = true; }, action ? 7000 : 3000);
  }

  // ---------- navigation ----------
  function show(v) {
    if (v !== 'add' && editing) resetForm();
    view = v;
    ['add', 'list', 'compare'].forEach(n => { $('view-' + n).hidden = n !== v; });
    document.querySelectorAll('nav button').forEach(b =>
      b.dataset.view === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    $('title').textContent = editing ? 'עריכת קנייה' : TITLES[v];
    render();
    scrollTo(0, 0);
  }
  function render() {
    if (view === 'add') renderForm();
    if (view === 'list') renderList();
    if (view === 'compare') renderCompare();
  }

  // ---------- form ----------
  function chips(box, list, input, onPick) {
    box.replaceChildren(...list.map(name => {
      const b = el('button', { type: 'button', textContent: name });
      b.setAttribute('aria-pressed', L.key(name) === L.key(input.value));
      b.onclick = () => { input.value = name; clearError(input.id); renderForm(); onPick(); };
      return b;
    }));
    box.hidden = !list.length;
  }
  function renderForm() {
    const used = L.names(expenses, 'store'), usedKeys = used.map(L.key);
    chips($('storeChips'), [...used, ...DEFAULT_STORES.filter(s => !usedKeys.includes(L.key(s)))], $('store'), () => {});
    const q = L.key($('item').value);
    chips($('itemChips'), L.names(expenses, 'item').filter(n => L.key(n).includes(q)).slice(0, 12), $('item'), () => $('price').focus());
    $('qty').textContent = qty;
    $('less').disabled = qty <= 1;
    renderHint();
  }
  /* While typing: where this item was cheapest so far. */
  function renderHint() {
    const others = expenses.filter(e => e !== editing);
    const it = L.itemPrices(others).find(i => i.key === L.key($('item').value));
    $('hint').hidden = !it;
    if (!it) return;
    const best = it.prices[0], p = L.parsePrice($('price').value);
    let text = `המחיר הכי נמוך שרשמת: ${money(best.price)} ב${best.store}`;
    if (p !== null) {
      const d = L.round(p - best.price);
      text += d > 0 ? `. כאן יקר יותר ב־${money(d)}` : d < 0 ? `. כאן זול יותר ב־${money(-d)}` : '. אותו מחיר';
    }
    $('hint').textContent = text;
  }
  function setError(id, text) {
    $(id + 'Err').textContent = text;
    $(id).setAttribute('aria-invalid', 'true');
    $(id).setAttribute('aria-describedby', id + 'Err');
  }
  function clearError(id) { $(id + 'Err').textContent = ''; $(id).removeAttribute('aria-invalid'); }

  function resetForm() {
    // Store and date stay, so a whole receipt can be entered quickly.
    if (editing) { $('store').value = ''; $('date').value = today(); }
    editing = null; qty = 1;
    $('item').value = $('price').value = '';
    ['store', 'item', 'price', 'date'].forEach(clearError);
    $('editActions').hidden = true;
    $('save').textContent = 'שמירה';
    $('title').textContent = TITLES.add;
  }
  function edit(e) {
    resetForm();
    editing = e; qty = e.qty;
    $('store').value = e.store; $('item').value = e.item; $('price').value = e.price.toFixed(2); $('date').value = e.date;
    $('editActions').hidden = false;
    $('save').textContent = 'שמירת השינויים';
    show('add');
  }
  function submit(ev) {
    ev.preventDefault();
    ['store', 'item', 'price', 'date'].forEach(clearError);
    const store = L.clean($('store').value), item = L.clean($('item').value), price = L.parsePrice($('price').value), date = $('date').value;
    if (!store) setError('store', 'צריך לבחור או לכתוב סופר');
    if (!item) setError('item', 'צריך לכתוב מה קנית');
    if (price === null) setError('price', 'צריך לכתוב מחיר, למשל 5.90');
    if (!date) setError('date', 'צריך לבחור תאריך');
    const bad = document.querySelector('[aria-invalid=true]');
    if (bad) { bad.focus(); return; }

    const rec = L.normalize({ id: editing ? editing.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 8), created: editing ? editing.created : Date.now(), store, item, price, qty, date });
    if (!rec) { setError('date', 'התאריך לא תקין'); return; }
    if (!commit(editing ? expenses.map(e => (e.id === rec.id ? rec : e)) : [...expenses, rec])) return;
    if (editing) {
      month = date.slice(0, 7);
      resetForm(); show('list'); toast('השינויים נשמרו');
    } else {
      month = date.slice(0, 7);
      resetForm(); renderForm(); $('item').focus();
      toast(`${item} נשמר, ${money(L.total(rec))}`);
    }
  }
  function remove() {
    const gone = editing;
    if (!commit(expenses.filter(e => e.id !== gone.id))) return;
    resetForm(); show('list');
    toast(`${gone.item} נמחק`, 'ביטול', () => { if (commit([...expenses, gone])) render(); });
  }

  // ---------- expenses ----------
  function empty(text) {
    const b = el('button', { type: 'button', className: 'primary', textContent: 'רישום קנייה' });
    b.onclick = () => show('add');
    return el('div', { className: 'empty' }, el('p', { textContent: text }), b);
  }
  function shiftMonth(by) {
    const [y, m] = month.split('-').map(Number), d = new Date(y, m - 1 + by, 1);
    month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    renderList();
  }
  function renderList() {
    const rows = expenses.filter(e => e.date.startsWith(month)).sort((a, b) => L.newer(b, a));
    $('monthName').textContent = showDate(month + '-01', { month: 'long', year: 'numeric' });
    const last = expenses.reduce((m, e) => (e.date.slice(0, 7) > m ? e.date.slice(0, 7) : m), today().slice(0, 7));
    $('next').disabled = month >= last;
    if (!rows.length) {
      $('summary').replaceChildren(); $('list').replaceChildren(empty('אין קניות רשומות בחודש הזה.'));
      return;
    }
    const stores = L.byStore(rows);
    $('summary').replaceChildren(
      el('p', { className: 'sum num', textContent: money(L.sum(rows)) }),
      el('div', { className: 'card' }, ...stores.map(s => {
        const bar = el('i');
        bar.style.width = (s.total / stores[0].total) * 100 + '%';
        return el('div', { className: 'bar' }, el('span', { textContent: s.store }), el('span', { className: 'num', textContent: money(s.total) }), bar);
      })));
    const out = [];
    let day;
    rows.forEach(e => {
      if (e.date !== day) {
        day = e.date;
        out.push(el('h3', { className: 'day', textContent: day === today() ? 'היום' : showDate(day, { weekday: 'long', day: 'numeric', month: 'long' }) }));
      }
      const sub = e.qty > 1 ? `${e.store}, ${e.qty} יח׳ × ${money(e.price)}` : e.store;
      const b = el('button', { type: 'button', className: 'entry' },
        el('span', {}, el('b', { textContent: e.item }), el('small', { textContent: sub })),
        el('span', { className: 'num', textContent: money(L.total(e)) }));
      b.onclick = () => edit(e);
      out.push(b);
    });
    $('list').replaceChildren(...out);
  }

  // ---------- comparison ----------
  function versus() {
    const stores = L.names(expenses, 'store'), has = s => stores.some(x => L.key(x) === L.key(s));
    if (pair.length !== 2 || !pair.every(has)) {
      // Start with the two stores that share the most items.
      let best = -1;
      stores.forEach((a, i) => stores.slice(i + 1).forEach(b => {
        const n = L.compareStores(expenses, a, b).rows.length;
        if (n > best) { best = n; pair = [a, b]; }
      }));
    }
    const r = L.compareStores(expenses, pair[0], pair[1]);
    const side = i => {
      const s = el('select', {}, ...stores.map(n => el('option', { value: n, textContent: n, selected: L.key(n) === L.key(pair[i]) })));
      s.setAttribute('aria-label', i ? 'סופר שני' : 'סופר ראשון');
      s.onchange = () => {
        if (L.key(s.value) === L.key(pair[1 - i])) pair[1 - i] = pair[i];
        pair[i] = s.value;
        renderCompare();
      };
      return s;
    };
    const mine = i => (i ? r.b : r.a), cheap = i => mine(i) < mine(1 - i);
    const card = el('div', { className: 'card' }, el('div', { className: 'versus' }, side(0), side(1)));
    if (!r.rows.length) {
      card.append(el('p', { className: 'muted', textContent: 'אין עדיין פריט שרשמת בשני הסופרים האלה.' }));
      return card;
    }
    card.append(el('div', { className: 'versus' }, ...[0, 1].map(i =>
      el('div', {}, el('span', { className: 'num' + (cheap(i) ? ' tag' : ''), textContent: money(mine(i)) })))));
    const diff = L.round(Math.abs(r.a - r.b)), count = r.rows.length === 1 ? 'פריט אחד משותף' : `${r.rows.length} פריטים משותפים`;
    card.append(
      el('p', { textContent: diff ? `${r.a < r.b ? pair[0] : pair[1]} זול יותר ב־${money(diff)}` : 'אותו מחיר בשני הסופרים' }),
      el('p', { className: 'muted', textContent: `לפי ${count}, יחידה אחת מכל פריט` }));
    return card;
  }
  function renderCompare() {
    const box = $('compare'), items = L.itemPrices(expenses);
    if (L.names(expenses, 'store').length < 2) {
      box.replaceChildren(empty('כדי להשוות, צריך לרשום קניות בשני סופרים לפחות. כדאי לכתוב את אותו שם פריט בשניהם.'));
      return;
    }
    const itemCard = it => el('div', { className: 'card' },
      el('h3', {}, el('span', { textContent: it.name }), it.gap ? el('small', { textContent: `פער ${money(it.gap)}` }) : null),
      ...it.prices.map(p => el('div', { className: 'line' },
        el('span', {}, p.store + ' ', el('span', { className: 'muted', textContent: showDate(p.date, { day: 'numeric', month: 'numeric', year: '2-digit' }) })),
        el('span', { className: 'num' + (it.gap && p.price === it.prices[0].price ? ' tag' : ''), textContent: money(p.price) }))));
    const both = items.filter(i => i.prices.length > 1), single = items.filter(i => i.prices.length === 1);
    const block = (t, list) => (list.length ? [el('h2', { className: 'section', textContent: t }), ...list.map(itemCard)] : []);
    box.replaceChildren(versus(), ...block('לפי פריט, המחיר האחרון שרשמת', both), ...block('נרשמו בסופר אחד בלבד', single));
  }

  // ---------- backup ----------
  function exportFile() {
    if (!expenses.length) { $('menu').close(); toast('אין עדיין נתונים לגבות'); return; }
    const text = JSON.stringify({ app: 'supermarket', version: 1, expenses }, null, 1), name = `supermarket-${today()}.json`;
    $('menu').close();
    if (window.AndroidApp) { window.AndroidApp.saveFile(name, text); return; }
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function importFile() {
    const f = $('file').files[0];
    $('file').value = '';
    if (!f) return;
    $('menu').close();
    let rows;
    try { rows = JSON.parse(await f.text()).expenses.map(L.normalize).filter(Boolean); }
    catch (e) { toast('הקובץ הזה אינו קובץ גיבוי של האפליקציה'); return; }
    const ids = new Set(expenses.map(e => e.id));
    const fresh = rows.filter(e => !ids.has(e.id) && ids.add(e.id));
    if (fresh.length && !commit([...expenses, ...fresh])) return;
    render();
    toast(fresh.length ? `נוספו ${fresh.length} רישומים` : 'כל הרישומים בקובץ כבר קיימים');
  }
  window.onFileSaved = ok => toast(ok ? 'קובץ הגיבוי נשמר' : 'שמירת הקובץ נכשלה');

  /* Called by the Android back button. Returns false when the app should close. */
  window.onBack = () => {
    if ($('menu').open) { $('menu').close(); return true; }
    if (editing) { resetForm(); show('list'); return true; }
    if (view !== 'add') { show('add'); return true; }
    return false;
  };

  // ---------- wiring ----------
  $('form').onsubmit = submit;
  $('cancel').onclick = () => { resetForm(); show('list'); };
  $('del').onclick = remove;
  $('less').onclick = () => { qty = Math.max(1, qty - 1); renderForm(); };
  $('more').onclick = () => { qty = Math.min(999, qty + 1); renderForm(); };
  ['store', 'item', 'price', 'date'].forEach(id => { $(id).oninput = () => { clearError(id); renderForm(); }; });
  $('prev').onclick = () => shiftMonth(-1);
  $('next').onclick = () => shiftMonth(1);
  document.querySelectorAll('nav button').forEach(b => { b.onclick = () => show(b.dataset.view); });
  $('menuBtn').onclick = () => $('menu').showModal();
  $('closeMenu').onclick = () => $('menu').close();
  $('export').onclick = exportFile;
  $('import').onclick = () => $('file').click();
  $('file').onchange = importFile;

  load();
  $('date').value = today();
  show('add');
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
})();
