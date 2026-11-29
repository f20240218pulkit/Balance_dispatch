/* Generated from src/app.js. Run npm run build:offline after changing the game modules. */
var BalanceDispatch = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/app.js
  var app_exports = {};
  __export(app_exports, {
    boot: () => boot
  });

  // src/game.js
  function newRound(order2) {
    return {
      locations: order2.products.map(() => null),
      selectedProductId: null,
      history: [],
      actions: 0,
      hintLevel: 0
    };
  }
  function createSession(orders2) {
    return { phase: "playing", orderIndex: 0, round: newRound(orders2[0]), results: [] };
  }
  function deriveBoard(order2, locations) {
    let left = 0;
    let right = 0;
    let loaded = 0;
    locations.forEach((location, index) => {
      if (location === null) return;
      const { arm } = order2.slots.find((slot2) => slot2.id === location);
      const contribution = order2.products[index].weight * arm;
      if (contribution < 0) left -= contribution;
      else right += contribution;
      loaded += 1;
    });
    const remaining = order2.products.length - loaded;
    const imbalance = right - left;
    return { left, right, loaded, remaining, imbalance, ready: remaining === 0 && imbalance === 0 };
  }
  function uniqueIds(records) {
    return new Set(records.map((record) => record.id)).size === records.length && records.every((record) => typeof record.id === "string" && record.id.length > 0);
  }
  function validateOrders(orders2) {
    if (orders2.length === 0 || !uniqueIds(orders2)) throw new Error("Invalid order IDs.");
    for (const order2 of orders2) {
      const { products: products2, slots, solution } = order2;
      const coordinates = new Set(slots.map((slot2) => `${slot2.arm}/${slot2.row}`));
      if (products2.length === 0 || products2.length > slots.length || slots.length > 6 || !uniqueIds(products2) || !uniqueIds(slots) || coordinates.size !== slots.length || products2.some((product) => !Number.isInteger(product.weight) || product.weight < 1 || product.weight > 5) || slots.some((slot2) => !Number.isInteger(slot2.arm) || slot2.arm === 0 || Math.abs(slot2.arm) > 3 || ![1, 2].includes(slot2.row) || !slot2.label) || !slots.some((slot2) => slot2.arm < 0) || !slots.some((slot2) => slot2.arm > 0) || !order2.principle || !solution || Object.keys(solution).length !== products2.length) {
        throw new Error(`Invalid layout or content for ${order2.id}.`);
      }
      const locations = products2.map((product) => solution[product.id]);
      if (new Set(locations).size !== locations.length || locations.some((location) => !slots.some((slot2) => slot2.id === location)) || !deriveBoard(order2, locations).ready) {
        throw new Error(`Invalid reference solution for ${order2.id}.`);
      }
    }
  }
  var unchanged = (state) => ({ state, event: null, boardChanged: false });
  function updateRound(state, change, event, boardChanged = false) {
    return { state: { ...state, round: { ...state.round, ...change } }, event, boardChanged };
  }
  function move(state, order2, productId, destination) {
    const product = order2.products.findIndex((item) => item.id === productId);
    const { locations, history, actions } = state.round;
    if (product === -1 || destination !== null && !order2.slots.some((slot2) => slot2.id === destination)) {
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
      selectedProductId: null
    }, {
      type: "moved",
      productId,
      destination,
      source,
      displacedId: occupant === -1 ? null : order2.products[occupant].id
    }, true);
  }
  function applyCommand(state, orders2, command) {
    if (command.type === "PLAY_AGAIN" && state.phase === "results") {
      return { state: createSession(orders2), event: { type: "replayed" }, boardChanged: true };
    }
    if (command.type === "ADVANCE" && state.phase === "dispatched") {
      const orderIndex = state.orderIndex + 1;
      if (orderIndex === orders2.length) {
        return { state: { ...state, phase: "results", round: null }, event: { type: "results" }, boardChanged: true };
      }
      return {
        state: { ...state, phase: "playing", orderIndex, round: newRound(orders2[orderIndex]) },
        event: { type: "advanced" },
        boardChanged: true
      };
    }
    if (state.phase !== "playing") return unchanged(state);
    const order2 = orders2[state.orderIndex];
    const round = state.round;
    switch (command.type) {
      case "SELECT_PRODUCT": {
        if (!order2.products.some((product) => product.id === command.productId)) return unchanged(state);
        const productId = round.selectedProductId === command.productId ? null : command.productId;
        return updateRound(state, { selectedProductId: productId }, { type: "selected", productId });
      }
      case "ACTIVATE_SLOT": {
        if (!order2.slots.some((slot2) => slot2.id === command.slotId)) return unchanged(state);
        if (round.selectedProductId !== null) return move(state, order2, round.selectedProductId, command.slotId);
        const occupant = round.locations.indexOf(command.slotId);
        if (occupant < 0) return { ...unchanged(state), event: { type: "selectFirst" } };
        const productId = order2.products[occupant].id;
        return updateRound(state, { selectedProductId: productId }, { type: "selected", productId });
      }
      case "MOVE_PRODUCT":
        if (command.slotId === null) return unchanged(state);
        return move(state, order2, command.productId, command.slotId);
      case "RETURN_SELECTED":
        return move(state, order2, round.selectedProductId, null);
      case "CLEAR_SELECTION":
        if (round.selectedProductId === null) return unchanged(state);
        return updateRound(state, { selectedProductId: null }, { type: "selected", productId: null });
      case "UNDO":
        if (round.history.length === 0) return unchanged(state);
        return updateRound(state, {
          locations: round.history.at(-1),
          history: round.history.slice(0, -1),
          selectedProductId: null
        }, { type: "undone" }, true);
      case "RESET_ORDER":
        return updateRound(state, {
          locations: newRound(order2).locations,
          history: [],
          selectedProductId: null
        }, { type: "reset" }, true);
      case "REVEAL_HINT": {
        const { level } = command;
        if (level !== round.hintLevel + 1 || level > 2) return unchanged(state);
        return updateRound(state, { hintLevel: level }, { type: "hint", level });
      }
      case "DISPATCH": {
        if (!deriveBoard(order2, round.locations).ready) return unchanged(state);
        const result = Object.freeze({ orderId: order2.id, title: order2.title, actions: round.actions, hintLevel: round.hintLevel });
        return {
          state: {
            ...state,
            phase: "dispatched",
            round: { ...round, selectedProductId: null, history: [] },
            results: [...state.results, result]
          },
          event: { type: "dispatched" },
          boardChanged: true
        };
      }
      default:
        return unchanged(state);
    }
  }

  // src/orders.js
  var products = {
    tea: { id: "tea", name: "Iced tea", weight: 1, skin: "tea" },
    jam: { id: "jam", name: "Berry jam", weight: 2, skin: "jam" },
    oats: { id: "oats", name: "Oat bites", weight: 3, skin: "oats" },
    coffee: { id: "coffee", name: "Cold brew", weight: 4, skin: "coffee" },
    juice: { id: "juice", name: "Citrus juice", weight: 5, skin: "juice" }
  };
  function slot(id, arm, distanceLabel, row = 1) {
    const side = arm < 0 ? "Left" : "Right";
    const label = distanceLabel ? `${side} ${distanceLabel}` : `${side}, slot ${row}`;
    return { id, arm, label, row };
  }
  function order(definition) {
    return Object.freeze({
      ...definition,
      products: Object.freeze(definition.products.map((id) => Object.freeze(products[id]))),
      slots: Object.freeze(definition.slots.map((value) => Object.freeze(value))),
      solution: Object.freeze(definition.solution)
    });
  }
  var orders = Object.freeze([
    order({
      id: "split",
      title: "Split the load",
      products: ["oats", "jam", "juice"],
      slots: [
        slot("l1", -1, "", 1),
        slot("l2", -1, "", 2),
        slot("r1", 1, "", 1),
        slot("r2", 1, "", 2)
      ],
      solution: { oats: "l1", jam: "l2", juice: "r1" },
      principle: "Both sides are equally far from the pivot. Make their total weights equal."
    }),
    order({
      id: "lever",
      title: "Use the lever",
      products: ["tea", "jam", "coffee"],
      slots: [
        slot("lf", -2, "far"),
        slot("ln", -1, "near"),
        slot("rn", 1, "near"),
        slot("rf", 2, "far")
      ],
      solution: { tea: "lf", jam: "ln", coffee: "rn" },
      cue: "Farther slots pull more.",
      principle: "A product in a far slot pulls twice as hard as the same product in a near slot."
    }),
    order({
      id: "full",
      title: "Full dispatch",
      products: ["tea", "jam", "oats", "coffee", "juice"],
      slots: [
        slot("lf", -3, "far"),
        slot("lm", -2, "middle"),
        slot("ln", -1, "near"),
        slot("rn", 1, "near"),
        slot("rm", 2, "middle"),
        slot("rf", 3, "far")
      ],
      solution: { tea: "lf", jam: "lm", oats: "rm", coffee: "ln", juice: "rn" },
      cue: "The three positions pull at 1\xD7, 2\xD7 and 3\xD7.",
      principle: "Multiply each weight by its slot distance, then match the two side totals. More than one arrangement works."
    })
  ]);

  // src/view.js
  function button() {
    const element = document.createElement("button");
    element.type = "button";
    return element;
  }
  function span(className, text) {
    const element = document.createElement("span");
    element.className = className;
    element.textContent = text;
    return element;
  }
  function pack(product) {
    const element = span("pack-art", product.name[0]);
    element.dataset.skin = product.skin ?? "plain";
    element.setAttribute("aria-hidden", "true");
    return element;
  }
  function statusText(board, phase, productCount) {
    if (phase === "dispatched") return "Order dispatched";
    if (board.loaded === 0) return `Load ${productCount} products`;
    if (board.ready) return "Balanced. Ready to dispatch.";
    if (board.imbalance === 0) return `Level. ${board.remaining} to load.`;
    const side = board.imbalance < 0 ? "Left" : "Right";
    if (board.remaining > 0) return `${side} side is heavier.`;
    return `${side} side is heavier. Move a product.`;
  }
  function createView(root) {
    const find = (selector) => root.querySelector(selector);
    const action = (name) => find(`[data-action="${name}"]`);
    const rack = find("#rack");
    const tray = find("#tray");
    const station = find(".station");
    const progress = find("#progress");
    const progressLabel = find("#progress-label");
    const progressMarks = [...find(".progress-marks").children];
    const play = find("#play");
    const lessonProgress = find("#lesson-progress");
    const advanceLabel = find("#advance-label");
    const guide = find("#guide");
    const rules = find("#rules");
    const demo = find("#intro-demo");
    const demoStatus = find("#demo-status");
    const demoRightPull = find("#demo-right-pull");
    const demoControlLabel = find("#demo-control-label");
    const complete = find("#guide-complete");
    const lessonPanel = find("#lesson");
    const practiceActions = find("#practice-actions");
    const practiceControls = ["reset", "return", "hint"].map(action);
    const results = find("#results");
    const orderTitle = find("#order-title");
    const instruction = find("#instruction");
    const balanceStatus = find("#balance-status");
    const loadCount = find("#load-count");
    const leftTotal = find("#left-total");
    const rightTotal = find("#right-total");
    const hintPanel = find("#hint-panel");
    const principleHint = find("#principle-hint");
    const solutionHint = find("#solution-hint");
    const live = find("#announcements");
    const resultList = find("#result-list");
    const resultTotal = find("#result-total");
    const productButtons = /* @__PURE__ */ new Map();
    const slotButtons = /* @__PURE__ */ new Map();
    let renderedOrder = null;
    function toggleDemo() {
      const balanced = demo.dataset.balanced !== "true";
      demo.dataset.balanced = String(balanced);
      demoRightPull.textContent = balanced ? "4" : "8";
      demoControlLabel.textContent = balanced ? "Reset preview" : "Move Cold brew to the 1\xD7 slot";
      demoStatus.textContent = balanced ? "Balanced \xB7 4 on each side" : "Right side heavy";
    }
    function build(order2) {
      renderedOrder = order2.id;
      const maxArm = Math.max(...order2.slots.map((slot2) => Math.abs(slot2.arm)));
      tray.dataset.maxArm = maxArm;
      rack.style.setProperty("--products", order2.products.length);
      productButtons.clear();
      slotButtons.clear();
      rack.replaceChildren(...order2.products.map((product) => {
        const element = button();
        element.className = "product";
        element.dataset.product = product.id;
        element.append(pack(product), span("product-name", product.name), span("mass", `Weight ${product.weight}`));
        productButtons.set(product.id, element);
        return element;
      }));
      tray.replaceChildren(...order2.slots.map((slot2) => {
        const element = button();
        element.className = "slot";
        element.dataset.slot = slot2.id;
        const column = maxArm + 1 + slot2.arm;
        element.style.gridColumn = column;
        element.style.gridRow = slot2.row;
        slotButtons.set(slot2.id, element);
        return element;
      }));
    }
    function render(state, order2, board, totalOrders, hintOpen, tutorial) {
      find("#startup").hidden = true;
      const { screen, lesson, step, steps, feedback, canResume, paused } = tutorial;
      const inGame = screen === "game";
      const practising = screen === "practice";
      root.body.dataset.screen = screen;
      guide.hidden = screen !== "intro";
      complete.hidden = screen !== "complete";
      action("open-guide").hidden = !inGame;
      root.querySelectorAll('[data-action="resume"]').forEach((button2) => {
        button2.hidden = !canResume;
      });
      find("#finish-practice-label").textContent = canResume ? "Resume game" : "Start game";
      find("#start-practice-label").textContent = paused ? "Continue tutorial" : "Start tutorial";
      lessonPanel.hidden = !practising;
      practiceActions.hidden = !practising;
      if (!inGame && !practising) {
        progress.hidden = true;
        play.hidden = true;
        results.hidden = true;
        return;
      }
      play.dataset.mode = practising ? "practice" : "game";
      if (practising) {
        lessonProgress.max = steps;
        lessonProgress.value = step;
        find("#lesson-counter").textContent = `Step ${step} of ${steps}`;
        find("#lesson-title").textContent = lesson.title;
        find("#lesson-explanation").textContent = lesson.explanation;
        find("#lesson-instruction").textContent = lesson.instruction;
        find("#lesson-feedback").textContent = feedback;
      }
      find(".progress-marks").hidden = practising;
      progress.hidden = false;
      play.hidden = state.phase === "results";
      results.hidden = state.phase !== "results";
      progressLabel.textContent = practising ? "Practice" : play.hidden ? `${totalOrders} of ${totalOrders} orders` : `Order ${state.orderIndex + 1} of ${totalOrders}`;
      progressMarks.forEach((mark, i) => {
        mark.className = i < state.results.length ? "complete" : i === state.orderIndex ? "current" : "";
      });
      if (state.phase === "results") {
        const total = state.results.reduce((sum, result) => sum + result.actions, 0);
        resultTotal.textContent = `${total} placement actions across ${state.results.length} orders.`;
        resultList.replaceChildren(...state.results.map((result) => {
          const row = document.createElement("li");
          const title = document.createElement("strong");
          title.textContent = result.title;
          row.append(title, span("", `${result.actions} actions \xB7 ${result.hintLevel > 0 ? "Hint used" : "No hint"}`));
          return row;
        }));
        return;
      }
      if (renderedOrder !== order2.id) build(order2);
      const locked = state.phase === "dispatched";
      const { locations, selectedProductId, history, hintLevel } = state.round;
      const selectedIndex = order2.products.findIndex((product) => product.id === selectedProductId);
      orderTitle.textContent = order2.title;
      instruction.hidden = practising;
      if (locked) instruction.textContent = "The balanced load is on its way.";
      else if (selectedIndex >= 0) instruction.textContent = "Choose a tray slot for the selected product.";
      else instruction.textContent = order2.cue ?? "Select a product, then tap a slot.";
      balanceStatus.textContent = statusText(board, state.phase, order2.products.length);
      loadCount.textContent = `${board.loaded}/${order2.products.length} loaded`;
      leftTotal.textContent = board.left;
      rightTotal.textContent = board.right;
      station.dataset.ready = String(board.ready && !locked);
      station.dataset.phase = state.phase;
      const angle = Math.max(-8, Math.min(8, board.imbalance * 1.25));
      tray.style.setProperty("--tilt", `${angle}deg`);
      station.style.setProperty("--gauge-position", `${angle * 5.5}%`);
      order2.products.forEach((product, index) => {
        const element = productButtons.get(product.id);
        const loaded = locations[index] !== null;
        element.disabled = locked || loaded;
        element.classList.toggle("is-loaded", loaded);
        element.lastElementChild.textContent = loaded ? "Loaded" : `Weight ${product.weight}`;
        element.setAttribute("aria-pressed", String(selectedProductId === product.id && !loaded));
        element.setAttribute("aria-label", `${product.name}, weight ${product.weight}${loaded ? ", on tray" : ""}`);
      });
      order2.slots.forEach((slot2) => {
        const element = slotButtons.get(slot2.id);
        const product = order2.products[locations.indexOf(slot2.id)];
        const occupant = product?.id ?? "";
        if (element.dataset.occupant !== occupant) {
          const distance = Math.abs(slot2.arm);
          const sameDistance = tray.dataset.maxArm === "1";
          const label = sameDistance ? slot2.label.split(",")[0] : slot2.label.split(" ").at(-1);
          const parts = [span("slot-name", label)];
          if (product) parts.push(pack(product), span("mass", String(product.weight)));
          else if (!sameDistance) parts.push(span("mass", `${distance}\xD7`));
          element.replaceChildren(...parts);
          element.dataset.occupant = occupant;
        }
        element.disabled = locked;
        element.dataset.occupied = String(Boolean(product));
        element.dataset.available = String(selectedIndex !== -1 && locations[selectedIndex] !== slot2.id && !locked);
        element.setAttribute("aria-pressed", String(Boolean(product && product.id === selectedProductId)));
        element.setAttribute("aria-label", product ? `${slot2.label}: ${product.name}, weight ${product.weight}` : `${slot2.label}: empty`);
      });
      action("dispatch").hidden = locked;
      action("dispatch").disabled = locked || !board.ready;
      action("advance").hidden = !locked;
      advanceLabel.textContent = state.orderIndex + 1 === totalOrders ? "View results" : "Next order";
      find("#tools").hidden = locked;
      action("undo").disabled = locked || history.length === 0;
      action("return").disabled = locked || selectedIndex < 0 || locations[selectedIndex] === null;
      action("reset").disabled = locked || board.loaded === 0 && history.length === 0;
      practiceControls.forEach((control) => {
        control.hidden = practising;
      });
      const targetProduct = practising && lesson.productId !== selectedProductId ? lesson.productId : null;
      const targetSlot = practising && lesson.productId === selectedProductId ? lesson.slotId : null;
      for (const [id, element] of productButtons) element.toggleAttribute("data-guide-target", id === targetProduct);
      for (const [id, element] of slotButtons) element.toggleAttribute("data-guide-target", id === targetSlot);
      action("undo").toggleAttribute("data-guide-target", practising && lesson.type === "undo");
      action("dispatch").toggleAttribute("data-guide-target", practising && lesson.type === "dispatch");
      action("hint").setAttribute("aria-expanded", String(hintOpen));
      hintPanel.hidden = !hintOpen || locked;
      if (hintOpen) {
        principleHint.textContent = order2.principle;
        solutionHint.hidden = hintLevel < 2;
        action("solution").hidden = hintLevel >= 2;
        if (hintLevel >= 2) solutionHint.replaceChildren(...order2.products.map((product) => {
          const row = document.createElement("li");
          const slot2 = order2.slots.find((item) => item.id === order2.solution[product.id]);
          row.textContent = `${product.name}, weight ${product.weight}: ${slot2.label}`;
          return row;
        }));
      }
    }
    function announce(message) {
      if (message) live.textContent = message;
    }
    function focus(target, id) {
      const headings = {
        order: "#order-title",
        results: "#results-title",
        lesson: "#lesson-title",
        guide: "#guide-title",
        complete: "#guide-complete-title"
      };
      const element = target === "product" ? productButtons.get(id) : target === "slot" ? slotButtons.get(id) : headings[target] ? find(headings[target]) : action(target);
      element?.focus({ preventScroll: ["product", "slot", "lesson"].includes(target) });
    }
    ["toggle-demo", "show-rules", "start-practice"].forEach((name) => {
      action(name).disabled = false;
    });
    return { render, announce, focus, toggleDemo, openRules: () => rules.showModal() };
  }

  // src/drag.js
  var threshold = 8;
  function attachDrag(root, { context, commit, restoreFocus }) {
    if (!window.PointerEvent) return { cancel: () => false };
    let active = null;
    let suppressClick = null;
    let paint = 0;
    function slotAt(x, y) {
      const slot2 = document.elementFromPoint(x, y)?.closest("[data-slot]");
      return slot2 && root.contains(slot2) && !slot2.disabled ? slot2 : null;
    }
    function drawPreview() {
      paint = 0;
      if (!active?.preview) return;
      active.preview.style.transform = `translate(${active.x - 23}px, ${active.y - 23}px)`;
      const target = slotAt(active.x, active.y);
      if (target === active.target) return;
      if (active.target) delete active.target.dataset.over;
      active.target = target;
      if (target) target.dataset.over = "true";
    }
    function suppressCompanionClick(gesture, destination = null) {
      suppressClick = {
        pointerId: gesture.pointerId,
        origin: gesture.origin,
        destination,
        until: performance.now() + 450
      };
    }
    function finish(pointerId, refocus = false) {
      if (!active || active.pointerId !== pointerId) return null;
      const gesture = active;
      active = null;
      cancelAnimationFrame(paint);
      paint = 0;
      gesture.preview?.remove();
      if (gesture.target) delete gesture.target.dataset.over;
      if (gesture.captureTarget.hasPointerCapture(pointerId)) gesture.captureTarget.releasePointerCapture(pointerId);
      if (gesture.preview) {
        suppressCompanionClick(gesture);
        if (refocus) restoreFocus(gesture.origin);
      }
      return gesture;
    }
    function cancel(refocus = false) {
      return Boolean(active && finish(active.pointerId, refocus)?.preview);
    }
    root.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      suppressClick = null;
      if (active) return;
      const origin = event.target.closest("button[data-product], button[data-slot]");
      if (!origin || origin.disabled) return;
      const productId = origin.dataset.product || origin.dataset.occupant;
      active = {
        pointerId: event.pointerId,
        origin,
        captureTarget: event.target,
        productId,
        context: context(),
        startX: event.clientX,
        startY: event.clientY,
        pointerType: event.pointerType,
        x: event.clientX,
        y: event.clientY,
        preview: null,
        target: null,
        moved: false
      };
    });
    window.addEventListener("pointermove", (event) => {
      if (!active || active.pointerId !== event.pointerId) return;
      active.x = event.clientX;
      active.y = event.clientY;
      if (!active.preview) {
        if (Math.hypot(active.x - active.startX, active.y - active.startY) < threshold) return;
        active.moved = true;
        if (!active.productId) return;
        active.captureTarget.setPointerCapture(event.pointerId);
        const pack2 = active.origin.querySelector(".pack-art");
        const preview = document.createElement("div");
        preview.className = "drag-preview";
        preview.setAttribute("aria-hidden", "true");
        if (pack2) preview.append(pack2.cloneNode(true));
        active.preview = preview;
        root.append(preview);
      }
      if (!paint) paint = requestAnimationFrame(drawPreview);
    });
    window.addEventListener("pointerup", (event) => {
      if (active?.pointerId !== event.pointerId) return;
      const destination = active.preview ? slotAt(event.clientX, event.clientY) : null;
      const sameSlot = destination === active.origin;
      const gesture = finish(event.pointerId, !destination || sameSlot);
      if (gesture.preview) {
        suppressCompanionClick(gesture, destination);
        if (destination && !sameSlot) commit(gesture.productId, destination.dataset.slot, gesture.context);
        return;
      }
      const releasedOn = document.elementFromPoint(event.clientX, event.clientY)?.closest("button");
      if (gesture.pointerType === "touch" && !gesture.moved && releasedOn === gesture.origin && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < threshold) {
        suppressCompanionClick(gesture);
        gesture.origin.click();
      }
    });
    window.addEventListener("pointercancel", (event) => finish(event.pointerId, true));
    root.addEventListener("lostpointercapture", (event) => {
      if (event.target === active?.captureTarget) finish(event.pointerId, true);
    });
    window.addEventListener("resize", () => {
      cancel(true);
    });
    window.addEventListener("blur", () => {
      cancel();
    });
    root.addEventListener("click", (event) => {
      if (!suppressClick || event.detail === 0 || performance.now() > suppressClick.until) return;
      const samePointer = event.pointerId === suppressClick.pointerId;
      const relatedTarget = suppressClick.origin.contains(event.target) || suppressClick.destination?.contains(event.target);
      const compatibilityClick = (!event.pointerType || event.pointerType === "mouse") && relatedTarget;
      if (!samePointer && !compatibilityClick) return;
      suppressClick = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    return { cancel };
  }

  // src/tutorial.js
  var practiceOrders = [{
    id: "practice",
    title: "Practice tray",
    products: [
      { id: "jam", name: "Berry jam", weight: 2, skin: "jam" },
      { id: "coffee", name: "Cold brew", weight: 4, skin: "coffee" },
      { id: "cocoa", name: "Cocoa tin", weight: 4, skin: "oats" },
      { id: "crackers", name: "Crackers", weight: 2, skin: "juice" }
    ],
    slots: [
      { id: "lf", arm: -2, label: "Left far", row: 1 },
      { id: "ln", arm: -1, label: "Left near", row: 1 },
      { id: "rn", arm: 1, label: "Right near", row: 1 },
      { id: "rf", arm: 2, label: "Right far", row: 1 }
    ],
    principle: "Match the total pull on both sides.",
    solution: { jam: "lf", coffee: "rn", cocoa: "ln", crackers: "rf" }
  }];
  var lessons = [
    {
      title: "Pick up a product",
      explanation: "The rack shows each product\u2019s weight. Selecting a product tells the game which one you want to move.",
      instruction: "Select Berry jam, weight 2.",
      type: "select",
      productId: "jam"
    },
    {
      title: "Load the tray",
      explanation: "A slot holds one item. When a product is on the tray, its pull tips the board toward that side.",
      instruction: "Put Berry jam in Left far, the 2\xD7 slot.",
      type: "place",
      productId: "jam",
      slotId: "lf"
    },
    {
      title: "See what distance changes",
      explanation: "Berry jam pulls with 2 \xD7 2 = 4 on the left. Far slots multiply weight by 2. Try a heavier product on the other far slot and watch the balance change.",
      instruction: "Put Cold brew in Right far, the 2\xD7 slot.",
      type: "place",
      productId: "coffee",
      slotId: "rf"
    },
    {
      title: "Undo a move",
      explanation: "The right side now pulls with 4 \xD7 2 = 8, more than the left\u2019s 4. Undo takes back the last placement so you can try a different slot.",
      instruction: "Press Undo to take Cold brew off the tray.",
      type: "undo"
    },
    {
      title: "Balance the two sides",
      explanation: "Near slots multiply weight by 1. A heavier product closer to the middle can pull as much as a lighter one farther out.",
      instruction: "Put Cold brew in Right near, the 1\xD7 slot.",
      type: "place",
      productId: "coffee",
      slotId: "rn"
    },
    {
      title: "Keep loading",
      explanation: "The tray is level at 4 on each side, but two products are still in the rack. Dispatch needs both conditions: equal pull and every product loaded.",
      instruction: "Put Cocoa tin in Left near, the 1\xD7 slot.",
      type: "place",
      productId: "cocoa",
      slotId: "ln"
    },
    {
      title: "Finish the load",
      explanation: "The left side now pulls with 8 and the right with 4. The remaining weight-2 product can add the missing 4 when it goes into a 2\xD7 slot.",
      instruction: "Put Crackers in Right far, the 2\xD7 slot.",
      type: "place",
      productId: "crackers",
      slotId: "rf"
    },
    {
      title: "Dispatch the practice order",
      explanation: "All four products are loaded and both sides pull with 8. The tray is level, so the dispatch button is ready.",
      instruction: "Press Dispatch order.",
      type: "dispatch"
    }
  ];
  function allowsPracticeCommand(lesson, round, command) {
    switch (command.type) {
      case "CLEAR_SELECTION":
        return true;
      case "SELECT_PRODUCT":
        return command.productId === lesson.productId;
      case "ACTIVATE_SLOT":
        return lesson.type === "place" && round.selectedProductId === lesson.productId && command.slotId === lesson.slotId;
      case "MOVE_PRODUCT":
        return lesson.type === "place" && command.productId === lesson.productId && command.slotId === lesson.slotId;
      case "UNDO":
        return lesson.type === "undo";
      case "DISPATCH":
        return lesson.type === "dispatch";
      default:
        return false;
    }
  }
  function finishedLesson(lesson, event) {
    switch (lesson.type) {
      case "select":
        return event?.type === "selected" && event.productId === lesson.productId;
      case "place":
        return event?.type === "moved" && event.productId === lesson.productId && event.destination === lesson.slotId;
      case "undo":
        return event?.type === "undone";
      case "dispatch":
        return event?.type === "dispatched";
      default:
        return false;
    }
  }

  // src/app.js
  function boot() {
    validateOrders(orders);
    validateOrders(practiceOrders);
    const root = document.querySelector("main");
    const view = createView(document);
    let state = createSession(orders);
    let boardRevision = 0;
    let hintOpen = false;
    let screen = "intro";
    let savedGame = null;
    let lessonIndex = 0;
    let feedback = "";
    let paused = false;
    const currentOrders = () => screen === "practice" ? practiceOrders : orders;
    const order2 = () => currentOrders()[state.orderIndex];
    const board = () => state.round ? deriveBoard(order2(), state.round.locations) : null;
    function render() {
      const boardVisible = screen === "game" || screen === "practice";
      view.render(state, boardVisible ? order2() : null, boardVisible ? board() : null, orders.length, hintOpen, {
        screen,
        lesson: lessons[lessonIndex],
        step: lessonIndex + 1,
        steps: lessons.length,
        feedback,
        canResume: savedGame !== null,
        paused
      });
    }
    const name = (id) => order2().products.find((product) => product.id === id).name;
    const slotName = (id) => order2().slots.find((slot2) => slot2.id === id).label;
    function report(event) {
      if (!event) return;
      switch (event.type) {
        case "moved": {
          const message = event.destination ? `${name(event.productId)} moved to ${slotName(event.destination)}.` : `${name(event.productId)} returned to the rack.`;
          const displaced = event.displacedId ? event.source ? ` ${name(event.displacedId)} moved to ${slotName(event.source)}.` : ` ${name(event.displacedId)} returned to the rack.` : "";
          view.announce(`${message}${displaced} ${statusText(board(), state.phase, order2().products.length)}`);
          if (event.destination) view.focus("slot", event.destination);
          else view.focus("product", event.productId);
          break;
        }
        case "selected":
          view.announce(event.productId ? `${name(event.productId)} selected. Choose a slot.` : "Selection cleared.");
          break;
        case "selectFirst":
          view.announce("Select a product first.");
          break;
        case "undone":
          view.announce(`Move undone. ${statusText(board(), state.phase, order2().products.length)}`);
          if (!state.round.history.length) view.focus("order");
          break;
        case "reset":
          view.announce("Order reset.");
          view.focus("order");
          break;
        case "hint":
          view.announce(event.level === 1 ? "Hint opened." : "Solution shown.");
          break;
        case "dispatched":
          view.announce("Order dispatched.");
          view.focus("advance");
          break;
        case "advanced":
        case "replayed":
          view.focus("order");
          break;
        case "results":
          view.focus("results");
          break;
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
        feedback = "";
      }
      paused = false;
      show("practice", "lesson");
    }
    function startGame() {
      state = savedGame ?? createSession(orders);
      savedGame = null;
      paused = false;
      const focus = { results: "results", dispatched: "advance", playing: "order" };
      show("game", focus[state.phase]);
    }
    function send(command, context) {
      if (screen !== "game" && screen !== "practice") return;
      if (context && (context.revision !== boardRevision || context.orderId !== order2().id)) return;
      const lesson = screen === "practice" ? lessons[lessonIndex] : null;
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
        feedback = "";
        if (finishedLesson(lesson, update.event)) {
          lessonIndex += 1;
          if (lessonIndex === lessons.length) {
            show("complete", "complete");
            view.announce("Practice order dispatched.");
            return;
          }
          render();
          view.focus("lesson");
          view.announce(lessons[lessonIndex].instruction);
          return;
        }
      }
      if (["reset", "dispatched", "advanced", "results", "replayed"].includes(update.event?.type)) hintOpen = false;
      render();
      report(update.event);
    }
    function closeHint() {
      hintOpen = false;
      render();
      view.focus("hint");
    }
    const drag = attachDrag(root, {
      context: () => ({ revision: boardRevision, orderId: order2().id }),
      commit: (productId, slotId, context) => send({ type: "MOVE_PRODUCT", productId, slotId }, context),
      restoreFocus: (origin) => {
        if (origin.isConnected && !origin.disabled) origin.focus({ preventScroll: true });
      }
    });
    const commands = {
      dispatch: "DISPATCH",
      advance: "ADVANCE",
      undo: "UNDO",
      reset: "RESET_ORDER",
      return: "RETURN_SELECTED",
      replay: "PLAY_AGAIN"
    };
    document.addEventListener("click", (event) => {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      const { product, slot: slot2, action } = control.dataset;
      if (action === "open-guide" && screen === "game") {
        savedGame = state;
        show("intro", "guide");
      } else if (action === "toggle-demo") view.toggleDemo();
      else if (action === "show-rules") view.openRules();
      else if (action === "start-practice") startPractice();
      else if (action === "restart-practice") startPractice(true);
      else if (action === "guide-overview") {
        paused = true;
        show("intro", "guide");
      } else if (action === "finish-practice" || action === "resume" && savedGame) startGame();
      else if (product) send({ type: "SELECT_PRODUCT", productId: product });
      else if (slot2) send({ type: "ACTIVATE_SLOT", slotId: slot2 });
      else if (action === "hint") {
        if (hintOpen) closeHint();
        else {
          drag.cancel();
          hintOpen = true;
          if (state.round.hintLevel === 0) send({ type: "REVEAL_HINT", level: 1 });
          else render();
          view.focus(state.round.hintLevel === 1 ? "solution" : "close-hint");
        }
      } else if (action === "solution") {
        send({ type: "REVEAL_HINT", level: 2 });
        view.focus("close-hint");
      } else if (action === "close-hint") closeHint();
      else if (commands[action]) send({ type: commands[action] });
    });
    root.addEventListener("keydown", (event) => {
      if (event.target.closest("dialog")) return;
      if (event.repeat && (event.key === "Enter" || event.key === " ") && event.target.closest("button")) {
        event.preventDefault();
        return;
      }
      if (event.key !== "Escape") return;
      if (hintOpen) closeHint();
      else if (drag.cancel(true)) view.announce("Drag canceled.");
      else if (state.round?.selectedProductId) send({ type: "CLEAR_SELECTION" });
      else return;
      event.preventDefault();
    });
    render();
  }
  return __toCommonJS(app_exports);
})();
