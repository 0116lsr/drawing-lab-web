// A form is an oriented solid on a drawing plane. Radii use the same units on both axes.
const observationKinds = {sphere:'구', ellipsoid:'타원체', box:'상자', cylinder:'원기둥', wedge:'쐐기', cone:'원뿔'};

function formPoint(form, x, y) {
  const cos=Math.cos(form.angle), sin=Math.sin(form.angle);
  return [form.x + x*cos-y*sin, form.y + x*sin+y*cos];
}

function formPaths(form,spatial=false) {
  const {rx,ry}=form;
  function ellipse(cx,cy,a,b,cap=false) {
    return Array.from({length:41},(_,i)=>{
      const t=i*Math.PI/20;
      return [cx+a*Math.cos(t),cy+b*Math.sin(t),cap?-Math.sin(t):0];
    });
  }
  let paths;
  switch(form.kind) {
    case 'sphere':
    case 'ellipsoid': {
      // A photograph shows the near half. The orbitable wireframe retains the complete rings.
      const count=spatial?49:25, turn=form.turn??.18;
      paths=[ellipse(0,0,1,1),
        Array.from({length:count},(_,i)=>{const t=i*Math.PI/24;return [turn*Math.sin(t),-Math.cos(t),-Math.sqrt(1-turn*turn)*Math.sin(t)];}),
        Array.from({length:count},(_,i)=>{const t=i*Math.PI/24;return [-Math.cos(t),.22*Math.sin(t),-Math.sqrt(1-.22*.22)*Math.sin(t)];})];
      break;
    }
    case 'cylinder':
      paths=[ellipse(0,-.77,1,.23,true),ellipse(0,.77,1,.23,true),[[-1,-.77],[-1,.77]],[[1,-.77],[1,.77]]];
      if(spatial)paths.push([[0,-1,1],[0,.54,1]],[[0,-.54,-1],[0,1,-1]]);
      break;
    case 'cone':
      paths=[ellipse(0,.77,1,.23,true),[[-1,.77],[0,-1],[1,.77]]];
      if(spatial)paths.push([[0,.54,1],[0,-1],[0,1,-1]]);
      break;
    case 'wedge':
      paths=[[[-1,.84,-.5],[-.21,-.80,-.5],[.63,.84,-.5],[-1,.84,-.5]],
        [[-.21,-.80,-.5],[.15,-1,.5],[1,.64,.5],[.63,.84,-.5]],[[-1,.84,-.5],[-.63,.64,.5],[1,.64,.5]]];
      if(spatial)paths.push([[-.63,.64,.5],[.15,-1,.5]]);
      break;
    case 'box':
      paths=[[[-1,-.67,-.6],[.63,-.67,-.6],[.63,1,-.6],[-1,1,-.6],[-1,-.67,-.6]],
        [[-1,-.67,-.6],[-.63,-1,.6],[1,-1,.6],[.63,-.67,-.6]],[[1,-1,.6],[1,.67,.6],[.63,1,-.6]]];
      if(spatial)paths.push([[-.63,-1,.6],[-.63,.67,.6],[1,.67,.6]],[[-1,1,-.6],[-.63,.67,.6]]);
      break;
  }
  const depth=['cylinder','cone'].includes(form.kind)?rx:Math.min(rx,ry);
  return paths.map(line=>line.map(([x,y,z=0])=>{
    const front=formPoint(form,x*rx,y*ry);
    return spatial?[...front,z*depth]:front;
  }));
}

function observationStages(forms,spatial=false) {
  return forms.map((form,i)=>[
    (i+1)+'. '+form.label+' · '+observationKinds[form.kind],
    '먼저 중심과 기울기를 놓고, 폭과 높이를 비교하며 '+observationKinds[form.kind]+' 형태를 그리세요.',
    '앞 단계의 덩어리와 어디에서 만나고 겹치는지 확인하세요.',formPaths(form,spatial)
  ]);
}

// Estimate the surrounding colour on the chosen crop, close small breaks in outlines,
// then flood from the frame. Enclosed areas in a line drawing count as part of the subject.
function observationSilhouette(image,region,photoWidth,photoHeight) {
  const {x,y,w,h}=region, scale=Math.min(1,160/Math.max(w,h));
  const sample=document.createElement('canvas');
  const width=sample.width=Math.max(1,Math.round(w*scale));
  const height=sample.height=Math.max(1,Math.round(h*scale));
  if(Math.min(width,height)<5)return null;
  const ctx=sample.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  const sx=image.width/photoWidth, sy=image.height/photoHeight;
  ctx.drawImage(image,x*sx,y*sy,w*sx,h*sy,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height).data;
  const border=[];
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    if(!row || !col || row===height-1 || col===width-1)border.push((row*width+col)*4);
  }
  const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
  const bg=[0,1,2].map(k=>median(border.map(p=>pixels[p+k])));
  const distance=p=>Math.hypot(pixels[p]-bg[0],pixels[p+1]-bg[1],pixels[p+2]-bg[2]);
  const threshold=Math.max(23,Math.min(100,median(border.map(distance))*2.4+14));
  const count=width*height;
  let ink=Uint8Array.from({length:count},(_,p)=>Number(distance(p*4)>threshold));
  const neighbors=[-width,-1,1,width];
  // One-pixel closing joins disconnected ink without expanding the final silhouette.
  const grown=ink.slice();
  for(let p=width+1;p<count-width-1;p++)if(ink[p])for(const delta of neighbors)grown[p+delta]=1;
  const closed=ink.slice();
  for(let row=1;row<height-1;row++)for(let col=1;col<width-1;col++){
    const p=row*width+col;
    if(grown[p] && neighbors.every(d=>grown[p+d]))closed[p]=1;
  }
  ink=closed;
  const queue=new Int32Array(count);
  function visit(start,mask,value,mark) {
    let read=0,write=1;queue[0]=start;mask[start]=mark;
    while(read<write){
      const p=queue[read++],col=p%width;
      for(const d of neighbors){
        if((d===-1 && col===0)||(d===1 && col===width-1))continue;
        const n=p+d;
        if(n>=0 && n<count && mask[n]===value){mask[n]=mark;queue[write++]=n;}
      }
    }
    return write;
  }
  for(const offset of border){
    const p=offset/4;
    if(ink[p]===0)visit(p,ink,0,2);
  }
  // Keep the largest connected subject, ignoring text, paper grain and detached specks.
  const inside=Uint8Array.from(ink,value=>Number(value!==2));
  let largest=[];
  for(let p=0;p<count;p++)if(inside[p]){
    const size=visit(p,inside,1,0);
    if(size>largest.length)largest=queue.slice(0,size);
  }
  if(largest.length<Math.max(10,count*.008) || largest.length>count*.975)return null;
  const position=p=>[x+((p%width)+.5)*w/width,y+(Math.floor(p/width)+.5)*h/height];
  const accent=Math.max(42,threshold*1.45);
  return {points:Array.from(largest,position), marks:Array.from(largest.filter(p=>distance(p*4)>accent),position)};
}

function formBounds(points) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [x,y] of points){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
  return {left,top,width:right-left,height:bottom-top};
}

function animalForms({points,marks},profile,facingRight) {
  const b=formBounds(points);
  if(Math.min(b.width,b.height)<2)return [];
  // Measure in a head-left frame so the same cross sections also fit a right-facing animal.
  const normalize=([x,y])=>[facingRight?1-(x-b.left)/b.width:(x-b.left)/b.width,(y-b.top)/b.height];
  const normalized=points.map(normalize);
  const toImage=([x,y])=>[b.left+(facingRight?1-x:x)*b.width,b.top+y*b.height];
  const forms=[];
  function add(kind,label,x,y,rx,ry,angle=0) {
    const [cx,cy]=toImage([x,y]);
    forms.push({kind,label,x:cx,y:cy,rx:Math.max(1,rx*b.width),ry:Math.max(1,ry*b.height),angle:facingRight?-angle:angle});
  }
  function section(from,to,low=0,high=1) {
    const part=normalized.filter(([x,y])=>x>=from && x<=to && y>=low && y<=high);
    return part.length ? formBounds(part) : null;
  }
  if(profile==='face'){
    const leftEar=section(0,.41),rightEar=section(.59,1);
    const crown=section(.36,.64);
    // A smooth crown (for example a seal) has no ear tips projecting above it.
    const ears=[['왼쪽 귀',leftEar,-1],['오른쪽 귀',rightEar,1]]
      .filter(([,ear])=>ear && crown && ear.top+.055<crown.top);
    const brow=ears.length?Math.max(.20,Math.min(.43,crown.top+.16)):0;
    const face=section(0,1,brow,.97);
    if(!face)return [];
    add('ellipsoid','머리',face.left+face.width/2,(brow+1)/2,face.width*.49,(1-brow)*.50);
    for(const [tag,ear,sign] of ears){
      const tip=section(ear.left,ear.left+ear.width,ear.top,ear.top+.07);
      const x=tip?tip.left+tip.width/2:ear.left+ear.width/2;
      add('wedge',tag,x-sign*.035,(ear.top+brow+.10)/2,.14,(brow+.10-ear.top)/2,sign*.20);
    }
    const chin=section(0,1,.85,.99);
    const muzzleX=chin?chin.left+chin.width/2:face.left+face.width/2;
    forms[0].turn=Math.max(-.80,Math.min(.80,(toImage([muzzleX,0])[0]-forms[0].x)/forms[0].rx));
    add('ellipsoid','주둥이',muzzleX,.82,face.width*.19,.105);
    return forms;
  }
  // Shading or a ground line can enclose the space under the belly. Use observed
  // marks for these cross sections so a paper-coloured gap is not treated as a leg.
  const evidence=marks.length>16?marks.map(normalize):normalized;
  const bellySamples=[], backSamples=[];
  for(let x=.48;x<.74;x+=.035){
    const ys=evidence.filter(p=>Math.abs(p[0]-x)<.018 && p[1]<.71).map(p=>p[1]).sort((a,b)=>a-b);
    if(ys.length){bellySamples.push(ys[Math.floor(ys.length*.90)]);backSamples.push(ys[0]);}
  }
  bellySamples.sort((a,b)=>a-b);
  backSamples.sort((a,b)=>a-b);
  const bellyY=Math.max(.40,Math.min(.69,bellySamples[Math.floor(bellySamples.length*.4)]??.55));
  const topY=backSamples[Math.floor(backSamples.length/2)]??.12;
  const midY=(topY+bellyY)/2,depth=Math.max(.12,(bellyY-topY)/2);
  add('ellipsoid','흉곽',.44,midY,.255,depth);
  add('box','골반',.72,midY,.15,depth*.86);
  const head=section(0,.245,0,Math.min(.49,bellyY-.02));
  if(head)add('ellipsoid','머리',head.left+head.width*.52,head.top+head.height*.47,
    Math.max(.07,head.width*.52),Math.max(.09,head.height*.44));
  const bins=new Uint16Array(48),legBand=bellyY+(1-bellyY)*.49;
  for(const [x,y] of evidence)if(Math.abs(y-legBand)<.065)bins[Math.min(47,Math.floor(x*48))]++;
  const minimum=Math.max(2,Math.max(...bins)*.23);
  const legs=[];
  let start=-1;
  for(let i=0;i<=bins.length;i++){
    if(i<bins.length && bins[i]>=minimum){if(start<0)start=i;continue;}
    if(start<0)continue;
    const end=i;
    // A broad pair of touching legs often has a valley between the darker sides.
    let valley=-1;
    if(end-start>=8)for(let j=start+3;j<=end-3;j++){
      if(bins[j]<.70*Math.min(Math.max(...bins.slice(start,j)),Math.max(...bins.slice(j+1,end))) &&
        (valley<0||bins[j]<bins[valley]))valley=j;
    }
    const spans=valley<0?[[start,end]]:[[start,valley],[valley,end]];
    for(const [lo,hi] of spans){
      const center=(lo+hi)/96, band=evidence.filter(([x,y])=>Math.abs(x-center)<(hi-lo)/96+.025 && y>legBand);
      if(!band.length)continue;
      const ys=band.map(p=>p[1]).sort((a,b)=>a-b),footY=ys[Math.floor(ys.length*.95)];
      const foot=band.filter(p=>p[1]>footY-.05),footX=foot.reduce((sum,p)=>sum+p[0],0)/foot.length;
      const [ax,ay]=toImage([center,bellyY-.045]),[bx,by]=toImage([footX,footY]);
      legs.push({score:bins.slice(lo,hi).reduce((sum,n)=>sum+n,0),center,form:{kind:'cylinder',
        x:(ax+bx)/2,y:(ay+by)/2,rx:b.width*Math.min(.058,Math.max(.017,(hi-lo)/105)),
        ry:Math.hypot(bx-ax,by-ay)/2,angle:Math.atan2(ay-by,ax-bx)+Math.PI/2}});
    }
    start=-1;
  }
  const visible=legs.sort((a,b)=>b.score-a.score).slice(0,4).sort((a,b)=>a.center-b.center);
  forms.push(...visible.map(({form},i)=>({...form,label:'다리 '+(i+1)})));
  return forms;
}

function objectForms(points) {
  // Principal axes let tilted bottles, balls and boxes keep their orientation.
  const n=points.length, cx=points.reduce((v,p)=>v+p[0],0)/n, cy=points.reduce((v,p)=>v+p[1],0)/n;
  let xx=0,yy=0,xy=0;
  for(const [x,y] of points){xx+=(x-cx)**2;yy+=(y-cy)**2;xy+=(x-cx)*(y-cy);}
  let angle=.5*Math.atan2(2*xy,xx-yy)-Math.PI/2;
  if(angle < -Math.PI/2)angle+=Math.PI;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const local=points.map(([x,y])=>[(x-cx)*cos+(y-cy)*sin,-(x-cx)*sin+(y-cy)*cos]);
  const full=formBounds(local);
  if(Math.min(full.width,full.height)<2)return [];
  const bands=Array.from({length:12},()=>[]);
  for(const p of local)bands[Math.min(11,Math.floor((p[1]-full.top)/full.height*12))].push(p);
  const widths=bands.map(row=>row.length?formBounds(row).width/full.width:0);
  const narrow=w=>w<.62;
  let cut=0;
  // A sustained narrow end next to a wide body is a neck or handle, e.g. a bottle.
  for(let i=2;i<=10;i++)if(narrow(widths[i-1])!==narrow(widths[i]) &&
    narrow(widths[i-2])===narrow(widths[i-1]) && narrow(widths[i+1])===narrow(widths[i]) &&
    Math.abs(widths[i-1]-widths[i])>.20){cut=i;break;}
  function fit(rows,label){
    const part=rows.flat(), b=formBounds(part), rx=Math.max(1,b.width/2),ry=Math.max(1,b.height/2);
    const u=b.left+rx,v=b.top+ry;
    const shapeWidths=rows.filter(r=>r.length).map(r=>formBounds(r).width/b.width);
    const ends=[shapeWidths[0],shapeWidths.at(-1)];
    const rounded=ends.every(w=>w<.80);
    const ratio=Math.max(rx,ry)/Math.min(rx,ry);
    let kind='box';
    if(rounded)kind=ratio<1.15?'sphere':'ellipsoid';
    else if(Math.min(...ends)<.48 && Math.max(...ends)>.80)kind='cone';
    else if(ratio>1.6 || cut)kind='cylinder';
    const reversed=kind==='cone' && ends[0]>ends[1];
    const radius=(rx+ry)/2;
    return {kind,label,x:cx+u*cos-v*sin,y:cy+u*sin+v*cos,
      rx:kind==='sphere'?radius:rx,ry:kind==='sphere'?radius:ry,angle:angle+(reversed?Math.PI:0)};
  }
  if(!cut)return [fit(bands,'주 덩어리')];
  const sections=[bands.slice(0,cut),bands.slice(cut)].sort((a,b)=>b.flat().length-a.flat().length);
  return [fit(sections[0],'주 덩어리'),fit(sections[1],'붙은 덩어리')];
}
