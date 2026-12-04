import { expand, library } from './workspace.mjs';
import {test,expect} from '@playwright/test';
const url='http://127.0.0.1:8000/';
test('every new demonstration is spatial, selectable and playable',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await library(page);await expand(page,'sceneStudy');
 await expect(page).toHaveTitle(/드로잉 프랙티스/);
 const ids=await page.evaluate(()=>spatialLessons.map(s=>s.title));
 expect(ids).toContain('서 있는 인물 · 피규어 박스');
 expect(ids).toContain('손잡이 머그잔');
 expect(new Set(ids).size).toBe(10);
 expect(await page.evaluate(()=>spatialLessons.every(s=>s.stages.every(g=>g.paths.every(p=>p.length>1&&p.every(v=>v.length===3&&v.every(Number.isFinite))))))).toBe(true);
 for(const id of ids){
  await page.locator('#choose').click();await page.getByRole('button',{name:id,exact:true}).click();
  await expect(page.locator('#sceneTitle')).toHaveText(id);
  await page.locator('#scenePlay').click();
  await expect.poll(()=>page.locator('#sceneSeek').inputValue()).not.toBe('1000');
  await page.locator('#scenePlay').click();
 }
 expect(errors).toEqual([]);
});
test('one and two finger camera gestures preserve current stage and replay position',async({page,context})=>{
 await page.setViewportSize({width:360,height:740});await page.goto(url);await library(page);await expand(page,'sceneStudy');
 await page.locator('#next').click();
 const img=()=>page.locator('#space').evaluate(c=>c.toDataURL());
 const initial=await img(), camera=await page.locator('#camera').textContent();
 const r=await page.locator('#space').boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
 const cdp=await context.newCDPSession(page);
 const touch=(type,coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([dx,dy],id)=>({x:x+dx,y:y+dy,id}))});
 await touch('touchStart',[[0,0]]);await touch('touchMove',[[45,25]]);await touch('touchEnd',[]);
 expect(await page.locator('#camera').textContent()).not.toBe(camera);
 const reset=()=>page.locator('#home').click();await reset();expect(await img()).toBe(initial);
 for(const [from,to] of [
  [[[-30,0],[30,0]],[[-55,0],[55,0]]],
  [[[-30,0],[30,0]],[[-10,20],[50,20]]],
  [[[-30,0],[30,0]],[[0,-30],[0,30]]]
 ]){
  await touch('touchStart',from);await touch('touchMove',to);await touch('touchEnd',[]);
  expect(await img()).not.toBe(initial);await reset();expect(await img()).toBe(initial);
 }
 await expect(page.locator('#stageCount')).toHaveText('2 / 3 단계');
 await page.locator('#sceneSeek').focus();await page.locator('#sceneSeek').press('Home');await page.locator('#sceneSeek').press('ArrowRight');
 const progress=await page.locator('#sceneSeek').inputValue();await reset();await expect(page.locator('#sceneSeek')).toHaveValue(progress);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('perspective and the box back edges follow the camera during playback',async({page})=>{
 await page.addInitScript(()=>{
  window.dashed=[];
  const proto=CanvasRenderingContext2D.prototype,orig=proto.stroke,move=proto.moveTo;
  proto.moveTo=function(x,y){this.lastStart=[x,y];return move.call(this,x,y);};
  proto.stroke=function(...args){if(this.getLineDash().length)window.dashed.push(this.lastStart);return orig.apply(this,args);};
 });
 await page.goto(url);await library(page);await expand(page,'sceneStudy');
 await expect(page.locator('#hiddenSetting')).toBeHidden();
 await page.locator('#choose').click();await page.getByRole('button',{name:'투명 상자',exact:true}).click();await expand(page,'projectionSettings');
 await page.locator('#next').click();await page.locator('#next').click();
 const image=()=>page.locator('#space').evaluate(c=>c.toDataURL());
 const initial=await image();
 await page.evaluate(()=>{window.dashed=[]});await page.locator('#grid').click();
 expect(await page.evaluate(()=>window.dashed.length)).toBe(3);
 const frames=new Set();
 for(const mode of ['thin','omit','solid','dash']){
  await page.locator('#hiddenEdges').selectOption(mode);frames.add(await image());
 }
 expect(frames.size).toBe(4);
 const projections=new Set();
 for(const mode of ['0','0.1','default','0.30']){
  await page.locator('#perspective').selectOption(mode);projections.add(await image());
 }
 expect(projections.size).toBe(4);
 await page.locator('#perspective').selectOption('default');await page.locator('#grid').click();
 expect(await image()).toBe(initial);
 const rect=await page.locator('#space').boundingBox();
 const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x-0.45/.012,y-.32/.012);await page.mouse.up();
 // Near a face-on camera, rear-face edges and connectors are obscured.
 await page.evaluate(()=>{window.dashed=[]});await page.locator('#grid').click();
 expect(await page.evaluate(()=>window.dashed.length)).toBe(8);
 await page.locator('#sceneSeek').focus();await page.locator('#sceneSeek').press('Home');
 await page.locator('#sceneSeek').press('ArrowRight');const pos=await page.locator('#sceneSeek').inputValue();
 await page.locator('#hiddenEdges').selectOption('omit');await expect(page.locator('#sceneSeek')).toHaveValue(pos);
});
