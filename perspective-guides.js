(() => {
  $('resetAngle').onclick=()=>{if(pid===null){angle=0;redraw();}};


  const projected=new Set(['twoPoint','threePoint','boxHigh','boxLow']);
  const palette=['#347888','#a15c31','#69518c'];
  function stroke(a,b,color) {
    m.strokeStyle=color;m.beginPath();m.moveTo(...xy(a));m.lineTo(...xy(b));m.stroke();
  }
  function extend([a,b],color) {
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
    if(length<.0001)return;
    stroke([a[0]-dx/length*4,a[1]-dy/length*4],[b[0]+dx/length*4,b[1]+dy/length*4],color);
  }

  const baseRender=renderModel;
  renderModel=function(){
    baseRender();
    const isBox=lesson==='box'||lesson==='drill3d_valueBox'||lesson==='drill3d_perspective'||projected.has(lesson)||lesson.startsWith('customBox_')||lesson.startsWith('view_box_');
    const isForm=lesson.startsWith('imageForm_'), isPhoto=isForm||lesson.startsWith('imagePose_'), isView=lesson.startsWith('view_');
    const available=isBox || (!isPhoto && (!isView||isBox));
    const message=isForm?'도형의 중심과 단면을 기준으로 크기와 기울기를 비교하세요.':
      isPhoto?'사진에서 짚은 어깨와 골반의 기울기를 기준으로 삼으세요.':
      isView&&!isBox?'3D 시범에서 고른 각도의 윤곽과 단면을 따라가세요.':
      isBox?'같은 색 점선은 같은 방향의 모서리예요. 연장해서 만나는 방향을 보세요.':
      lesson==='perspective'?'수평선 위 한 소실점으로 앞면 모서리의 깊이선이 모여요.':
      '공간 배치용 예시 바닥 격자예요. 수평선의 한 점을 향해 깊이선을 따라가세요.';
    $('guideToggle').setAttribute('aria-pressed',String($('perspectiveGuides').checked));
    $('practiceMode').textContent=hint?'혼자 그리기':'참고 다시 보기';
    $('practiceMode').setAttribute('aria-pressed',String(!hint));
    if($('perspectiveNote').textContent!==message)$('perspectiveNote').textContent=message;
    if(!available||!hint||!$('perspectiveGuides').checked)return;
    m.save();m.lineWidth=dpr;m.globalAlpha=.65;m.setLineDash([5*dpr,6*dpr]);
    if(isBox){
      for(let i=0;i<Math.min(3,step+1);i++)for(const edge of data()[i][3])extend(edge,palette[i]);
    } else if(lesson==='perspective'){
      stroke([0,.25],[1,.25],palette[0]);
      if(step>=2)for(const edge of data()[2][3])stroke(...edge,palette[1]);
      dot([.8,.25],3,palette[1]);
    } else {
      const vp=[.5,.40];stroke([0,.40],[1,.40],palette[0]);
      for(const x of [-.2,.15,.5,.85,1.2])stroke(vp,[x,.99],palette[0]);
      for(const t of [.33,.5,.75,1])stroke([.5-.7*t,.4+.59*t],[.5+.7*t,.4+.59*t],palette[0]);
      dot(vp,3,palette[0]);
    }
    m.restore();
  };
  $('guideToggle').onclick=()=>{
    $('perspectiveGuides').checked=!$('perspectiveGuides').checked;
    $('perspectiveGuides').dispatchEvent(new Event('change'));
  };
  $('edgeStyle').onchange=renderModel;
  $('perspectiveGuides').onchange=renderModel;
  renderModel();
})();
