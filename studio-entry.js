const studioRoute = (() => {
  let drill=null;
  const storage = 'drawinglab-spatial-views-v1';
  const lenses = new Map([['default',1/4.8],['0',0],['0.1',.1],['0.30',.30]]);
  const views = new Map();
  function registerView(view) {
    const subject = spatialLessons.find(item => item.id === view.subject);
    const angles = [view.yaw, view.pitch, view.roll];
    if (!subject || !lenses.has(view.lens) || !angles.every(a => Number.isFinite(a) && Math.abs(a) <= 3.142)) return;
    const id = ['view',subject.id,...angles.map(a => a.toFixed(4)),view.lens].join('_');
    if (views.has(id)) return id;
    const project = spatialProjector(view,lenses.get(view.lens));
    const stages = subject.stages.map(s => [s.name,s.tip,'선택한 시점에서 선의 방향과 겹침을 비교하세요.',
      s.paths.map(line => line.map(project))]);
    // Fit the entire model once. Every stage shares the same scale and paper coordinates.
    const points = stages.flatMap(s => s[3].flat());
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const width = Math.max(...xs)-left, height = Math.max(...ys)-top;
    const scale = .82/Math.max(width,height,.01);
    for (const point of points) {
      point[0] = .5 + (point[0] - left - width/2)*scale;
      point[1] = .5 + (point[1] - top - height/2)*scale;
    }
    const degrees = a => Math.round(a*180/Math.PI)+'°';
    $('lesson').add(new Option(subject.title+' · '+degrees(view.yaw)+' / '+degrees(view.pitch),id));
    L[id] = stages;
    views.set(id,{...view,id});
    return id;
  }
  try {
    const saved=JSON.parse(localStorage.getItem(storage)) || [];
    for (const view of saved) if(view)registerView(view);
  } catch {}

  function select(id,initialStep=0) {
    $('lesson').value=id;
    $('lesson').dispatchEvent(new Event('change'));
    if(initialStep>0 && initialStep<data().length) $('steps').children[initialStep].click();
  }
  function updateAssignment() {
    $('currentStudy').textContent=$('lesson').selectedOptions[0]?.textContent || '';
    const photoBox=drill?.id==='photo-boxes' && lesson.startsWith('imagePose_') && data()[0][0]==='흉곽 박스';
    $('studioAssignment').hidden=!drill || (lesson!==drill.id && lesson!=='drill3d_'+drill.id && views.get(lesson)?.exercise!==drill.id && !photoBox);
    if(drill){
      $('studioDrill').textContent=drill.title+' · '+drill.dose;
      $('studioTask').textContent=drill.task;
      const [name,url]=trainingCourses.find(course=>course.drills.includes(drill)).source;
      $('courseSource').textContent=name;$('courseSource').href=url;
      $('studioCheck').textContent='그린 뒤 확인 · '+drill.check;
    }
  }
  function rememberLesson() {
    if(photoOrbit.get(lesson)){photoOrbit.link(lesson);return;}
    const url=new URL(location.href);
    url.search='';url.hash='';url.searchParams.set('lesson',lesson);
    history.replaceState(null,'',url);updateAssignment();
  }
  function open(params, updateAddress=true) {
    if(pid!==null)return;
    if(updateAddress){
      const url=new URL(location.href);url.search=params.toString();url.hash='';
      history.replaceState(null,'',url);
    }
    drill=trainingDrills.find(item=>item.id===params.get('exercise'))||null;
    const photoTool=['pose','forms'].includes(params.get('tool'));
    updateAssignment();
    if (params.has('paper')) {
      const id=paperReference.lessonFor(params.get('paper'),drill?.id);
      if (id) {
        select(id);
        const camera={yaw:Number(params.get('yaw')),pitch:Number(params.get('pitch')),roll:Number(params.get('roll')),lens:params.get('lens')};
        // Restore the most recent orbit on reload. Explicitly opening from the preview uses its camera.
        paperReference.select(camera,!updateAddress);
        paperReference.save();
        const index=Number(params.get('step'));
        if(Number.isInteger(index) && index>=0 && index<data().length) $('steps').children[index].click();
        if(drill && lesson!==drill.id) $('studioAssignment').hidden=false;
        return;
      }
    }
    if (params.has('view')) {
      const view={subject:params.get('view'),yaw:Number(params.get('yaw')),pitch:Number(params.get('pitch')),
        roll:Number(params.get('roll')),lens:params.get('lens')};
      if(drill?.reference===view.subject && drill.id!=='photo-boxes')view.exercise=drill.id;
      const id=registerView(view);
      if(id){
        if(view.exercise)views.get(id).exercise=view.exercise;
        try {localStorage.setItem(storage,JSON.stringify([...views.values()]));}
        catch {$('status').textContent='이 시점을 기기에 저장할 공간이 부족해요.';}
        const step=Number(params.get('step'));
        select(id,Number.isInteger(step)?step:0);return;
      }
    }
    const study=params.get('study');
    if(/^image(?:Pose|Form)_/.test(study) && Object.hasOwn(L,study)) {
      select(study);
    } else if (drill?.id==='photo-boxes' || photoTool) {
      $(params.get('tool')==='forms'?'formSubject':'humanSubject').click();
      if(drill?.id==='photo-boxes'){
        $('poseBoxes').checked=true;$('poseBoxes').dispatchEvent(new Event('change'));
      }
      $('poseLab').click();
    } else if(drill) select(drill.id);
    else if(Object.hasOwn(L,params.get('lesson'))) select(params.get('lesson'));
    else if(params.get('lesson')?.startsWith('drill3d_')){
      const exercise=params.get('lesson').slice(8);
      const id=paperReference.lessonFor(paperReference.subjectFor(params.get('lesson')),exercise);
      if(id)select(id);
    }
    else if(params.get('lesson')?.startsWith('paper_')){
      const id=paperReference.lessonFor(params.get('lesson').slice(6));
      if(id)select(id);
    }
  }
  $('lesson').addEventListener('change',updateAssignment);
  open(new URLSearchParams(location.search),false);
  return {open,rememberLesson};
})();
