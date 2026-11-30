import {test,expect} from '@playwright/test';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const home='http://127.0.0.1:8000/';
const storage='drawinglab-image-poses-v1';
const picture=locator=>locator.evaluate(canvas=>canvas.toDataURL());
const stages=page=>page.evaluate(()=>data());
async function setAngle(page,control,degrees){
  await page.locator(control).evaluate((input,degrees)=>{
    input.value=degrees;input.dispatchEvent(new Event('input',{bubbles:true}));
  },degrees);
}
async function stroke(page,fromX){
  const paper=await page.locator('#ink').boundingBox();
  await page.mouse.move(paper.x+paper.width*fromX,paper.y+paper.height*.44);
  await page.mouse.down();
  await page.mouse.move(paper.x+paper.width*(fromX+.1),paper.y+paper.height*.53,{steps:4});
  await page.mouse.up();
}

test('turn a saved photo on the paper, keep ink per angle and reopen the chosen view offline',async({page,context})=>{
  await page.setViewportSize({width:1250,height:900});
  await page.goto(home+'classic.html?tool=pose');
  await page.locator('#poseExample').click();await page.locator('#sampleMarks').click();
  await page.locator('#poseBoxes').check();await page.locator('#usePose').click();
  const selector=page.locator('#lesson'),original=await selector.inputValue(),front=await stages(page);
  await page.locator('#compare').click();
  const model=page.locator('#model'),mini=page.locator('#boxPreview');
  const frontPaper=await picture(model),frontPreview=await picture(mini);
  await stroke(page,.3);const frontInk=await page.evaluate(()=>strokes);
  await page.locator('#boxYaw').focus();await page.locator('#boxYaw').press('End');
  expect(await picture(model)).not.toBe(frontPaper);expect(await picture(mini)).not.toBe(frontPreview);
  const yawView=await stages(page);
  await setAngle(page,'#boxPitch',37);expect(await stages(page)).not.toEqual(yawView);
  await page.locator('#boxRandom').click();const turned=await stages(page),key=await selector.inputValue();
  expect(key).toContain(original+'_view_');expect(turned.map(s=>s[0])).toEqual(front.map(s=>s[0]));
  expect(turned[0][3]).not.toEqual(front[0][3]);expect(await page.evaluate(()=>strokes)).toEqual([]);
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).length,storage)).toBe(1);
  await page.locator('#boxPractice').click();await page.locator('#boxPractice').click();
  await expect(selector).toHaveValue(key);expect(new URL(page.url()).searchParams.get('study')).toBe(key);
  await stroke(page,.55);const sideInk=await page.evaluate(()=>strokes);
  expect(sideInk.length).toBe(1);expect(sideInk).not.toEqual(frontInk);
  const records=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),storage);
  expect(records).toHaveLength(2);expect(records[1].sourceId).toBe(original);
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);await page.reload();
  await expect(selector).toHaveValue(key);expect(await stages(page)).toEqual(turned);
  expect(await page.evaluate(()=>strokes)).toEqual(sideInk);
  await page.locator('#boxDefault').click();await expect(selector).toHaveValue(original);
  expect(await stages(page)).toEqual(front);expect(await page.evaluate(()=>strokes)).toEqual(frontInk);
  await page.locator('#courseMap').click();
  await page.getByRole('button',{name:records[1].name,exact:true}).click();
  await expect(selector).toHaveValue(key);await expect(page.locator('#boxPitch')).toHaveValue(String(records[1].pitch));
});

test('a newly uploaded real pose keeps measured depth when rotated',async({page})=>{
  test.setTimeout(120000);
  await page.goto(home+'classic.html?tool=pose');
  await page.locator('#poseFile').setInputFiles(join(tmpdir(),'drawinglab-test-pose.jpg'));
  await page.locator('#extractPose').click();
  await expect(page.locator('#poseMessage')).toContainText('자세 후보를 찾았어요',{timeout:90000});
  await page.locator('#usePose').click();const original=await stages(page);
  const source=await page.evaluate(k=>JSON.parse(localStorage.getItem(k))[0],storage);
  await setAngle(page,'#boxYaw',90);const side=await stages(page);
  const [left,right]=side[1][3][0];
  // In this orthographic side view the shoulder line spans the two estimated depths.
  expect(left[0]-right[0]).toBeCloseTo(source.depths[11]-source.depths[12],4);
  expect(side.map(s=>s[0])).toEqual(original.map(s=>s[0]));
  await page.locator('#boxPractice').click();await page.reload();expect(await stages(page)).toEqual(side);
});

test('old gesture and six construction solids rotate directly from the learning map on a phone',async({page,context})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(key=>{
    if(localStorage.getItem(key))return;
    const forms=['sphere','ellipsoid','box','cylinder','cone','wedge'].map((kind,i)=>({
      kind,label:kind,x:.28+.22*(i%3),y:.30+.35*Math.floor(i/3),rx:.065,ry:.09,angle:.1,turn:.4
    }));
    const gesture={id:'imagePose_old',name:'이전 동세',points:{11:[.31,.25],12:[.67,.29],23:[.39,.67],24:[.60,.64]}};
    localStorage.setItem(key,JSON.stringify([gesture,{id:'imageForm_old',name:'이전 도형',mode:'forms',forms}]));
  },storage);
  await page.goto(home+'classic.html?study=imagePose_old');
  await page.locator('#phoneLesson').click();await expect(page.locator('#boxObserver')).toHaveAttribute('open','');
  const gesture=await stages(page);await setAngle(page,'#boxPitch',57);expect(await stages(page)).not.toEqual(gesture);
  await page.locator('#phoneMore').click();await page.locator('#courseMap').click();
  await page.getByText('내 동물·사물 도형 · 1개',{exact:true}).click();
  await page.getByRole('button',{name:'이전 도형',exact:true}).click();
  await page.locator('#phoneLesson').click();const front=await stages(page);
  const preview=page.locator('#boxPreview'),rect=await preview.boundingBox();
  const cdp=await context.newCDPSession(page),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+22,y:y-14,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  expect(await page.locator('#boxYaw').inputValue()).not.toBe('0');
  expect(await page.locator('#boxPitch').inputValue()).not.toBe('0');
  await setAngle(page,'#boxPitch',0);await setAngle(page,'#boxYaw',90);
  const side=await stages(page);expect(side).toHaveLength(6);
  for(const stage of side){
    const points=stage[3].flat();
    expect(Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0]))).toBeGreaterThan(.04);
    expect(points.flat().every(Number.isFinite)).toBe(true);
  }
  await page.locator('#boxPractice').click();await page.locator('#boxDefault').click();
  expect(await stages(page)).toEqual(front);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('the studio, photo dialog and course use the same light interface palette',async({page})=>{
  const palette=()=>page.evaluate(()=>{
    const b=document.querySelector('.brand');
    return [getComputedStyle(document.documentElement).backgroundColor,getComputedStyle(b).color,getComputedStyle(b).fontFamily];
  });
  await page.goto(home);const course=await palette();
  await page.getByRole('link',{name:'드로잉 작업실',exact:true}).click();
  expect(await palette()).toEqual(course);
  await page.locator('#poseLab').click();
  const colors=await page.evaluate(()=>[getComputedStyle(document.querySelector('#poseDialog')).backgroundColor,
    getComputedStyle(document.querySelector('#poseDialog')).color]);
  expect(colors).toEqual(['rgb(255, 254, 249)','rgb(33, 46, 40)']);
});
