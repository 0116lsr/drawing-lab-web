(() => {
  const canvas=$('boxPreview'),ctx=canvas.getContext('2d'),yaw=$('boxYaw'),pitch=$('boxPitch');
  const boxStorage='drawinglab-custom-boxes',colors=['#99603e','#327363','#496e88','#774e63'];
  let boxes=[],activeSource=null,boxAngles=[35,20],drag=null;
  try {
    const stored=JSON.parse(localStorage.getItem(boxStorage)||'[]');
    if(Array.isArray(stored))boxes=stored.filter(a=>Array.isArray(a) && a.length===2 &&
      a.every(Number.isInteger) && Math.abs(a[0])<=180 && Math.abs(a[1])<=75);
  } catch {}
  function addBox(a,b){
    const key='customBox_'+a+'_'+b;
    if(!Object.hasOwn(L,key)){
      L[key]=addProjectedSection(projectedBox(a*Math.PI/180,b*Math.PI/180));
      $('lesson').add(new Option('맞춤 상자 '+a+'° / '+b+'°',key));
    }
    return key;
  }
  for(const [a,b] of boxes)addBox(a,b);

  function paint(){
    const view=photoOrbit.get(lesson);
    const stages=view?data():projectedBox(+yaw.value*Math.PI/180,+pitch.value*Math.PI/180);
    ctx.fillStyle='#edf1e7';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
    stages.forEach((stage,i)=>{
      ctx.strokeStyle=colors[i%colors.length];ctx.beginPath();
      for(const line of stage[3])line.forEach(([x,y],j)=>ctx[j?'lineTo':'moveTo'](x*canvas.width,y*canvas.height));
      ctx.stroke();
    });
    $('boxAngles').textContent='좌우 '+yaw.value+'° · 상하 '+pitch.value+'°';
  }
  function depthControls(source) {
    const show=source && source.mode!=='forms';
    $('depthTools').hidden=!show;
    if (!show) return;
    if (source.id!==activeSource) {
      $('depthJoint').replaceChildren(...[...$('joint').options].filter(opt=>source.record.points[opt.value])
        .map(opt=>new Option(opt.textContent,opt.value)));
      $('depthNotice').textContent='';
    }
    const edit=source.record.depthEdit;
    $('depthStrength').value=edit?.strength ?? 100;
    $('jointDepth').value=edit?.offsets?.[$('depthJoint').value] ?? 0;
    $('depthAmount').value=$('depthStrength').value+'%';
    $('jointAmount').value=$('jointDepth').value;
  }
  function editDepth(save,reset=false) {
    const source=photoOrbit.get(lesson)?.source;
    if (!source || source.mode==='forms' || pid!==null) return;
    const offsets={...source.record.depthEdit?.offsets};
    offsets[$('depthJoint').value]=+$('jointDepth').value;
    const edit=reset?{strength:100,offsets:{}}:{strength:+$('depthStrength').value,offsets};
    try {
      photoOrbit.adjustDepth(source,edit,save);
      depthControls(source);
      panel();redraw();paint();
      $('depthNotice').textContent=save?'이 교재의 모든 시점에 저장했어요.':'';
    } catch { $('depthNotice').textContent='깊이를 저장할 공간을 확인하세요.'; }
  }
  $('depthJoint').onchange=()=>depthControls(photoOrbit.get(lesson)?.source);
  for(const id of ['depthStrength','jointDepth']){
    $(id).oninput=()=>editDepth(false);
    $(id).onchange=()=>editDepth(true);
  }
  $('depthReset').onclick=()=>editDepth(true,true);
  function sync(){
    photoOrbit.discardPreviewsExcept(lesson);
    const view=photoOrbit.get(lesson);
    if(activeSource && !view){
      const url=new URL(location.href);
      url.searchParams.delete('study');
      if(url.searchParams.get('exercise')==='photo-boxes')url.searchParams.delete('exercise');
      history.replaceState(null,'',url);
    }
    if(view && activeSource!==view.source.id)$('boxObserver').open=true;
    depthControls(view?.source);
    activeSource=view?.source.id;
    $('observerTitle').textContent=view?'사진 교재 3D 관찰실':'3D 상자 관찰실';
    $('photoOrbitNote').hidden=!view;
    $('boxDefault').textContent=view?'사진 정면 복원':'기본 각도 복원';
    [yaw.value,pitch.value]=view?[view.yaw,view.pitch]:boxAngles;
    if(view && pid===null){
      mode='compare';hint=true;$('hint').classList.add('on');renderModel();
      if(view.saved)photoOrbit.link(lesson);
    }
    paint();
  }
  function turn(a,b){
    if(pid!==null){sync();return;}
    yaw.value=a;pitch.value=b;
    const view=photoOrbit.get(lesson);
    if(!view){boxAngles=[+yaw.value,+pitch.value];paint();return;}
    const key=photoOrbit.at(view.source,+yaw.value,+pitch.value);
    const currentStep=step;
    if(key!==lesson){
      $('lesson').value=key;$('lesson').dispatchEvent(new Event('change'));
    }
    stop();step=currentStep;mode='compare';hint=true;$('hint').classList.add('on');
    panel();renderModel();paint();
  }
  yaw.oninput=pitch.oninput=()=>turn(+yaw.value,+pitch.value);
  $('boxDefault').onclick=()=>photoOrbit.get(lesson)?turn(0,0):turn(35,20);
  $('boxRandom').onclick=()=>{
    const photo=photoOrbit.get(lesson);
    let a=photo?Math.floor(Math.random()*301)-150:15+Math.floor(Math.random()*61);
    const b=photo?Math.floor(Math.random()*111)-55:Math.floor(Math.random()*71)-35;
    if(a===+yaw.value && b===+pitch.value)a=a>=180?a-1:a+1;
    turn(a,b);
  };
  $('boxPractice').onclick=()=>{
    if(pid!==null)return;
    if(photoOrbit.get(lesson)){
      try{photoOrbit.save(lesson);photoOrbit.link(lesson);}
      catch{$('status').textContent='이 시점을 저장할 공간이 부족해요.';return;}
      $('status').textContent='사진 교재에 이 시점을 저장했어요.';
      return;
    }
    const [a,b]=boxAngles,key=addBox(a,b);
    if(!boxes.some(v=>v[0]===a && v[1]===b)){
      boxes.push([a,b]);
      try{localStorage.setItem(boxStorage,JSON.stringify(boxes));}catch{$('status').textContent='맞춤 교재 저장 실패';}
    }
    $('lesson').value=key;$('lesson').dispatchEvent(new Event('change'));
  };
  canvas.onpointerdown=e=>{
    if(e.button!==0 || !e.isPrimary || pid!==null)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:+yaw.value,pitch:+pitch.value};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const scale=180/(canvas.clientWidth||240);
    turn(Math.round(drag.yaw+(e.clientX-drag.x)*scale),Math.round(drag.pitch+(e.clientY-drag.y)*scale));
  };
  canvas.onpointerup=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  canvas.onpointercancel=e=>{
    if(drag?.id!==e.pointerId)return;
    const start=drag;drag=null;turn(start.yaw,start.pitch);
  };
  $('lesson').addEventListener('change',sync);
  sync();
})();
