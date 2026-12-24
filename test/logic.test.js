const test = require('node:test'), assert = require('node:assert');
const L = require('../docs/logic.js');
let n = 0;
const e = (store, item, price, date = '2026-01-01', qty = 1) => ({ id: String(++n), store, item, price, qty, date, created: n });

test('parsePrice', () => {
  assert.equal(L.parsePrice('5,90'), 5.9);
  assert.equal(L.parsePrice('₪ 12.5'), 12.5);
  for (const bad of ['', '0', '-3', 'abc', '1.2.3', null]) assert.equal(L.parsePrice(bad), null);
});
test('normalize rejects damaged records', () => {
  assert.equal(L.normalize({ store: 'א', item: 'ב', price: 5, date: '2026-02-31' }), null);
  assert.equal(L.normalize({ store: ' ', item: 'ב', price: 5, date: '2026-02-01' }), null);
  assert.equal(L.normalize({ store: 'א', item: 'ב', price: 5, qty: 1.5, date: '2026-02-01' }), null);
  assert.equal(L.normalize({ store: ' רמי  לוי ', item: 'ב', price: 5, date: '2026-02-01' }).store, 'רמי לוי');
});
test('totals include quantity', () => assert.equal(L.sum([e('א', 'ב', 0.1, undefined, 3), e('א', 'ג', 0.2)]), 0.5));
test('item comparison uses the latest price, whatever the entry order', () => {
  const [milk] = L.itemPrices([e('A', 'Milk', 7, '2026-03-01'), e('a ', 'milk', 5, '2026-01-01'), e('B', 'milk', 6)]);
  assert.deepEqual(milk.prices.map(p => p.price), [6, 7]);
  assert.equal(milk.gap, 1);
});
test('store comparison counts shared items only', () => {
  const r = L.compareStores([e('A', 'x', 1), e('B', 'x', 2), e('A', 'y', 100)], 'A', 'B');
  assert.deepEqual([r.rows.length, r.a, r.b], [1, 1, 2]);
});
