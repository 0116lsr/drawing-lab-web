// Classify the hidden part of each teaching stroke in model space before projecting it.
const solidLines = (() => {
  const lenses = {default:1/4.8,'0':0,'0.1':.1,'0.30':.30};
  // Build triangles only for references that contain a surface. Open construction lines have no hidden side.
  const meshes=new Map();
  function meshFor(id){
    if(meshes.has(id))return meshes.get(id);
    const subject=spatialLessons.find(s=>s.id===id), faces=[];
    function strip(a,b){
      for(let i=1;i<a.length;i++)faces.push([a[i-1],a[i],b[i-1]],[a[i],b[i],b[i-1]]);
    }
    if(id==='figure'){
      for(const stage of subject.stages){
        for(let i=0;i+5<stage.paths.length;i+=6){
          const [a,b]=stage.paths.slice(i,i+2);
          if(a.length!==5 || b.length!==5)continue;
          strip(a,b);for(const end of [a,b])faces.push([end[0],end[1],end[2]],[end[0],end[2],end[3]]);
        }
      }
    }else if(id==='form' || id==='runner'){
      const rings=id==='form'?subject.stages[1].paths:subject.stages.at(-1).paths;
      for(let i=1;i<rings.length;i++)strip(rings[i-1],rings[i]);
      for(const end of [rings[0],rings.at(-1)])for(let i=2;i<end.length;i++)faces.push([end[0],end[i-1],end[i]]);
    }else if(id==='leaf'){
      const [a,b]=subject.stages[1].paths;
      strip(a,b);
    }
    meshes.set(id,faces);return faces;
  }
  // Screen-space barycentric depth. Cache one projected mesh per reference and view.
  const depthViews=new Map();
  function surfaceTest(id,camera,eye,k){
    const key=[camera.yaw,camera.pitch,camera.roll,k].join('|'),cached=depthViews.get(id);
    if(cached?.key===key)return cached.test;
    const plane=spatialProjector(camera,k);
    const vertex=p=>{
      const z=p[0]*eye[0]+p[1]*eye[1]+p[2]*eye[2];
      return [...plane(p),z/(1-k*z)];
    };
    const faces=meshFor(id).map(face=>face.map(vertex)).map(([a,b,c])=>{
      const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;
      return {a,b,c,bx,by,cx,cy,det};
    }).filter(f=>Math.abs(f.det)>1e-9);
    function test(p){
      const [x,y,z]=vertex(p);
      return faces.some(({a,b,c,bx,by,cx,cy,det})=>{
        const dx=x-a[0],dy=y-a[1],u=(dx*cy-dy*cx)/det,v=(bx*dy-by*dx)/det;
        return u>=0 && v>=0 && u+v<=1 && a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])>z+.009;
      });
    }
    depthViews.set(id,{key,test});return test;
  }
  function segments(subject,line,camera) {
    const k=lenses[camera.lens] ?? 1/4.8;
    const c=Math.cos(camera.pitch);
    const eye=[Math.sin(camera.yaw)*c,Math.sin(camera.pitch),Math.cos(camera.yaw)*c];
    const facing=(n,p)=>n.reduce((sum,v,i)=>sum+v*(eye[i]-k*p[i]),0);
    const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
    if (subject==='box') {
      const a=line[0], b=line.at(-1);
      const faces=[0,1,2].filter(i=>Math.abs(a[i]-b[i])<1e-7 && Math.abs(Math.abs(a[i])-.65)<1e-5);
      return line.slice(1).map(()=>faces.length>0 && !faces.some(i=>Math.sign(a[i])*eye[i]>k*.65+1e-9));
    }
    if(['form','figure','leaf','runner'].includes(subject)){
      const test=surfaceTest(subject,camera,eye,k);
      return line.slice(1).map((p,i)=>test(mid(line[i],p)));
    }
    return line.slice(1).map((b,i)=>{
      const p=mid(line[i],b);
      if(subject==='sphere')return facing(p,p)<0;
      if(subject!=='cylinder' && subject!=='mug')return false;
      const mug=subject==='mug', cx=mug?-.16:0, radius=mug?.52:.44, height=mug?.62:.72;
      const x=p[0]-cx,z=p[2];
      if(mug && Math.hypot(x,z)>radius+.002){
        // A ray from the handle towards the eye is hidden if it enters the cup wall.
        const [dx,dy,dz]=eye.map((v,j)=>v-k*p[j]);
        const a=dx*dx+dz*dz,b=x*dx+z*dz,disc=b*b-a*(x*x+z*z-radius*radius);
        if(a<1e-9 || disc<0)return false;
        const near=(-b-Math.sqrt(disc))/a,far=(-b+Math.sqrt(disc))/a;
        const lo=Math.max(.0001,near),hi=Math.min(k ? 1/k : Infinity,far);
        if(hi<lo)return false;
        const y1=p[1]+lo*dy,y2=p[1]+hi*dy;
        return Math.min(y1,y2)<=height && Math.max(y1,y2)>=-height;
      }
      if (Math.abs(Math.abs(p[1])-height)<.0001 && Math.sign(p[1])*(eye[1]-k*p[1])>0) return false;
      return facing([x,0,z],p)<0;
    });
  }
  function project(subject,line,camera,center=[.5,.5],scale=.34) {
    const plane=spatialProjector(camera,lenses[camera.lens]);
    const result=line.map(p=>{const [x,y]=plane(p);return [center[0]+scale*x,center[1]+scale*y];});
    result.hiddenSegments=segments(subject,line,camera);
    return result;
  }
  // Draw a partial polyline as contiguous runs, preserving dash phase within each hidden run.
  function paint(points,fraction,color,width) {
    const style=$('edgeStyle').value, flags=points.hiddenSegments;
    let left=len(points)*fraction,tip=points[0],state=null;
    m.save();m.strokeStyle=color;m.lineWidth=width*dpr*zoom;m.lineCap='round';
    for(let i=1;i<points.length && left>0;i++){
      const a=points[i-1],b=points[i],dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(!dist)continue;
      const t=Math.min(1,left/dist),hidden=flags[i-1] && style!=='solid';
      if(state!==hidden){
        if(state!==null && !(state && style==='omit'))m.stroke();
        m.beginPath();m.moveTo(...xy(a));m.setLineDash(hidden?[5*dpr*zoom,4*dpr*zoom]:[]);
        m.globalAlpha=hidden?.68:1;state=hidden;
      }
      tip=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      m.lineTo(...xy(tip));left-=dist;
    }
    if(state!==null && !(state && style==='omit'))m.stroke();
    m.restore();return tip;
  }
  return {project,paint,segments};
})();
