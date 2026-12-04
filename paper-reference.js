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
    const toPlane = spatialProjector(camera,lenses[camera.lens]);
    return subject.stages.map(stage=>[stage.name,stage.tip,'도형을 돌려 겹침과 기울기를 비교하세요.',
      stage.paths.map(line=>line.map(point=>{
        const [x,y]=toPlane(point);
        return [.5+x*.34,.5+y*.34];
      }))]);
  }
  function draw() {
    let stages;
    if (current.photo) {
      stages=photoOrbit.project(current.photo.source,current.camera.yaw*180/Math.PI,current.camera.pitch*180/Math.PI);
    } else {
      stages=project(current.subject,current.camera);
      if (current.subject.id==='box' && Object.hasOwn(L,lesson) && L[lesson].length>stages.length)
        addProjectedSection(stages);
    }
    liveReference={id:lesson,stages};
  }
  function select(camera) {
    const photo=photoOrbit.get(lesson);
    const subject=subjects.get(subjectFor(lesson));
    current=null;liveReference=null;
    $('paperHint').hidden=!subject && !photo;
    if (!subject && !photo) return;
    if (!valid(camera)) {
      try { camera=JSON.parse(localStorage.getItem(storage+lesson)); } catch {}
    }
    if (!valid(camera)) camera=photo ?
      {yaw:photo.yaw*Math.PI/180,pitch:photo.pitch*Math.PI/180,roll:0,lens:'0'} : initial(lesson);
    current={subject,photo,camera:{...camera}};
    // The original front view of a photo may contain hand-edited landmarks.
    if (!photo || camera.yaw!==0 || camera.pitch!==0) draw();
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
    if (subjectId==='mug' || subjectId==='box') return subjectId;
    const id='paper_'+subjectId;
    if (!Object.hasOwn(L,id)) {
      const subject=subjects.get(subjectId);
      L[id]=project(subject,initial(id));
      $('lesson').add(new Option(subject.title+' · 큰 도화지',id));
    }
    return id;
  }
  $('lesson').addEventListener('change',()=>select());
  select();
  return {select,rotate,save,refreshPhoto(){ if(current?.photo && liveReference) draw(); },subjectFor,lessonFor,available:()=>current!==null};
})();
