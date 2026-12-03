(() => {
  const dialog = $('poseDialog'), canvas = $('poseCanvas'), ctx = canvas.getContext('2d');
  const names = [[0,'코'],[11,'왼쪽 어깨'],[12,'오른쪽 어깨'],[23,'왼쪽 골반'],[24,'오른쪽 골반'],[13,'왼쪽 팔꿈치'],[15,'왼쪽 손목'],[14,'오른쪽 팔꿈치'],[16,'오른쪽 손목'],[25,'왼쪽 무릎'],[27,'왼쪽 발목'],[26,'오른쪽 무릎'],[28,'오른쪽 발목']];
  const limbs = [[11,13,15],[12,14,16],[23,25,27],[24,26,28]];
  const key = 'drawinglab-image-poses-v1';
  const runtime = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304';
  const modelURL = type => 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_'+type+'/float16/1/pose_landmarker_'+type+'.task';
  let calibratedDepth = false;
  let img, points = {}, depths = {}, generation = 0, analysis = 0, detector, busy = false;
  let activeEdit=null, placeFromList=false;
  const isObservation=()=>$('formSubject').checked;
  const forms=createObservationEditor(canvas,()=>img,draw,show);
  const selectedMode = () => $('poseBoxes').checked ? 'boxes' : 'gesture';
  for (const [id,label] of names) $('joint').add(new Option(label,id));
  function ready() { return [11,12,23,24].every(i=>points[i]); }
  function center(a,b) { return a.map((v,i)=>(v+b[i])/2); }
  // Smooth a rhythm stroke through its observed joints, keeping the ends fixed.
  function rhythm(line) {
    if (line.length < 3) return line;
    const result = [line[0]];
    for (let i=0;i<line.length-1;i++) {
      const a=line[Math.max(0,i-1)], b=line[i], c=line[i+1], d=line[Math.min(line.length-1,i+2)];
      for (let j=1;j<=10;j++) {
        const t=j/10, s=1-t;
        result.push(b.map((v,k)=>s*s*(1+2*t)*v + t*t*(3-2*t)*c[k]
          + .4*t*s*s*(c[k]-a[k]) - .4*t*t*s*(d[k]-v)));
      }
    }
    return result;
  }
  function paths(p,smooth) {
    const neck = center(p[11],p[12]), hips = center(p[23],p[24]);
    const body = [['몸의 흐름','어깨 사이에서 골반 사이까지 연결하세요.','두 중심의 위치로 몸통이 기운 방향을 읽어요.',[[p[0],neck,hips].filter(Boolean)]],
      ['어깨와 골반','양 어깨와 양 골반을 각각 연결하세요.','두 축의 기울기를 비교하면 몸통의 방향을 읽기 쉬워요.',[[p[11],p[12]],[p[23],p[24]]]]];
    const segments = limbs.flatMap(ids => {
      const [a,b,c] = ids.map(i=>p[i]);
      if (!b) return [];
      const path = [a,b,c].filter(Boolean);
      return path.length >= 2 ? [path] : [];
    });
    if (segments.length) body.push(['팔다리 흐름','관절을 거쳐 손목이나 발목으로 이어 보세요.','구부러지는 방향을 먼저 비교하세요.',segments]);
    if (smooth) for (const stage of body) stage[3]=stage[3].map(rhythm);
    return body;
  }
  function stagesFor(record, spatial=false) {
    if(record.mode==='forms')return observationStages(record.forms,spatial);
    const p = record.points;
    const hasDepth = [11,12,23,24].every(i=>Number.isFinite(record.depths?.[i]));
    const fitted=poseDepth.fit(p,record.depths,record.depthSpace==='body-v1',record.depthEdit);
    const joints=Object.fromEntries(Object.entries(p).map(([i,[x,y]])=>[i,[x,y,fitted[i] ?? 0]]));
    if (record.mode === 'boxes') {
      // A manual 2D pose has no depth estimate. Oblique projection exposes the side planes.
      const project = ([x,y,z]) => {
        const front=hasDepth?[x,y]:[x+.48*z,y-.32*z];
        return spatial?[...front,z]:front;
      };
      return figureFormStages(joints).map(([name,tip,why,lines])=>
        [name,tip,why,lines.map(line=>line.map(project))]);
    }
    const coords=spatial?joints:p;
    const stages = paths(coords,record.mode==='gesture');
    stages.splice(2,0,torsoSurface([coords[11],coords[12]],[coords[23],coords[24]]));
    return stages;
  }
  function register(record) {
    L[record.id] = stagesFor(record);
    $('lesson').add(new Option(record.name,record.id));
    photoOrbit.register(record,spatial=>stagesFor(record,spatial));
  }
  function readSaved() { return JSON.parse(localStorage.getItem(key)||'[]'); }
  try {
    const saved=readSaved();
    saved.filter(r=>r && !r.sourceId).forEach(register);
    saved.filter(r=>r?.sourceId).forEach(photoOrbit.restore);
  } catch {}
  function show(message) { $('poseMessage').textContent = message; }
  function paperPose(w,h,frame={x:0,y:0,w,h}) {
    const side=Math.max(frame.w,frame.h),cx=frame.x+frame.w/2,cy=frame.y+frame.h/2;
    return {
      points:Object.fromEntries(Object.entries(points).map(([i,[x,y]])=>[i,[.5+(x*w-cx)/side,.5+(y*h-cy)/side]])),
      depths:Object.fromEntries(Object.entries(depths).map(([i,z])=>[i,z*w/side])),
      depthSpace:calibratedDepth?'body-v1':'image',mode:selectedMode()
    };
  }
  function draw() {
    const observation=isObservation();
    dialog.classList.toggle('hasPhoto',Boolean(img));
    forms.controls();
    if(busy)for(const id of ['selectArea','zoomArea','fullArea'])$(id).disabled=true;
    $('extractPose').hidden=observation;
    $('proposeForms').hidden=!observation;
    $('sampleMarks').disabled = busy;
    $('usePose').disabled = !img || busy || forms.isPicking() || (observation?!forms.hasForms():!ready());
    $('extractPose').disabled = busy || !img || observation || forms.isPicking();
    $('proposeForms').disabled = !img || !observation || forms.isPicking();
    $('usePose').textContent=observation?'도형화 교재로 저장하고 연습':
      selectedMode()==='boxes'?'피규어 박스 교재로 저장하고 연습':'내 동세 교재로 저장하고 연습';
    if (!img) return;
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle='#faf7ee';ctx.fillRect(0,0,w,h);
    ctx.save();
    const camera=forms.view(),a=camera.area;
    ctx.translate(camera.x,camera.y);ctx.scale(camera.scale,camera.scale);
    ctx.beginPath();ctx.rect(a.x,a.y,a.w,a.h);ctx.clip();
    ctx.globalAlpha=Number($('poseOpacity').value)/100;
    ctx.drawImage(img,0,0,w,h);ctx.globalAlpha=1;
    const cssScale=w/(canvas.getBoundingClientRect().width||w)/camera.scale;
    if(observation)forms.paint(ctx,cssScale);
    else drawHuman(w,h,camera.scale);
    forms.paintRegion(ctx,cssScale);
    ctx.restore();
  }
  function drawHuman(w,h,zoom) {
    const side=Math.max(w,h);
    if (ready()) {
      const record=paperPose(w,h);
      const boxes=record.mode==='boxes';
      const stages=boxes?stagesFor(record):paths(record.points,true);
      const colors=['#ffba50','#59ded4','#ffdc8c','#a1e2d9'];
      ctx.lineCap='round';ctx.lineJoin='round';
      for (const [i,stage] of stages.entries()) {
        ctx.beginPath();
        for (const line of stage[3]) line.forEach(([x,y],j)=>
          ctx[j?'lineTo':'moveTo']((x-.5)*side+w/2,(y-.5)*side+h/2));
        const weight=Math.max(1.5,side/(boxes?320:165))/zoom;
        ctx.strokeStyle='#233431';ctx.lineWidth=weight*1.85;ctx.stroke();
        ctx.strokeStyle=boxes?colors[i]:'#ffba50';ctx.lineWidth=weight;ctx.stroke();
      }
    }
    for (const [id,[x,y]] of Object.entries(points)) {
      ctx.beginPath(); ctx.arc(x*w,y*h,side/(105*zoom),0,Math.PI*2);
      ctx.fillStyle = $('joint').value===id?'#ffb233':'#26b4a4'; ctx.fill();
      ctx.lineWidth=1.5/zoom;ctx.strokeStyle='#172331';ctx.stroke();
    }
  }
  $('poseLab').onclick = () => dialog.showModal();
  $('poseClose').onclick = () => dialog.close();
  async function openImage(file, example=false) {
    const ticket=++generation;
    cancelEdit();analysis++;placeFromList=false;
    img=null;points={};depths={};calibratedDepth=false;busy=false;canvas.hidden=true;$('sampleMarks').hidden=true;forms.reset();
    if (!file && !example) {show('이미지를 선택하세요.');return;}
    const url=example?'examples/apollo.jpg':URL.createObjectURL(file), next=new Image();next.src=url;
    try {
      await next.decode(); if(ticket!==generation)return;
      img=next;const scale=Math.min(1,960/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.hidden=false;$('sampleMarks').hidden=!example;
      canvas.style.setProperty('--photo-ratio',canvas.width/canvas.height);
      show(isObservation()?'대상이 여럿이면 범위를 지정한 뒤 도형 초안을 만드세요.':'인물이 여럿이면 범위를 지정하세요. AI로 자세를 찾거나 점을 직접 찍을 수 있어요.');draw();
    } catch { if(ticket===generation)show('이미지를 열 수 없어요. 다른 파일을 선택하세요.'); }
    finally {if(!example)URL.revokeObjectURL(url);}
  };
  $('poseFile').onchange=()=>openImage($('poseFile').files[0]);
  $('poseExample').onclick=()=>{ $('poseFile').value='';openImage(null,true); };
  $('sampleMarks').onclick=()=>{
    cancelEdit();placeFromList=false;
    depths={};calibratedDepth=false;
    points={0:[.184,.139],11:[.363,.179],12:[.159,.254],23:[.518,.386],24:[.389,.424],
      13:[.627,.161],15:[.887,.132],14:[.252,.368],16:[.283,.45],
      25:[.667,.564],27:[.858,.747],26:[.502,.601],28:[.57,.794]};
    show('해설자가 짚은 예시예요. 위치를 누르면 자신의 해석으로 바꿀 수 있어요.');draw();
  };
  function detectLandmarks(instance,image) {
    const direct=instance.detect(image);
    if(direct.landmarks[0])return {landmarks:direct.landmarks[0],world:direct.worldLandmarks?.[0]};
    // A tight crop may leave too little background for the person detector.
    const side=640, frame=document.createElement('canvas');
    frame.width=frame.height=side;
    const ctx=frame.getContext('2d');
    const scale=side*.78/Math.max(image.width,image.height);
    const w=image.width*scale,h=image.height*scale;
    const left=(side-w)/2,top=(side-h)/2;
    ctx.fillStyle='#ededed';ctx.fillRect(0,0,side,side);
    ctx.drawImage(image,left,top,w,h);
    const result=instance.detect(frame);
    if(!result.landmarks[0])return null;
    return {world:result.worldLandmarks?.[0], landmarks:result.landmarks[0].map(p=>({
      ...p,x:(p.x*side-left)/w,y:(p.y*side-top)/h,z:p.z*side/w}))};
  }
  async function loadModel() {
    const {FilesetResolver,PoseLandmarker}=await import(runtime+'/vision_bundle.mjs');
    const files=await FilesetResolver.forVisionTasks(runtime+'/wasm');
    const create=type=>PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:modelURL(type)},
      runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.35});
    try {return await create('full');} catch {return create('lite');}
  }
  $('extractPose').onclick = async () => {
    if(isObservation() || !img || busy)return;
    cancelEdit();placeFromList=false;
    const ticket=++analysis;busy=true;draw();show('모델을 준비하고 인물을 찾는 중이에요.');
    try {
      detector ??= loadModel().catch(error=>{detector=null;throw error;});
      const instance=await detector; if(ticket!==analysis)return;
      const input=document.createElement('canvas');
      const w=canvas.width,h=canvas.height,area=forms.region()??{x:0,y:0,w,h};
      const sx=img.width/w,sy=img.height/h,scale=Math.min(1,960/Math.max(area.w*sx,area.h*sy));
      input.width=Math.max(1,Math.round(area.w*sx*scale));
      input.height=Math.max(1,Math.round(area.h*sy*scale));
      input.getContext('2d').drawImage(img,area.x*sx,area.y*sy,area.w*sx,area.h*sy,0,0,input.width,input.height);
      const result=detectLandmarks(instance,input);
      if (!result) {show('인물을 찾지 못했어요. 어깨와 골반을 직접 짚어 보세요.');return;}
      points={};depths={};
      const measured=poseDepth.fromWorld(result.landmarks,result.world,input.width,input.height);
      calibratedDepth=Boolean(measured);
      for (const [id] of names) {
        const {x,y,visibility}=result.landmarks[id];
        const z=measured?.[id] ?? result.landmarks[id].z;
        if (visibility>=.45 && x>=0 && y>=0 && x<=1 && y<=1){
          points[id]=[(area.x+x*area.w)/w,(area.y+y*area.h)/h];
          if(Number.isFinite(z))depths[id]=z*area.w/w;
        }
      }
      const missing=names.filter(([id])=>!points[id]).map(([,name])=>name);
      const count='기준점 '+Object.keys(points).length+' / '+names.length+'개.';
      const correction=missing.length?'직접 짚을 수 있는 곳 · '+missing.join(', '):'원본과 비교하고 어긋난 점을 고치세요.';
      show((ready()?'자세 후보를 찾았어요. ':'일부만 찾았어요. ')+count+' '+correction);
    } catch {if(ticket===analysis)show('AI를 실행하지 못했어요. 연결을 확인하거나 기준점을 직접 찍어 주세요.');}
    finally {if(ticket===analysis){busy=false;draw();}}
  };
  $('joint').onchange=()=>{placeFromList=true;draw();};
  $('poseGesture').onchange=$('poseBoxes').onchange=$('poseOpacity').oninput=draw;
  $('formSubject').onchange=$('humanSubject').onchange=()=>{
    cancelEdit();analysis++;busy=false;placeFromList=false;
    $('humanSettings').hidden=$('jointTools').hidden=isObservation();
    $('formSettings').hidden=$('formEditTools').hidden=!isObservation();
    show(!img?'연습할 사진이나 그림을 선택하세요.':isObservation()?'대상 유형을 고르고 도형을 배치하세요.':'사진의 기준점을 눌러 위치를 고칠 수 있어요.');
    draw();
  };
  function hitJoint([px,py],radius){
    let nearest=null,best=radius;
    for(const [id,[x,y]] of Object.entries(points)){
      const d=Math.hypot(x*canvas.width-px,y*canvas.height-py);
      if(d<best || (d===best && id===$('joint').value)){nearest=id;best=d;}
    }
    return nearest;
  }
  function beginJoint(point,radius){
    const hit=placeFromList?null:hitJoint(point,radius), id=hit??$('joint').value;
    const original=points[id];
    const delta=hit?[original[0]*canvas.width-point[0],original[1]*canvas.height-point[1]]:[0,0];
    $('joint').value=id;placeFromList=false;
    const label=$('joint').selectedOptions[0].textContent;
    function update([x,y]){
      points[id]=[Math.max(0,Math.min(1,(x+delta[0])/canvas.width)),Math.max(0,Math.min(1,(y+delta[1])/canvas.height))];
      draw();
    }
    draw();
    return {move:update,finish(p,dragged){
      if(dragged || !hit){update(p);show(label+' 위치를 반영했어요.');}
      else show(label+' 선택 · 끌거나 옮길 자리를 클릭하세요.');
    },cancel(){if(original)points[id]=original;else delete points[id];draw();}};
  }
  function pointer(event){
    const r=canvas.getBoundingClientRect(), scale=canvas.width/r.width;
    const camera=forms.view();
    const x=((event.clientX-r.left)*scale-camera.x)/camera.scale;
    const y=((event.clientY-r.top)*canvas.height/r.height-camera.y)/camera.scale;
    return {point:[Math.max(0,Math.min(canvas.width,x)),Math.max(0,Math.min(canvas.height,y))],
      scale:scale/camera.scale,tolerance:(event.pointerType==='touch'?17:11)*scale/camera.scale};
  }
  function cancelEdit(){
    if(!activeEdit)return;
    const edit=activeEdit;activeEdit=null;edit.action.cancel();
    if(canvas.hasPointerCapture(edit.id))canvas.releasePointerCapture(edit.id);
    canvas.style.cursor='crosshair';
  }
  canvas.onpointerdown=e=>{
    if(!img || busy || activeEdit || e.button!==0 || !e.isPrimary)return;
    e.preventDefault();canvas.focus({preventScroll:true});
    const {point,tolerance,scale}=pointer(e);
    const action=isObservation() || forms.isPicking()?forms.begin(point,tolerance,scale):beginJoint(point,tolerance);
    if(!action)return;
    activeEdit={action,id:e.pointerId,start:point,dragged:false,threshold:2*scale};
    canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
  };
  canvas.onpointermove=e=>{
    if(!img || busy)return;
    const {point,tolerance,scale}=pointer(e),edit=activeEdit;
    if(!edit){
      canvas.style.cursor=isObservation() || forms.isPicking()?forms.cursor(point,tolerance,scale):
        !placeFromList && hitJoint(point,tolerance)!==null?'grab':'crosshair';
      return;
    }
    if(edit.id!==e.pointerId)return;
    if(Math.hypot(point[0]-edit.start[0],point[1]-edit.start[1])>=edit.threshold)edit.dragged=true;
    if(edit.dragged)edit.action.move(point);
  };
  canvas.onpointerup=e=>{
    const edit=activeEdit;if(!edit || edit.id!==e.pointerId)return;
    const {point}=pointer(e);activeEdit=null;
    edit.action.finish(point,edit.dragged||Math.hypot(point[0]-edit.start[0],point[1]-edit.start[1])>=edit.threshold);
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    canvas.style.cursor='crosshair';
  };
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(activeEdit?.id===e.pointerId)cancelEdit();});
  dialog.addEventListener('close',cancelEdit);
  window.addEventListener('blur',cancelEdit);
  canvas.onkeydown=e=>{
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const dir=directions[e.key],id=$('joint').value;
    if(!dir || !img || busy || isObservation() || activeEdit || !points[id])return;
    e.preventDefault();const n=e.shiftKey?10:1;
    points[id]=points[id].map((v,i)=>Math.max(0,Math.min(1,v+dir[i]*n/(i?canvas.height:canvas.width))));
    draw();
  };
  $('usePose').onclick = () => {
    const observation=isObservation();
    if(!img || (observation?!forms.hasForms():!ready()) || busy || activeEdit || pid!==null)return;
    try {
      const saved=readSaved();
      const w=canvas.width,h=canvas.height,area=forms.region();
      // Use the crop for a whole figure. A close-up used only for editing a joint keeps the full pose.
      const contained=area && Object.values(points).every(([x,y])=>
        x*w>=area.x && x*w<=area.x+area.w && y*h>=area.y && y*h<=area.y+area.h);
      const pose=observation?{mode:'forms',forms:forms.projectToPaper()}:paperPose(w,h,contained?area:undefined);
      const prefix=observation?'관찰 도형 ':pose.mode==='boxes'?'피규어 박스 ':'내 동세 ';
      const number=saved.filter(p=>!p.sourceId && (p.mode||'gesture')===pose.mode).length+1;
      const record={id:(observation?'imageForm_':'imagePose_')+crypto.randomUUID(),name:prefix+number,...pose};
      localStorage.setItem(key,JSON.stringify([...saved,record]));register(record);
      $('lesson').value=record.id;$('lesson').dispatchEvent(new Event('change'));
      const address=new URL(location.href);
      if(observation || address.searchParams.has('tool') || address.searchParams.get('exercise')==='photo-boxes' || address.searchParams.has('study')){
        const fromCourse=!observation && address.searchParams.get('exercise')==='photo-boxes';
        address.search='';address.searchParams.set('study',record.id);
        if(fromCourse)address.searchParams.set('exercise','photo-boxes');
        history.replaceState(null,'',address);
      }
      dialog.close();
    } catch {show('교재를 저장할 수 없어요. 브라우저 저장 공간을 확인하세요.');}
  };
})();
