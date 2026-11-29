import { applyCommand, createSession, deriveBoard, validateOrders } from './game.js';
import { orders } from './orders.js';
import { createView, statusText } from './view.js';
import { attachDrag } from './drag.js';
import { allowsPracticeCommand, finishedLesson, lessons, practiceOrders } from './tutorial.js';

export function boot() {
  validateOrders(orders);
  validateOrders(practiceOrders);
  const root = document.querySelector('main');
  const view = createView(document);
  let state = createSession(orders);
  let boardRevision = 0;
  let hintOpen = false;
  let screen = 'intro';
  let savedGame = null;
  let lessonIndex = 0;
  let feedback = '';
  let paused = false;

  const currentOrders = () => screen === 'practice' ? practiceOrders : orders;
  const order = () => currentOrders()[state.orderIndex];
  const board = () => state.round ? deriveBoard(order(), state.round.locations) : null;
  function render() {
    const boardVisible = screen === 'game' || screen === 'practice';
    view.render(state, boardVisible ? order() : null, boardVisible ? board() : null, orders.length, hintOpen, {
      screen, lesson: lessons[lessonIndex], step: lessonIndex + 1, steps: lessons.length,
      feedback, canResume: savedGame !== null, paused,
    });
  }
  const name = id => order().products.find(product => product.id === id).name;
  const slotName = id => order().slots.find(slot => slot.id === id).label;

  function report(event) {
    if (!event) return;
    switch (event.type) {
      case 'moved': {
        const message = event.destination ? `${name(event.productId)} moved to ${slotName(event.destination)}.`
          : `${name(event.productId)} returned to the rack.`;
        const displaced = event.displacedId ? event.source
          ? ` ${name(event.displacedId)} moved to ${slotName(event.source)}.`
          : ` ${name(event.displacedId)} returned to the rack.` : '';
        view.announce(`${message}${displaced} ${statusText(board(), state.phase, order().products.length)}`);
        if (event.destination) view.focus('slot', event.destination);
        else view.focus('product', event.productId);
        break;
      }
      case 'selected':
        view.announce(event.productId ? `${name(event.productId)} selected. Choose a slot.` : 'Selection cleared.');
        break;
      case 'selectFirst': view.announce('Select a product first.'); break;
      case 'undone':
        view.announce(`Move undone. ${statusText(board(), state.phase, order().products.length)}`);
        if (!state.round.history.length) view.focus('order');
        break;
      case 'reset': view.announce('Order reset.'); view.focus('order'); break;
      case 'hint': view.announce(event.level === 1 ? 'Hint opened.' : 'Solution shown.'); break;
      case 'dispatched': view.announce('Order dispatched.'); view.focus('advance'); break;
      case 'advanced':
      case 'replayed': view.focus('order'); break;
      case 'results': view.focus('results'); break;
    }
  }

  function show(nextScreen, focus) {
    drag.cancel();
    boardRevision += 1;
    screen = nextScreen;
    hintOpen = false;
    render();
    view.focus(focus);
  }

  function startPractice(restart = false) {
    if (restart || !paused) {
      state = createSession(practiceOrders);
      lessonIndex = 0;
      feedback = '';
    }
    paused = false;
    show('practice', 'lesson');
  }

  function startGame() {
    state = savedGame ?? createSession(orders);
    savedGame = null;
    paused = false;
    const focus = { results: 'results', dispatched: 'advance', playing: 'order' };
    show('game', focus[state.phase]);
  }

  function send(command, context) {
    if (screen !== 'game' && screen !== 'practice') return;
    if (context && (context.revision !== boardRevision || context.orderId !== order().id)) return;
    const lesson = screen === 'practice' ? lessons[lessonIndex] : null;
    if (lesson && !allowsPracticeCommand(lesson, state.round, command)) {
      feedback = `Try the highlighted step. ${lesson.instruction}`;
      render();
      view.announce(feedback);
      return;
    }
    const update = applyCommand(state, currentOrders(), command);
    state = update.state;
    if (update.boardChanged) {
      boardRevision += 1;
      drag.cancel();
    }
    if (lesson) {
      feedback = '';
      if (finishedLesson(lesson, update.event)) {
        lessonIndex += 1;
        if (lessonIndex === lessons.length) {
          show('complete', 'complete');
          view.announce('Practice order dispatched.');
          return;
        }
        render();
        view.focus('lesson');
        view.announce(lessons[lessonIndex].instruction);
        return;
      }
    }
    if (['reset', 'dispatched', 'advanced', 'results', 'replayed'].includes(update.event?.type)) hintOpen = false;
    render();
    report(update.event);
  }

  function closeHint() {
    hintOpen = false;
    render();
    view.focus('hint');
  }

  const drag = attachDrag(root, {
    context: () => ({ revision: boardRevision, orderId: order().id }),
    commit: (productId, slotId, context) => send({ type: 'MOVE_PRODUCT', productId, slotId }, context),
    restoreFocus: origin => {
      if (origin.isConnected && !origin.disabled) origin.focus({ preventScroll: true });
    },
  });

  const commands = {
    dispatch: 'DISPATCH', advance: 'ADVANCE', undo: 'UNDO', reset: 'RESET_ORDER',
    return: 'RETURN_SELECTED', replay: 'PLAY_AGAIN',
  };

  document.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control || control.disabled) return;
    const { product, slot, action } = control.dataset;
    if (action === 'open-guide' && screen === 'game') {
      savedGame = state;
      show('intro', 'guide');
    } else if (action === 'toggle-demo') view.toggleDemo();
    else if (action === 'show-rules') view.openRules();
    else if (action === 'start-practice') startPractice();
    else if (action === 'restart-practice') startPractice(true);
    else if (action === 'guide-overview') {
      paused = true;
      show('intro', 'guide');
    } else if (action === 'finish-practice' || action === 'resume' && savedGame) startGame();
    else if (product) send({ type: 'SELECT_PRODUCT', productId: product });
    else if (slot) send({ type: 'ACTIVATE_SLOT', slotId: slot });
    else if (action === 'hint') {
      if (hintOpen) closeHint();
      else {
        drag.cancel();
        hintOpen = true;
        if (state.round.hintLevel === 0) send({ type: 'REVEAL_HINT', level: 1 });
        else render();
        view.focus(state.round.hintLevel === 1 ? 'solution' : 'close-hint');
      }
    } else if (action === 'solution') {
      send({ type: 'REVEAL_HINT', level: 2 });
      view.focus('close-hint');
    } else if (action === 'close-hint') closeHint();
    else if (commands[action]) send({ type: commands[action] });
  });

  root.addEventListener('keydown', event => {
    if (event.target.closest('dialog')) return;
    if (event.repeat && (event.key === 'Enter' || event.key === ' ') && event.target.closest('button')) {
      event.preventDefault();
      return;
    }
    if (event.key !== 'Escape') return;
    if (hintOpen) closeHint();
    else if (drag.cancel(true)) view.announce('Drag canceled.');
    else if (state.round?.selectedProductId) send({ type: 'CLEAR_SELECTION' });
    else return;
    event.preventDefault();
  });
  render();
}
