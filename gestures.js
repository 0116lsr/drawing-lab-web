(() => {
  const contacts = new Map();
  let group = null;
  function consume(event) {
    event.preventDefault();
    event.stopPropagation();
  }
  function startSingle() {
    if (!beginInput(group.first)) return;
    group.drawing = true;
    for (const event of group.moves) moveInput(event);
    group.moves.length = 0;
  }
  paper.addEventListener('pointerdown', event => {
    if (event.pointerType === 'pen' && group) group.blocked = true;
    if (event.pointerType !== 'touch') return;
    if (!group && (!$('touchHistory').checked || $('markPhoto').getAttribute('aria-pressed') === 'true')) return;
    consume(event);
    if (!group) group = {first:event, start:performance.now(), peak:0, moves:[], drawing:false,
      blocked:pid !== null, released:false};
    if (group.released || Math.max(event.width,event.height) > 55 ||
        performance.now()-group.start > 140 || contacts.size >= 3 || group.drawing) group.blocked = true;
    contacts.set(event.pointerId,[event.clientX,event.clientY]);
    group.peak = Math.max(group.peak,contacts.size);
    if (event.target === ink) ink.setPointerCapture(event.pointerId);
  },true);
  paper.addEventListener('pointermove', event => {
    const start = contacts.get(event.pointerId);
    if (!start) return;
    consume(event);
    if (group.drawing) { moveInput(event); return; }
    const moved = Math.hypot(event.clientX-start[0],event.clientY-start[1]);
    if (group.peak > 1) {
      if (moved > 12) group.blocked = true;
    } else if (!group.blocked && (tool === 'pan' || !$('penOnly').checked)) {
      group.moves.push(event);
      // A single finger can begin a line immediately after the tap tolerance.
      // Keep the original samples so a short stroke also survives a quick lift.
      if (moved > 9) startSingle();
    }
  },true);
  function end(event) {
    if (!contacts.has(event.pointerId)) return;
    consume(event);
    contacts.delete(event.pointerId);
    group.released = true;
    if (event.type !== 'pointerup') group.blocked = true;
    if (!group.blocked && group.peak === 1 && !group.drawing) startSingle();
    if (group.drawing) finishInput(event);
    if (contacts.size) return;
    const tap = group;
    group = null;
    if (tap.blocked || tap.drawing || tap.peak < 2 || performance.now()-tap.start > 350) return;
    const action = $(tap.peak === 2 ? 'twoFingerAction' : 'threeFingerAction').value;
    if (action !== 'none' && $('touchHistory').checked) changeHistory(action);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) paper.addEventListener(type,end,true);
  window.addEventListener('blur',() => {
    if (group?.drawing) finishInput(group.first);
    contacts.clear();
    group = null;
  });
})();
