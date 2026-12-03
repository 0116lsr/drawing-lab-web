(() => {
  const el=id=>document.getElementById(id), canvas=el('space'), ctx=canvas.getContext('2d');
  const defaults={yaw:.45,pitch:.32,roll:0,zoom:1,x:0,y:0};
  let view={...defaults},lesson=spatialLessons[0],step=0,fraction=1,playing=false,frame=0,last=0;
  let width=1,height=1,ratio=1,segments=[],total=0;
  const fingers=new Map();
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const deg=r=>Math.round(r*180/Math.PI);
  let inverseDistance=1/4.8;
  function hiddenBoxEdge(a,b){
    // A cube edge is visible when either of its two adjoining faces faces the eye.
    // Multiplying the eye-plane test by inverse distance also covers parallel projection.
    const direction=[Math.sin(view.yaw)*Math.cos(view.pitch),Math.sin(view.pitch),Math.cos(view.yaw)*Math.cos(view.pitch)];
    return !a.some((v,i)=>v===b[i] && Math.sign(v)*direction[i]>Math.abs(v)*inverseDistance+1e-10);
  }
  function project([x,y,z]){
    const a=x*Math.cos(view.yaw)-z*Math.sin(view.yaw),b=x*Math.sin(view.yaw)+z*Math.cos(view.yaw);
    const c=y*Math.cos(view.pitch)-b*Math.sin(view.pitch),depth=y*Math.sin(view.pitch)+b*Math.cos(view.pitch);
    const k=Math.min(width,height)*.34*view.zoom/(1-inverseDistance*depth);
    return [width/2+view.x+k*(a*Math.cos(view.roll)+c*Math.sin(view.roll)),height/2+view.y+k*(a*Math.sin(view.roll)-c*Math.cos(view.roll))];
  }
  function stroke(points,color,weight){
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();
    points.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project(p)));ctx.stroke();
  }
  function dot(p,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(...project(p),r,0,Math.PI*2);ctx.fill();}
  function render(){
    ctx.clearRect(0,0,width,height);ctx.lineCap='round';ctx.lineJoin='round';
    if(el('grid').getAttribute('aria-pressed')==='true'){
      for(let i=-4;i<=4;i++){
        const n=i*.42;stroke([[n,-.94,-1.68],[n,-.94,1.68]],'#cbd4c4',1);
        stroke([[-1.68,-.94,n],[1.68,-.94,n]],'#cbd4c4',1);
      }
    }
    const marks=[];
    for(const s of lesson.stages.slice(0,step))for(const p of s.paths)
      marks.push({pts:p,hidden:lesson===box && hiddenBoxEdge(p[0],p.at(-1)),active:false});
    let left=total*fraction;
    for(const path of segments){
      const pts=[path[0].p];
      for(const {p,d} of path.slice(1)){
        const q=pts.at(-1);
        if(left<d){pts.push(q.map((v,k)=>v+(p[k]-v)*left/d));left=0;break;}
        pts.push(p);left-=d;
      }
      marks.push({pts,hidden:lesson===box && hiddenBoxEdge(path[0].p,path.at(-1).p),active:true,tip:left<=0||path===segments.at(-1)});
      if(left<=0)break;
    }
    const style=el('hiddenEdges').value;
    // Paint obscured edges first so front strokes take precedence at crossings.
    for(const mark of marks.sort((a,b)=>Number(b.hidden)-Number(a.hidden))){
      const subdued=mark.hidden && style!=='solid';
      if(subdued && style==='omit')continue;
      ctx.setLineDash(subdued && style==='dash'?[5,5]:[]);
      stroke(mark.pts,subdued?'#829889':mark.active?'#17684f':'#56756a',subdued?1.35:mark.active?3.4:2.4);
      if(mark.active && !subdued){
        dot(mark.pts[0],3.5,'#799d6a');if(mark.tip)dot(mark.pts.at(-1),5,'#c66e37');
      }
    }
    ctx.setLineDash([]);
    el('camera').textContent='좌우 '+deg(view.yaw)%360+'° · 상하 '+deg(view.pitch)+'°';
    el('scale').textContent=Math.round(view.zoom*100)+'%';
    el('seek').value=Math.round(fraction*1000);
  }
  function stop(){playing=false;cancelAnimationFrame(frame);el('play').textContent='▶ 획 시범';}
  function activate(){
    stop();fraction=1;el('hiddenSetting').hidden=lesson!==box;
    const current=lesson.stages[step];
    const related = units.find(unit => unit.demo === lesson.title);
    const fallback = {'공간 곡선':'leaf','원과 타원':'ellipse','원기둥':'cylinder'};
    const courseId = new URLSearchParams(location.hash.split('&')[1]).get('unit');
    const originUnit = units.find(unit => unit.id === courseId && unit.demo === lesson.title);
    const key = (originUnit || related)?.exercises[0][0] || fallback[lesson.title];
    el('drawLesson').href = 'classic.html#'+key;
    total=0;segments=current.paths.map(path=>path.map((p,i)=>{
      const d=i?Math.hypot(...p.map((v,k)=>v-path[i-1][k])):0;total+=d;return {p,d};
    }));
    el('title').textContent=lesson.title;el('category').textContent=lesson.group;
    el('stageCount').textContent=(step+1)+' / '+lesson.stages.length+' 단계';
    el('stageName').textContent=current.name;el('instruction').textContent=current.tip;
    el('prev').disabled=step===0;el('next').disabled=step===lesson.stages.length-1;render();
  }
  function tick(now){
    if(!playing)return;
    fraction=Math.min(1,fraction+Math.min(80,now-last)/Math.max(1700,total*850));last=now;render();
    if(fraction>=1)stop();else frame=requestAnimationFrame(tick);
  }
  el('play').onclick=()=>{if(playing){stop();return;}if(fraction>=1)fraction=0;playing=true;last=performance.now();el('play').textContent='Ⅱ 일시 정지';frame=requestAnimationFrame(tick);};
  el('seek').oninput=()=>{stop();fraction=+el('seek').value/1000;render();};
  el('prev').onclick=()=>{step--;activate();};el('next').onclick=()=>{step++;activate();};
  const zoom=factor=>{view.zoom=clamp(view.zoom*factor,.32,4);};
  el('perspective').onchange=()=>{
    inverseDistance=el('perspective').value==='default'?1/4.8:Number(el('perspective').value);
    render();
  };
  el('hiddenEdges').onchange=render;
  el('minus').onclick=()=>{zoom(1/1.2);render();};el('plus').onclick=()=>{zoom(1.2);render();};
  el('home').onclick=()=>{view={...defaults};render();};
  el('grid').onclick=()=>{el('grid').setAttribute('aria-pressed',String(el('grid').getAttribute('aria-pressed')!=='true'));render();};
  const orbit=(dx,dy)=>{view.yaw+=dx*.012;view.pitch=clamp(view.pitch+dy*.012,-Math.PI/2,Math.PI/2);};
  const pair=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,len:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(b.y-a.y,b.x-a.x)});
  canvas.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button!==0&&e.button!==2)return;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});};
  canvas.onpointermove=e=>{
    const prev=fingers.get(e.pointerId);if(!prev)return;
    const before=[...fingers.values()],next={x:e.clientX,y:e.clientY};
    fingers.set(e.pointerId,next);
    if(before.length===1){
      if(e.shiftKey||e.buttons===2){view.x+=next.x-prev.x;view.y+=next.y-prev.y;}
      else orbit(next.x-prev.x,next.y-prev.y);
    }else if(before.length===2){
      const a=pair(before),b=pair([...fingers.values()]);
      view.x+=b.x-a.x;view.y+=b.y-a.y;
      if(a.len>2&&b.len>2){zoom(b.len/a.len);view.roll+=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));}
    }
    render();
  };
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>fingers.delete(e.pointerId));
  window.addEventListener('blur',()=>fingers.clear());canvas.oncontextmenu=e=>e.preventDefault();
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.0015,-1,1)));render();},{passive:false});
  canvas.onkeydown=e=>{
    const keys={ArrowLeft:()=>orbit(-8,0),ArrowRight:()=>orbit(8,0),ArrowUp:()=>orbit(0,8),ArrowDown:()=>orbit(0,-8),Home:()=>el('home').click(),'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2)};
    if(keys[e.key]){e.preventDefault();keys[e.key]();render();}
  };
  for(const group of new Set(spatialLessons.map(x=>x.group))){
    const h=document.createElement('h3');h.textContent=group;el('catalog').append(h);
    for(const item of spatialLessons.filter(x=>x.group===group)){
      const b=document.createElement('button');b.textContent=item.title;b.onclick=()=>{lesson=item;step=0;view={...defaults};activate();el('menu').close();};el('catalog').append(b);
    }
  }
  el('choose').onclick=()=>el('menu').showModal();el('guide').onclick=()=>el('manual').showModal();
  for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
  new ResizeObserver(()=>{const r=canvas.getBoundingClientRect();width=r.width;height=r.height;ratio=Math.min(3,devicePixelRatio||1);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);render();}).observe(canvas);
  lesson = spatialLessons.find(item => '#'+encodeURIComponent(item.title) === location.hash.split('&')[0]) || lesson;
  activate();
  if(location.hostname !== 'appassets.androidplatform.net' && 'serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
