const trainingCourses = [
  {
    title: '선과 입체',
    source: ['Drawabox · 선과 타원, 상자', 'https://drawabox.com/lesson/1'],
    drills: [
      {id:'ghost', title:'두 점을 잇는 선', reference:'line', dose:'서로 다른 방향으로 6획',
        task:'두 점을 정하고 허공에서 경로를 두 번 짚어 보세요. 종이에 펜을 대면 끝점까지 한 번에 그으세요.',
        check:'끝점을 지나친 선에도 덧칠하지 않고 방향을 유지했나요?'},
      {id:'funnel', title:'기울어진 타원', reference:'ellipse', dose:'세 각도에서 타원 2개씩',
        task:'원을 돌려 폭이 어떻게 달라지는지 보세요. 작업실에서는 깔때기의 중심축을 기준으로 타원을 채우세요.',
        check:'각 타원의 짧은 축이 깔때기의 중심축과 겹치나요?'},
      {id:'twoPoint', title:'두 방향으로 모이는 상자', reference:'box', stage:2, dose:'시점을 바꿔 상자 3개',
        task:'상자의 왼쪽 면과 오른쪽 면을 보세요. 소실 방향선을 끄고 그린 뒤 다시 켜서 각 모서리를 연장해 보세요.',
        check:'같은 방향의 모서리가 멀어질수록 서로 가까워지나요?'},
      {id:'form', title:'단면으로 덩어리 만들기', reference:'form', stage:2, dose:'덩어리 2개에 단면 3개씩',
        task:'휘어진 중심선을 먼저 그리고 선 위에 타원을 세 개 놓으세요. 각 타원의 양끝을 이어 부피를 만드세요.',
        check:'단면의 폭과 기울기만 보고도 덩어리가 돌아가는 방향이 보이나요?'}
    ]
  },
  {
    title: '투시와 단면',
    source: ['Drawabox · 선과 타원, 상자','https://drawabox.com/lesson/1'],
    drills: [
      {id:'perspective', title:'눈높이가 있는 상자', reference:'box', stage:2, dose:'눈높이를 바꿔 2개',
        task:'앞면은 종이와 나란히 놓고 깊이 방향의 모서리만 한 점으로 모으세요.',
        check:'눈높이 위와 아래에서 보이는 면이 서로 바뀌나요?'},
      {id:'threePoint', title:'내려다본 상자', reference:'box', stage:2, dose:'위와 아래에서 한 번씩',
        task:'상자를 위에서 관찰하고 세 방향의 모서리를 따로 그으세요. 시점을 아래로 바꿔 반복하세요.',
        check:'높이 방향의 모서리도 하나의 소실점을 향하나요?'},
      {id:'cylinder', title:'타원으로 원기둥 세우기', reference:'cylinder', stage:2, dose:'기울기 두 가지',
        task:'원기둥의 중심축을 먼저 긋고 양 끝에 타원을 얹으세요. 윤곽 두 줄로 연결하세요.',
        check:'두 타원의 짧은 축이 몸통의 중심축과 나란한가요?'}
    ]
  },
  {
    title: '관찰과 형태 구성',
    source: ['Drawabox · 식물의 구성','https://drawabox.com/lesson/3'],
    drills: [
      {id:'leaf', title:'잎맥을 따라 접힌 잎', reference:'leaf', stage:2, dose:'시점을 바꿔 잎 2장',
        task:'잎맥의 흐름을 잡고 양옆의 폭을 더하세요. 표면이 휘는 곳에 가로선을 그으세요.',
        check:'잎 끝을 잇는 직선과 잎맥의 곡선 사이에 어느 만큼 공간이 남나요?'},
      {id:'beetle', title:'딱정벌레의 등껍질', reference:'form', stage:2, dose:'중심선과 등껍질 한 쌍',
        task:'유기적 입체 시범에서 단면을 본 뒤 딱정벌레의 머리와 배를 나누고 등을 감싸는 선을 얹으세요.',
        check:'등을 가로지른 선이 가장자리까지 볼륨을 유지하나요?'},
      {id:'mug', title:'머그잔의 몸통과 손잡이', reference:'mug', stage:3, dose:'관찰 1회, 기억으로 1회',
        task:'컵을 원기둥으로 단순화한 뒤 손잡이가 몸통에 붙는 두 점을 정하고 그 사이의 빈 모양을 그리세요.',
        check:'입구를 가려도 몸통 중간의 띠로 컵이 향하는 쪽을 알 수 있나요?'}
    ]
  },
  {
    title: '인체와 동세',
    source: ['Proko · 인체 드로잉 기초', 'https://www.proko.com/course/figure-drawing-fundamentals/'],
    drills: [
      {id:'run', title:'달리는 몸의 동세', reference:'runner', stage:2, dose:'30초씩 4포즈',
        task:'인물을 돌려 옆모습을 찾으세요. 머리에서 골반으로 흐르는 선을 한 번 긋고, 다리가 뻗는 방향을 덧붙이세요.',
        check:'세부 묘사를 가려도 달리는 방향이 읽히나요?'},
      {id:'lean', title:'어깨와 골반의 기울기', reference:'figure', stage:1, dose:'세 시점에서 몸통 1개씩',
        task:'흉곽과 골반만 남긴 시범을 돌려 보세요. 두 덩어리의 기울기를 짧은 선으로 표시하고 그 사이의 빈 공간을 그리세요.',
        check:'허리 양쪽 중 어느 쪽이 짧아졌는지 그림에서 찾을 수 있나요?'},
      {id:'photo-boxes', title:'내 사진으로 피규어 박스', reference:'figure', stage:3, dose:'사진 한 장을 두 번 해석하기',
        task:'한 사람의 전신 사진을 열어 제스처를 확인하세요. 피규어 박스로 바꾼 뒤 어깨와 골반의 위치를 고치고 내 교재로 그려 보세요.',
        check:'원본을 흐리게 해도 흉곽과 골반이 향하는 면을 구분할 수 있나요?'}
    ]
  },
  {
    title: '빛과 명암',
    source: ['Proko · Drawing Basics','https://www.proko.com/course/drawing-basics'],
    drills: [
      {id:'valueBox', title:'상자의 세 명도', reference:'box', stage:2, dose:'상자 하나를 세 명도로',
        task:'왼쪽 위에 광원을 정하고 윗면은 비워 두세요. 두 옆면에는 간격이 다른 평행선을 넣으세요.',
        check:'눈을 가늘게 뜨고 봐도 밝은 면, 중간 면, 어두운 면을 구분할 수 있나요?'},
      {id:'valueCylinder', title:'원기둥의 부드러운 경계', reference:'cylinder', stage:2, dose:'원기둥 하나에 점진적인 해칭',
        task:'밝은 부분을 비워 두고 돌아가는 면을 따라 평행선 사이의 간격을 조금씩 좁히세요.',
        check:'상자처럼 경계가 끊겨 보이는 곳이 있나요? 그 자리의 간격을 이웃한 선과 비교하세요.'}
    ]
  }
];

const trainingDrills = trainingCourses.flatMap(course => course.drills);
const requestedDrill = () => trainingDrills.find(drill =>
  drill.id === new URLSearchParams(location.search).get('exercise'));

// A finished drawing session in the studio is the single source of completion.
function practicedDrills() {
  const done = new Set();
  try {
    const history = JSON.parse(localStorage.getItem('drawinglab-practice-v1')) || {};
    for (const drill of trainingDrills) if (history[drill.id]?.count > 0 || history['drill3d_'+drill.id]?.count > 0) done.add(drill.id);
    const views = JSON.parse(localStorage.getItem('drawinglab-spatial-views-v1')) || [];
    for(const view of views) if(view.exercise && history[view.id]?.count > 0)done.add(view.exercise);
    const poses = JSON.parse(localStorage.getItem('drawinglab-image-poses-v1')) || [];
    if (poses.some(p => p.mode === 'boxes' && history[p.id]?.count > 0)) done.add('photo-boxes');
  } catch {}
  return done;
}
