function button() {
  const element = document.createElement('button');
  element.type = 'button';
  return element;
}

function span(className, text) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function pack(product) {
  const element = span('pack-art', product.name[0]);
  element.dataset.skin = product.skin ?? 'plain';
  element.setAttribute('aria-hidden', 'true');
  return element;
}

export function statusText(board, phase, productCount) {
  if (phase === 'dispatched') return 'Order dispatched';
  if (board.loaded === 0) return `Load ${productCount} products`;
  if (board.ready) return 'Balanced. Ready to dispatch.';
  if (board.imbalance === 0) return `Level. ${board.remaining} to load.`;
  const side = board.imbalance < 0 ? 'Left' : 'Right';
  if (board.remaining > 0) return `${side} side is heavier.`;
  return `${side} side is heavier. Move a product.`;
}

export function createView(root) {
  const find = selector => root.querySelector(selector);
  const action = name => find(`[data-action="${name}"]`);
  const rack = find('#rack');
  const tray = find('#tray');
  const station = find('.station');
  const progress = find('#progress');
  const progressLabel = find('#progress-label');
  const progressMarks = [...find('.progress-marks').children];
  const play = find('#play');
  const lessonProgress = find('#lesson-progress');
  const advanceLabel = find('#advance-label');
  const guide = find('#guide');
  const rules = find('#rules');
  const demo = find('#intro-demo');
  const demoStatus = find('#demo-status');
  const demoRightPull = find('#demo-right-pull');
  const demoControlLabel = find('#demo-control-label');
  const complete = find('#guide-complete');
  const lessonPanel = find('#lesson');
  const practiceActions = find('#practice-actions');
  const practiceControls = ['reset', 'return', 'hint'].map(action);
  const results = find('#results');
  const orderTitle = find('#order-title');
  const instruction = find('#instruction');
  const balanceStatus = find('#balance-status');
  const loadCount = find('#load-count');
  const leftTotal = find('#left-total');
  const rightTotal = find('#right-total');
  const hintPanel = find('#hint-panel');
  const principleHint = find('#principle-hint');
  const solutionHint = find('#solution-hint');
  const live = find('#announcements');
  const resultList = find('#result-list');
  const resultTotal = find('#result-total');
  const productButtons = new Map();
  const slotButtons = new Map();
  let renderedOrder = null;

  function toggleDemo() {
    const balanced = demo.dataset.balanced !== 'true';
    demo.dataset.balanced = String(balanced);
    demoRightPull.textContent = balanced ? '4' : '8';
    demoControlLabel.textContent = balanced ? 'Reset preview' : 'Move Cold brew to the 1× slot';
    demoStatus.textContent = balanced ? 'Balanced · 4 on each side' : 'Right side heavy';
  }

  function build(order) {
    renderedOrder = order.id;
    const maxArm = Math.max(...order.slots.map(slot => Math.abs(slot.arm)));
    tray.dataset.maxArm = maxArm;
    rack.style.setProperty('--products', order.products.length);
    productButtons.clear();
    slotButtons.clear();
    rack.replaceChildren(...order.products.map(product => {
      const element = button();
      element.className = 'product';
      element.dataset.product = product.id;
      element.append(pack(product), span('product-name', product.name), span('mass', `Weight ${product.weight}`));
      productButtons.set(product.id, element);
      return element;
    }));
    tray.replaceChildren(...order.slots.map(slot => {
      const element = button();
      element.className = 'slot';
      element.dataset.slot = slot.id;
      const column = maxArm + 1 + slot.arm;
      element.style.gridColumn = column;
      element.style.gridRow = slot.row;
      slotButtons.set(slot.id, element);
      return element;
    }));
  }

  function render(state, order, board, totalOrders, hintOpen, tutorial) {
    find('#startup').hidden = true;
    const { screen, lesson, step, steps, feedback, canResume, paused } = tutorial;
    const inGame = screen === 'game';
    const practising = screen === 'practice';
    root.body.dataset.screen = screen;
    guide.hidden = screen !== 'intro';
    complete.hidden = screen !== 'complete';
    action('open-guide').hidden = !inGame;
    root.querySelectorAll('[data-action="resume"]').forEach(button => { button.hidden = !canResume; });
    find('#finish-practice-label').textContent = canResume ? 'Resume game' : 'Start game';
    find('#start-practice-label').textContent = paused ? 'Continue tutorial' : 'Start tutorial';
    lessonPanel.hidden = !practising;
    practiceActions.hidden = !practising;
    if (!inGame && !practising) {
      progress.hidden = true;
      play.hidden = true;
      results.hidden = true;
      return;
    }
    play.dataset.mode = practising ? 'practice' : 'game';
    if (practising) {
      lessonProgress.max = steps;
      lessonProgress.value = step;
      find('#lesson-counter').textContent = `Step ${step} of ${steps}`;
      find('#lesson-title').textContent = lesson.title;
      find('#lesson-explanation').textContent = lesson.explanation;
      find('#lesson-instruction').textContent = lesson.instruction;
      find('#lesson-feedback').textContent = feedback;
    }
    find('.progress-marks').hidden = practising;
    progress.hidden = false;
    play.hidden = state.phase === 'results';
    results.hidden = state.phase !== 'results';
    progressLabel.textContent = practising ? 'Practice' : play.hidden ? `${totalOrders} of ${totalOrders} orders` : `Order ${state.orderIndex + 1} of ${totalOrders}`;
    progressMarks.forEach((mark, i) => {
      mark.className = i < state.results.length ? 'complete' : i === state.orderIndex ? 'current' : '';
    });
    if (state.phase === 'results') {
      const total = state.results.reduce((sum, result) => sum + result.actions, 0);
      resultTotal.textContent = `${total} placement actions across ${state.results.length} orders.`;
      resultList.replaceChildren(...state.results.map(result => {
        const row = document.createElement('li');
        const title = document.createElement('strong');
        title.textContent = result.title;
        row.append(title, span('', `${result.actions} actions · ${result.hintLevel > 0 ? 'Hint used' : 'No hint'}`));
        return row;
      }));
      return;
    }
    if (renderedOrder !== order.id) build(order);
    const locked = state.phase === 'dispatched';
    const { locations, selectedProductId, history, hintLevel } = state.round;
    const selectedIndex = order.products.findIndex(product => product.id === selectedProductId);
    orderTitle.textContent = order.title;
    instruction.hidden = practising;
    if (locked) instruction.textContent = 'The balanced load is on its way.';
    else if (selectedIndex >= 0) instruction.textContent = 'Choose a tray slot for the selected product.';
    else instruction.textContent = order.cue ?? 'Select a product, then tap a slot.';
    balanceStatus.textContent = statusText(board, state.phase, order.products.length);
    loadCount.textContent = `${board.loaded}/${order.products.length} loaded`;
    leftTotal.textContent = board.left;
    rightTotal.textContent = board.right;
    station.dataset.ready = String(board.ready && !locked);
    station.dataset.phase = state.phase;
    const angle = Math.max(-8, Math.min(8, board.imbalance * 1.25));
    tray.style.setProperty('--tilt', `${angle}deg`);
    station.style.setProperty('--gauge-position', `${angle * 5.5}%`);

    order.products.forEach((product, index) => {
      const element = productButtons.get(product.id);
      const loaded = locations[index] !== null;
      element.disabled = locked || loaded;
      element.classList.toggle('is-loaded', loaded);
      element.lastElementChild.textContent = loaded ? 'Loaded' : `Weight ${product.weight}`;
      element.setAttribute('aria-pressed', String(selectedProductId === product.id && !loaded));
      element.setAttribute('aria-label', `${product.name}, weight ${product.weight}${loaded ? ', on tray' : ''}`);
    });
    order.slots.forEach(slot => {
      const element = slotButtons.get(slot.id);
      const product = order.products[locations.indexOf(slot.id)];
      const occupant = product?.id ?? '';
      if (element.dataset.occupant !== occupant) {
        const distance = Math.abs(slot.arm);
        const sameDistance = tray.dataset.maxArm === '1';
        const label = sameDistance ? slot.label.split(',')[0] : slot.label.split(' ').at(-1);
        const parts = [span('slot-name', label)];
        if (product) parts.push(pack(product), span('mass', String(product.weight)));
        else if (!sameDistance) parts.push(span('mass', `${distance}×`));
        element.replaceChildren(...parts);
        element.dataset.occupant = occupant;
      }
      element.disabled = locked;
      element.dataset.occupied = String(Boolean(product));
      element.dataset.available = String(selectedIndex !== -1 && locations[selectedIndex] !== slot.id && !locked);
      element.setAttribute('aria-pressed', String(Boolean(product && product.id === selectedProductId)));
      element.setAttribute('aria-label', product
        ? `${slot.label}: ${product.name}, weight ${product.weight}`
        : `${slot.label}: empty`);
    });

    action('dispatch').hidden = locked;
    action('dispatch').disabled = locked || !board.ready;
    action('advance').hidden = !locked;
    advanceLabel.textContent = state.orderIndex + 1 === totalOrders ? 'View results' : 'Next order';
    find('#tools').hidden = locked;
    action('undo').disabled = locked || history.length === 0;
    action('return').disabled = locked || selectedIndex < 0 || locations[selectedIndex] === null;
    action('reset').disabled = locked || board.loaded === 0 && history.length === 0;
    practiceControls.forEach(control => { control.hidden = practising; });
    const targetProduct = practising && lesson.productId !== selectedProductId ? lesson.productId : null;
    const targetSlot = practising && lesson.productId === selectedProductId ? lesson.slotId : null;
    for (const [id, element] of productButtons) element.toggleAttribute('data-guide-target', id === targetProduct);
    for (const [id, element] of slotButtons) element.toggleAttribute('data-guide-target', id === targetSlot);
    action('undo').toggleAttribute('data-guide-target', practising && lesson.type === 'undo');
    action('dispatch').toggleAttribute('data-guide-target', practising && lesson.type === 'dispatch');
    action('hint').setAttribute('aria-expanded', String(hintOpen));
    hintPanel.hidden = !hintOpen || locked;
    if (hintOpen) {
      principleHint.textContent = order.principle;
      solutionHint.hidden = hintLevel < 2;
      action('solution').hidden = hintLevel >= 2;
      if (hintLevel >= 2) solutionHint.replaceChildren(...order.products.map(product => {
        const row = document.createElement('li');
        const slot = order.slots.find(item => item.id === order.solution[product.id]);
        row.textContent = `${product.name}, weight ${product.weight}: ${slot.label}`;
        return row;
      }));
    }
  }

  function announce(message) {
    if (message) live.textContent = message;
  }

  function focus(target, id) {
    const headings = {
      order: '#order-title', results: '#results-title', lesson: '#lesson-title',
      guide: '#guide-title', complete: '#guide-complete-title',
    };
    const element = target === 'product' ? productButtons.get(id) : target === 'slot' ? slotButtons.get(id)
      : headings[target] ? find(headings[target]) : action(target);
    element?.focus({ preventScroll: ['product', 'slot', 'lesson'].includes(target) });
  }

  ['toggle-demo', 'show-rules', 'start-practice'].forEach(name => { action(name).disabled = false; });

  return { render, announce, focus, toggleDemo, openRules: () => rules.showModal() };
}
