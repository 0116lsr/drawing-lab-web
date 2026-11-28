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
    $('practiceMode').click();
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
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
