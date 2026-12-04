import {test,expect} from '@playwright/test';
import {library} from './workspace.mjs';

for (const subject of ['twoPoint','mug','ghost']) {
  test(subject+' keeps ink fixed while orbiting and anchors ink to paper during navigation',async({page,context})=>{
    await page.setViewportSize({width:1180,height:830});
    await page.goto('http://127.0.0.1:8000/?exercise='+subject);
    await library(page);
    await page.locator('#space').press('ArrowRight');
    await page.locator('#startDrill').click();
    await expect(page.locator('#lesson')).toHaveValue(subject==='ghost'?'drill3d_ghost':subject);
    await expect(page.locator('#paperHint')).toBeVisible();
    const client=await context.newCDPSession(page);
    const rect=await page.locator('#ink').boundingBox();
    const x=rect.x+rect.width*.5,y=rect.y+rect.height*.5;
    const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,
      touchPoints:points.map(([dx,dy],id)=>({x:x+dx,y:y+dy,id,radiusX:4,radiusY:4}))});
    const pen=(type,x,y)=>client.send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',
      buttons:type==='mouseReleased'?0:1,pointerType:'pen',force:type==='mouseReleased'?0:.65,clickCount:1});
    async function line(x,y){
      await pen('mousePressed',x,y);await pen('mouseMoved',x+45,y+20);await pen('mouseReleased',x+45,y+20);
    }
    const snapshot=()=>page.evaluate(()=>({ink:ink.toDataURL(),guide:model.toDataURL(),strokes}));
    await line(x-50,y);
    const first=await snapshot();
    await touch('touchStart',[[0,0]]);await touch('touchMove',[[55,30]]);await touch('touchEnd',[]);
    const turned=await snapshot();
    expect(turned.ink).toBe(first.ink);expect(turned.strokes).toEqual(first.strokes);
    expect(turned.guide).not.toBe(first.guide);
    await touch('touchStart',[[-50,0],[50,0]]);
    await touch('touchMove',[[-40,25],[95,25]]);
    await touch('touchEnd',[]);
    const moved=await snapshot();
    expect(moved.strokes).toEqual(first.strokes);expect(moved.ink).not.toBe(first.ink);
    expect(await page.evaluate(()=>zoom)).toBeCloseTo(1.35,2);
    const last=await page.evaluate(()=>{const point=strokes[0].p.at(-1);const [a,b]=xy(point);
      const rect=ink.getBoundingClientRect();return {x:rect.x+a/dpr,y:rect.y+b/dpr,point};});
    await line(last.x,last.y);
    const next=await page.evaluate(()=>strokes[1].p[0]);
    expect(next[0]).toBeCloseTo(last.point[0],3);expect(next[1]).toBeCloseTo(last.point[1],3);
    await touch('touchStart',[[-20,0],[20,0]]);await touch('touchEnd',[]);
    expect(await page.evaluate(()=>strokes.length)).toBe(1);
    await touch('touchStart',[[-30,0],[0,0],[30,0]]);await touch('touchEnd',[]);
    expect(await page.evaluate(()=>strokes.length)).toBe(2);
    const camera=await page.evaluate(()=>JSON.stringify(data()));
    await pen('mousePressed',x,y);
    await touch('touchStart',[[35,0]]);await touch('touchMove',[[75,20]]);await touch('touchEnd',[]);
    await pen('mouseMoved',x+20,y+10);await pen('mouseReleased',x+20,y+10);
    expect(await page.evaluate(()=>JSON.stringify(data()))).toBe(camera);
    const saved=await page.evaluate(()=>strokes);
    await page.reload();
    expect(await page.evaluate(()=>strokes)).toEqual(saved);
    expect(await page.evaluate(()=>JSON.stringify(data()))).toBe(camera);
  });
}
