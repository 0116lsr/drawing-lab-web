import {test,expect} from '@playwright/test';
const url='http://127.0.0.1:8000/';
test('every new demonstration is spatial, selectable and playable',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
 await expect(page).toHaveTitle(/드로잉 프랙티스/);
 const ids=await page.evaluate(()=>spatialLessons.map(s=>s.title));
 expect(ids.length).toBe(8);
 expect(await page.evaluate(()=>spatialLessons.every(s=>s.stages.every(g=>g.paths.every(p=>p.length>1&&p.every(v=>v.length===3&&v.every(Number.isFinite))))))).toBe(true);
 for(const id of ids){
  await page.locator('#choose').click();await page.getByRole('button',{name:id,exact:true}).click();
  await expect(page.locator('h1')).toHaveText(id);
  await page.locator('#play').click();
  await expect.poll(()=>page.locator('#seek').inputValue()).not.toBe('1000');
  await page.locator('#play').click();
 }
 expect(errors).toEqual([]);
});
test('one and two finger camera gestures preserve current stage and replay position',async({page,context})=>{
 await page.setViewportSize({width:360,height:740});await page.goto(url);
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
 await page.locator('#seek').focus();await page.locator('#seek').press('Home');await page.locator('#seek').press('ArrowRight');
 const progress=await page.locator('#seek').inputValue();await reset();await expect(page.locator('#seek')).toHaveValue(progress);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
