const $=id=>document.getElementById(id),paper=$('paper'),ink=$('ink'),model=$('model'),g=ink.getContext('2d'),m=model.getContext('2d');let strokes=[],active=null,pid=null,tool='draw',offset=[0,0],zoom=1,last=null,cancels=0,dpr=1,angle=0,redoStack=[];function basis(){let s=Math.min(ink.width,ink.height)*.94*zoom;return [s,(ink.width-s)/2+offset[0]*dpr,(ink.height-s)/2+offset[1]*dpr]}function xy(p){let [s,x,y]=basis();let a=p[0]-.5,b=p[1]-.5;return [x+s*(.5+a*Math.cos(angle)-b*Math.sin(angle)),y+s*(.5+a*Math.sin(angle)+b*Math.cos(angle))]}function sample(e){let r=ink.getBoundingClientRect(),[s,x,y]=basis();let a=(e.clientX-r.left)*dpr/s-x/s-.5,b=(e.clientY-r.top)*dpr/s-y/s-.5;return [.5+a*Math.cos(angle)+b*Math.sin(angle),.5-a*Math.sin(angle)+b*Math.cos(angle),e.pointerType==='pen'?Math.max(.03,e.pressure):.5]}function paintStroke(s,start=0){g.globalCompositeOperation=s.tool==='erase'?'destination-out':'source-over';g.strokeStyle=g.fillStyle=s.color||'#252a30';g.lineCap='round';for(let i=start;i<s.p.length;i++){let p=s.p[i],q=xy(p),a=xy(s.p[Math.max(0,i-1)]);g.lineWidth=(s.tool==='erase'?24:s.width*(.15+.85*Math.pow(p[2],s.curve||1)))*dpr*zoom;g.beginPath();if(i===0){g.arc(q[0],q[1],g.lineWidth/2,0,Math.PI*2);g.fill()}else{g.moveTo(...a);g.lineTo(...q);g.stroke()}}g.globalCompositeOperation='source-over'}function drawInk(){g.clearRect(0,0,ink.width,ink.height);for(const stroke of strokes)paintStroke(stroke)}function redraw(){drawInk();if(typeof renderModel==='function')renderModel();if(typeof drawPhoto==='function')drawPhoto()}function resize(){dpr=devicePixelRatio||1;let r=paper.getBoundingClientRect();for(let c of [ink,model,$('photo')]){c.width=Math.max(1,Math.round(r.width*dpr));c.height=Math.max(1,Math.round(r.height*dpr))}redraw()}function penEraser(e){return e.pointerType==='pen'&&(e.button===5||(e.buttons&32)!==0)}function report(e){$('pressure').textContent=e.pointerType+' · 필압 '+e.pressure.toFixed(3)}
let undoEdits=[],redoEdits=[];
function resetEditHistory(){undoEdits=[];redoEdits=[];redoStack=[];}
function recordEdit(edit){
  undoEdits.push(edit);redoEdits=[];redoStack=[];
  updateHistoryButtons();
}
function updateHistoryButtons() {
  const locked = pid !== null || $('inkLock').checked;
  $('undo').disabled = locked || !(undoEdits.length || strokes.length);
  $('redo').disabled = locked || !redoEdits.length;
}
function changeHistory(direction) {
  if (pid !== null || $('inkLock').checked) return;
  const undo = direction === 'undo';
  const from = undo ? undoEdits : redoEdits, to=undo ? redoEdits : undoEdits;
  const edit=from.pop() || (undo && strokes.length ? {ink:true} : null);
  if(!edit)return;
  if(edit.ink){
    (undo ? redoStack : strokes).push((undo ? strokes : redoStack).pop());
    drawInk();saveDrawing();
  }else edit.restore(undo ? edit.before : edit.after);
  to.push(edit);updateHistoryButtons();
  $('status').textContent = undo ? '되돌림' : '다시 실행';
}
function beginInput(e) {
  if (pid !== null || penEraser(e) || e.button !== 0) return false;
  if (tool !== 'pan' && ($('inkLock').checked || !$('inkVisible').checked ||
      ($('penOnly').checked && e.pointerType !== 'pen'))) return false;
  if (e.pointerType === 'touch' && Math.max(e.width, e.height) > 55) return false;
  pid = e.pointerId;
  ink.focus({preventScroll:true});
  report(e);
  if (tool === 'pan') last = [e.clientX,e.clientY];
  else {
    active = {tool, color:$('color').value, curve:+$('curve').value, width:+$('width').value, p:[sample(e)]};
    strokes.push(active);
    drawInk();
  }
  updateHistoryButtons();
  return true;
}
function moveInput(e) {
  if (e.pointerId !== pid) return;
  report(e);
  if (active) {
    const samples = e.getCoalescedEvents?.() || [];
    const start = active.p.length;
    for (const point of samples.length ? samples : [e]) active.p.push(sample(point));
    if ($('extensions').checked) drawInk();
    else paintStroke(active,start);
  } else if (last) {
    offset[0] += e.clientX - last[0];
    offset[1] += e.clientY - last[1];
    last = [e.clientX,e.clientY];
    redraw();
  }
}
function finishInput(e) {
  if (e.pointerId !== pid) return;
  if (e.type === 'pointercancel') $('diagnostic').textContent = '입력 취소 '+(++cancels)+'회';
  if(active && strokes.at(-1)===active)recordEdit({ink:true});
  pid = active = last = null;
  saveDrawing();
  updateHistoryButtons();
}
ink.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (beginInput(e)) ink.setPointerCapture(e.pointerId);
}, {passive:false});
ink.addEventListener('pointermove', e => { e.preventDefault(); moveInput(e); }, {passive:false});
for (const type of ['pointerup','pointercancel','lostpointercapture']) ink.addEventListener(type,finishInput);
for (const type of ['touchstart','touchmove']) paper.addEventListener(type,e=>e.preventDefault(),{passive:false});
paper.addEventListener('contextmenu', e=>e.preventDefault());
for (const name of ['draw','pan']) $(name).onclick = () => {
  if (pid !== null) return;
  tool = name;
  for (const id of ['draw','pan']) {
    $(id).classList.toggle('on',id===tool);
    $(id).setAttribute('aria-pressed',String(id===tool));
  }
  ink.style.cursor = tool === 'pan' ? 'grab' : 'crosshair';
};
$('undo').onclick = () => changeHistory('undo');
$('redo').onclick = () => changeHistory('redo');
$('inkLock').addEventListener('change',updateHistoryButtons);
$('clear').onclick = () => {
  if (pid !== null || $('inkLock').checked || !strokes.length || !confirm('이 교재의 그림을 모두 지울까요?')) return;
  strokes = [];
  resetEditHistory();
  drawInk();
  saveDrawing();
  updateHistoryButtons();
};
$('zoomIn').onclick=()=>{zoom=Math.min(4,zoom*1.25);redraw()};$('zoomOut').onclick=()=>{zoom=Math.max(.5,zoom/1.25);redraw()};$('resetView').onclick=()=>{zoom=1;angle=0;offset=[0,0];redraw()};$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(e){$('status').textContent='전체 화면 미지원'}};new ResizeObserver(resize).observe(paper);