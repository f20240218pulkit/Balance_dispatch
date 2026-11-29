function newRound(order) {
  return {
    locations: order.products.map(() => null),
    selectedProductId: null,
    history: [],
    actions: 0,
    hintLevel: 0,
  };
}

export function createSession(orders) {
  return { phase: 'playing', orderIndex: 0, round: newRound(orders[0]), results: [] };
}

export function deriveBoard(order, locations) {
  let left = 0;
  let right = 0;
  let loaded = 0;
  locations.forEach((location, index) => {
    if (location === null) return;
    const { arm } = order.slots.find(slot => slot.id === location);
    const contribution = order.products[index].weight * arm;
    if (contribution < 0) left -= contribution;
    else right += contribution;
    loaded += 1;
  });
  const remaining = order.products.length - loaded;
  const imbalance = right - left;
  return { left, right, loaded, remaining, imbalance, ready: remaining === 0 && imbalance === 0 };
}

function uniqueIds(records) {
  return new Set(records.map(record => record.id)).size === records.length
    && records.every(record => typeof record.id === 'string' && record.id.length > 0);
}

export function validateOrders(orders) {
  if (orders.length === 0 || !uniqueIds(orders)) throw new Error('Invalid order IDs.');
  for (const order of orders) {
    const { products, slots, solution } = order;
    const coordinates = new Set(slots.map(slot => `${slot.arm}/${slot.row}`));
    if (products.length === 0 || products.length > slots.length || slots.length > 6
      || !uniqueIds(products) || !uniqueIds(slots) || coordinates.size !== slots.length
      || products.some(product => !Number.isInteger(product.weight) || product.weight < 1 || product.weight > 5)
      || slots.some(slot => !Number.isInteger(slot.arm) || slot.arm === 0 || Math.abs(slot.arm) > 3
        || ![1, 2].includes(slot.row) || !slot.label)
      || !slots.some(slot => slot.arm < 0) || !slots.some(slot => slot.arm > 0)
      || !order.principle || !solution || Object.keys(solution).length !== products.length) {
      throw new Error(`Invalid layout or content for ${order.id}.`);
    }
    const locations = products.map(product => solution[product.id]);
    if (new Set(locations).size !== locations.length
      || locations.some(location => !slots.some(slot => slot.id === location))
      || !deriveBoard(order, locations).ready) {
      throw new Error(`Invalid reference solution for ${order.id}.`);
    }
  }
}

const unchanged = state => ({ state, event: null, boardChanged: false });

function updateRound(state, change, event, boardChanged = false) {
  return { state: { ...state, round: { ...state.round, ...change } }, event, boardChanged };
}

function move(state, order, productId, destination) {
  const product = order.products.findIndex(item => item.id === productId);
  const { locations, history, actions } = state.round;
  if (product === -1 || (destination !== null && !order.slots.some(slot => slot.id === destination))) {
    return unchanged(state);
  }
  const source = locations[product];
  if (source === destination) return unchanged(state);

  const next = locations.slice();
  const occupant = destination === null ? -1 : locations.indexOf(destination);
  if (occupant !== -1) next[occupant] = source;
  next[product] = destination;
  return updateRound(state, {
    locations: next,
    history: [...history, locations],
    actions: actions + 1,
    selectedProductId: null,
  }, {
    type: 'moved', productId, destination, source,
    displacedId: occupant === -1 ? null : order.products[occupant].id,
  }, true);
}

export function applyCommand(state, orders, command) {
  if (command.type === 'PLAY_AGAIN' && state.phase === 'results') {
    return { state: createSession(orders), event: { type: 'replayed' }, boardChanged: true };
  }
  if (command.type === 'ADVANCE' && state.phase === 'dispatched') {
    const orderIndex = state.orderIndex + 1;
    if (orderIndex === orders.length) {
      return { state: { ...state, phase: 'results', round: null }, event: { type: 'results' }, boardChanged: true };
    }
    return {
      state: { ...state, phase: 'playing', orderIndex, round: newRound(orders[orderIndex]) },
      event: { type: 'advanced' }, boardChanged: true,
    };
  }
  if (state.phase !== 'playing') return unchanged(state);

  const order = orders[state.orderIndex];
  const round = state.round;
  switch (command.type) {
    case 'SELECT_PRODUCT': {
      if (!order.products.some(product => product.id === command.productId)) return unchanged(state);
      const productId = round.selectedProductId === command.productId ? null : command.productId;
      return updateRound(state, { selectedProductId: productId }, { type: 'selected', productId });
    }
    case 'ACTIVATE_SLOT': {
      if (!order.slots.some(slot => slot.id === command.slotId)) return unchanged(state);
      if (round.selectedProductId !== null) return move(state, order, round.selectedProductId, command.slotId);
      const occupant = round.locations.indexOf(command.slotId);
      if (occupant < 0) return { ...unchanged(state), event: { type: 'selectFirst' } };
      const productId = order.products[occupant].id;
      return updateRound(state, { selectedProductId: productId }, { type: 'selected', productId });
    }
    case 'MOVE_PRODUCT':
      if (command.slotId === null) return unchanged(state);
      return move(state, order, command.productId, command.slotId);
    case 'RETURN_SELECTED':
      return move(state, order, round.selectedProductId, null);
    case 'CLEAR_SELECTION':
      if (round.selectedProductId === null) return unchanged(state);
      return updateRound(state, { selectedProductId: null }, { type: 'selected', productId: null });
    case 'UNDO':
      if (round.history.length === 0) return unchanged(state);
      return updateRound(state, {
        locations: round.history.at(-1), history: round.history.slice(0, -1), selectedProductId: null,
      }, { type: 'undone' }, true);
    case 'RESET_ORDER':
      return updateRound(state, {
        locations: newRound(order).locations, history: [], selectedProductId: null,
      }, { type: 'reset' }, true);
    case 'REVEAL_HINT': {
      const { level } = command;
      if (level !== round.hintLevel + 1 || level > 2) return unchanged(state);
      return updateRound(state, { hintLevel: level }, { type: 'hint', level });
    }
    case 'DISPATCH': {
      if (!deriveBoard(order, round.locations).ready) return unchanged(state);
      const result = Object.freeze({ orderId: order.id, title: order.title, actions: round.actions, hintLevel: round.hintLevel });
      return {
        state: {
          ...state, phase: 'dispatched', round: { ...round, selectedProductId: null, history: [] },
          results: [...state.results, result],
        },
        event: { type: 'dispatched' }, boardChanged: true,
      };
    }
    default:
      return unchanged(state);
  }
}
