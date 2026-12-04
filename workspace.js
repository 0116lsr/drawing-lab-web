(() => {
  const compact = matchMedia('(max-width:650px), (orientation:landscape) and (max-height:480px) and (max-width:950px)');
  const tabletPen = matchMedia('(pointer:coarse) and (min-width:651px)');
  const key = 'drawinglab-workspace-v1';
  const settings = $('settingsDialog');
  let preferences = {};
  let mobilePanel = '';
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && typeof saved === 'object') preferences = saved;
  } catch {}

  function persist() {
    try { localStorage.setItem(key, JSON.stringify(preferences)); } catch {}
  }
  function defaults() {
    return {
      showHistory:true, useKeys:true, touchHistory:true, penOnly:tabletPen.matches && !compact.matches,
      twoFingerAction:'undo', threeFingerAction:'redo', width:'5', color:'#252a30', curve:'1',
      coachDetail:true, opacity:'35', edgeStyle:'dash', perspectiveGuides:false, extensions:false
    };
  }
  function readControls() {
    for (const [id,fallback] of Object.entries(defaults())) {
      const input = $(id);
      const value = preferences[id];
      if (typeof fallback === 'boolean') input.checked = typeof value === 'boolean' ? value : fallback;
      else {
        input.value = typeof value === 'string' ? value : fallback;
        if (!input.value) input.value = fallback;
      }
    }
  }
  function updatePanels() {
    const phone = compact.matches, focus = document.body.classList.contains('focus');
    const lesson = phone ? mobilePanel === 'lesson' : preferences.showLesson !== false;
    const demo = phone ? mobilePanel === 'demo' : preferences.showDemo === true;
    $('showLesson').checked = lesson;
    $('showDemo').checked = demo;
    $('lessonPanel').hidden = !lesson || focus;
    $('demoPanel').hidden = !demo || focus;
    $('phoneLesson').setAttribute('aria-expanded', String(!$('lessonPanel').hidden));
    $('phoneDemo').setAttribute('aria-expanded', String(!$('demoPanel').hidden));
    $('historyTools').hidden = !$('showHistory').checked;
    document.body.classList.toggle('withoutLesson', $('lessonPanel').hidden);
    $('focus').setAttribute('aria-pressed', String(focus));
    $('focus').textContent = focus ? '집중 모드 해제' : '집중 모드';
    $('twoFingerAction').disabled = $('threeFingerAction').disabled = !$('touchHistory').checked;
  }
  function selectPanel(name, open) {
    document.body.classList.remove('focus');
    if (compact.matches) {
      if (open) mobilePanel = name;
      else if (mobilePanel === name) mobilePanel = '';
      preferences.mobilePanel = mobilePanel;
    } else {
      preferences[name === 'lesson' ? 'showLesson' : 'showDemo'] = open;
    }
    persist();
    updatePanels();
  }
  for (const [name,button,checkbox] of [['lesson','phoneLesson','showLesson'],['demo','phoneDemo','showDemo']]) {
    $(button).onclick = () => selectPanel(name, !$(checkbox).checked);
    $(checkbox).onchange = () => selectPanel(name, $(checkbox).checked);
  }
  for (const id of Object.keys(defaults())) {
    const input = $(id);
    input.addEventListener('change', () => {
      preferences[id] = input.type === 'checkbox' ? input.checked : input.value;
      persist();
      updatePanels();
    });
  }
  $('applyWidth').onclick = () => {
    $('width').value = recommendedWidth(step);
    $('width').dispatchEvent(new Event('change'));
  };

  $('openSettings').onclick = () => settings.showModal();
  $('closeSettings').onclick = () => settings.close();
  $('help').addEventListener('click', () => settings.close(), true);
  $('markPhoto').addEventListener('click', () => { if (photoImage) settings.close(); });
  $('focus').onclick = () => {
    document.body.classList.toggle('focus');
    if (settings.open) settings.close();
    updatePanels();
    ink.focus({preventScroll:true});
  };
  function returnToPaper() {
    if (compact.matches && mobilePanel) selectPanel(mobilePanel,false);
  }
  for (const id of ['play','all','trace','compare','practiceMode','partial']) $(id).addEventListener('click',returnToPaper);
  $('steps').addEventListener('click',returnToPaper);

  function adapt() {
    document.body.classList.toggle('phoneLayout',compact.matches);
    mobilePanel = ['lesson','demo'].includes(preferences.mobilePanel) ? preferences.mobilePanel : '';
    if (typeof preferences.penOnly !== 'boolean') $('penOnly').checked = defaults().penOnly;
    updatePanels();
  }
  $('resetAll').addEventListener('click', () => {
    if (pid !== null) return;
    preferences = {};
    persist();
    readControls();
    adapt();
    redraw();
  });
  document.addEventListener('keydown', event => {
    if (!$('useKeys').checked || event.isComposing || event.defaultPrevented || event.altKey ||
        document.querySelector('dialog[open]') || pid !== null ||
        event.target.closest?.('input,select,textarea,[contenteditable]:not([contenteditable=false])')) return;
    const letter = event.code || event.key;
    let action;
    if (event.ctrlKey || event.metaKey) {
      if (letter === 'KeyZ' || event.key.toLowerCase() === 'z') action = event.shiftKey ? 'redo' : 'undo';
      else if (event.ctrlKey && !event.shiftKey && (letter === 'KeyY' || event.key.toLowerCase() === 'y')) action = 'redo';
    } else if (!event.shiftKey) action = {KeyB:'draw',KeyH:'pan',KeyF:'focus'}[letter];
    if (!action) return;
    event.preventDefault();
    if (event.repeat) return;
    if (action === 'undo' || action === 'redo') changeHistory(action);
    else $(action).click();
  });
  compact.addEventListener('change',adapt);
  tabletPen.addEventListener('change',adapt);
  readControls();
  adapt();
  renderModel();
})();

document.getElementById('legacyNative').hidden = location.hostname !== 'appassets.androidplatform.net';
