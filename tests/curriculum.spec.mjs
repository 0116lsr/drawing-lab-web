import { expand, library, selectLesson, photo, demo } from './workspace.mjs';
import { test, expect } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home='http://127.0.0.1:8000/';

for(const [course,ids] of [['선과 입체',['ghost','funnel','twoPoint','form']],['투시와 단면',['perspective','threePoint','cylinder']],['관찰과 형태 구성',['leaf','beetle','mug']],['인체와 동세',['run','lean','photo-boxes']],['빛과 명암',['valueBox','valueCylinder']]]) {
  test(course+' 과제를 직접 그리고 기록한 뒤 돌아온다', async({page})=>{
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(home);await library(page);
    await page.getByRole('button',{name:course,exact:true}).click();
    for(const [index,id] of ids.entries()){
      await page.locator('#drillList button').nth(index).click();
      expect(new URL(await page.locator('#startDrill').evaluate(a=>a.href)).searchParams.get('exercise')).toBe(id);
      if(id==='twoPoint'){
        const image=()=>page.locator('#space').evaluate(c=>c.toDataURL());
        const withGuides=await image();await expand(page,'projectionSettings');
        await page.locator('#convergence').click();
        expect(await image()).not.toBe(withGuides);
      }
      await page.locator('#startDrill').click();
      if(id==='photo-boxes'){
        await expect(page.locator('#poseBoxes')).toBeChecked();
        await page.locator('#poseExample').click();
        await page.locator('#sampleMarks').click();
        await page.locator('#usePose').click();
        await expect(page.locator('#title')).toHaveText('흉곽 박스');
      }else{
        await expect(page.locator('#lesson')).toHaveValue(['mug','twoPoint','threePoint'].includes(id) ? id : 'drill3d_'+id);
        await expect(page.locator('#paperHint')).toBeVisible();
      }
      await expect(page.locator('#studioAssignment')).toBeVisible();
      const steps=page.locator('#steps button');
      for(let i=0;i<await steps.count();i++) {
        await steps.nth(i).click();
        await expect(page.locator('#title')).not.toBeEmpty();
      }
      await page.locator('#practiceMode').click();
      await expect(page.locator('#penOnly')).not.toBeChecked();
      const paper=await page.locator('#ink').boundingBox();
      await page.mouse.move(paper.x+paper.width*.35,paper.y+paper.height*.35);
      await page.mouse.down();
      await page.mouse.move(paper.x+paper.width*.63,paper.y+paper.height*.54,{steps:5});
      await page.mouse.up();
      await demo(page);await page.locator('#compare').click();
      await page.locator('#finishPractice').click();
      await page.getByRole('button',{name:'방향과 기울기',exact:true}).click();
      await page.locator('#courseHome').click();
      await expect(page.locator('#courseProgress')).toHaveText((index+1)+' / '+ids.length+'개 연습');
      await expect(page.locator('#drillList button').nth(index)).toContainText('연습함');
    }
    await page.reload();await library(page);
    await expect(page.locator('.doneMark')).toHaveCount(ids.length);
    expect(errors).toEqual([]);
  });
}

test('a rotated 3D view reopens as the same drawing lesson offline',async({page,context})=>{
  await page.goto(home+'?exercise=twoPoint');await library(page);await expand(page,'projectionSettings');
  await page.locator('#space').press('ArrowRight');
  await page.locator('#space').press('ArrowUp');
  await page.locator('#perspective').selectOption('0.30');
  const params=new URL(await page.locator('#drawView').evaluate(a=>a.href)).searchParams;
  await page.locator('#drawView').click();
  await expect(page.locator('#title')).toHaveText('높이 모서리');
  const id=await page.locator('#lesson').inputValue();
  expect(id).toBe('twoPoint');
  const ratio=await page.evaluate(()=>{const [a,b]=data()[0][3][0];return (a[1]-b[1])/(a[0]-b[0]);});
  const yaw=Number(params.get('yaw')),pitch=Number(params.get('pitch'));
  // Independently project the two endpoints of the first X edge.
  function project(x){
    const u=x*Math.cos(yaw)+.65*Math.sin(yaw), z=x*Math.sin(yaw)-.65*Math.cos(yaw);
    const v=-.65*Math.cos(pitch)-z*Math.sin(pitch);
    const k=1/(1-.30*(-.65*Math.sin(pitch)+z*Math.cos(pitch)));
    return [u*k,-v*k];
  }
  const [a,b]=[-.65,.65].map(project);
  expect(ratio).toBeCloseTo((a[1]-b[1])/(a[0]-b[0]),6);
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#lesson')).toHaveValue(id);
  expect(await page.locator('#lesson option').evaluateAll(options=>options.filter(o=>o.value.startsWith('view_')).length)).toBe(0);
  await library(page,true);
  await page.locator('#closeLibrary').click();
  await page.locator('#courseHome').click();
  await expect(page.locator('#drillTitle')).toHaveText('두 방향으로 모이는 상자');
});

test('a real photo produces editable gesture and figure box lessons without changing the photo',async({page})=>{
  test.setTimeout(120000);
  await page.goto(home);
  await photo(page);
  await page.locator('#poseFile').setInputFiles(join(tmpdir(),'drawinglab-test-pose.jpg'));
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:90000});
  const preview=()=>page.locator('#poseCanvas').evaluate(c=>c.toDataURL());
  const gesture=await preview();
  await page.locator('#poseBoxes').check();
  expect(await preview()).not.toBe(gesture);
  const overlay=await preview();
  await page.locator('#poseOpacity').focus();await page.locator('#poseOpacity').press('Home');
  expect(await preview()).not.toBe(overlay);
  await page.locator('#joint').selectOption('11');
  await page.locator('#poseCanvas').click({position:{x:100,y:80}});
  await page.locator('#usePose').click();
  const id=await page.locator('#lesson').inputValue();
  const geometry=await page.evaluate(()=>data());
  expect(geometry.map(s=>s[0])).toEqual(['흉곽 박스','골반 박스','머리 덩어리','팔다리 덩어리']);
  expect(geometry.every(s=>s[3].flat(2).every(Number.isFinite))).toBe(true);
  expect(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('drawinglab-image-poses-v1'))[0].depths).length)).toBeGreaterThan(3);
  await page.reload();
  await expect(page.locator('#poseDialog')).not.toBeVisible();
  await expect(page.locator('#lesson')).toHaveValue(id);
  expect(await page.evaluate(()=>data())).toEqual(geometry);
});

test('an offline manual torso produces two boxes and preserves an older gesture drawing',async({page})=>{
  await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
  await page.addInitScript(()=>{
    if(localStorage.getItem('drawinglab-image-poses-v1'))return;
    const legacy={id:'imagePose_legacy',name:'내 동세 1',points:{11:[.31,.27],12:[.63,.32],23:[.39,.64],24:[.60,.62]}};
    localStorage.setItem('drawinglab-image-poses-v1',JSON.stringify([legacy]));
    localStorage.setItem('drawinglab-v03-imagePose_legacy',JSON.stringify([{tool:'draw',width:3,p:[[.2,.3,.5]]}]));
  });
  await page.goto(home+'classic.html?exercise=photo-boxes');
  await page.locator('#poseExample').click();
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('직접 찍어');
  for(const [id,x,y] of [['11',80,80],['12',130,85],['23',100,125],['24',138,120]]){
    await page.locator('#joint').selectOption(id);
    await page.locator('#poseCanvas').click({position:{x,y}});
  }
  await page.locator('#usePose').click();
  expect(await page.evaluate(()=>data().map(s=>[s[0],s[3].length]))).toEqual([['흉곽 박스',6],['골반 박스',6]]);
  const faceArea=await page.evaluate(()=>{
    const corners=data()[0][3][0];
    return Math.abs(corners.slice(1).reduce((sum,[x,y],i)=>sum+corners[i][0]*y-corners[i][1]*x,0))/2;
  });
  expect(faceArea).toBeGreaterThan(0);
  await selectLesson(page,'imagePose_legacy');
  expect(await page.evaluate(()=>[data()[0][0],strokes.length])).toEqual(['몸의 흐름',1]);
});

test('the actual detector returns no lesson for an empty image',async({page})=>{
  test.setTimeout(120000);
  await page.goto(home+'classic.html?tool=pose');
  const png=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#ccc';ctx.fillRect(0,0,480,360);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('#poseFile').setInputFiles({name:'blank.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('인물을 찾지 못했어요',{timeout:90000});
  await expect(page.locator('#usePose')).toBeDisabled();
});

test('falls back to the lite model when the full model cannot load', async({page})=>{
  test.setTimeout(120000);
  const models=[];
  page.on('request',req=>{if(req.url().endsWith('.task'))models.push(req.url());});
  await page.route('**/pose_landmarker_full/float16/1/*.task',route=>route.abort());
  await page.goto(home+'?tool=pose');
  await page.locator('#poseFile').setInputFiles(join(tmpdir(),'drawinglab-test-pose.jpg'));
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:90000});
  await page.locator('#usePose').click();
  expect(models.some(url=>url.includes('/pose_landmarker_lite/'))).toBe(true);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('drawinglab-image-poses-v1'))[0].depthSpace)).toBe('body-v1');
});
