// World coordinates use Y for height. Each stage contains one or more 3D strokes.
const spatialLessons = (() => {
const samples=(count,fn)=>Array.from({length:count+1},(_,i)=>fn(i/count));
const ring=(cx,cy,cz,rx,rz)=>samples(64,t=>[cx+rx*Math.cos(2*Math.PI*t),cy,cz+rz*Math.sin(2*Math.PI*t)]);
const stage=(name,tip,...paths)=>({name,tip,paths});
const model=(id,group,title,...stages)=>({id,group,title,stages});
const line=[[ -1,0,0],[1,0,0]], rise=[[-.85,-.6,.55],[.8,.65,-.65]];
function tube(id,title,sections){
 const center=sections.map(([x,y,z])=>[x,y,z]);
 return model(id,'단면과 덩어리',title,stage('중심의 흐름','중심선을 옆에서 보고, 어느 부분이 앞으로 나오는지 찾아보세요.',center),
  stage('단면의 폭','화면을 위로 돌리면서 타원이 얼마나 둥글게 보이는지 비교하세요.',...sections.map(([x,y,z,r])=>ring(x,y,z,r,r*.85))),
  stage('표면 연결','앞뒤로 돌려 네 윤곽선이 같은 단면을 지나가는지 확인하세요.',...[0,1,2,3].map(i=>sections.map(([x,y,z,r])=>[x+r*Math.cos(i*Math.PI/2),y,z+r*.85*Math.sin(i*Math.PI/2)]))));
}
const corners=Array.from({length:8},(_,i)=>[(i&1)?.65:-.65,(i&2)?.65:-.65,(i&4)?.65:-.65]);
const edges=bit=>corners.flatMap((a,i)=>i&bit?[]:[[a,corners[i|bit]]]);
const box=model('box','공간과 투시','투명 상자',stage('가로 모서리','같은 방향인 네 선을 옆으로 돌려 비교하세요.',...edges(1)),stage('깊이 모서리','앞면과 뒷면 사이의 거리를 보세요.',...edges(4)),stage('높이 모서리','투시 격자와 함께 위쪽 모서리를 관찰하세요.',...edges(2)));
const spine=samples(35,t=>[-.9+1.8*t,.24*Math.sin(t*Math.PI*1.35),.35*Math.sin(t*Math.PI)]);
const leafSide=sign=>spine.map(([x,y,z],i)=>[x,y+Math.sin(i*Math.PI/35)*.07,z+sign*Math.sin(i*Math.PI/35)*.43]);
const gesture=model('runner','관찰과 구성','달리는 인물',stage('몸의 흐름','골반에서 목까지 이어진 방향을 따라가세요.',[[-.12,-.05,0],[.1,.34,.02],[.35,.70,-.06]]),
 stage('어깨와 골반','두 축을 위에서 보면 비틀림이 드러나요.',[[.23,.56,-.31],[.30,.53,.31]],[[-.22,-.06,-.21],[-.09,-.04,.21]]),
 stage('팔과 다리','옆에서 겹치던 팔다리를 돌려서 구분하세요.',[[.23,.56,-.31],[-.32,.30,-.42],[-.04,.18,-.53]],[[.30,.53,.31],[.65,.28,.41],[.91,.48,.45]],[[-.22,-.06,-.21],[-.65,-.35,-.27],[-.99,-.76,-.25]],[[-.09,-.04,.21],[.42,-.35,.28],[.05,-.76,.30]]));
const lessons=[
 model('line','선과 방향','공간 속 직선',stage('한 줄의 방향','양 끝점을 잇는 선을 좌우로 돌리세요. 끝에서 바라볼수록 선이 짧아 보여요.',line),stage('깊이가 다른 선','두 번째 선은 앞에서 뒤로 기울어져 있어요. 위에서 보고 첫 선과 비교하세요.',rise)),
 model('curve','선과 방향','공간 곡선',stage('앞뒤로 휘는 선','끝점은 그대로 두고 가운데가 어느 쪽으로 볼록한지 돌려 보세요.',spine)),
 model('ellipse','선과 방향','원과 타원',stage('원 한 바퀴','원을 정면과 옆에서 번갈아 보세요. 같은 원도 가늘게 보여요. 옆으로 기울여 짧은 축의 방향을 확인하세요.',ring(0,0,0,.85,.85))),
 box,tube('cylinder','원기둥',[[0,-.72,0,.44],[0,0,0,.44],[0,.72,0,.44]]),
 tube('form','유기적 입체',[[-.17,-.83,-.18,.22],[.12,-.48,.06,.39],[.22,-.08,.18,.35],[-.02,.37,.06,.43],[-.20,.76,-.17,.23]]),
 model('leaf','관찰과 구성','휘어진 잎',stage('잎맥','잎맥 한가운데가 평면에서 얼마나 벗어나는지 돌려 보세요.',spine),stage('잎의 표면','옆에서 본 얇은 두께와 위에서 본 폭을 비교하세요.',leafSide(1),leafSide(-1)),stage('표면을 감싸는 선','잎 가장자리 사이를 잇는 띠의 굽음을 따라가세요.',...[9,18,26].map(i=>samples(24,t=>{const a=leafSide(-1)[i],b=leafSide(1)[i];return [a[0],a[1]-.10*Math.sin(t*Math.PI),a[2]+(b[2]-a[2])*t]})))),
 gesture];

const standingPose = {
  0:[-.10,.91,.09], 11:[.26,.64,-.15], 12:[-.34,.54,.14], 23:[.14,-.04,.14], 24:[-.23,.04,-.07],
  13:[.53,.31,-.04], 15:[.68,.57,.16], 14:[-.54,.16,.24], 16:[-.40,-.13,.30],
  25:[.17,-.55,.23], 27:[.16,-1.10,.18], 26:[-.42,-.43,-.24], 28:[-.59,-.99,-.35]
};
lessons.push(model('figure','인체 도형화','서 있는 인물 · 피규어 박스',
  ...figureFormStages(standingPose).map(([name,tip,,paths]) => stage(name,tip,...paths))));

// Cross sections of a slender form along the first line's X axis.
lessons[0].stages.push(stage('선을 감싸는 단면','중심선의 세 곳에 걸린 고리를 끝에서 보세요. 길이 방향과 두께 방향이 구분돼요.',
  ...[-.6,0,.6].map(x=>samples(64,t=>[x,.19*Math.cos(t*2*Math.PI),.19*Math.sin(t*2*Math.PI)]))));
gesture.stages.push(stage('몸통의 부피','가슴과 허리의 띠를 비교하세요. 옆으로 돌리면 앞뒤 두께도 보여요.',
  ring(.17,.37,0,.21,.28),ring(-.05,.04,0,.18,.22)));
const mugRadius = .52, mugX = -.16;
const rim = y => ring(mugX,y,0,mugRadius,mugRadius);
const wall = side => [[mugX+side*mugRadius,-.62,0],[mugX+side*mugRadius,.62,0]];
const handle = (width,height) => samples(40,t => [
  mugX+mugRadius*.95+width*Math.sin(t*Math.PI), height*Math.cos(t*Math.PI), 0
]);
lessons.push(model('mug','관찰과 구성','손잡이 머그잔',
  stage('입구','컵 입구를 기울여 타원의 폭을 비교하세요.',rim(.62)),
  stage('컵 몸통','입구와 바닥을 연결해 몸통의 높이를 확인하세요.',wall(-1),wall(1),rim(-.62)),
  stage('입체 적용 · 컵 표면 감싸기','몸통의 중간 단면이 입구와 같은 방향을 향하는지 보세요.',rim(0)),
  stage('손잡이','컵을 돌려 두 접점과 손잡이 안쪽의 빈 공간을 관찰하세요.',handle(.46,.43),handle(.27,.29))));
return lessons;
})();

function spatialProjector({yaw, pitch, roll}, inverseDistance) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return ([x, y, z]) => {
    const a = x*cy - z*sy, b = x*sy + z*cy;
    const c = y*cp - b*sp, depth = y*sp + b*cp;
    const scale = 1 / (1 - inverseDistance*depth);
    return [(a*cr + c*sr)*scale, (a*sr - c*cr)*scale];
  };
}
