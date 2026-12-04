(() => {
  const fingers = new Map();
  let gesture = null;
  const pens = new Set();
  let mouseOrbit=null;
  paper.addEventListener('pointerdown',event=>{
    if(event.target!==ink)return;
    if(event.pointerType!=='touch' && paperScene.placing() && event.button===0){
      consume(event);paperScene.tap(event);return;
    }
    if (event.pointerType!=='mouse' || event.button!==2 || !paperScene.enabled() || pid!==null) return;
    consume(event);
    if(paperScene.pick(event)!==null)paperScene.tap(event);
    mouseOrbit={id:event.pointerId,x:event.clientX,y:event.clientY};
    ink.setPointerCapture(event.pointerId);
  },true);
  paper.addEventListener('pointermove',event=>{
    if (mouseOrbit?.id!==event.pointerId) return;
    consume(event);
    paperScene.rotate(event.clientX-mouseOrbit.x,event.clientY-mouseOrbit.y);
    mouseOrbit.x=event.clientX;mouseOrbit.y=event.clientY;
  },true);
  function finishMouseOrbit(event) {
    if(mouseOrbit && (!event || mouseOrbit.id===event.pointerId)) {
      paperScene.finish();
      mouseOrbit=null;
    }
  }
  const slop = 8;

  function consume(event) {
    event.preventDefault();
    event.stopPropagation();
  }
  function pair() {
    const [a,b] = fingers.values();
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  function transformPaper(now) {
    const from = gesture.pair;
    const ratio = from.distance >= 2 ? now.distance/from.distance : 1;
    zoom = Math.min(4,Math.max(.5,gesture.zoom*ratio));
    const k = zoom/gesture.zoom;
    const rect = ink.getBoundingClientRect();
    const centerX = rect.left+rect.width/2, centerY = rect.top+rect.height/2;
    offset = [now.x-centerX-(from.x-centerX-gesture.offset[0])*k,
              now.y-centerY-(from.y-centerY-gesture.offset[1])*k];
    redraw();
  }
  function finishFingerLine(discard=false) {
    if (gesture?.drawing) {
      if (discard && active && active===strokes.at(-1)) {
        strokes.pop();
        redoStack=gesture.redo;
        drawInk();
      }
      finishInput(gesture.first);
      gesture.drawing = false;
    }
  }
  paper.addEventListener('pointerdown', event => {
    if(event.target!==ink && event.target!==paper)return;
    if (event.pointerType === 'pen') {
      paperScene.finish();
      pens.add(event.pointerId);
      if (gesture) { finishFingerLine(true); gesture.blocked = true; }
      return;
    }
    if (event.pointerType !== 'touch' || $('markPhoto').getAttribute('aria-pressed') === 'true') return;
    consume(event);
    if (!gesture) gesture = {first:event, start:performance.now(), peak:0, tap:true, moved:false,
      blocked:pid !== null || pens.size > 0, drawing:false, rotating:false, released:false};
    if (gesture.released || Math.max(event.width,event.height) > 55 || pens.size) gesture.blocked = true;
    if (performance.now()-gesture.start > 140) gesture.tap = false;
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY});
    gesture.peak = Math.max(gesture.peak,fingers.size);
    if (fingers.size === 2) {
      finishFingerLine(true);
      gesture.pair = pair(); gesture.zoom = zoom; gesture.offset = [...offset];
      gesture.panning = false;
    }
    if (fingers.size > 3) gesture.blocked = true;
    if (event.isTrusted && event.target === ink && !ink.hasPointerCapture(event.pointerId))
      ink.setPointerCapture(event.pointerId);
  },true);

  paper.addEventListener('pointermove',event=>{
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    consume(event);
    const dx=event.clientX-finger.x, dy=event.clientY-finger.y;
    finger.x=event.clientX; finger.y=event.clientY;
    if (gesture.blocked || gesture.released) return;
    if (Math.hypot(finger.x-finger.startX,finger.y-finger.startY)>slop) {
      gesture.moved=true; gesture.tap=false;
    }
    if (gesture.peak === 2 && fingers.size === 2) {
      const now=pair(), from=gesture.pair;
      if (Math.hypot(now.x-from.x,now.y-from.y)>slop || Math.abs(now.distance-from.distance)>slop)
        gesture.panning=true;
      if (gesture.panning) { gesture.tap=false; transformPaper(now); }
      return;
    }
    if (gesture.peak !== 1 || !gesture.moved) return;
    if (paperScene.enabled()) {
      if (dx || dy) paperScene.rotate(dx,dy);
      gesture.rotating=true;
    } else {
      if (!gesture.drawing) {
        gesture.redo=redoStack;
        gesture.drawing=beginInput(gesture.first);
      }
      if (gesture.drawing) moveInput(event);
    }
  },true);

  function end(event) {
    if (!fingers.has(event.pointerId)) return;
    consume(event);
    if (event.type !== 'pointerup') gesture.blocked=true;
    if (gesture.peak===1 && !gesture.blocked && !gesture.moved) {
      if(paperScene.enabled())paperScene.tap(event);
      else gesture.drawing=beginInput(gesture.first);
    }
    finishFingerLine();
    fingers.delete(event.pointerId);
    gesture.released=true;
    if (fingers.size) return;
    const ended=gesture;
    gesture=null;
    if (ended.rotating) paperScene.finish();
    if (ended.blocked || !ended.tap || ended.peak<2 || performance.now()-ended.start>350 ||
        !$('touchHistory').checked) return;
    const action=$(ended.peak===2?'twoFingerAction':'threeFingerAction').value;
    if (action!=='none') changeHistory(action);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    paper.addEventListener(type,finishMouseOrbit,true);
    paper.addEventListener(type,end,true);
    window.addEventListener(type,event=>{ if(event.pointerType==='pen') pens.delete(event.pointerId); },true);
  }
  window.addEventListener('blur',()=>{
    finishMouseOrbit();
    finishFingerLine();
    if (pid!==null) finishInput({pointerId:pid});
    if (gesture?.rotating) paperScene.finish();
    fingers.clear(); pens.clear(); gesture=null;
  });
})();
