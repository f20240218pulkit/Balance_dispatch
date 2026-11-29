export const practiceOrders = [{
  id: 'practice', title: 'Practice tray',
  products: [
    { id: 'jam', name: 'Berry jam', weight: 2, skin: 'jam' },
    { id: 'coffee', name: 'Cold brew', weight: 4, skin: 'coffee' },
    { id: 'cocoa', name: 'Cocoa tin', weight: 4, skin: 'oats' },
    { id: 'crackers', name: 'Crackers', weight: 2, skin: 'juice' },
  ],
  slots: [
    { id: 'lf', arm: -2, label: 'Left far', row: 1 },
    { id: 'ln', arm: -1, label: 'Left near', row: 1 },
    { id: 'rn', arm: 1, label: 'Right near', row: 1 },
    { id: 'rf', arm: 2, label: 'Right far', row: 1 },
  ],
  principle: 'Match the total pull on both sides.',
  solution: { jam: 'lf', coffee: 'rn', cocoa: 'ln', crackers: 'rf' },
}];

export const lessons = [
  {
    title: 'Pick up a product', explanation: 'The rack shows each product’s weight. Selecting a product tells the game which one you want to move.',
    instruction: 'Select Berry jam, weight 2.', type: 'select', productId: 'jam',
  },
  {
    title: 'Load the tray', explanation: 'A slot holds one item. When a product is on the tray, its pull tips the board toward that side.',
    instruction: 'Put Berry jam in Left far, the 2× slot.', type: 'place', productId: 'jam', slotId: 'lf',
  },
  {
    title: 'See what distance changes', explanation: 'Berry jam pulls with 2 × 2 = 4 on the left. Far slots multiply weight by 2. Try a heavier product on the other far slot and watch the balance change.',
    instruction: 'Put Cold brew in Right far, the 2× slot.', type: 'place', productId: 'coffee', slotId: 'rf',
  },
  {
    title: 'Undo a move', explanation: 'The right side now pulls with 4 × 2 = 8, more than the left’s 4. Undo takes back the last placement so you can try a different slot.',
    instruction: 'Press Undo to take Cold brew off the tray.', type: 'undo',
  },
  {
    title: 'Balance the two sides', explanation: 'Near slots multiply weight by 1. A heavier product closer to the middle can pull as much as a lighter one farther out.',
    instruction: 'Put Cold brew in Right near, the 1× slot.', type: 'place', productId: 'coffee', slotId: 'rn',
  },
  {
    title: 'Keep loading', explanation: 'The tray is level at 4 on each side, but two products are still in the rack. Dispatch needs both conditions: equal pull and every product loaded.',
    instruction: 'Put Cocoa tin in Left near, the 1× slot.', type: 'place', productId: 'cocoa', slotId: 'ln',
  },
  {
    title: 'Finish the load', explanation: 'The left side now pulls with 8 and the right with 4. The remaining weight-2 product can add the missing 4 when it goes into a 2× slot.',
    instruction: 'Put Crackers in Right far, the 2× slot.', type: 'place', productId: 'crackers', slotId: 'rf',
  },
  {
    title: 'Dispatch the practice order', explanation: 'All four products are loaded and both sides pull with 8. The tray is level, so the dispatch button is ready.',
    instruction: 'Press Dispatch order.', type: 'dispatch',
  },
];

export function allowsPracticeCommand(lesson, round, command) {
  switch (command.type) {
    case 'CLEAR_SELECTION': return true;
    case 'SELECT_PRODUCT': return command.productId === lesson.productId;
    case 'ACTIVATE_SLOT': return lesson.type === 'place'
      && round.selectedProductId === lesson.productId && command.slotId === lesson.slotId;
    case 'MOVE_PRODUCT': return lesson.type === 'place'
      && command.productId === lesson.productId && command.slotId === lesson.slotId;
    case 'UNDO': return lesson.type === 'undo';
    case 'DISPATCH': return lesson.type === 'dispatch';
    default: return false;
  }
}

export function finishedLesson(lesson, event) {
  switch (lesson.type) {
    case 'select': return event?.type === 'selected' && event.productId === lesson.productId;
    case 'place': return event?.type === 'moved' && event.productId === lesson.productId && event.destination === lesson.slotId;
    case 'undo': return event?.type === 'undone';
    case 'dispatch': return event?.type === 'dispatched';
    default: return false;
  }
}
