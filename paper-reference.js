// The model camera belongs to the lesson. Paper pan/zoom and stored ink use their own coordinates.
const paperReference = (() => {
  const subjects = new Map(spatialLessons.map(item=>[item.id,item]));
  const boxAngles = {box:[.45,.32],twoPoint:[.65,0],threePoint:[.65,.38],boxHigh:[.95,-.48],boxLow:[.35,.55]};
  const lenses = {'default':1/4.8,'0':0,'0.1':.1,'0.30':.3};
  const storage = 'drawinglab-paper-camera-v1-';
  let current = null;
  function subjectFor(id) {
    if (Object.hasOwn(boxAngles,id) || /^customBox_-?\d+_-?\d+$/.test(id)) return 'box';
    if (id==='mug') return 'mug';
    if (id.startsWith('drill3d_')) return trainingDrills.find(drill=>drill.id===id.slice(8))?.reference;
    return id.startsWith('paper_') ? id.slice(6) : null;
  }
  function valid(view) {
    return view && [view.yaw,view.pitch,view.roll].every(Number.isFinite) && Object.hasOwn(lenses,view.lens);
  }
  function initial(id) {
    let [yaw,pitch]=boxAngles[id] || [.45,.32];
    if (id.startsWith('customBox_')) [yaw,pitch]=id.split('_').slice(1).map(n=>Number(n)*Math.PI/180);
    return {yaw,pitch,roll:0,lens:'default'};
  }
  function project(subject,camera) {
    return subject.stages.map(stage=>[stage.name,stage.tip,'도형을 돌려 겹침과 기울기를 비교하세요.',
      stage.paths.map(line=>solidLines.project(subject.id,line,camera))]);
  }
  function draw() {
    let stages;
    if (current.photo) {
      stages=photoOrbit.project(current.photo.source,current.camera.yaw*180/Math.PI,current.camera.pitch*180/Math.PI);
    } else {
      stages=project(current.subject,current.camera);
      if (current.subject.id==='box' && (Object.hasOwn(boxAngles,lesson) || /^customBox_/.test(lesson))) {
        const section=L[lesson].at(-1).slice(0,3);
        const plane=spatialProjector(current.camera,lenses[current.camera.lens]);
        const ring=Array.from({length:65},(_,i)=>{
          const t=i*Math.PI/32;
          const [x,y]=plane([.59*Math.cos(t),-.65,.59*Math.sin(t)]);
          return [.5+x*.34,.5+y*.34];
        });
        ring.hiddenSegments=ring.slice(1).map(()=>-Math.sin(current.camera.pitch)<=lenses[current.camera.lens]*.65);
        stages.push([...section,[ring]]);
      }
    }
    liveReference={id:lesson,stages};
  }
  function remembered(id) {
    try {
      const camera=JSON.parse(localStorage.getItem(storage+id));
      if (valid(camera)) return camera;
    } catch {}
    return null;
  }
  function select(camera, preferSaved=false) {
    const photo=photoOrbit.get(lesson);
    const subject=subjects.get(subjectFor(lesson));
    current=null;liveReference=null;
    $('paperHint').hidden=!subject && !photo;
    if (!subject && !photo) return;
    if (preferSaved || !valid(camera)) camera=remembered(lesson) || camera;
    if (!valid(camera)) camera=photo ?
      {yaw:photo.yaw*Math.PI/180,pitch:photo.pitch*Math.PI/180,roll:0,lens:'0'} : initial(lesson);
    current={subject,photo,camera:{...camera}};
    // The original front view of a photo may contain hand-edited landmarks.
    if (!photo || Math.abs(camera.yaw-photo.yaw*Math.PI/180)>1e-8 || Math.abs(camera.pitch-photo.pitch*Math.PI/180)>1e-8) draw();
    step=Math.min(step,data().length-1);panel();renderModel();
  }
  function save() {
    if (!current) return;
    try { localStorage.setItem(storage+lesson,JSON.stringify(current.camera)); } catch {}
  }
  function rotate(dx,dy) {
    if (!current || pid!==null) return;
    const camera=current.camera;
    camera.yaw=Math.atan2(Math.sin(camera.yaw+dx*.012),Math.cos(camera.yaw+dx*.012));
    camera.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,camera.pitch+dy*.012));
    stop();timeline=[];loopStroke=null;
    if(mode==='demo') mode='trace';
    draw();renderModel();
  }
  function lessonFor(subjectId,exercise) {
    if (!subjects.has(subjectId)) return null;
    if (subjectFor(exercise || '')===subjectId) return exercise;
    const drill=trainingDrills.find(item=>item.id===exercise && item.reference===subjectId && item.id!=='photo-boxes');
    if (!drill && (subjectId==='mug' || subjectId==='box')) return subjectId;
    const id=drill ? 'drill3d_'+drill.id : 'paper_'+subjectId;
    if (!Object.hasOwn(L,id)) {
      const subject=subjects.get(subjectId);
      L[id]=project(subject,initial(id));
      $('lesson').add(new Option((drill?.title || subject.title)+' · 큰 도화지',id));
    }
    return id;
  }
  $('lesson').addEventListener('change',()=>select());
  select();
  return {select,rotate,save,remembered,camera:()=>current && {...current.camera},refreshPhoto(){ if(current?.photo && liveReference) draw(); },subjectFor,lessonFor,available:()=>current!==null};
})();
