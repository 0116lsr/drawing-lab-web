// Placed references use the paper coordinate system. The ink canvas is independent.
const paperScene = (() => {
  const ring = fn=>Array.from({length:65},(_,i)=>fn(i*Math.PI/32));
  const sphere=[];
  for(const y of [-.45,0,.45]){
    const r=Math.sqrt(.72**2-y*y);
    sphere.push(ring(t=>[r*Math.cos(t),y,r*Math.sin(t)]));
  }
  for(const a of [0,Math.PI/3,2*Math.PI/3]){
    sphere.push(ring(t=>[.72*Math.cos(t)*Math.cos(a),.72*Math.sin(t),.72*Math.cos(t)*Math.sin(a)]));
  }
  const shapes=new Map(spatialLessons.filter(s=>['box','cylinder'].includes(s.id))
    .map(s=>[s.id,s.stages.flatMap(t=>t.paths)]));
  shapes.set('sphere',sphere);
  const names={box:'상자',cylinder:'원기둥',sphere:'구'};
  let objects=[],selected='main',placing=null,beforeTurn=null;
  const storage=()=>'drawinglab-objects-v1-'+lesson;
  const snapshot=()=>({objects:objects.map(o=>({...o,camera:{...o.camera}})),selected,camera:paperReference.camera()});
  function persist(){
    try{localStorage.setItem(storage(),JSON.stringify({objects,selected}));}catch{$('saveState').textContent='도형 저장 공간을 확인하세요';}
    paperReference.save();
  }
  function load(){
    objects=[];selected=paperReference.available()?'main':null;placing=null;beforeTurn=null;
    try{
      const saved=JSON.parse(localStorage.getItem(storage()));
      objects=(saved?.objects||[]).filter(o=>o && shapes.has(o.kind) && typeof o.id==='string' &&
        [o.x,o.y,o.camera?.yaw,o.camera?.pitch].every(Number.isFinite));
      if(saved && (saved.selected===null || objects.some(o=>o.id===saved.selected)))selected=saved.selected;
    }catch{}
    sync();renderModel();
  }
  function restore(state){
    objects=state.objects.map(o=>({...o,camera:{...o.camera}}));selected=state.selected;
    if(state.camera)paperReference.select(state.camera);
    persist();sync();renderModel();
  }
  function record(before){
    const after=snapshot();
    if(JSON.stringify(before)===JSON.stringify(after))return;
    recordEdit({before,after,restore});
    persist();sync();
  }
  function paths(o){
    return shapes.get(o.kind).map(line=>solidLines.project(o.kind,line,o.camera,[o.x,o.y],.17));
  }
  function bounds(lines){
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const line of lines)for(const [x,y] of line){
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    return {left,right,top,bottom};
  }
  function contains(b,x,y){
    const margin=10*dpr/basis()[0];
    return x>=b.left-margin && x<=b.right+margin && y>=b.top-margin && y<=b.bottom+margin;
  }
  function pick(event){
    const [x,y]=sample(event);
    for(const obj of [...objects].reverse())if(contains(bounds(paths(obj)),x,y))return obj.id;
    if(paperReference.available() && contains(bounds(data().flatMap(s=>s[3])),x,y))return 'main';
    return null;
  }
  function sync(){
    $('createShape').setAttribute('aria-pressed',String(Boolean(placing)));
    $('createShape').title=placing?'배치 취소':'도형 생성';
    const current=objects.find(o=>o.id===selected);
    $('shapeSelection').textContent=placing ? names[placing]+' 놓을 곳을 누르세요' :
      objects.length && hint ? (selected==='main'?'교재 선택됨':current ? names[current.kind]+' 선택됨':'도형을 탭해 선택') : '';
  }
  function tap(event){
    if(pid!==null)return;
    if(placing){
      const before=snapshot(),[x,y]=sample(event),kind=placing;
      selected=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');objects.push({id:selected,kind,x,y,camera:{yaw:.55,pitch:.32,roll:0,lens:'default'}});
      placing=null;
      record(before);
    }else if(hint){selected=pick(event);persist();}
    sync();renderModel();
  }
  function rotate(dx,dy){
    if(!hint || placing || !selected || pid!==null || (!dx && !dy))return;
    beforeTurn??=snapshot();
    if(selected==='main')paperReference.rotate(dx,dy);
    else{
      const obj=objects.find(o=>o.id===selected);
      if(!obj)return;
      const a=obj.camera.yaw+dx*.012;
      obj.camera.yaw=Math.atan2(Math.sin(a),Math.cos(a));
      obj.camera.pitch=Math.min(Math.PI/2,Math.max(-Math.PI/2,obj.camera.pitch+dy*.012));
      renderModel();
    }
  }
  function finish(){
    if(beforeTurn){const start=beforeTurn;beforeTurn=null;record(start);}
  }
  const baseRender=renderModel;
  renderModel=function(){
    baseRender();sync();
    if(!hint)return;
    for(const o of objects){
      const color=o.id===selected?'#246852':'#64796e';
      const lines=paths(o);
      for(const line of lines)path(line,1,color,2);
      if(o.id===selected && o.kind==='box' && $('perspectiveGuides').checked){
        m.save();m.setLineDash([4*dpr,6*dpr]);
        for(const [a,b] of lines){
          const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
          if(length>.0001)path([[a[0]-dx/length,a[1]-dy/length],[b[0]+dx/length,b[1]+dy/length]],1,'#6c99896b',1);
        }
        m.restore();
      }
    }
  };
  $('createShape').onclick=()=>{
    if(pid!==null)return;
    if(placing){placing=null;sync();return;}
    $('shapeDialog').showModal();
  };
  $('closeShapes').onclick=()=>$('shapeDialog').close();
  for(const button of $('shapeDialog').querySelectorAll('[data-shape]'))button.onclick=()=>{
    placing=button.dataset.shape;$('shapeDialog').close();
    if(!hint)$('practiceMode').click();
    sync();ink.focus({preventScroll:true});
  };
  $('lesson').addEventListener('change',load);
  load();
  return {tap,rotate,finish, pick,selected:()=>selected, enabled:()=>Boolean(placing || objects.length || paperReference.available()),
    placing:()=>Boolean(placing)};
})();
