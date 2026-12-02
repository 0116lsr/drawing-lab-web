import { expand, library, photo, selectLesson, settings, demo } from './workspace.mjs';
import { test, expect } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('studio regression', async ({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/classic.html');
 await expect(page.getByRole('link',{name:'드로잉 프랙티스 홈'})).toBeVisible();
 const c=page.locator('#ink');await c.waitFor();const b=await c.boundingBox();
 const client=await page.context().newCDPSession(page);
 async function stroke(force=.5){for(const [type,dx,dy] of [['mousePressed',0,0],['mouseMoved',40,30],['mouseReleased',40,30]])await client.send('Input.dispatchMouseEvent',{type,x:b.x+b.width/2+dx,y:b.y+b.height/2+dy,button:type==='mouseMoved'?'none':'left',buttons:type==='mouseReleased'?0:1,pointerType:'pen',force:type==='mouseReleased'?0:force,clickCount:1});}
 await stroke(.2);await stroke(.8);
 expect(await page.evaluate(()=>strokes.length)).toBe(2);
 expect(await page.evaluate(()=>strokes[1].p[0][2])).toBeGreaterThan(await page.evaluate(()=>strokes[0].p[0][2]));
 await expand(page,'studyTools');await page.locator('#hint').click();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await page.locator('#undo').click();expect(await page.evaluate(()=>strokes.length)).toBe(1);
 await page.locator('#redo').click();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await settings(page,'paperSettings');await page.locator('#rotateR').click();await page.locator('#zoomIn').click();
 expect(await page.evaluate(()=>{let p=[.3,.7],q=xy(p),r=ink.getBoundingClientRect(),v=sample({clientX:r.left+q[0]/dpr,clientY:r.top+q[1]/dpr,pointerType:'pen',pressure:.5});return Math.hypot(v[0]-p[0],v[1]-p[1])})).toBeLessThan(.00001);
 await page.reload();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await demo(page);await page.locator('#play').click();await page.waitForTimeout(900);expect(await page.evaluate(()=>elapsed)).toBeGreaterThan(300);
 expect(await page.evaluate(()=>getComputedStyle(ink).touchAction)).toBe('none');
 expect(errors).toEqual([]);
});

test('curriculum and continuous replay', async ({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/classic.html');
 const options=await page.locator('#lesson option').evaluateAll(nodes=>nodes.map(n=>n.value));
 expect(options).not.toContain('rough');
 for(const id of options){
  await selectLesson(page,id);
  expect(await page.evaluate(()=>data().every(s=>s[3].length&&s[3].every(p=>p.length>=2&&p.every(q=>q.every(Number.isFinite)))))).toBe(true);
  await expect(page.locator('#title')).not.toBeEmpty();
 }
 await selectLesson(page,'line');
 await demo(page,true);await page.locator('#loopAll').check();
 await page.locator('#all').click();
 await page.evaluate(()=>{elapsed=duration-1;lastTime=performance.now()-20});
 await expect.poll(()=>page.evaluate(()=>elapsed)).toBeLessThan(1000);
 expect(await page.evaluate(()=>running)).toBe(true);
 await page.locator('#pause').click();
 expect(await page.evaluate(()=>running)).toBe(false);
 expect(errors).toEqual([]);
});

test('workspace layout and reset',async({page})=>{
 await page.setViewportSize({width:1280,height:800});
 await page.goto('http://127.0.0.1:8000/classic.html');
 const left=page.locator('#splitLeft');await left.focus();await left.press('ArrowRight');
 expect(await page.locator('main').evaluate(e=>e.style.getPropertyValue('--left'))).toBe('86px');
 await page.reload();
 expect(await page.locator('main').evaluate(e=>e.style.getPropertyValue('--left'))).toBe('86px');
 await settings(page,'advancedSettings');await page.locator('#resetLayout').click();
 expect(await page.locator('main').evaluate(e=>e.style.getPropertyValue('--left'))).toBe('76px');
 await page.evaluate(()=>{strokes.push({tool:'draw',width:5,p:[[.4,.4,.5]]});zoom=2});
 await page.locator('#resetAll').click();await page.locator('#closeSettings').click();
 expect(await page.evaluate(()=>[strokes.length,zoom,step,hint])).toEqual([1,1,0,true]);
 await page.locator('summary').filter({hasText:'3D 상자 관찰실'}).click();
 await page.locator('#boxPractice').click();
 expect(await page.evaluate(()=>data().slice(0,3).flatMap(s=>s[3]).length)).toBe(12);
});

test('demo coaching and pen eraser',async({page})=>{
 await page.goto('http://127.0.0.1:8000/classic.html');
 await expect(page.locator('#widthAdvice')).toContainText('2 / 20');
 await settings(page,'brushSettings');await page.locator('#applyWidth').click();
 await expect(page.locator('#width')).toHaveValue('2');
 await page.locator('#focus').click();
 await expect(page.locator('#drawingTools')).toBeHidden();await page.keyboard.press('f');await demo(page,true);
 await page.locator('#all').click();
 await expect(page.locator('#demoCoach')).toContainText('1/1획');
 await expect.poll(()=>page.evaluate(()=>elapsed)).toBeGreaterThan(100);
 expect(await page.evaluate(()=>[penEraser({pointerType:'pen',button:5,buttons:32}),penEraser({pointerType:'pen',button:0,buttons:1}),penEraser({pointerType:'mouse',button:5,buttons:32})])).toEqual([true,false,false]);
});

test('touch history and coaching',async({page})=>{
 await page.goto('http://127.0.0.1:8000/classic.html');
 await page.evaluate(()=>{strokes=[{tool:'draw',width:5,p:[[.4,.4,.5]]}]});
 async function tap(n){await page.evaluate(n=>{for(let i=0;i<n;i++)paper.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:100+i,bubbles:true,clientX:100+i*30,clientY:100}));for(let i=0;i<n;i++)paper.dispatchEvent(new PointerEvent('pointerup',{pointerType:'touch',pointerId:100+i,bubbles:true}))},n)}
 await tap(2);expect(await page.evaluate(()=>strokes.length)).toBe(0);
 await tap(3);expect(await page.evaluate(()=>strokes.length)).toBe(1);
 await demo(page,true);await expect(page.locator('#coachExtra')).toContainText('위치:');
 await page.locator('#coachDetail').uncheck();await expect(page.locator('#coachExtra')).toBeHidden();
 await page.locator('summary').filter({hasText:'3D 상자 관찰실'}).click();
 await page.locator('#boxPractice').click();const key=await page.locator('#lesson').inputValue();
 await page.reload();expect(await page.locator('#lesson option').evaluateAll(o=>o.map(x=>x.value))).toContain(key);
});

test('guided practice from help to saved review', async ({page}) => {
 await page.goto('http://127.0.0.1:8000/classic.html');
 await settings(page);await page.locator('#help').click();
 await page.getByText('직선 첫 단계 시범 보기').click();
 await expect(page.locator('#lesson')).toHaveValue('line');
 await demo(page);await page.locator('#trace').click();
 await page.locator('#practiceMode').click();
 expect(await page.evaluate(()=>hint)).toBe(false);
 await page.locator('#compare').click();
 expect(await page.evaluate(()=>hint)).toBe(true);
 await settings(page,'inputSettings');await page.locator('#penOnly').uncheck();await page.locator('#closeSettings').click();
 const box=await page.locator('#ink').boundingBox();
 await page.mouse.move(box.x+30,box.y+40);await page.mouse.down();
 await page.mouse.move(box.x+120,box.y+40);await page.mouse.up();
 await page.locator('#finishPractice').click();
 await page.getByRole('button',{name:'시작점 확인',exact:true}).click();
 await page.reload();
 await library(page,true);
 const lines=page.locator('.lessonFolder').filter({has:page.locator('summary',{hasText:'선과 타원 · 4개'})});
 if(!await lines.evaluate(folder=>folder.open)) await lines.locator('summary').click();
 await expect(page.getByRole('button',{name:'직선 · 1회 · 시작점 확인',exact:true})).toBeVisible();
 await page.getByText('관찰과 구성 · 5개',{exact:true}).click();
 await page.getByRole('button',{name:'머그잔',exact:true}).click();
 await expect(page.locator('#title')).toHaveText('입구');
 await expect(page.locator('#erase')).toHaveCount(0);
});

test('partial drawing, copying and offline reload', async ({page,context}) => {
 await page.goto('http://127.0.0.1:8000/classic.html');
 await page.locator('#studyTools summary').click();
 await page.locator('#partial').click();
 expect(await page.evaluate(()=>mode)).toBe('partial');
 await page.locator('#copyModel').click();
 await expect(page.locator('#reference')).toBeVisible();
 await page.locator('#extensions').check();
 await page.locator('#practiceMode').click();
 await expect(page.locator('#reference')).toBeHidden();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);
 await page.reload();
 await settings(page);await page.locator('#help').click();
 await expect(page.locator('#guide')).toBeVisible();
});

test('next-day recall uses the saved lesson', async ({page}) => {
 await page.goto('http://127.0.0.1:8000/classic.html');
 await page.evaluate(()=>localStorage.setItem('drawinglab-practice-v1',JSON.stringify({mug:{count:1,note:'방향과 기울기',date:'2020-01-01T00:00:00Z'}})));
 await library(page,true);
 await page.getByRole('button',{name:'머그잔 회상 연습'}).click();
 expect(await page.evaluate(()=>[lesson,hint])).toEqual(['mug',false]);
});

test('phone layout and local photo landmarks', async ({page}) => {
 await page.setViewportSize({width:393,height:852});
 await page.goto('http://127.0.0.1:8000/classic.html');
 const canvas=page.locator('#ink');
 const box=await canvas.boundingBox();
 expect(box.width).toBeGreaterThan(180);expect(box.height).toBeGreaterThan(100);
 await settings(page,'paperSettings');
 await page.locator('#photoFile').setInputFiles('icon-192.png');
 await expect.poll(()=>page.evaluate(()=>Boolean(photoImage))).toBe(true);
 await page.locator('#markPhoto').click();
 await canvas.click({position:{x:80,y:70}});
 await expect(page.locator('#markPhoto')).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>strokes.length)).toBe(0);
 await settings(page,'paperSettings');
 await page.locator('#undoMarker').click();
 await page.locator('#photoClear').click();
 await expect(page.locator('#markPhoto')).toHaveAttribute('aria-pressed','false');
});

test('moving fingers and a palm cannot undo a pen stroke',async({page})=>{
 await page.goto('http://127.0.0.1:8000/classic.html');
 const count=await page.evaluate(()=>{
  strokes=[{tool:'draw',width:3,p:[[.3,.3,.5]]}];
  function event(type,id,x=80,width=12){paper.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,clientX:x,clientY:90,width,height:width}));}
  event('pointerdown',11);event('pointerdown',12);event('pointermove',11,140);event('pointerup',11);event('pointerup',12);
  event('pointerdown',21,80,80);event('pointerdown',22);event('pointerup',21);event('pointerup',22);
  return strokes.length;
 });
 expect(count).toBe(1);
});

test('real model extracts a reference photo and saves its lesson',async({page})=>{
 test.setTimeout(120000);
 await page.goto('http://127.0.0.1:8000/classic.html');
 await photo(page);
 await page.locator('#poseFile').setInputFiles(join(tmpdir(),'drawinglab-test-pose.jpg'));
 await page.locator('#extractPose').click();
 await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:90000});
 await page.locator('#joint').selectOption('11');
 await page.locator('#poseCanvas').click({position:{x:130,y:90}});
 await page.locator('#usePose').click();
 await expect(page.locator('#title')).toHaveText('몸의 흐름');
 const id=await page.locator('#lesson').inputValue();
 expect(await page.evaluate(()=>data().length)).toBe(4);
 await page.reload();
 await expect(page.locator('#lesson')).toHaveValue(id);
 await selectLesson(page,'line');
 await library(page,true);
 await page.getByText('내 동세 · 1개',{exact:true}).click();
 await page.getByRole('button',{name:'내 동세 1',exact:true}).click();
 await expect(page.locator('#lesson')).toHaveValue(id);
});

test('manual gesture lesson works when AI is unavailable',async({page})=>{
 await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
 await page.goto('http://127.0.0.1:8000/classic.html');
 await photo(page);
 await page.locator('#poseFile').setInputFiles('icon-192.png');
 await page.locator('#extractPose').click();
 await expect(page.locator('#poseMessage')).toContainText('직접 찍어');
 for(const [id,x,y] of [['11',65,60],['12',115,55],['23',75,110],['24',112,115]]){
  await page.locator('#joint').selectOption(id);
  await page.locator('#poseCanvas').click({position:{x,y}});
 }
 await page.locator('#usePose').click();
 expect(await page.evaluate(()=>data().map(s=>s[0]))).toEqual(['몸의 흐름','어깨와 골반','입체 적용 · 몸통을 감싸기']);
});

test('analyzes the Apollo drawing and offers an identified teaching overlay',async({page})=>{
 test.setTimeout(120000);
 await page.goto('http://127.0.0.1:8000/classic.html');
 await photo(page);
 await page.locator('#poseExample').click();
 await page.locator('#extractPose').click();
 await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:45000});
 await expect(page.locator('#usePose')).toBeEnabled();
 await page.locator('#usePose').click();
 const savedPoints=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('drawinglab-image-poses-v1')).at(-1).points);
 const estimated=await savedPoints();
 await photo(page);
 await page.locator('#sampleMarks').click();
 await expect(page.locator('#poseMessage')).toContainText('해설자가');
 await page.locator('#usePose').click();
 await expect(page.locator('#title')).toHaveText('몸의 흐름');
 const reference=await savedPoints(), ids=Object.keys(estimated);
 const distance=id=>Math.hypot(estimated[id][0]-reference[id][0],estimated[id][1]-reference[id][1]);
 // Coordinates are expressed as fractions of the long side of this particular plate.
 expect(ids.length).toBeGreaterThanOrEqual(9);
 expect(ids.reduce((sum,id)=>sum+distance(id),0)/ids.length).toBeLessThan(.065);
 expect(Math.max(...[11,12,23,24].map(distance))).toBeLessThan(.09);
});

test('surface construction transfers from the foundation into each applied lesson', async ({page})=>{
 await page.goto('http://127.0.0.1:8000/classic.html');
 await library(page,true);
 await page.getByRole('button',{name:'유기적 입체 기초 열기'}).click();
 await expect(page.locator('#lesson')).toHaveValue('form');
 for(const id of ['leaf','beetle','fish','mug','bus','gesture','lean','run','seated']){
  await selectLesson(page,id);
  await page.locator('#steps button').filter({hasText:'입체 적용'}).click();
  await demo(page);await page.locator('#play').click();
  expect(await page.evaluate(()=>timeline.length)).toBeGreaterThan(0);
  await expect(page.locator('#title')).toContainText('입체 적용');
 }
});

test('every lesson has a section study and perspective and rotation use independent controls',async({page})=>{
 await page.goto('http://127.0.0.1:8000/classic.html');
 expect(await page.evaluate(()=>Object.entries(L).filter(([,s])=>!s.some(stage=>stage[0].startsWith('입체 적용'))).map(([k])=>k))).toEqual([]);
 await selectLesson(page,'line');
 await page.locator('#steps button').last().click();
 await expect(page.locator('#perspectiveGuides')).toBeDisabled();
 await selectLesson(page,'twoPoint');
 await expect(page.locator('#perspectiveGuides')).toBeDisabled();
 await page.locator('#steps button').nth(1).click();
 await expect(page.locator('#perspectiveGuides')).toBeEnabled();
 const before=await page.evaluate(()=>model.toDataURL());
 await expand(page,'studyTools');await page.locator('#perspectiveGuides').uncheck();
 expect(await page.evaluate(()=>model.toDataURL())).not.toBe(before);
 await settings(page,'paperSettings');await page.locator('#rotateR').click();await page.locator('#zoomIn').click();
 await page.locator('#resetAngle').click();await page.locator('#closeSettings').click();
 expect(await page.evaluate(()=>[angle,zoom])).toEqual([0,1.25]);
 await page.locator('summary').filter({hasText:'3D 상자 관찰실'}).click();
 await page.locator('#boxYaw').focus();await page.locator('#boxYaw').press('End');
 await page.locator('#boxDefault').click();
 await expect(page.locator('#boxYaw')).toHaveValue('35');
 await expect(page.locator('#boxPitch')).toHaveValue('20');
 await page.locator('#boxPractice').click();
 await expect(page.locator('#steps button').last()).toContainText('입체 적용');
});

test('phone practice uses the full width and keeps tablet controls available',async({page})=>{
 await page.setViewportSize({width:360,height:740});
 await page.goto('http://127.0.0.1:8000/classic.html');
 const canvas=page.locator('#ink');
 const r=await canvas.boundingBox();expect(r.width).toBeGreaterThan(340);expect(r.height).toBeGreaterThan(500);
 await expect(page.locator('#penOnly')).not.toBeChecked();
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+55,y:r.y+50}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x+95,y:r.y+80}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 expect(await page.evaluate(()=>strokes.length)).toBe(1);
 await page.locator('#undo').click();expect(await page.evaluate(()=>strokes.length)).toBe(0);
 await page.locator('#redo').click();
 await settings(page,'paperSettings');await page.locator('#resetAngle').click();await page.locator('#closeSettings').click();
 await page.locator('#phoneDemo').click();await page.locator('#all').click();
 await expect(page.locator('#demoPanel')).toBeHidden();
 await settings(page);await page.locator('#help').click();
 await expect(page.locator('#guide')).toBeVisible();await page.locator('#closeGuide').click();
 await page.setViewportSize({width:812,height:375});
 expect((await canvas.boundingBox()).height).toBeGreaterThan(200);
 await page.setViewportSize({width:820,height:1180});
 await expect(page.locator('#openSettings')).toBeVisible();await expect(page.locator('#lessonPanel')).toBeVisible();
 await demo(page);await expect(page.locator('#all')).toBeVisible();
});
