(() => {
  const el=id=>document.getElementById(id), canvas=el('space'), ctx=canvas.getContext('2d');
  const defaults={yaw:.45,pitch:.32,roll:0,zoom:1,x:0,y:0};
  const box=spatialLessons.find(item=>item.id==='box');
  let homeView={...defaults}, drill=null;
  let view={...defaults},lesson=spatialLessons[0],step=0,fraction=1,playing=false,frame=0,last=0;
  let width=1,height=1,ratio=1,segments=[],total=0;
  const fingers=new Map();
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const deg=r=>Math.round(r*180/Math.PI);
  let inverseDistance=1/4.8;
  let projectUnit=spatialProjector(view,inverseDistance);
  function project(point){
    const [x,y]=projectUnit(point), scale=Math.min(width,height)*.34*view.zoom;
    return [width/2+view.x+x*scale,height/2+view.y+y*scale];
  }
  function drawConvergence(){
    const reach=Math.hypot(width,height);
    const colors=['#a75938','#2f7e81','#756095'];
    ctx.save();ctx.globalAlpha=.52;ctx.lineWidth=1;
    for(const [i,stage] of box.stages.slice(0,step+1).entries()){
      ctx.strokeStyle=colors[i];ctx.beginPath();
      for(const edge of stage.paths){
        const [a,b]=edge.map(project),dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        if(len<.01)continue;
        const ux=dx/len,uy=dy/len,along=(width/2-a[0])*ux+(height/2-a[1])*uy;
        ctx.moveTo(a[0]+(along-reach)*ux,a[1]+(along-reach)*uy);
        ctx.lineTo(a[0]+(along+reach)*ux,a[1]+(along+reach)*uy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function stroke(points,color,weight){
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();
    points.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...project(p)));ctx.stroke();
  }
  function dot(p,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(...project(p),r,0,Math.PI*2);ctx.fill();}
  function render(){
    projectUnit=spatialProjector(view,inverseDistance);
    ctx.clearRect(0,0,width,height);ctx.lineCap='round';ctx.lineJoin='round';
    if(el('grid').getAttribute('aria-pressed')==='true'){
      for(let i=-4;i<=4;i++){
        const n=i*.42;stroke([[n,-.94,-1.68],[n,-.94,1.68]],'#cbd4c4',1);
        stroke([[-1.68,-.94,n],[1.68,-.94,n]],'#cbd4c4',1);
      }
    }
    if(lesson===box && el('convergence').getAttribute('aria-pressed')==='true')drawConvergence();
    const marks=[];
    const camera={...view,lens:el('perspective').value};
    function addMark(points,active,tip=false){
      const hidden=solidLines.segments(lesson.id,points,camera);
      let start=0;
      for(let i=1;i<=hidden.length;i++){
        if(i<hidden.length && hidden[i]===hidden[start])continue;
        marks.push({pts:points.slice(start,i+1),hidden:hidden[start],active,tip:tip && i===hidden.length,first:start===0});
        start=i;
      }
    }
    for(const s of lesson.stages.slice(0,step))for(const p of s.paths)addMark(p,false);
    let left=total*fraction;
    for(const path of segments){
      const pts=[path[0].p];
      for(const {p,d} of path.slice(1)){
        const q=pts.at(-1);
        if(left<d){pts.push(q.map((v,k)=>v+(p[k]-v)*left/d));left=0;break;}
        pts.push(p);left-=d;
      }
      addMark(pts,true,left<=0||path===segments.at(-1));
      if(left<=0)break;
    }
    const style=el('edgeStyle').value;
    // Paint obscured edges first so front strokes take precedence at crossings.
    for(const mark of marks.sort((a,b)=>Number(b.hidden)-Number(a.hidden))){
      const subdued=mark.hidden && style!=='solid';
      if(subdued && style==='omit')continue;
      ctx.setLineDash(subdued && style==='dash'?[5,5]:[]);
      stroke(mark.pts,subdued?'#829889':mark.active?'#17684f':'#56756a',subdued?1.35:mark.active?3.4:2.4);
      if(mark.active && !subdued){
        if(mark.first)dot(mark.pts[0],3.5,'#799d6a');if(mark.tip)dot(mark.pts.at(-1),5,'#c66e37');
      }
    }
    ctx.setLineDash([]);
    el('camera').textContent='좌우 '+deg(view.yaw)%360+'° · 상하 '+deg(view.pitch)+'°';
    el('scale').textContent=Math.round(view.zoom*100)+'%';
    el('sceneSeek').value=Math.round(fraction*1000);
    const angle=r=>Math.atan2(Math.sin(r),Math.cos(r)).toFixed(4);
    const params=new URLSearchParams({paper:lesson.id,yaw:angle(view.yaw),pitch:angle(view.pitch),
      roll:angle(view.roll),lens:el('perspective').value,step:String(step)});
    if(drill)params.set('exercise',drill.id);
    el('drawView').setAttribute('href','./?'+params);

  }
  function stop(){playing=false;cancelAnimationFrame(frame);el('scenePlay').textContent='▶ 획 시범';}
  function activate(){
    stop();fraction=1;el('convergence').hidden=lesson!==box;
    const current=lesson.stages[step];
    total=0;segments=current.paths.map(path=>path.map((p,i)=>{
      const d=i?Math.hypot(...p.map((v,k)=>v-path[i-1][k])):0;total+=d;return {p,d};
    }));
    el('sceneTitle').textContent=lesson.title;el('category').textContent=lesson.group;
    el('stageCount').textContent=(step+1)+' / '+lesson.stages.length+' 단계';
    el('stageName').textContent=current.name;el('sceneInstruction').textContent=current.tip;
    el('prev').disabled=step===0;el('next').disabled=step===lesson.stages.length-1;render();
  }
  function tick(now){
    if(!playing)return;
    fraction=Math.min(1,fraction+Math.min(80,now-last)/Math.max(1700,total*850));last=now;render();
    if(fraction>=1)stop();else frame=requestAnimationFrame(tick);
  }
  el('scenePlay').onclick=()=>{if(playing){stop();return;}if(fraction>=1)fraction=0;playing=true;last=performance.now();el('scenePlay').textContent='Ⅱ 일시 정지';frame=requestAnimationFrame(tick);};
  el('sceneSeek').oninput=()=>{stop();fraction=+el('sceneSeek').value/1000;render();};
  el('prev').onclick=()=>{step--;activate();};el('next').onclick=()=>{step++;activate();};
  const zoom=factor=>{view.zoom=clamp(view.zoom*factor,.32,4);};
  el('perspective').onchange=()=>{
    inverseDistance=el('perspective').value==='default'?1/4.8:Number(el('perspective').value);
    render();
  };
  el('edgeStyle').addEventListener('change',render);
  el('minus').onclick=()=>{zoom(1/1.2);render();};el('plus').onclick=()=>{zoom(1.2);render();};
  el('home').onclick=()=>{view={...homeView};render();};
  el('convergence').onclick=()=>{
    const control=el('convergence');
    control.setAttribute('aria-pressed',String(control.getAttribute('aria-pressed')!=='true'));render();
  };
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
  const descriptions={
    ghost:'두 점 사이를 한 획으로 긋기',funnel:'중심축에 맞춰 타원 채우기',twoPoint:'두 소실 방향으로 모서리 맞추기',
    form:'단면을 이어 덩어리 만들기',perspective:'눈높이에 맞춰 깊이 그리기',threePoint:'위아래로 기운 상자 그리기',
    cylinder:'두 타원을 몸통으로 잇기',leaf:'잎맥을 따라 면 접기',beetle:'단면으로 등껍질 감싸기',
    mug:'몸통과 손잡이 사이 그리기',run:'팔다리의 흐름 잡기',lean:'어깨와 골반 각도 비교하기',
    'photo-boxes':'사진에서 흉곽과 골반 찾기',valueBox:'세 면을 다른 명도로 채우기',valueCylinder:'빛을 따라 해칭 간격 바꾸기'
  };
  let filter='all';
  const hasSheet=item=>item.id!=='photo-boxes' && paperReference.subjectFor(item.id)!==item.reference;
  function openCard(item,dimension){
    selectDrill(item);
    const params=dimension==='2D' || item.id==='photo-boxes' ? new URLSearchParams({exercise:item.id}) :
      new URL(el('drawView').href).searchParams;
    library.close();studioRoute.open(params);ink.focus({preventScroll:true});
  }
  function thumbnail(item,type){
    const preview=document.createElement('canvas');preview.width=132;preview.height=90;
    preview.setAttribute('aria-hidden','true');
    const ctx=preview.getContext('2d');
    const subject=spatialLessons.find(s=>s.id===item.reference);
    const camera={yaw:.45,pitch:.32,roll:0,lens:'default'};
    const paths=type==='3D' ? subject.stages.flatMap(s=>s.paths.map(line=>solidLines.project(subject.id,line,camera))) :
      L[item.id].flatMap(s=>s[3]);
    const points=paths.flat();
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
    const scale=Math.min(108/Math.max(.01,w),70/Math.max(.01,h));
    ctx.strokeStyle='#366b59';ctx.lineWidth=1.8;ctx.lineJoin='round';
    for(const line of paths){
      ctx.beginPath();line.forEach(([a,b],i)=>ctx[i?'lineTo':'moveTo'](66+(a-x-w/2)*scale,45+(b-y-h/2)*scale));ctx.stroke();
    }
    return preview;
  }
  function displayCourse(){
    const done=practicedDrills();
    const grid=el('drillList');grid.replaceChildren();
    for(const item of trainingDrills){
      const flat=hasSheet(item);
      if(filter==='2D' && !flat)continue;
      const type=filter==='2D'?'2D':'3D';
      const card=document.createElement('article'),main=document.createElement('button');
      card.className='exerciseCard';card.dataset.exercise=item.id;
      main.className='cardMain';main.type='button';main.dataset.dimension=type;
      const title=document.createElement('strong'),description=document.createElement('span'),tag=document.createElement('small');
      title.textContent=item.title;description.textContent=descriptions[item.id];tag.textContent=type+(type==='3D' && ['beetle','valueBox','valueCylinder','funnel'].includes(item.id)?' 참고 도형':'')+(done.has(item.id)?' · 연습함':'');
      main.append(thumbnail(item,type),tag,title,description);
      main.onclick=()=>openCard(item,type);card.append(main);
      if(flat && filter==='all'){
        const sheet=document.createElement('button');sheet.className='cardSheet';sheet.textContent='2D 과제지';
        sheet.setAttribute('aria-label',item.title+' 2D 과제지');sheet.dataset.dimension='2D';
        sheet.onclick=()=>openCard(item,'2D');card.append(sheet);
      }
      grid.append(card);
    }
  }
  for(const button of el('typeFilter').children)button.onclick=()=>{
    filter=button.dataset.type;
    for(const option of el('typeFilter').children)option.setAttribute('aria-pressed',String(option===button));
    displayCourse();
  };
  function selectDrill(item){
    drill=item;
    lesson=spatialLessons.find(s=>s.id===item.reference);step=item.stage??0;
    homeView={...defaults};
    if(item.id==='twoPoint'){homeView.pitch=0;homeView.yaw=.65;}
    const key=paperReference.subjectFor(item.id)===item.reference ? item.id : 'drill3d_'+item.id;
    const saved=paperReference.remembered(key);
    view={...homeView,...saved};el('perspective').value=saved?.lens || 'default';
    inverseDistance=el('perspective').value==='default' ? 1/4.8 : Number(el('perspective').value);
    el('convergence').setAttribute('aria-pressed',String(el('perspectiveGuides').checked));
    displayCourse();activate();
  }
  for(const group of new Set(spatialLessons.map(x=>x.group))){
    const h=document.createElement('h3');h.textContent=group;el('catalog').append(h);
    for(const item of spatialLessons.filter(x=>x.group===group)){
      const b=document.createElement('button');b.textContent=item.title;b.onclick=()=>{
        drill=null;lesson=item;step=0;homeView={...defaults};view={...homeView};
        el('convergence').setAttribute('aria-pressed','false');
        displayCourse();activate();el('sceneCatalog').open=false;
      };el('catalog').append(b);
    }
  }
  const library=el('courseLibrary');
  el('drawView').onclick=event=>{
    if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0)return;
    event.preventDefault();
    library.close();
    const params=new URL(el('drawView').href).searchParams;
    studioRoute.open(params);
    ink.focus({preventScroll:true});
  };
  function openLibrary(event) {
    event?.preventDefault();
    if(pid!==null)return;
    if(el('savedLibrary').open)refreshLibrary();
    displayCourse();
    if(!library.open)library.showModal();
  }
  el('savedLibrary').addEventListener('toggle',()=>{if(el('savedLibrary').open)refreshLibrary();});
  el('courseMap').onclick=el('courseHome').onclick=openLibrary;
  el('closeLibrary').onclick=()=>library.close();
  el('poseLab').addEventListener('click',()=>{if(library.open)library.close();},true);
  library.addEventListener('close',stop);
  el('lesson').addEventListener('change',()=>{
    if(library.open){library.close();studioRoute.rememberLesson();}
  });
  el('sceneStudy').open=false;
  new ResizeObserver(()=>{const r=canvas.getBoundingClientRect();width=r.width;height=r.height;ratio=Math.min(3,devicePixelRatio||1);canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);render();}).observe(canvas);
  selectDrill(requestedDrill()||trainingDrills[0]);
  if(['#courseTitle','#libraryTitle'].includes(location.hash))openLibrary();
  window.addEventListener('pageshow',displayCourse);
})();
