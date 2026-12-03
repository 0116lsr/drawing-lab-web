const byId = id => document.getElementById(id);
function readHistory() {
  try { return JSON.parse(localStorage.getItem('drawinglab-practice-v1')) || {}; }
  catch { return {}; }
}
function showUnit() {
  const history = readHistory();
  const done = key => history[key]?.count > 0;
  const remaining = unit => unit.exercises.filter(([key]) => !done(key));
  const selected = units.find(unit => '#'+unit.id === location.hash)
    || units.find(unit => remaining(unit).length) || units[0];
  const all = units.flatMap(unit => unit.exercises);
  byId('progress').textContent = '기록한 연습 '+all.filter(([key]) => done(key)).length+' / '+all.length;
  byId('units').replaceChildren();
  for (const unit of units) {
    const button = document.createElement('button');
    button.textContent = unit.title;
    button.setAttribute('aria-current', String(selected === unit));
    const count = document.createElement('small');
    count.textContent = (unit.exercises.length-remaining(unit).length)+' / '+unit.exercises.length;
    button.append(count);
    button.onclick = () => { location.hash = unit.id; };
    byId('units').append(button);
  }
  byId('unitTitle').textContent = selected.title;
  byId('brief').textContent = selected.brief;
  byId('check').textContent = selected.check;
  byId('observe').href = 'demo.html#'+encodeURIComponent(selected.demo)+'&unit='+selected.id;
  byId('exercises').replaceChildren();
  for (const [key,title] of selected.exercises) {
    const link = document.createElement('a');
    link.href = 'classic.html#'+key;
    link.textContent = title+(done(key)?' ✓':'');
    if (remaining(selected)[0]?.[0] === key) link.className = 'next';
    byId('exercises').append(link);
  }
  drawPlate(selected.exercises.at(-1)[0]);
}
function drawPlate(key) {
  const canvas = byId('diagram'), ctx = canvas.getContext('2d');
  const {width,height} = canvas.getBoundingClientRect();
  const ratio = Math.min(3,window.devicePixelRatio||1);
  canvas.width = Math.round(width*ratio); canvas.height = Math.round(height*ratio);
  const side = Math.min(width,height)*1.08;
  ctx.setTransform(ratio*side,0,0,ratio*side,ratio*(width-side)/2,ratio*(height-side)/2);
  ctx.lineCap='round';ctx.lineJoin='round';
  for (const [index,stage] of L[key].entries()) {
    ctx.strokeStyle = index === 0 ? '#a75d38' : '#345c4a'; ctx.lineWidth = 1.8/side;
    for (const points of stage[3]) {
      ctx.beginPath();
      points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.stroke();
    }
  }
}
byId('nativeStudio').hidden = location.hostname !== 'appassets.androidplatform.net';
window.addEventListener('hashchange',showUnit);
window.addEventListener('pageshow',showUnit);
window.addEventListener('storage',showUnit);
new ResizeObserver(showUnit).observe(byId('diagram'));
showUnit();
if ('serviceWorker' in navigator && window.isSecureContext && byId('nativeStudio').hidden)
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
