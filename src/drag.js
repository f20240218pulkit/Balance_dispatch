const threshold = 8;

export function attachDrag(root, { context, commit, restoreFocus }) {
  if (!window.PointerEvent) return { cancel: () => false };
  let active = null;
  let suppressClick = null;
  let paint = 0;

  function slotAt(x, y) {
    const slot = document.elementFromPoint(x, y)?.closest('[data-slot]');
    return slot && root.contains(slot) && !slot.disabled ? slot : null;
  }

  function drawPreview() {
    paint = 0;
    if (!active?.preview) return;
    active.preview.style.transform = `translate(${active.x - 23}px, ${active.y - 23}px)`;
    const target = slotAt(active.x, active.y);
    if (target === active.target) return;
    if (active.target) delete active.target.dataset.over;
    active.target = target;
    if (target) target.dataset.over = 'true';
  }

  function finish(pointerId, refocus = false) {
    if (!active || active.pointerId !== pointerId) return null;
    const gesture = active;
    active = null;
    cancelAnimationFrame(paint);
    paint = 0;
    gesture.preview?.remove();
    if (gesture.target) delete gesture.target.dataset.over;
    if (gesture.origin.hasPointerCapture(pointerId)) gesture.origin.releasePointerCapture(pointerId);
    if (gesture.preview) {
      suppressClick = { pointerId, until: performance.now() + 450 };
      if (refocus) restoreFocus(gesture.origin);
    }
    return gesture;
  }

  function cancel(refocus = false) {
    return Boolean(active && finish(active.pointerId, refocus)?.preview);
  }

  root.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = null;
    if (active) return;
    const origin = event.target.closest('button[data-product], button[data-slot]');
    if (!origin || origin.disabled) return;
    const productId = origin.dataset.product || origin.dataset.occupant;
    if (!productId) return;
    active = {
      pointerId: event.pointerId, origin, productId, context: context(),
      startX: event.clientX, startY: event.clientY,
      x: event.clientX, y: event.clientY, preview: null, target: null,
    };
  });

  window.addEventListener('pointermove', event => {
    if (!active || active.pointerId !== event.pointerId) return;
    active.x = event.clientX;
    active.y = event.clientY;
    if (!active.preview) {
      if (Math.hypot(active.x - active.startX, active.y - active.startY) < threshold) return;
      active.origin.setPointerCapture(event.pointerId);
      const pack = active.origin.querySelector('.pack-art');
      const preview = document.createElement('div');
      preview.className = 'drag-preview';
      preview.setAttribute('aria-hidden', 'true');
      if (pack) preview.append(pack.cloneNode(true));
      active.preview = preview;
      root.append(preview);
    }
    if (!paint) paint = requestAnimationFrame(drawPreview);
  });

  window.addEventListener('pointerup', event => {
    if (active?.pointerId !== event.pointerId) return;
    const destination = active.preview ? slotAt(event.clientX, event.clientY) : null;
    const sameSlot = destination === active.origin;
    const gesture = finish(event.pointerId, !destination || sameSlot);
    if (gesture.preview && destination && !sameSlot) {
      commit(gesture.productId, destination.dataset.slot, gesture.context);
    }
  });

  window.addEventListener('pointercancel', event => finish(event.pointerId, true));
  root.addEventListener('lostpointercapture', event => finish(event.pointerId, true));
  window.addEventListener('resize', () => { cancel(true); });
  window.addEventListener('blur', () => { cancel(); });
  root.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0 || performance.now() > suppressClick.until) return;
    if (event.pointerId > 0 && event.pointerId !== suppressClick.pointerId) return;
    suppressClick = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  return { cancel };
}
