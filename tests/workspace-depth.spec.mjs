import {test,expect} from '@playwright/test';
import {settings,library,expand} from './workspace.mjs';

const home='http://127.0.0.1:8000/';
const poses='drawinglab-image-poses-v1';

test('course, 3D preview, saved drawings and settings share one canvas',async({page})=>{
  await page.goto(home);
  const paper=await page.locator('#ink').elementHandle();
  await page.locator('#ink').click({position:{x:120,y:120}});
  await library(page);
  await expand(page,'sceneStudy');
  await page.locator('#space').press('ArrowRight');
  await page.locator('#closeLibrary').click();
  expect(await page.evaluate(el=>el===ink && strokes.length===1,paper)).toBe(true);
  await library(page);
  await page.locator('[data-exercise=ghost] .cardMain').click();
  expect(await page.evaluate(el=>el===ink,paper)).toBe(true);
  await settings(page);
  await page.locator('#showHistory').uncheck();
  await page.locator('#closeSettings').click();
  await expect(page.locator('#undo')).toBeHidden();
  await page.locator('#ink').click({position:{x:110,y:100}});
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(()=>strokes.length)).toBe(0);
  await page.keyboard.press('Control+Shift+z');
  expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await page.keyboard.press('Meta+z');
  await page.keyboard.press('Control+y');
  expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await settings(page,'inputSettings');
  await page.locator('#twoFingerAction').focus();
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await page.locator('#useKeys').uncheck();
  await page.locator('#closeSettings').click();
  await page.keyboard.press('Control+z');
  expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await page.reload();
  await expect(page.locator('#historyTools')).toBeHidden();
  await expect(page.locator('#useKeys')).not.toBeChecked();
  expect(await page.evaluate(()=>strokes.length)).toBe(1);
});

test('touch drawing, undo and redo share the paper without adding a dot or losing redo',async({page,context})=>{
  await page.setViewportSize({width:390,height:820});
  await page.goto(home);
  const box=await page.locator('#ink').boundingBox();
  const cdp=await context.newCDPSession(page);
  const event=(type,offsets)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:offsets.map(([x,y],id)=>({x:box.x+80+x,y:box.y+110+y,id,radiusX:5,radiusY:5}))});
  async function tap(count){
    await event('touchStart',Array.from({length:count},(_,i)=>[35*i,0]));
    await event('touchEnd',[]);
  }
  await event('touchStart',[[0,0]]);await event('touchMove',[[60,15]]);await event('touchEnd',[]);
  await tap(2);expect(await page.evaluate(()=>[strokes.length,redoStack.length])).toEqual([0,1]);
  await event('touchStart',[[0,0],[35,0]]);await event('touchMove',[[28,22],[75,22]]);await event('touchEnd',[]);
  expect(await page.evaluate(()=>[strokes.length,redoStack.length])).toEqual([0,1]);
  await tap(3);expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await tap(1);expect(await page.evaluate(()=>strokes.length)).toBe(2);
  await settings(page,'inputSettings');
  await page.locator('#twoFingerAction').selectOption('none');
  await page.locator('#threeFingerAction').selectOption('undo');
  await page.locator('#penOnly').check();
  await page.locator('#closeSettings').click();
  await tap(2);expect(await page.evaluate(()=>strokes.length)).toBe(2);
  await tap(3);expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await tap(1);expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await page.reload();await expect(page.locator('#penOnly')).toBeChecked();
  await expect(page.locator('#threeFingerAction')).toHaveValue('undo');
});

test('legacy depth outliers are bounded and joint corrections survive saved angles and offline reload',async({page,context})=>{
  const record={id:'imagePose_depth',mode:'boxes',name:'깊이 연습',
    points:{0:[.5,.18],11:[.4,.30],12:[.6,.29],13:[.32,.41],15:[.28,.48],
      23:[.435,.53],24:[.565,.53],25:[.44,.72],27:[.45,.93]},
    depths:{0:-1.8,11:-.14,12:-.09,13:-.48,15:-.6,23:0,24:0,25:-1.15,27:-.12}};
  const view=record.id+'_view_90_0';
  await page.addInitScript(({record,view,poses})=>{
    if(localStorage.getItem(poses))return;
    localStorage.setItem(poses,JSON.stringify([record,{id:view,name:'옆',mode:'boxes',sourceId:record.id,yaw:90,pitch:0}]));
    localStorage.setItem('drawinglab-v03-'+view,JSON.stringify([{tool:'draw',width:3,p:[[.3,.4,.5]]}]));
  },{record,view,poses});
  await page.goto(home+'classic.html?study='+view);
  await expect(page.locator('#lesson')).toHaveValue(view);
  const stages=()=>page.evaluate(()=>JSON.stringify(data()));
  const original=await stages();
  expect(await page.evaluate(r=>{
    const z=poseDepth.fit(r.points,r.depths);
    return Math.abs(z[0]-(z[11]+z[12])/2);
  },record)).toBeLessThan(.15);
  await expand(page,'depthTools');
  await page.locator('#depthStrength').focus();await page.keyboard.press('Home');
  expect(await stages()).not.toBe(original);
  const flattened=await stages();
  await page.locator('#depthJoint').selectOption('13');await page.locator('#jointDepth').focus();
  await page.keyboard.press('End');expect(await stages()).not.toBe(flattened);
  const edited=await stages();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);await page.reload();
  expect(await stages()).toBe(edited);expect(await page.evaluate(()=>strokes.length)).toBe(1);
  await expand(page,'depthTools');await page.locator('#depthReset').click();
  expect(await stages()).toBe(original);
  expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key))[0].points,poses)).toEqual(record.points);
});
