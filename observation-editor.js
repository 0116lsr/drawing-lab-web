function createObservationEditor(canvas, getImage, redraw, show) {
  let forms=[], selected=-1, region=null, draftRegion=null, picking=false, zoomed=false;
  let turnStart=null, selectedFromList=false;
  const history=[];
  const profiles={face:'동물 얼굴',quadruped:'네발동물',object:'윤곽'};
  const whole=()=>({x:0,y:0,w:canvas.width,h:canvas.height});
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const snapshot=()=>({forms:forms.map(f=>({...f})),selected});
  function remember(before=snapshot()){
    history.push(before);if(history.length>30)history.shift();
  }
  function controls() {
    const loaded=Boolean(getImage()), form=forms[selected];
    for(const id of ['proposeForms','selectArea','addForm'])$(id).disabled=!loaded;
    $('fullArea').disabled=!loaded || !region;
    $('zoomArea').disabled=!loaded || !region || picking;
    $('zoomArea').setAttribute('aria-pressed',String(zoomed));
    $('selectArea').setAttribute('aria-pressed',String(picking));
    $('formList').disabled=!forms.length;
    $('formKind').disabled=$('removeForm').disabled=!form;
    $('turnLabel').hidden=form?.kind!=='sphere' && form?.kind!=='ellipsoid';
    $('undoForm').disabled=!history.length;
    $('facingLabel').hidden=$('formProfile').value!=='quadruped';
  }
  function select(index,fromList=false) {
    selected=index;selectedFromList=fromList;$('formList').value=String(index);
    if(forms[index]){
      $('formKind').value=forms[index].kind;
      $('formTurn').value=Math.round((forms[index].turn??.18)*100);
    }
    turnStart=null;
    controls();
  }
  function refresh(fromList=false) {
    $('formList').replaceChildren(...forms.map((f,i)=>new Option((i+1)+'. '+f.label+' · '+observationKinds[f.kind],i)));
    if(!forms.length)$('formList').add(new Option('도형 없음',-1));
    select(selected,fromList);redraw();
  }
  function reset(){
    forms=[];history.length=0;selected=-1;region=draftRegion=null;picking=zoomed=false;refresh();
  }
  function projectToPaper() {
    const b=formBounds(forms.flatMap(f=>formPaths(f).flat()));
    const scale=.88/Math.max(b.width,b.height,1);
    return forms.map(f=>({...f,x:.5+(f.x-b.left-b.width/2)*scale,y:.5+(f.y-b.top-b.height/2)*scale,
      rx:f.rx*scale,ry:f.ry*scale}));
  }
  function view() {
    if(!region||!zoomed)return {scale:1,x:0,y:0,area:whole()};
    const pad=Math.max(region.w,region.h)*.10;
    const left=Math.max(0,region.x-pad), top=Math.max(0,region.y-pad);
    const area={x:left,y:top,w:Math.min(canvas.width,region.x+region.w+pad)-left,
      h:Math.min(canvas.height,region.y+region.h+pad)-top};
    const scale=Math.min(canvas.width/area.w,canvas.height/area.h);
    return {scale,area,x:(canvas.width-area.w*scale)/2-left*scale,y:(canvas.height-area.h*scale)/2-top*scale};
  }
  $('formProfile').onchange=controls;
  $('selectArea').onclick=()=>{
    picking=!picking;zoomed=false;draftRegion=null;controls();redraw();
    show(picking?'분석할 대상 하나를 사진 위에서 대각선으로 드래그하세요.':'범위 선택을 마쳤어요.');
  };
  $('fullArea').onclick=()=>{region=draftRegion=null;picking=zoomed=false;controls();redraw();show('사진 전체가 분석 범위예요.');};
  $('zoomArea').onclick=()=>{zoomed=!zoomed;controls();redraw();};
  $('proposeForms').onclick=()=>{
    const image=getImage();if(!image)return;
    const profile=$('formProfile').value;
    const subject=observationSilhouette(image,region||whole(),canvas.width,canvas.height);
    const next=!subject?[]:profile==='object'?objectForms(subject.points):
      animalForms(subject,profile,profile==='quadruped' && $('formFacing').value==='right');
    picking=false;
    if(!next.length){controls();redraw();show('대상의 윤곽을 구분하기 어려워요. 범위를 좁히거나 도형을 직접 추가하세요.');return;}
    remember();forms=next;selected=0;refresh();
    show(profiles[profile]+' 초안 '+forms.length+'개를 놓았어요. 도형을 끌어서 원본에 맞추세요.');
  };
  $('formList').onchange=()=>{select(Number($('formList').value),true);redraw();};
  $('formList').onpointerdown=()=>{selectedFromList=true;};
  for(const [id,label] of Object.entries(observationKinds))$('formKind').add(new Option(label,id));
  $('formKind').onchange=()=>{
    const f=forms[selected];if(!f)return;
    remember();f.kind=$('formKind').value;
    if(f.kind==='sphere')f.rx=f.ry=(f.rx+f.ry)/2;
    refresh(selectedFromList);
  };
  $('formTurn').oninput=()=>{
    if(!forms[selected])return;
    turnStart??=snapshot();forms[selected].turn=Number($('formTurn').value)/100;redraw();
  };
  $('formTurn').onchange=()=>{if(turnStart)remember(turnStart);turnStart=null;controls();};
  $('addForm').onclick=()=>{
    if(!getImage())return;
    remember();const area=region||whole(),radius=Math.min(area.w,area.h)*.14;
    forms.push({label:'추가 도형',kind:'sphere',x:area.x+area.w/2,y:area.y+area.h/2,rx:radius,ry:radius,angle:0});
    selected=forms.length-1;picking=false;refresh();show('도형을 끌어 놓고 형태와 크기를 고르세요.');
  };
  $('removeForm').onclick=()=>{
    if(!forms[selected])return;
    remember();forms.splice(selected,1);selected=Math.min(selected,forms.length-1);refresh();
  };
  $('undoForm').onclick=()=>{
    const previous=history.pop();if(!previous)return;
    forms=previous.forms;selected=previous.selected;refresh();show('이전 도형 배치로 돌아갔어요.');
  };
  function gripLocations(f,radius){
    const {area}=view();
    const visible=([x,y])=>x>=area.x+radius && x<=area.x+area.w-radius &&
      y>=area.y+radius && y<=area.y+area.h-radius;
    const corners=[[1,1],[-1,1],[1,-1],[-1,-1]].map(([x,y])=>formPoint(f,x*f.rx,y*f.ry));
    const size=corners.find(visible)??corners[0];
    const offset=f.ry+radius*2.5;
    let turn=formPoint(f,0,-offset);
    if(!visible(turn))turn=formPoint(f,0,f.ry*.65);
    return {size,turn};
  }
  function paint(ctx,cssScale){
    const radius=6*cssScale, palette=['#ffc16a','#74e2ce','#99c7ff','#f5a8ac'];
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    for(const [i,f] of forms.entries()){
      const paths=formPaths(f),color=palette[i%palette.length];
      ctx.beginPath();
      for(const line of paths)line.forEach(([x,y],j)=>ctx[j?'lineTo':'moveTo'](x,y));
      ctx.strokeStyle='#273431';ctx.lineWidth=3.2*cssScale;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=1.65*cssScale;ctx.stroke();
    }
    const f=forms[selected];
    if(f && !picking){
      const {size,turn}=gripLocations(f,radius);
      ctx.strokeStyle='#263d3c';ctx.lineWidth=cssScale;ctx.setLineDash([4*cssScale,3*cssScale]);
      ctx.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](...formPoint(f,x*f.rx,y*f.ry)));
      ctx.moveTo(...formPoint(f,0,-f.ry));ctx.lineTo(...turn);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#fff9e5';ctx.fillRect(size[0]-radius,size[1]-radius,2*radius,2*radius);
      ctx.strokeRect(size[0]-radius,size[1]-radius,2*radius,2*radius);
      ctx.beginPath();ctx.arc(...turn,radius,0,2*Math.PI);ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
  function paintRegion(ctx,cssScale){
    const area=draftRegion||region;
    if(!area)return;
    ctx.save();
    ctx.strokeStyle='#263d3c';ctx.lineWidth=3*cssScale;ctx.strokeRect(area.x,area.y,area.w,area.h);
    ctx.strokeStyle='white';ctx.lineWidth=1.5*cssScale;ctx.setLineDash([6*cssScale,4*cssScale]);ctx.strokeRect(area.x,area.y,area.w,area.h);
    ctx.restore();
  }
  function local(f,[x,y]){
    const dx=x-f.x,dy=y-f.y,c=Math.cos(f.angle),s=Math.sin(f.angle);
    return [dx*c+dy*s,-dx*s+dy*c];
  }
  function hit(point,tolerance,scale) {
    const current=forms[selected];
    if(current)for(const [kind,p] of Object.entries(gripLocations(current,6*scale))){
      if(Math.hypot(p[0]-point[0],p[1]-point[1])<=tolerance)return {index:selected,kind};
    }
    function contains(f){
      const [x,y]=local(f,point),u=x/(f.rx+tolerance*.35),v=y/(f.ry+tolerance*.35);
      return ['ellipsoid','sphere'].includes(f.kind)?u*u+v*v<=1:Math.max(Math.abs(u),Math.abs(v))<=1;
    }
    if(selectedFromList && current && contains(current))return {index:selected,kind:'move'};
    for(let i=forms.length-1;i>=0;i--)if(contains(forms[i]))return {index:i,kind:'move'};
    return null;
  }
  function cursor(point,tolerance,scale){
    if(picking)return 'crosshair';
    const kind=hit(point,tolerance,scale)?.kind;
    if(kind==='size')return 'nwse-resize';
    return kind?'grab':'crosshair';
  }
  function begin(point,tolerance,scale) {
    if(picking){
      function update([x,y]){draftRegion={x:Math.min(point[0],x),y:Math.min(point[1],y),w:Math.abs(x-point[0]),h:Math.abs(y-point[1])};redraw();}
      return {move:update,finish(p){update(p);
        if(Math.min(draftRegion.w,draftRegion.h)>=6*scale){region=draftRegion;picking=false;zoomed=true;show('선택한 범위를 확대했어요. 이 안에서 분석하거나 직접 고칠 수 있어요.');}
        else show('분석할 대상이 들어가도록 더 넓게 드래그하세요.');
        draftRegion=null;controls();redraw();},cancel(){draftRegion=null;redraw();}};
    }
    const pick=hit(point,tolerance,scale);
    if(!pick){select(-1);redraw();return null;}
    const before=snapshot();select(pick.index,selectedFromList && pick.index===selected);redraw();
    const f=forms[selected],original={...f}, startAngle=Math.atan2(point[1]-f.y,point[0]-f.x);
    const limit=Math.max(canvas.width,canvas.height);
    function move(p){
      if(pick.kind==='move'){
        f.x=clamp(original.x+p[0]-point[0],0,canvas.width);f.y=clamp(original.y+p[1]-point[1],0,canvas.height);
      }else if(pick.kind==='size'){
        const [x,y]=local(original,p),[startX,startY]=local(original,point);
        f.rx=clamp(original.rx+Math.sign(startX)*(x-startX),2,limit);
        f.ry=clamp(original.ry+Math.sign(startY)*(y-startY),2,limit);
        if(f.kind==='sphere')f.rx=f.ry=(f.rx+f.ry)/2;
      }else f.angle=original.angle+Math.atan2(p[1]-f.y,p[0]-f.x)-startAngle;
      redraw();
    }
    return {move,finish(p,dragged){if(dragged){move(p);remember(before);controls();}},
      cancel(){Object.assign(f,original);redraw();}};
  }
  return {reset,controls,view,paint,paintRegion,cursor,begin,projectToPaper,hasForms:()=>forms.length>0,
    region:()=>region,isPicking:()=>picking};
}
