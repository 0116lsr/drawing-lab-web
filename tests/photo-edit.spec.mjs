import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const studio='http://127.0.0.1:8000/classic.html?tool=';
const records=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('drawinglab-image-poses-v1')));

async function canvasFrame(page) {
  const canvas=page.locator('#poseCanvas');
  await canvas.evaluate(c=>c.scrollIntoView({block:'center'}));
  const {x,y,width,height}=await canvas.boundingBox();
  return {at:(u,v)=>[x+width*u,y+height*v],width,height};
}

async function drag(page,from,to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to,{steps:6});
  await page.mouse.up();
}

async function uploadDrawing(page,subject) {
  const png=await page.evaluate(subject=>{
    const c=document.createElement('canvas');c.width=400;c.height=300;
    const p=c.getContext('2d');p.fillStyle='#fafafa';p.fillRect(0,0,400,300);p.fillStyle='#293541';
    if(subject==='pair'){
      p.fillRect(30,70,145,125);
      p.beginPath();p.arc(305,155,49,0,2*Math.PI);p.fill();
    }else if(subject==='bottle'){
      p.translate(200,150);p.rotate(.34);
      p.fillRect(-17,-104,34,64);p.fillRect(-45,-40,90,138);
    }else if(subject==='cat' || subject==='roundHead'){
      p.beginPath();p.ellipse(200,178,84,66,0,0,Math.PI*2);p.fill();
      if(subject==='cat'){
        for(const [a,b,c] of [[[119,155],[119,70],[170,119]],[[230,119],[282,75],[281,158]]]){
          p.beginPath();p.moveTo(...a);p.lineTo(...b);p.lineTo(...c);p.fill();
        }
      }
    }else if(subject==='quadruped' || subject==='quadrupedRight'){
      if(subject==='quadrupedRight'){p.translate(400,0);p.scale(-1,1);}
      p.fillRect(94,80,196,78);p.fillRect(62,59,62,64);
      for(const x of [107,142,229,265])p.fillRect(x,145,14,88);
      p.fillRect(54,232,257,2);
    }
    return c.toDataURL().split(',')[1];
  },subject);
  await page.locator('#poseFile').setInputFiles({name:subject+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await expect(page.locator('#addForm')).toBeEnabled();
}

test('pick and drag a visible joint, click to relocate it, and cancel a second drag',async({page})=>{
  await page.setViewportSize({width:1120,height:960});
  await page.goto(studio+'pose');
  await page.locator('#poseExample').click();await page.locator('#sampleMarks').click();
  const canvas=page.locator('#poseCanvas'), joint=page.locator('#joint');
  const frame=await canvasFrame(page);
  await drag(page,frame.at(.363,.179),frame.at(.46,.25));
  await expect(joint).toHaveValue('11');
  await page.mouse.click(...frame.at(.46,.25));
  await page.mouse.click(...frame.at(.67,.31));
  await page.mouse.move(...frame.at(.159,.254));await page.mouse.down();
  await expect(joint).toHaveValue('12');
  const start=await canvas.evaluate(c=>c.toDataURL());
  await page.mouse.move(...frame.at(.24,.46),{steps:5});
  expect(await canvas.evaluate(c=>c.toDataURL())).not.toBe(start);
  await canvas.dispatchEvent('pointercancel',{pointerId:1,pointerType:'mouse',isPrimary:true});
  await page.mouse.up();
  expect(await canvas.evaluate(c=>c.toDataURL())).toBe(start);
  const [w,h]=await canvas.evaluate(c=>[c.width,c.height]);
  await page.locator('#usePose').click();
  const [saved]=await records(page),side=Math.max(w,h);
  expect(saved.points[11][0]).toBeCloseTo(.5+.17*w/side,2);
  expect(saved.points[11][1]).toBeCloseTo(.5-.19*h/side,2);
  expect(saved.points[12][0]).toBeCloseTo(.5+(.159-.5)*w/side,6);
  expect(saved.points[12][1]).toBeCloseTo(.5+(.254-.5)*h/side,6);
});

test('a finger can move an existing joint on a narrow screen',async({page,context})=>{
  await page.setViewportSize({width:390,height:800});
  await page.goto(studio+'pose');await page.locator('#poseExample').click();
  await page.locator('#sampleMarks').click();
  const frame=await canvasFrame(page),session=await context.newCDPSession(page);
  const touch=(type,point)=>session.send('Input.dispatchTouchEvent',{type,
    touchPoints:point?[{x:point[0],y:point[1],id:0}]:[]});
  await touch('touchStart',frame.at(.518,.386));
  await touch('touchMove',frame.at(.59,.51));await touch('touchEnd');
  await expect(page.locator('#joint')).toHaveValue('23');
  const [w,h]=await page.locator('#poseCanvas').evaluate(c=>[c.width,c.height]);
  await page.locator('#usePose').click();
  const [saved]=await records(page);
  expect(saved.points[23][0]).toBeCloseTo(.5+.09*w/Math.max(w,h),2);
  expect(saved.points[23][1]).toBeCloseTo(.5+.01*h/Math.max(w,h),2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('analyze only the selected person and preserve their joints when switching back to the whole sheet',async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:1120,height:960});await page.goto(studio+'pose');
  const photo=await readFile(join(tmpdir(),'drawinglab-test-pose.jpg'));
  const sheet=await page.evaluate(async jpg=>{
    const source=new Image();source.src='data:image/jpeg;base64,'+jpg;await source.decode();
    const w=360,h=Math.round(w*source.height/source.width);
    const c=document.createElement('canvas');c.width=w*2+40;c.height=h+24;
    const p=c.getContext('2d');p.fillStyle='white';p.fillRect(0,0,c.width,c.height);
    p.drawImage(source,10,12,w,h);p.drawImage(source,w+30,12,w,h);
    return c.toDataURL().split(',')[1];
  },photo.toString('base64'));
  await page.locator('#poseFile').setInputFiles({name:'two-people.png',mimeType:'image/png',buffer:Buffer.from(sheet,'base64')});
  await page.locator('#selectArea').click();
  const frame=await canvasFrame(page);await drag(page,frame.at(.50,.005),frame.at(.997,.995));
  await expect(page.locator('#zoomArea')).toHaveAttribute('aria-pressed','true');
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:90000});
  await page.locator('#usePose').click();
  await page.locator('#poseLab').click();await page.locator('#fullArea').click();
  await page.locator('#usePose').click();
  const [detail,whole]=await records(page);
  const ids=Object.keys(detail.points);
  expect(ids).toEqual(Object.keys(whole.points));
  expect(ids.every(i=>whole.points[i][0]>.5)).toBe(true);
  const span=p=>Math.max(...ids.map(i=>p[i][0]))-Math.min(...ids.map(i=>p[i][0]));
  expect(span(detail.points)).toBeGreaterThan(1.85*span(whole.points));
  expect(detail.depths[11]).toBeCloseTo(whole.depths[11]*span(detail.points)/span(whole.points),5);
  await page.locator('#poseLab').click();
  const canvas=page.locator('#poseCanvas'),[w,h]=await canvas.evaluate(c=>[c.width,c.height]);
  const original=await canvasFrame(page),[x,y]=whole.points[11];
  await page.mouse.click(...original.at(x,.5+(y-.5)*w/h));
  await expect(page.locator('#joint')).toHaveValue('11');
});

test('isolating different objects changes the shapes, and a zoomed study reopens offline',async({page,context})=>{
  const external=[];
  page.on('request',r=>{if(r.url().startsWith('https://'))external.push(r.url());});
  await page.setViewportSize({width:1120,height:960});await page.goto(studio+'forms');
  await expect(page.locator('#poseGesture')).toBeHidden();
  await uploadDrawing(page,'pair');await page.locator('#formProfile').selectOption('object');
  const propose=page.locator('#proposeForms');
  await propose.click();await expect(page.locator('#formKind')).toHaveValue('box');
  await page.locator('#selectArea').click();
  let frame=await canvasFrame(page);
  await drag(page,frame.at(.60,.26),frame.at(.925,.77));
  await expect(page.locator('#zoomArea')).toHaveAttribute('aria-pressed','true');
  await propose.click();await expect(page.locator('#formKind')).toHaveValue('sphere');
  // The ball is at the centre of the zoomed view, far from its position in the original.
  frame=await canvasFrame(page);await page.mouse.click(...frame.at(.5,.5));
  await expect(page.locator('#formList')).toHaveValue('0');
  await page.locator('#usePose').click();
  const [saved]=await records(page);
  expect(saved.mode).toBe('forms');expect(saved.forms).toHaveLength(1);
  expect(Object.keys(saved).sort()).toEqual(['forms','id','mode','name']);
  const sphere=saved.forms[0];
  expect(sphere.x).toBeCloseTo(.5,6);expect(sphere.y).toBeCloseTo(.5,6);
  expect(sphere.rx).toBeCloseTo(sphere.ry,7);
  const geometry=await page.evaluate(()=>data());
  // The drawing lesson fits the visible polyline, including the rotation of its sampled points.
  const outline=geometry[0][3][0];
  const extent=axis=>Math.max(...outline.map(p=>p[axis]))-Math.min(...outline.map(p=>p[axis]));
  expect(Math.max(extent(0),extent(1))).toBeCloseTo(.88,6);
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);await page.reload();
  await expect(page.locator('#lesson')).toHaveValue(saved.id);
  expect(await page.evaluate(()=>data())).toEqual(geometry);
  await page.locator('#courseMap').click();
  await expect(page.getByText('내 동물·사물 도형 · 1개',{exact:true})).toBeVisible();
  expect(external).toEqual([]);
});

test('a new tilted bottle, animal head and four-legged silhouette produce different studies',async({page})=>{
  await page.goto(studio+'forms');
  await uploadDrawing(page,'bottle');await page.locator('#formProfile').selectOption('object');
  await page.locator('#proposeForms').click();
  await expect(page.locator('#formList option')).toHaveCount(2);
  await page.locator('#usePose').click();
  const [bottle]=await records(page);
  expect(bottle.forms.map(f=>f.kind)).toEqual(['cylinder','cylinder']);
  expect(bottle.forms[0].rx).toBeGreaterThan(1.7*bottle.forms[1].rx);
  expect(bottle.forms[0].angle).toBeCloseTo(.34,1);
  await page.locator('#poseLab').click();
  await uploadDrawing(page,'cat');await page.locator('#formProfile').selectOption('face');
  await page.locator('#proposeForms').click();await page.locator('#usePose').click();
  const cat=(await records(page)).at(-1);
  expect(cat.forms.map(f=>f.label)).toEqual(['머리','왼쪽 귀','오른쪽 귀','주둥이']);
  expect(cat.forms[1].x).toBeLessThan(cat.forms[2].x);
  await page.locator('#poseLab').click();await uploadDrawing(page,'quadruped');
  await page.locator('#formProfile').selectOption('quadruped');await page.locator('#proposeForms').click();
  await page.locator('#usePose').click();
  const animal=(await records(page)).at(-1),legs=animal.forms.filter(f=>f.label.startsWith('다리'));
  expect(legs).toHaveLength(4);
  expect(legs.every(f=>f.kind==='cylinder' && f.ry>f.rx*2)).toBe(true);
  expect(new Set(legs.map(f=>f.x)).size).toBe(4);
});

test('ears need a visible tip and the chosen head direction follows a mirrored animal',async({page})=>{
  await page.goto(studio+'forms');await uploadDrawing(page,'roundHead');
  await page.locator('#proposeForms').click();
  expect(await page.locator('#formList option').allTextContents()).toHaveLength(2);
  await expect(page.locator('#formList')).not.toContainText('귀');
  await uploadDrawing(page,'quadrupedRight');
  await expect(page.locator('#usePose')).toBeDisabled();
  await page.locator('#formProfile').selectOption('quadruped');await page.locator('#formFacing').selectOption('right');
  await page.locator('#proposeForms').click();await page.locator('#usePose').click();
  const [record]=await records(page);
  expect(record.forms.find(f=>f.label==='머리').x).toBeGreaterThan(record.forms.find(f=>f.label==='골반').x);
  expect(record.forms.filter(f=>f.label.startsWith('다리'))).toHaveLength(4);
});

test('changing subjects while human AI loads keeps the new study editable',async({page})=>{
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  const bundle='**/vision_bundle.mjs';
  await page.route(bundle,async route=>{await hold;await route.abort();});
  await page.goto(studio+'pose');await page.locator('#poseExample').click();
  const request=page.waitForRequest(bundle);await page.locator('#extractPose').click();await request;
  await page.locator('#formSubject').check();await uploadDrawing(page,'pair');
  await page.locator('#formProfile').selectOption('object');
  const finished=page.waitForEvent('requestfailed',r=>r.url().endsWith('/vision_bundle.mjs'));
  release();await finished;
  await page.locator('#proposeForms').click();
  await expect(page.locator('#poseMessage')).toContainText('초안 1개');
  await expect(page.locator('#poseGesture')).toBeHidden();await page.locator('#usePose').click();
  expect((await records(page))[0].mode).toBe('forms');
});

test('build shapes on a blank image, move a covered shape, resize, rotate, and undo',async({page})=>{
  await page.setViewportSize({width:1120,height:960});await page.goto(studio+'forms');
  await uploadDrawing(page,'blank');await page.locator('#proposeForms').click();
  await expect(page.locator('#poseMessage')).toContainText('윤곽을 구분하기 어려워요');
  await expect(page.locator('#usePose')).toBeDisabled();
  await page.locator('#addForm').click();
  await page.locator('#formTurn').focus();await page.locator('#formTurn').press('Home');
  await page.locator('#addForm').click();
  const kind=page.locator('#formKind'), list=page.locator('#formList');
  const previews=new Set();
  for(const value of ['sphere','ellipsoid','cylinder','box','cone','wedge']){
    await kind.selectOption(value);
    // A sphere and a newly chosen ellipsoid can have identical proportions.
    previews.add(await page.locator('#poseCanvas').evaluate(c=>c.toDataURL()));
  }
  expect(previews.size).toBeGreaterThanOrEqual(5);
  await list.selectOption('0');
  const frame=await canvasFrame(page);
  await drag(page,frame.at(.5,.5),frame.at(.26,.50));
  await expect(list).toHaveValue('0');
  await page.mouse.click(...frame.at(.5,.5));
  await expect(list).toHaveValue('1');
  // The uploaded drawing is 400 by 300 pixels and the new solid's radius is 42.
  await drag(page,frame.at(.5+42/400,.5+42/300),frame.at(.5+68/400,.5+42/300));
  const rotationGrip=frame.at(.5,.5-42/300);
  await drag(page,[rotationGrip[0],rotationGrip[1]-15],frame.at(.75,.5));
  await page.locator('#removeForm').click();await expect(list.locator('option')).toHaveCount(1);
  await page.locator('#undoForm').click();await expect(list.locator('option')).toHaveCount(2);
  await page.locator('#usePose').click();
  const [study]=await records(page),[sphere,wedge]=study.forms;
  expect(sphere.x).toBeLessThan(wedge.x);expect(sphere.turn).toBe(-.85);
  expect(wedge.kind).toBe('wedge');expect(wedge.rx/wedge.ry).toBeCloseTo(68/42,1);
  expect(wedge.angle).toBeCloseTo(Math.PI/2,1);
  expect(await page.locator('#steps button').count()).toBe(2);
});
