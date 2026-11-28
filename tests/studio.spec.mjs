import { test, expect } from '@playwright/test';
test('studio regression', async ({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000');
 await expect(page.locator('header')).toContainText('0.3');
 const c=page.locator('#ink');await c.waitFor();const b=await c.boundingBox();
 const client=await page.context().newCDPSession(page);
 async function stroke(force=.5){for(const [type,dx,dy] of [['mousePressed',0,0],['mouseMoved',40,30],['mouseReleased',40,30]])await client.send('Input.dispatchMouseEvent',{type,x:b.x+b.width/2+dx,y:b.y+b.height/2+dy,button:type==='mouseMoved'?'none':'left',buttons:type==='mouseReleased'?0:1,pointerType:'pen',force:type==='mouseReleased'?0:force,clickCount:1});}
 await stroke(.2);await stroke(.8);
 expect(await page.evaluate(()=>strokes.length)).toBe(2);
 expect(await page.evaluate(()=>strokes[1].p[0][2])).toBeGreaterThan(await page.evaluate(()=>strokes[0].p[0][2]));
 await page.locator('#hint').click();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await page.locator('#undo').click();expect(await page.evaluate(()=>strokes.length)).toBe(1);
 await page.locator('#redo').click();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await page.locator('#rotateR').click();await page.locator('#zoomIn').click();
 expect(await page.evaluate(()=>{let p=[.3,.7],q=xy(p),r=ink.getBoundingClientRect(),v=sample({clientX:r.left+q[0]/dpr,clientY:r.top+q[1]/dpr,pointerType:'pen',pressure:.5});return Math.hypot(v[0]-p[0],v[1]-p[1])})).toBeLessThan(.00001);
 await page.reload();expect(await page.evaluate(()=>strokes.length)).toBe(2);
 await page.locator('#play').click();await page.waitForTimeout(900);expect(await page.evaluate(()=>elapsed)).toBeGreaterThan(300);
 expect(await page.evaluate(()=>getComputedStyle(ink).touchAction)).toBe('none');
 expect(errors).toEqual([]);
});
