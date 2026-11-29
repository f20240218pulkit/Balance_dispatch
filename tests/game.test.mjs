import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, createSession, deriveBoard, validateOrders } from '../src/game.js';
import { orders } from '../src/orders.js';

function* boards(length, slots, prefix = [], used = new Set()) {
  if (prefix.length === length) {
    yield prefix;
    return;
  }
  yield* boards(length, slots, [...prefix, null], used);
  for (const slot of slots) {
    if (used.has(slot)) continue;
    yield* boards(length, slots, [...prefix, slot], new Set([...used, slot]));
  }
}

const command = (state, type, fields = {}) => applyCommand(state, orders, { type, ...fields }).state;
const move = (state, productId, slotId) => command(state, 'MOVE_PRODUCT', { productId, slotId });

test('all authored layouts and solutions validate, including stable content references', () => {
  assert.doesNotThrow(() => validateOrders(orders));
  for (const order of orders) {
    const locations = order.products.map(product => order.solution[product.id]);
    assert.equal(deriveBoard(order, locations).ready, true);
  }
  for (const mutation of [
    order => ({ ...order, solution: { oats: 'l1', jam: 'l1', juice: 'r1' } }),
    order => ({ ...order, products: order.products.map(p => ({ ...p, weight: 0 })) }),
    order => ({ ...order, slots: order.slots.map(s => ({ ...s, arm: 0 })) }),
    order => ({ ...order, slots: order.slots.map(s => ({ ...s, row: 1 })) }),
  ]) assert.throws(() => validateOrders([mutation(orders[0])]));
});

test('independent oracle checks 4,197 complete and partial boards and all valid dispatches', () => {
  const counts = [];
  for (const [index, order] of orders.entries()) {
    const arms = Object.fromEntries(order.slots.map(slot => [slot.id, slot.arm]));
    let boardCount = 0;
    let readyCount = 0;
    for (const locations of boards(order.products.length, Object.keys(arms))) {
      const signedSum = locations.reduce((sum, id, i) => sum + (arms[id] || 0) * order.products[i].weight, 0);
      const eligible = !locations.includes(null) && signedSum === 0;
      const derived = deriveBoard(order, locations);
      assert.equal(derived.imbalance, signedSum);
      assert.equal(derived.ready, eligible);
      const initial = createSession(orders);
      const state = { ...initial, orderIndex: index, round: { ...initial.round, locations } };
      const next = command(state, 'DISPATCH');
      assert.equal(next.phase, eligible ? 'dispatched' : 'playing');
      if (!eligible) assert.equal(next, state);
      boardCount += 1;
      readyCount += Number(eligible);
    }
    counts.push([boardCount, readyCount]);
  }
  assert.deepEqual(counts, [[73, 8], [73, 2], [4051, 34]]);
});

test('selection, slot activation, same-slot and invalid targets preserve intended state', () => {
  const empty = createSession(orders);
  assert.equal(command(empty, 'ACTIVATE_SLOT', { slotId: 'l1' }), empty);
  const selected = command(empty, 'SELECT_PRODUCT', { productId: 'oats' });
  assert.equal(command(selected, 'SELECT_PRODUCT', { productId: 'oats' }).round.selectedProductId, null);
  const placed = command(selected, 'ACTIVATE_SLOT', { slotId: 'l1' });
  assert.equal(placed.round.selectedProductId, null);
  const loaded = command(placed, 'ACTIVATE_SLOT', { slotId: 'l1' });
  assert.equal(loaded.round.selectedProductId, 'oats');
  assert.equal(command(loaded, 'ACTIVATE_SLOT', { slotId: 'l1' }), loaded);
  assert.equal(move(loaded, 'oats', 'bogus'), loaded);
  assert.equal(move(loaded, 'unknown', 'r1'), loaded);
  assert.equal(command(loaded, 'CLEAR_SELECTION').round.selectedProductId, null);
});

test('swap and displacement are reversible board transactions with monotonic action counts', () => {
  const before = move(move(createSession(orders), 'oats', 'l1'), 'jam', 'r1');
  const swapped = move(before, 'oats', 'r1');
  assert.deepEqual(swapped.round.locations, ['r1', 'l1', null]);
  assert.deepEqual(before.round.locations, ['l1', 'r1', null]);
  assert.equal(swapped.round.actions, 3);
  const undone = command(swapped, 'UNDO');
  assert.deepEqual(undone.round.locations, before.round.locations);
  assert.equal(undone.round.actions, 3);

  const displaced = move(undone, 'juice', 'l1');
  assert.deepEqual(displaced.round.locations, [null, 'r1', 'l1']);
  const restored = command(displaced, 'UNDO');
  assert.deepEqual(restored.round.locations, before.round.locations);
  const selected = command(restored, 'ACTIVATE_SLOT', { slotId: 'r1' });
  const returned = command(selected, 'RETURN_SELECTED');
  assert.deepEqual(returned.round.locations, ['l1', null, null]);
  assert.equal(returned.round.actions, 5);
});

test('hints and resets preserve action effort, give a monotonic reveal, and clear history', () => {
  const start = createSession(orders);
  assert.equal(command(start, 'REVEAL_HINT', { level: 2 }), start);
  const placed = move(start, 'oats', 'l1');
  const firstHint = command(placed, 'REVEAL_HINT', { level: 1 });
  const solution = command(firstHint, 'REVEAL_HINT', { level: 2 });
  assert.equal(solution.round.locations, placed.round.locations);
  assert.equal(solution.round.actions, 1);
  const reset = command(solution, 'RESET_ORDER');
  assert.deepEqual(reset.round.locations, [null, null, null]);
  assert.deepEqual(reset.round.history, []);
  assert.equal(reset.round.actions, 1);
  assert.equal(reset.round.hintLevel, 2);
  assert.equal(command(reset, 'UNDO'), reset);
});

test('each round dispatches once, advances explicitly and replay resets a clean 11-move run', () => {
  let state = createSession(orders);
  for (const order of orders) {
    for (const product of order.products) state = move(state, product.id, order.solution[product.id]);
    const sent = command(state, 'DISPATCH');
    assert.equal(sent.phase, 'dispatched');
    assert.equal(command(sent, 'DISPATCH'), sent);
    assert.equal(move(sent, order.products[0].id, order.slots.at(-1).id), sent);
    state = command(sent, 'ADVANCE');
    assert.equal(command(state, 'ADVANCE'), state);
  }
  assert.equal(state.phase, 'results');
  assert.equal(state.round, null);
  assert.deepEqual(state.results.map(result => result.actions), [3, 3, 5]);
  assert.equal(state.results.reduce((sum, result) => sum + result.actions, 0), 11);
  assert.deepEqual(command(state, 'PLAY_AGAIN'), createSession(orders));
});

test('later reset preserves earlier results and theme text has no effect on readiness', () => {
  let state = createSession(orders);
  for (const product of orders[0].products) state = move(state, product.id, orders[0].solution[product.id]);
  state = command(command(state, 'DISPATCH'), 'ADVANCE');
  const earlier = state.results[0];
  state = command(move(state, 'tea', 'lf'), 'RESET_ORDER');
  assert.equal(state.results[0], earlier);
  assert.equal(state.round.actions, 1);
  const order = orders[2];
  const alternate = { ...order, products: order.products.map(product => ({ ...product, name: 'Brand pack', skin: 'plain' })) };
  const locations = order.products.map(product => order.solution[product.id]);
  assert.deepEqual(deriveBoard(alternate, locations), deriveBoard(order, locations));
});

test('every legal board preserves inventory and undo across 143,975 move and return candidates', () => {
  let candidates = 0;
  for (const [orderIndex, order] of orders.entries()) {
    const slotIds = order.slots.map(slot => slot.id);
    const initial = createSession(orders);
    for (const locations of boards(order.products.length, slotIds)) {
      Object.freeze(locations);
      for (const [index, product] of order.products.entries()) {
        const state = { ...initial, orderIndex, round: { ...initial.round, locations, selectedProductId: product.id } };
        for (const destination of [...slotIds, null]) {
          candidates += 1;
          const next = destination === null ? command(state, 'RETURN_SELECTED') : move(state, product.id, destination);
          const source = locations[index];
          if (source === destination) {
            assert.equal(next, state);
            continue;
          }
          const expected = locations.map((location, i) => {
            if (i === index) return destination;
            if (destination !== null && location === destination) return source;
            return location;
          });
          assert.deepEqual(next.round.locations, expected);
          const occupied = next.round.locations.filter(location => location !== null);
          assert.equal(new Set(occupied).size, occupied.length);
          assert.equal(next.round.actions, 1);
          const undone = command(next, 'UNDO');
          assert.deepEqual(undone.round.locations, locations);
          assert.equal(undone.round.actions, 1);
        }
      }
    }
  }
  assert.equal(candidates, 143975);
});
