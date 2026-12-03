const refreshLibrary = (() => {
  const guide = $('guide');
  const content = $('guideBody');
  const groups = [
    ['선과 타원', ['line','ghost','ellipse','funnel']],
    ['공간과 입체', ['box','perspective','twoPoint','threePoint','boxHigh','boxLow','cylinder','form']],
    ['관찰과 구성', ['leaf','beetle','fish','mug','bus']],
    ['인물과 동세', ['gesture','lean','run','seated']],
    ['빛과 명암', ['valueBox','valueCylinder']]
  ];
  const recordsKey = 'drawinglab-practice-v1';
  function records() {
    try { return JSON.parse(localStorage.getItem(recordsKey)) || {}; }
    catch { return {}; }
  }
  function section(title, detail, parent=content) {
    const h = document.createElement('h3');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = detail;
    parent.append(h,p);
  }
  function action(label, fn, parent=content) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = fn;
    parent.append(button);
    return button;
  }
  function open(title) {
    $('guideTitle').textContent = title;
    content.replaceChildren();
    if (!guide.open) guide.showModal();
  }
  function select(key) {
    if (pid !== null) return;
    const choosing=$('courseLibrary').open;
    if (choosing) $('courseLibrary').close();
    if (key !== lesson) {
      $('lesson').value = key;
      $('lesson').dispatchEvent(new Event('change'));
    }
    if (guide.open) guide.close();
    studioRoute.rememberLesson();
  }
  function help() {
    open('처음 그리는 한 획');
    section('1. 시작점 찾기', '아래 버튼을 누르면 직선 교재의 시범이 열려요. 초록 점은 출발점, 붉은 점은 도착점, 주황 점은 지금 펜촉이 있는 곳이에요.');
    action('직선 첫 단계 시범 보기', () => { select('line'); step = 0; panel(); start(false); });
    section('2. 손으로 따라 그리기', '덧그리기를 누르고 종이 위의 안내선을 따라 펜을 움직이세요. 마우스나 손가락으로 그릴 때는 설정의 ‘입력과 단축키’에서 ‘펜으로만 그리기’를 끄세요.');
    section('3. 힌트 없이 떠올리기', '혼자 그리기를 누르면 안내선이 사라져요. 종이의 빈 곳에서 한 번 더 그린 뒤 비교를 눌러 방향과 길이를 살펴보세요.');
    section('4. 기록하고 복습하기', '연습 기록에서 다음에 신경 쓸 점을 골라 저장하세요. 연습 선택의 교재 목록과 복습을 열면 어느 교재를 몇 번 연습했는지 볼 수 있어요.');
    section('잘못 그었을 때', '펜을 뗀 뒤 종이를 두 손가락으로 짧게 동시에 탭하면 한 획을 취소해요. 세 손가락 탭은 다시 실행해요. 설정의 ‘입력과 단축키’에서 두 탭에 할 일을 바꿀 수 있어요. 키보드에서는 Ctrl 또는 ⌘와 Z를 함께 누르세요. Shift를 더하면 다시 실행해요.');
    section('저장과 내보내기', '그림은 교재마다 이 브라우저에 자동 저장돼요. 참고 사진은 열린 동안만 표시돼요. 그림 파일은 설정에서 PNG 저장을 누르세요.');
  }
  function refresh() {
    const files=$('libraryFiles');
    files.replaceChildren();
    section('유기적 입체부터 이어지는 연습', '원기둥의 단면을 익힌 뒤 유기적 입체에서 중심 흐름과 표면을 감싸는 선을 그려 보세요. 선과 타원부터 맞춤 상자와 내 동세까지 모든 교재의 ‘입체 적용’ 단계에서 같은 원리를 다시 써요.',files);
    action('유기적 입체 기초 열기', () => select('form'),files);
    const history = records();
    const options = [...$('lesson').options];
    const custom = options.filter(o => o.value.startsWith('customBox_')).map(o => o.value);
    const due = options.filter(o => history[o.value] && Date.now()-Date.parse(history[o.value].date) >= 86400000);
    if (due.length) {
      section('다시 떠올릴 교재', '마지막 기록으로부터 하루가 지났어요. 시범을 보기 전에 어떤 순서로 그렸는지 떠올려 보세요.',files);
      for (const option of due) action(option.textContent+' 회상 연습', () => { select(option.value); $('practiceMode').click(); },files);
    }
    const fromImage=options.filter(o=>o.value.startsWith('imagePose_'));
    const figures=fromImage.filter(o=>L[o.value][0][0]==='흉곽 박스');
    const gestures=fromImage.filter(o=>!figures.includes(o));
    const from3D=options.filter(o=>o.value.startsWith('view_'));
    const observations=options.filter(o=>o.value.startsWith('imageForm_'));
    for (const [title,keys] of [...groups,['내 상자',custom],['내 3D 시점',from3D.map(o=>o.value)],
      ['내 동세',gestures.map(o=>o.value)],['내 피규어 박스',figures.map(o=>o.value)],
      ['내 동물·사물 도형',observations.map(o=>o.value)]]) {
      if (!keys.length) continue;
      const folder = document.createElement('details');
      folder.className = 'lessonFolder';
      folder.open = keys.includes(lesson);
      const summary = document.createElement('summary');
      summary.textContent = title+' · '+keys.length+'개';
      const grid = document.createElement('div'); grid.className = 'lessonGrid';
      folder.append(summary,grid); files.append(folder);
      for (const key of keys) {
        const item = history[key];
        const name = options.find(o => o.value === key).textContent;
        const card = action(name + (item ? ' · '+item.count+'회 · '+item.note : ''), () => select(key),grid);
        const preview = document.createElement('canvas');
        preview.width = 140; preview.height = 96;
        preview.setAttribute('aria-hidden','true');
        const ctx = preview.getContext('2d');
        ctx.strokeStyle = '#384455'; ctx.lineWidth = 1.4;
        for (const stage of L[key]) for (const points of stage[3]) {
          ctx.beginPath();
          points.forEach(([x,y],i) => ctx[i ? 'lineTo':'moveTo'](22+x*96,y*96));
          ctx.stroke();
        }
        card.prepend(preview);
      }
    }
  };
  $('finishPractice').onclick = () => {
    open('이번 연습 돌아보기');
    if (!strokes.some(s => s.tool === 'draw')) {
      section('먼저 한 획 그려 보세요', '종이에 직접 그린 뒤 이곳에서 다음 연습 목표를 남길 수 있어요.');
      return;
    }
    section($('lesson').selectedOptions[0].textContent, '다음에 그릴 때 무엇을 기억하고 싶나요? 하나를 선택하면 기록돼요.');
    for (const note of ['시작점 확인','방향과 기울기','크기와 비례','힌트 없이 재도전']) {
      action(note, () => {
        const history = records();
        history[lesson] = {count:(history[lesson]?.count || 0)+1,note,date:new Date().toISOString()};
        try { localStorage.setItem(recordsKey, JSON.stringify(history)); }
        catch { section('기록을 저장할 수 없어요','브라우저의 저장 공간과 권한을 확인하세요.'); return; }
        guide.close();
        $('status').textContent = '연습 기록 완료 · '+note;
      });
    }
  };
  $('help').onclick = help;
  $('closeGuide').onclick = () => guide.close();
  $('practiceMode').onclick = () => {
    stop(); mode = 'trace'; hint = false;
    $('hint').classList.remove('on'); renderModel();
    $('status').textContent = '혼자 그리기 · 그린 뒤 비교를 눌러 보세요';
  };
  return refresh;
})();
