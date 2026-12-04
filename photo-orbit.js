// Saved photo lessons retain their original front view. An angle stores only its source and camera.
const photoOrbit = (() => {
  const sources=new Map(), views=new Map();
  const storage='drawinglab-image-poses-v1';

  function register(record, buildStages) {
    const source={id:record.id,name:record.name,mode:record.mode||'gesture',record,buildStages};
    sources.set(record.id,source);
    views.set(record.id,{source,yaw:0,pitch:0,saved:true});
  }

  function bounds(stages,axes) {
    const low=Array(axes).fill(Infinity),high=Array(axes).fill(-Infinity);
    for(const stage of stages)for(const line of stage[3])for(const point of line){
      for(let i=0;i<axes;i++){low[i]=Math.min(low[i],point[i]);high[i]=Math.max(high[i],point[i]);}
    }
    return {center:low.map((v,i)=>(v+high[i])/2),size:low.map((v,i)=>high[i]-v)};
  }

  function project(source,yaw,pitch) {
    if(!source.spatial){
      source.spatial=source.buildStages(true);
      source.center=bounds(source.spatial,3).center;
    }
    const [cx,cy,cz]=source.center;
    const rotate=spatialProjector({yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180,roll:0},0);
    const stages=source.spatial.map(([name,tip,why,lines])=>[name,tip,why,lines.map(line=>line.map(([x,y,z])=>{
      // Paper Y points down and MediaPipe uses negative Z toward the viewer.
      const [u,v]=rotate([x-cx,cy-y,cz-z]);
      return [cx+u,cy+v];
    }))]);
    // Keep the scale and pivot steady unless a turned part would leave the paper.
    const {center,size}=bounds(stages,2);
    const scale=Math.min(1,.96/Math.max(...size,1e-8));
    const origin=center.map((c,i)=>{
      const edge=.02+size[i]*scale/2;
      return Math.max(edge,Math.min(1-edge,c));
    });
    for(const stage of stages)for(const line of stage[3])for(const p of line){
      p[0]=origin[0]+(p[0]-center[0])*scale;p[1]=origin[1]+(p[1]-center[1])*scale;
    }
    return stages;
  }

  function at(source,yaw,pitch) {
    if(!yaw && !pitch)return source.id;
    const id=source.id+'_view_'+yaw+'_'+pitch;
    if(!views.has(id)){
      const name=source.name+' · '+yaw+'° / '+pitch+'°';
      L[id]=project(source,yaw,pitch);
      const option=new Option(name,id);
      $('lesson').add(option);
      views.set(id,{source,yaw,pitch,name,option,saved:false});
    }
    return id;
  }

  function restore(record) {
    const source=sources.get(record.sourceId);
    if(!source || !Number.isInteger(record.yaw) || Math.abs(record.yaw)>180 ||
       !Number.isInteger(record.pitch) || Math.abs(record.pitch)>75)return;
    views.get(at(source,record.yaw,record.pitch)).saved=true;
  }
  function save(id) {
    const view=views.get(id);
    if(!view || view.saved)return;
    const saved=JSON.parse(localStorage.getItem(storage)||'[]');
    if(!saved.some(record=>record.id===id)){
      saved.push({id,name:view.name,mode:view.source.mode,sourceId:view.source.id,yaw:view.yaw,pitch:view.pitch});
      localStorage.setItem(storage,JSON.stringify(saved));
    }
    view.saved=true;
  }
  function discardPreviewsExcept(id) {
    for(const [key,view] of views)if(!view.saved && key!==id){
      view.option.remove();views.delete(key);delete L[key];
    }
  }
  function adjustDepth(source, edit, save) {
    if (save) {
      const records=JSON.parse(localStorage.getItem(storage)||'[]');
      const original=records.find(record=>record.id===source.id);
      if (!original) throw new Error('Missing photo study');
      original.depthEdit=edit;
      localStorage.setItem(storage,JSON.stringify(records));
    }
    source.record.depthEdit=edit;
    source.spatial=null;
    L[source.id]=source.buildStages(false);
    for (const [id,view] of views) {
      if (view.source===source && id!==source.id) L[id]=project(source,view.yaw,view.pitch);
    }
  }
  function link(id){
    const view=views.get(id);
    if(!view?.saved)return;
    const url=new URL(location.href);
    if(url.searchParams.get('exercise')!=='photo-boxes'||view.source.mode!=='boxes')url.searchParams.delete('exercise');
    url.searchParams.delete('tool');url.searchParams.set('study',id);
    history.replaceState(null,'',url);
  }
  return {register,restore,at,save,project,adjustDepth,discardPreviewsExcept,link,get:id=>views.get(id)};
})();
