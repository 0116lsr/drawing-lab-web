(() => {
  const reference = $('reference');
  const ctx = reference.getContext('2d');
  function drawReference() {
    ctx.fillStyle = '#faf7ee';
    ctx.fillRect(0, 0, reference.width, reference.height);
    ctx.strokeStyle = '#384455';
    ctx.lineWidth = 2;
    for (const stage of data()) {
      for (const points of stage[3]) {
        ctx.beginPath();
        points.forEach(([x,y],i) => ctx[i ? 'lineTo' : 'moveTo'](x*reference.width,y*reference.height));
        ctx.stroke();
      }
    }
  }
  $('partial').onclick = () => {
    stop();
    mode = 'partial';
    hint = true;
    $('hint').classList.add('on');
    reference.hidden = true;
    renderModel();
    $('status').textContent = '앞 단계만 표시 · '+data()[step][0]+' 직접 채우기';
  };
  $('copyModel').onclick = () => {
    if(hint)$('practiceMode').click();
    drawReference();
    reference.hidden = false;
    $('status').textContent = '옆의 완성 예시를 보고 종이에 그려 보세요';
  };
  for (const id of ['practiceMode','trace','compare','all','play','resetAll']) {
    $(id).addEventListener('click', () => {reference.hidden = true;});
  }
  $('lesson').addEventListener('change', () => { reference.hidden = true; });
  const renderBaseInk = drawInk;
  drawInk = function() {
    renderBaseInk();
    if (!$('extensions').checked) return;
    g.save();
    g.setLineDash([5*dpr,5*dpr]);
    g.strokeStyle = '#287282';
    g.lineWidth = dpr;
    for (const stroke of strokes) {
      if (stroke.tool !== 'draw' || stroke.p.length < 2) continue;
      const first = stroke.p[0], end = stroke.p.at(-1);
      const dx = end[0]-first[0], dy = end[1]-first[1];
      const length = Math.hypot(dx,dy);
      if (length < .045 || stroke.p.some(p => Math.abs(dx*(p[1]-first[1])-dy*(p[0]-first[0]))/length > length*.08)) continue;
      for (const [point,direction] of [[first,-1],[end,1]]) {
        g.beginPath();
        g.moveTo(...xy(point));
        g.lineTo(...xy([point[0]+direction*dx/length*2,point[1]+direction*dy/length*2]));
        g.stroke();
      }
    }
    g.restore();
  };
  $('extensions').onchange = drawInk;
  $('resetAll').addEventListener('click', () => {
    $('extensions').checked = false;
    $('coachDetail').checked = $('touchHistory').checked = true;
    redraw();
  });
  // The Android preview serves its offline files directly from the installed APK.
  if ('serviceWorker' in navigator && window.isSecureContext && location.hostname !== 'appassets.androidplatform.net') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();

// Mark observed landmarks on the reference layer in canvas coordinates.
(() => {
  let marking = false;
  let points = [];
  const original = drawPhoto;
  function setMarking(value) {
    marking = value;
    $('markPhoto').classList.toggle('on', value);
    $('markPhoto').setAttribute('aria-pressed', String(value));
  }
  drawPhoto = function() {
    original();
    if (!photoImage || !$('photoVisible').checked) return;
    const ctx = $('photo').getContext('2d');
    ctx.save();
    ctx.fillStyle = '#993b1f';
    ctx.font = 'bold '+14*dpr+'px system-ui';
    points.forEach((point,i) => {
      const [x,y] = xy(point);
      ctx.beginPath(); ctx.arc(x,y,4*dpr,0,Math.PI*2); ctx.fill();
      ctx.fillText(String(i+1),x+6*dpr,y-4*dpr);
    });
    ctx.restore();
  };
  $('markPhoto').onclick = () => {
    if (!photoImage) { $('status').textContent = '먼저 참고 사진을 선택하세요'; return; }
    $('photoVisible').checked = true;
    setMarking(!marking); drawPhoto();
    $('status').textContent = marking ? '사진에서 어깨·골반처럼 비교할 위치를 누르세요. 버튼을 다시 누르면 그리기로 돌아가요.' : '기준점 입력 종료';
  };
  ink.addEventListener('pointerdown',event => {
    if (!marking || penEraser(event) || !event.isPrimary) return;
    event.preventDefault(); event.stopImmediatePropagation();
    points.push(sample(event)); drawPhoto();
  },true);
  $('undoMarker').onclick = () => {points.pop();drawPhoto();};
  for (const [id,event] of [['photoClear','click'],['photoFile','change'],['resetAll','click']]) {
    $(id).addEventListener(event, () => {points=[];setMarking(false);drawPhoto();});
  }
})();
