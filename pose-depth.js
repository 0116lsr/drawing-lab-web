// Match the model's metric skeleton to the observed drawing without moving its 2D joints.
const poseDepth = (() => {
  const references = [[11,12],[23,24],[11,23],[12,24],[11,13],[12,14],[23,25],[24,26],[25,27],[26,28]];
  function fromWorld(landmarks, world, width, height) {
    if (!Number.isFinite(world?.[23]?.z) || !Number.isFinite(world?.[24]?.z)) return null;
    const scales = [];
    for (const [i,j] of references) {
      const a=landmarks[i], b=landmarks[j], p=world[i], q=world[j];
      if (!p || !q || a.visibility < .55 || b.visibility < .55) continue;
      const observed=Math.hypot(a.x-b.x,(a.y-b.y)*height/width);
      const metric=Math.hypot(p.x-q.x,p.y-q.y);
      if (observed>.015 && metric>.04) scales.push(observed/metric);
    }
    if (scales.length<2) return null;
    scales.sort((a,b)=>a-b);
    const mid=Math.floor(scales.length/2);
    const scale=(scales[mid]+scales[Math.floor((scales.length-1)/2)])/2;
    const hip=(world[23].z+world[24].z)/2;
    return world.map(p=>Number.isFinite(p?.z) ? (p.z-hip)*scale : undefined);
  }

  function fit(points, depths={}, calibrated=false, edit={}) {
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const bound=(v,limit)=>Math.max(-limit,Math.min(limit,v));
    const hips=mid(points[23],points[24]), shoulders=mid(points[11],points[12]);
    const torso=Math.max(distance(hips,shoulders),distance(points[11],points[12])*1.12,
      distance(points[23],points[24])*1.5,.01);
    const input=Object.values(depths).filter(Number.isFinite);
    const span=input.length ? Math.max(...input)-Math.min(...input) : 0;
    // Older lessons retain only the image landmark Z, which can stretch well outside the figure.
    const scale=calibrated || !span ? 1 : Math.min(1,torso*1.30/span);
    const strength=Number.isFinite(edit.strength) ? Math.max(0,Math.min(100,edit.strength))/100 : 1;
    const result={};
    const z=id=>Number.isFinite(depths[id]) ? depths[id] : 0;
    const offset=id=>Number.isFinite(edit.offsets?.[id]) ? bound(edit.offsets[id],100)*torso/100 : 0;
    // Preserve projected length. Reserve a little depth for stylised proportions that exceed the prior.
    function along(a,b,dz,length) {
      const maximum=length*torso, projected=distance(a,b);
      const limit=Math.sqrt(Math.max((maximum*.22)**2,maximum**2-projected**2));
      return bound(dz,limit);
    }
    function pair(a,b,center,width) {
      const delta=along(points[a],points[b],(z(b)-z(a))*scale*strength+offset(b)-offset(a),width);
      const shift=(offset(a)+offset(b))/2;
      result[a]=center+shift-delta/2;
      result[b]=center+shift+delta/2;
    }
    const hipZ=(z(23)+z(24))/2, shoulderZ=(z(11)+z(12))/2;
    pair(23,24,0,.85);
    const hipCenter=(result[23]+result[24])/2;
    const chest=hipCenter+along(hips,shoulders,(shoulderZ-hipZ)*scale*strength,1.18);
    pair(11,12,chest,1.05);
    if (points[0]) {
      const dz=Number.isFinite(depths[0]) ? (z(0)-shoulderZ)*scale*strength : 0;
      result[0]=(result[11]+result[12])/2+along(shoulders,points[0],dz+offset(0),.58);
    }
    for (const [parent,child,length] of [[11,13,.88],[12,14,.88],[13,15,.80],[14,16,.80],
      [23,25,1.14],[24,26,1.14],[25,27,1.13],[26,28,1.13]]) {
      if (!points[child]) continue;
      if (!points[parent]) { result[child]=hipCenter; continue; }
      const dz=Number.isFinite(depths[child]) && Number.isFinite(depths[parent]) ? (z(child)-z(parent))*scale*strength : 0;
      result[child]=result[parent]+along(points[parent],points[child],dz+offset(child),length);
    }
    return result;
  }
  return {fromWorld,fit};
})();
