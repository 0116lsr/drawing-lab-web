let photoImage=null,loopStroke=null;function drawPhoto(){let c=$('photo'),q=c.getContext('2d');q.clearRect(0,0,c.width,c.height);if(!photoImage||!$('photoVisible').checked)return;let [s,x,y]=basis(),ratio=Math.min(s/photoImage.width,s/photoImage.height),w=photoImage.width*ratio,h=photoImage.height*ratio;q.save();q.translate(x+s/2,y+s/2);q.rotate(angle);q.globalAlpha=+$('photoOpacity').value/100;q.drawImage(photoImage,-w/2,-h/2,w,h);q.restore()}$('photoFile').onchange=()=>{let f=$('photoFile').files[0];if(!f)return;let url=URL.createObjectURL(f),im=new Image();im.onload=()=>{photoImage=im;URL.revokeObjectURL(url);drawPhoto()};im.onerror=()=>{URL.revokeObjectURL(url);$('status').textContent='사진 열기 실패'};im.src=url};$('photoClear').onclick=()=>{photoImage=null;$('photoFile').value='';drawPhoto()};$('photoVisible').onchange=$('photoOpacity').oninput=drawPhoto;$('inkVisible').onchange=()=>{ink.style.opacity=$('inkVisible').checked?'1':'0'};$('rotateL').onclick=()=>{if(pid===null){angle-=Math.PI/12;redraw()}};$('rotateR').onclick=()=>{if(pid===null){angle+=Math.PI/12;redraw()}};
function saveDrawing(){
  try{
    const view=typeof photoOrbit==='undefined'?null:photoOrbit.get(lesson);
    if(view && !view.saved){
      if(!strokes.length)return;
      photoOrbit.save(lesson);
      photoOrbit.link(lesson);
    }
    localStorage.setItem('drawinglab-v03-'+lesson,JSON.stringify(strokes));
    $('saveState').textContent='자동 저장 완료';
  }catch{$('saveState').textContent='저장 실패: 공간 또는 권한 확인';}
}
function loadDrawing(){try{let a=JSON.parse(localStorage.getItem('drawinglab-v03-'+lesson)||'[]');strokes=Array.isArray(a)?a:[]}catch(e){strokes=[];$('saveState').textContent='저장 데이터 읽기 실패'}updateHistoryButtons();}
$('export').onclick = () => {
  const canvas=document.createElement('canvas');
  canvas.width=ink.width;canvas.height=ink.height;
  const context=canvas.getContext('2d');
  context.fillStyle='#faf7ee';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage($('photo'),0,0);context.drawImage(model,0,0);
  if ($('inkVisible').checked) context.drawImage(ink,0,0);
  canvas.toBlob(blob=>{
    if (!blob) { $('saveState').textContent='PNG를 만들 수 없어요.';return; }
    if (location.hostname==='appassets.androidplatform.net') {
      if (!window.DrawingPracticeExport) {
        $('saveState').textContent='PNG를 저장하려면 Android System WebView를 업데이트해 주세요.';return;
      }
      const reader=new FileReader();
      reader.onload=()=>window.DrawingPracticeExport.postMessage(reader.result.split(',')[1]);
      reader.onerror=()=>{ $('saveState').textContent='PNG를 읽을 수 없어요.'; };
      reader.readAsDataURL(blob);
      return;
    }
    const link=document.createElement('a'),url=URL.createObjectURL(blob);
    link.href=url;link.download='drawing-lab-'+lesson+'.png';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  },'image/png');
};
function chooseStroke(delta,repeat){if(!timeline.length||mode!=='demo')start(false);stop();let i=timeline.findIndex(a=>elapsed<a.end);if(i<0)i=timeline.length-1;i=Math.max(0,Math.min(timeline.length-1,i+delta));let a=timeline[i];elapsed=a.start;loopStroke=repeat?a:null;mode='demo';$('seek').value=elapsed/duration*1000;renderModel();if(repeat){running=true;lastTime=0;raf=requestAnimationFrame(tick)}}$('prevStroke').onclick=()=>chooseStroke(-1,false);$('nextStroke').onclick=()=>chooseStroke(1,false);$('repeat').onclick=()=>{if(loopStroke){loopStroke=null;stop();$('repeat').classList.remove('on')}else{chooseStroke(0,true);$('repeat').classList.add('on')}};loadDrawing();redraw();
