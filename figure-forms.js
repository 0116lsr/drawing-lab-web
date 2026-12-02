// The photo overlay, saved exercise and orbitable example use the same wireframes.
// Coordinates must have the same scale on all three axes.
function figureFormStages(joints) {
  const difference = (a, b) => a.map((value, i) => value - b[i]);
  const move = (point, axis, distance) => point.map((value, i) => value + axis[i] * distance);
  const middle = (a, b) => a.map((value, i) => (value + b[i]) / 2);
  const cross = ([x, y, z], [u, v, w]) => [y*w-z*v, z*u-x*w, x*v-y*u];
  const length = v => Math.hypot(...v);
  const unit = v => v.map(value => value / (length(v) || 1));
  const shoulders = middle(joints[11], joints[12]);
  const hips = middle(joints[23], joints[24]);
  const spine = difference(hips, shoulders);
  const bodyLength = length(spine);
  const shoulderLine = difference(joints[12], joints[11]);
  const hipLine = difference(joints[24], joints[23]);

  // Two rectangular sections and their four connecting edges form a tapered box.
  function block(top, bottom, across, topWidth, bottomWidth, depth) {
    const down = unit(difference(bottom, top));
    let normal = cross(across, down);
    if (length(normal) < 1e-6) {
      normal = cross(Math.abs(down[2]) < .9 ? [0, 0, 1] : [1, 0, 0], down);
    }
    normal = unit(normal);
    const side = unit(cross(down, normal));
    function corners(center, width) {
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z]) =>
        move(move(center, side, x * width), normal, z * depth));
    }
    const a = corners(top, topWidth), b = corners(bottom, bottomWidth);
    return [[...a, a[0]], [...b, b[0]], ...a.map((p, i) => [p, b[i]])];
  }

  function torsoBlock(center, across, halfWidth, height, taper) {
    // Keep the shoulder/pelvis tilt even when it differs from the spine angle.
    let vertical = unit(cross(cross(across, spine), across));
    if (length(vertical) < .5) vertical = unit(spine);
    return block(move(center, vertical, -height/2), move(center, vertical, height/2),
      across, halfWidth, halfWidth * taper, halfWidth * .56);
  }

  const shoulderWidth = Math.max(length(shoulderLine), bodyLength * .30);
  const hipWidth = Math.max(length(hipLine), shoulderWidth * .48);
  const rib = torsoBlock(move(shoulders, spine, .27), shoulderLine, shoulderWidth * .48, bodyLength * .54, .82);
  const pelvis = torsoBlock(move(shoulders, spine, .93), hipLine, hipWidth * .55, bodyLength * .32, .86);
  const stages = [
    ['흉곽 박스', '어깨선에 맞춰 윗면을 놓고 갈비뼈 아래까지 옆면을 내리세요.',
      '어느 면이 넓게 보이는지 확인하세요. 박스의 두께는 연습을 위한 추정이에요.', rib],
    ['골반 박스', '골반 양끝의 높이를 비교하고 흉곽 아래에 짧은 박스를 놓으세요.',
      '두 박스의 윗면을 비교하면 몸통이 기울거나 비틀린 방향을 읽을 수 있어요.', pelvis]
  ];
  if (joints[0]) {
    const face = joints[0], vertical = unit(difference(shoulders, face));
    const radius = shoulderWidth * .20;
    const jaw=move(face,vertical,radius);
    const head=block(move(face,vertical,-radius*1.4),jaw,shoulderLine,radius,radius*.84,radius*.80);
    if (length(difference(jaw,shoulders))>radius*.25) {
      head.push(...block(jaw,shoulders,shoulderLine,radius*.42,radius*.50,radius*.42));
    }
    stages.push(['머리 덩어리', '코를 기준으로 머리의 기울기와 폭을 잡으세요.',
      '머리와 흉곽 사이에 목이 들어갈 자리를 확인하세요.',
      head]);
  }
  const limbs = [];
  for (const [start, bend, end, width] of [[11,13,15,.11],[12,14,16,.11],[23,25,27,.16],[24,26,28,.16]]) {
    const radius = shoulderWidth * width;
    const [a,b,c] = [start,bend,end].map(i => joints[i]);
    if (a && b && length(difference(a,b)) > 1e-6) limbs.push(...block(a,b,shoulderLine,radius,radius*.75,radius*.80));
    if (b && c && length(difference(b,c)) > 1e-6) limbs.push(...block(b,c,shoulderLine,radius*.75,radius*.48,radius*.53));
  }
  if (limbs.length) stages.push(['팔다리 덩어리', '팔꿈치와 무릎에서 나누고 손발 쪽으로 폭을 좁히세요.',
    '관절 앞뒤의 두 덩어리가 어디에서 꺾이고 겹치는지 비교하세요.', limbs]);
  return stages;
}
