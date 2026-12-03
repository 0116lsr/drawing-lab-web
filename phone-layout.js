(() => {
  const compact=matchMedia('(max-width:650px), (orientation:landscape) and (max-height:480px) and (max-width:950px)');
  const buttons={lesson:$('phoneLesson'),demo:$('phoneDemo'),tools:$('phoneTools'),more:$('phoneMore')};
  let inputChosen=false;
  const penOnly=$('penOnly');
  const originalInput=penOnly.checked;
  function inputLabel(){
    $('phoneInput').textContent=penOnly.checked?'펜 전용':'손가락·펜';
    $('phoneInput').title=penOnly.checked?'손가락 그리기 허용':'펜 전용으로 전환';
    $('phoneInput').setAttribute('aria-pressed',String(!penOnly.checked));
  }
  function panel(next){
    document.body.dataset.phonePanel=next;
    for(const [name,b] of Object.entries(buttons))b.setAttribute('aria-expanded',String(name===next));
  }
  for(const [name,b] of Object.entries(buttons))b.onclick=()=>panel(document.body.dataset.phonePanel===name?'':name);
  function adapt(){
    document.body.classList.toggle('phoneLayout',compact.matches); panel('');
    if(!inputChosen)penOnly.checked=compact.matches?false:originalInput;
    inputLabel();
  }
  penOnly.addEventListener('change',()=>{inputChosen=true;inputLabel();});
  $('phoneInput').onclick=()=>{penOnly.checked=!penOnly.checked;penOnly.dispatchEvent(new Event('change'));};
  $('resetAll').addEventListener('click',()=>{inputChosen=false;adapt();});
  for(const id of ['focus','courseMap','poseLab','help'])$(id).addEventListener('click',()=>panel(''));
  for(const id of ['play','all','trace','compare','practiceMode','partial','markPhoto'])
    $(id).addEventListener('click',()=>{if(compact.matches)panel('');});
  // Keep the paper visible when selecting a step or returning from a lesson menu.
  $('steps').addEventListener('click',()=>panel(''));
  function showStep(){
    buttons.lesson.textContent='단계 '+(step+1)+' / '+data().length+' · 설정';
    buttons.lesson.title=$('title').textContent;
  }
  new MutationObserver(showStep).observe($('title'),{childList:true,subtree:true,characterData:true});
  showStep();
  compact.addEventListener('change',adapt);adapt();
})();

// Open course links through the studio's existing save/load and selection flow.
const requestedLesson = location.hash.slice(1);
if (Array.from($('lesson').options).some(option => option.value === requestedLesson)) {
  $('lesson').value = requestedLesson;
  $('lesson').dispatchEvent(new Event('change'));
}

function linkCurrentUnit() {
  const unit = units.find(unit => unit.exercises.some(([key]) => key === lesson));
  document.querySelector('.courseHome').href = unit ? 'index.html#'+unit.id : 'index.html';
}
$('lesson').addEventListener('change',linkCurrentUnit);
linkCurrentUnit();
