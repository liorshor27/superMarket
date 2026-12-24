/* Pure data functions. Loaded as a classic script (works from file:// in the Android app) and by the Node tests. */
(function (root) {
  const clean = s => String(s ?? '').trim().replace(/\s+/g, ' ');
  const key = s => clean(s).toLowerCase();
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const total = e => round(e.price * e.qty);
  const sum = list => round(list.reduce((s, e) => s + total(e), 0));
  const newer = (a, b) => (a.date === b.date ? a.created - b.created : a.date < b.date ? -1 : 1);

  function parsePrice(text) {
    const t = String(text ?? '').replace(/[₪\s]/g, '').replace(',', '.');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
    const n = round(Number(t));
    return n > 0 && n < 1000000 ? n : null;
  }

  function validDate(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const t = new Date(d + 'T00:00:00Z');
    return !isNaN(t) && t.toISOString().slice(0, 10) === d;
  }

  /* Returns a safe expense, or null when the record is unusable (e.g. a damaged backup). */
  function normalize(r) {
    if (!r || typeof r !== 'object') return null;
    const store = clean(r.store), item = clean(r.item), price = parsePrice(r.price);
    const qty = Number(r.qty ?? 1);
    if (!store || !item || price === null || !validDate(r.date)) return null;
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) return null;
    const created = Number(r.created) || 0;
    return { id: String(r.id || [r.date, created, store, item, price].join('|')), store, item, price, qty, date: r.date, created };
  }

  /* Distinct names, most used first, keeping the latest spelling. */
  function names(list, field) {
    const m = new Map();
    [...list].sort(newer).forEach(e => {
      const k = key(e[field]), o = m.get(k) || { n: 0 };
      m.set(k, { name: e[field], n: o.n + 1 });
    });
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'he')).map(x => x.name);
  }

  /* Every item with the latest known price in each store, cheapest first. */
  function itemPrices(list) {
    const items = new Map();
    [...list].sort(newer).forEach(e => {
      const k = key(e.item);
      if (!items.has(k)) items.set(k, { stores: new Map() });
      const it = items.get(k);
      it.name = e.item;
      it.stores.set(key(e.store), { key: key(e.store), store: e.store, price: e.price, date: e.date });
    });
    return [...items].map(([k, it]) => {
      const prices = [...it.stores.values()].sort((a, b) => a.price - b.price);
      return { key: k, name: it.name, prices, gap: round(prices[prices.length - 1].price - prices[0].price) };
    }).sort((a, b) => (b.prices.length > 1) - (a.prices.length > 1) || b.gap - a.gap || a.name.localeCompare(b.name, 'he'));
  }

  /* Fair store-vs-store comparison: only items that have a price in both. */
  function compareStores(list, a, b) {
    const ka = key(a), kb = key(b), rows = [];
    itemPrices(list).forEach(it => {
      const pa = it.prices.find(p => p.key === ka), pb = it.prices.find(p => p.key === kb);
      if (pa && pb) rows.push({ name: it.name, a: pa.price, b: pb.price });
    });
    const add = f => round(rows.reduce((s, r) => s + r[f], 0));
    return { rows, a: add('a'), b: add('b') };
  }

  function byStore(list) {
    const m = new Map();
    list.forEach(e => {
      const o = m.get(key(e.store)) || { store: e.store, total: 0 };
      o.total = round(o.total + total(e));
      m.set(key(e.store), o);
    });
    return [...m.values()].sort((a, b) => b.total - a.total);
  }

  const api = { clean, key, round, total, sum, newer, parsePrice, normalize, names, itemPrices, compareStores, byStore };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);
