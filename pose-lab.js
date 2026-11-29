(() => {
  const dialog = $('poseDialog'), canvas = $('poseCanvas'), ctx = canvas.getContext('2d');
  const names = [[0,'코'],[11,'왼쪽 어깨'],[12,'오른쪽 어깨'],[23,'왼쪽 골반'],[24,'오른쪽 골반'],[13,'왼쪽 팔꿈치'],[15,'왼쪽 손목'],[14,'오른쪽 팔꿈치'],[16,'오른쪽 손목'],[25,'왼쪽 무릎'],[27,'왼쪽 발목'],[26,'오른쪽 무릎'],[28,'오른쪽 발목']];
  const limbs = [[11,13,15],[12,14,16],[23,25,27],[24,26,28]];
  const key = 'drawinglab-image-poses-v1';
  const runtime = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304';
  const model = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  let img, points = {}, depths = {}, generation = 0, detector, busy = false;
  const selectedMode = () => $('poseBoxes').checked ? 'boxes' : 'gesture';
  for (const [id,label] of names) $('joint').add(new Option(label,id));
  function ready() { return [11,12,23,24].every(i=>points[i]); }
  function center(a,b) { return [(a[0]+b[0])/2,(a[1]+b[1])/2]; }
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
  function stagesFor(record) {
    const p = record.points;
    if (record.mode === 'boxes') {
      const hasDepth = [11,12,23,24].every(i=>Number.isFinite(record.depths?.[i]));
      const joints = Object.fromEntries(Object.entries(p).map(([i,[x,y]])=>
        [i,[x,y,hasDepth ? record.depths[i] ?? 0 : 0]]));
      // A manual 2D pose has no depth estimate. Oblique projection exposes the side planes.
      const project = ([x,y,z]) => hasDepth ? [x,y] : [x+.48*z,y-.32*z];
      return figureFormStages(joints).map(([name,tip,why,lines])=>
        [name,tip,why,lines.map(line=>line.map(project))]);
    }
    const stages = paths(p,record.mode==='gesture');
    stages.splice(2,0,torsoSurface([p[11],p[12]],[p[23],p[24]]));
    return stages;
  }
  function register(record) {
    L[record.id] = stagesFor(record);
    $('lesson').add(new Option(record.name,record.id));
  }
  function readSaved() { return JSON.parse(localStorage.getItem(key)||'[]'); }
  try { readSaved().forEach(register); } catch {}
  function show(message) { $('poseMessage').textContent = message; }
  function paperPose(w,h) {
    const side=Math.max(w,h), sx=w/side, sy=h/side;
    return {
      points:Object.fromEntries(Object.entries(points).map(([i,[x,y]])=>[i,[.5+(x-.5)*sx,.5+(y-.5)*sy]])),
      depths:Object.fromEntries(Object.entries(depths).map(([i,z])=>[i,z*sx])),
      mode:selectedMode()
    };
  }
  function draw() {
    $('sampleMarks').disabled = busy;
    $('usePose').disabled = busy || !ready(); $('extractPose').disabled = busy || !img;
    $('usePose').textContent=selectedMode()==='boxes'?'피규어 박스 교재로 저장하고 연습':'내 동세 교재로 저장하고 연습';
    if (!img) return;
    const w=canvas.width,h=canvas.height;
    ctx.fillStyle='#faf7ee';ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=Number($('poseOpacity').value)/100;
    ctx.drawImage(img,0,0,w,h);ctx.globalAlpha=1;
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
        const weight=Math.max(1.5,side/(boxes?320:165));
        ctx.strokeStyle='#233431';ctx.lineWidth=weight*1.85;ctx.stroke();
        ctx.strokeStyle=boxes?colors[i]:'#ffba50';ctx.lineWidth=weight;ctx.stroke();
      }
    }
    for (const [id,[x,y]] of Object.entries(points)) {
      ctx.beginPath(); ctx.arc(x*w,y*h,Math.max(w,h)/105,0,Math.PI*2);
      ctx.fillStyle = $('joint').value===id?'#ffb233':'#26b4a4'; ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle='#172331';ctx.stroke();
    }
  }
  $('poseLab').onclick = () => dialog.showModal();
  $('poseClose').onclick = () => dialog.close();
  async function openImage(file, example=false) {
    const ticket=++generation;
    img=null;points={};depths={};busy=false;canvas.hidden=true;$('sampleMarks').hidden=true;draw();
    if (!file && !example) {show('이미지를 선택하세요.');return;}
    const url=example?'examples/apollo.jpg':URL.createObjectURL(file), next=new Image();next.src=url;
    try {
      await next.decode(); if(ticket!==generation)return;
      img=next;const scale=Math.min(1,960/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.hidden=false;$('sampleMarks').hidden=!example;
      show('AI로 자세 찾기를 누르거나 기준점을 직접 선택하세요.');draw();
    } catch { if(ticket===generation)show('이미지를 열 수 없어요. 다른 파일을 선택하세요.'); }
    finally {if(!example)URL.revokeObjectURL(url);}
  };
  $('poseFile').onchange=()=>openImage($('poseFile').files[0]);
  $('poseExample').onclick=()=>{ $('poseFile').value='';openImage(null,true); };
  $('sampleMarks').onclick=()=>{
    depths={};
    points={0:[.184,.139],11:[.363,.179],12:[.159,.254],23:[.518,.386],24:[.389,.424],
      13:[.627,.161],15:[.887,.132],14:[.252,.368],16:[.283,.45],
      25:[.667,.564],27:[.858,.747],26:[.502,.601],28:[.57,.794]};
    show('해설자가 짚은 예시예요. 위치를 누르면 자신의 해석으로 바꿀 수 있어요.');draw();
  };
  function detectLandmarks(instance,image) {
    const direct=instance.detect(image).landmarks[0];
    if(direct)return direct;
    // A tight crop may leave too little background for the person detector.
    const side=640, frame=document.createElement('canvas');
    frame.width=frame.height=side;
    const ctx=frame.getContext('2d');
    const scale=side*.78/Math.max(image.width,image.height);
    const w=image.width*scale,h=image.height*scale;
    const left=(side-w)/2,top=(side-h)/2;
    ctx.fillStyle='#ededed';ctx.fillRect(0,0,side,side);
    ctx.drawImage(image,left,top,w,h);
    const result=instance.detect(frame).landmarks[0];
    return result?.map(p=>({...p,x:(p.x*side-left)/w,y:(p.y*side-top)/h,z:p.z*side/w}));
  }
  async function loadModel() {
    const {FilesetResolver,PoseLandmarker}=await import(runtime+'/vision_bundle.mjs');
    const files=await FilesetResolver.forVisionTasks(runtime+'/wasm');
    return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:model},runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.35});
  }
  $('extractPose').onclick = async () => {
    const ticket=generation;busy=true;draw();show('모델을 준비하고 인물을 찾는 중이에요.');
    try {
      detector ??= loadModel().catch(error=>{detector=null;throw error;});
      const instance=await detector; if(ticket!==generation)return;
      const input=document.createElement('canvas');
      input.width=canvas.width;input.height=canvas.height;input.getContext('2d').drawImage(img,0,0,input.width,input.height);
      const landmarks=detectLandmarks(instance,input);
      if (!landmarks) {show('인물을 찾지 못했어요. 어깨와 골반을 직접 짚어 보세요.');return;}
      points={};depths={};
      for (const [id] of names) {
        const {x,y,z,visibility}=landmarks[id];
        if (visibility>=.45 && x>=0 && y>=0 && x<=1 && y<=1){
          points[id]=[x,y];if(Number.isFinite(z))depths[id]=z;
        }
      }
      const missing=names.filter(([id])=>!points[id]).map(([,name])=>name);
      const count='기준점 '+Object.keys(points).length+' / '+names.length+'개.';
      const correction=missing.length?'직접 짚을 수 있는 곳 · '+missing.join(', '):'원본과 비교하고 어긋난 점을 고치세요.';
      show((ready()?'자세 후보를 찾았어요. ':'일부만 찾았어요. ')+count+' '+correction);
    } catch {if(ticket===generation)show('AI를 실행하지 못했어요. 연결을 확인하거나 기준점을 직접 찍어 주세요.');}
    finally {if(ticket===generation){busy=false;draw();}}
  };
  $('joint').onchange=draw;
  $('poseGesture').onchange=$('poseBoxes').onchange=$('poseOpacity').oninput=draw;
  canvas.onclick = event => {
    if(!img || busy)return;
    const r=canvas.getBoundingClientRect();
    points[$('joint').value]=[(event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height];
    show($('joint').selectedOptions[0].textContent+' 위치를 반영했어요.');draw();
  };
  $('usePose').onclick = () => {
    if(!img || !ready() || busy || pid!==null)return;
    try {
      const saved=readSaved();
      const pose=paperPose(canvas.width,canvas.height);
      const prefix=pose.mode==='boxes'?'피규어 박스 ':'내 동세 ';
      const number=saved.filter(p=>(p.mode||'gesture')===pose.mode).length+1;
      const record={id:'imagePose_'+crypto.randomUUID(),name:prefix+number,...pose};
      localStorage.setItem(key,JSON.stringify([...saved,record]));register(record);
      $('lesson').value=record.id;$('lesson').dispatchEvent(new Event('change'));
      const address=new URL(location.href);
      if(address.searchParams.has('tool') || address.searchParams.get('exercise')==='photo-boxes' || address.searchParams.has('study')){
        const fromCourse=address.searchParams.get('exercise')==='photo-boxes';
        address.search='';address.searchParams.set('study',record.id);
        if(fromCourse)address.searchParams.set('exercise','photo-boxes');
        history.replaceState(null,'',address);
      }
      dialog.close();
    } catch {show('교재를 저장할 수 없어요. 브라우저 저장 공간을 확인하세요.');}
  };
})();
