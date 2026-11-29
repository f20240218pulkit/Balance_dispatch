const products = {
  tea: { id: 'tea', name: 'Iced tea', weight: 1, skin: 'tea' },
  jam: { id: 'jam', name: 'Berry jam', weight: 2, skin: 'jam' },
  oats: { id: 'oats', name: 'Oat bites', weight: 3, skin: 'oats' },
  coffee: { id: 'coffee', name: 'Cold brew', weight: 4, skin: 'coffee' },
  juice: { id: 'juice', name: 'Citrus juice', weight: 5, skin: 'juice' },
};

function slot(id, arm, distanceLabel, row = 1) {
  const side = arm < 0 ? 'Left' : 'Right';
  const label = distanceLabel ? `${side} ${distanceLabel}` : `${side}, slot ${row}`;
  return { id, arm, label, row };
}

function order(definition) {
  return Object.freeze({
    ...definition,
    products: Object.freeze(definition.products.map(id => Object.freeze(products[id]))),
    slots: Object.freeze(definition.slots.map(value => Object.freeze(value))),
    solution: Object.freeze(definition.solution),
  });
}

export const orders = Object.freeze([
  order({
    id: 'split', title: 'Split the load',
    products: ['oats', 'jam', 'juice'],
    slots: [slot('l1', -1, '', 1), slot('l2', -1, '', 2),
      slot('r1', 1, '', 1), slot('r2', 1, '', 2)],
    solution: { oats: 'l1', jam: 'l2', juice: 'r1' },
    principle: 'Both sides are equally far from the pivot. Make their total weights equal.',
  }),
  order({
    id: 'lever', title: 'Use the lever',
    products: ['tea', 'jam', 'coffee'],
    slots: [slot('lf', -2, 'far'), slot('ln', -1, 'near'),
      slot('rn', 1, 'near'), slot('rf', 2, 'far')],
    solution: { tea: 'lf', jam: 'ln', coffee: 'rn' },
    cue: 'Farther slots pull more.',
    principle: 'A product in a far slot pulls twice as hard as the same product in a near slot.',
  }),
  order({
    id: 'full', title: 'Full dispatch',
    products: ['tea', 'jam', 'oats', 'coffee', 'juice'],
    slots: [slot('lf', -3, 'far'), slot('lm', -2, 'middle'), slot('ln', -1, 'near'),
      slot('rn', 1, 'near'), slot('rm', 2, 'middle'), slot('rf', 3, 'far')],
    solution: { tea: 'lf', jam: 'lm', oats: 'rm', coffee: 'ln', juice: 'rn' },
    cue: 'The three positions pull at 1×, 2× and 3×.',
    principle: 'Multiply each weight by its slot distance, then match the two side totals. More than one arrangement works.',
  }),
]);
