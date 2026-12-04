import {test,expect} from '@playwright/test';
import {library,settings} from './workspace.mjs';

test('cards, hidden edges, independent objects and chronological history',async({page,context})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/');await library(page);
  await expect(page.locator('.exerciseCard')).toHaveCount(15);
  await page.locator('[data-type="2D"]').click();
  await expect(page.locator('.cardMain[data-dimension="3D"]')).toHaveCount(0);
  await page.locator('[data-exercise=funnel] .cardMain').click();
  await expect(page.locator('#lesson')).toHaveValue('funnel');
  await library(page);await page.locator('[data-type="3D"]').click();
  await page.locator('[data-exercise=twoPoint] .cardMain').click();
  const pixels=()=>page.locator('#model').evaluate(c=>c.toDataURL());
  const dashed=await pixels();
  await settings(page);
  await expect(page.locator('#edgeStyle')).toHaveValue('dash');
  await expect(page.locator('#perspectiveGuides')).not.toBeChecked();
  await expect(page.locator('#extensions')).not.toBeChecked();
  await page.locator('#edgeStyle').selectOption('omit');const omitted=await pixels();
  await page.locator('#edgeStyle').selectOption('solid');const solid=await pixels();
  expect(new Set([dashed,omitted,solid]).size).toBe(3);
  await page.locator('#closeSettings').click();
  const rect=await page.locator('#ink').boundingBox(),x=rect.x+rect.width*.77,y=rect.y+rect.height*.72;
  const cdp=await context.newCDPSession(page);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id,radiusX:4,radiusY:4}))});
  const drag=async()=>{await touch('touchStart',[[x,y]]);await touch('touchMove',[[x+45,y+25]]);await touch('touchEnd',[]);};
  const tap=async(points)=>{await touch('touchStart',points);await touch('touchEnd',[]);};
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('drawinglab-objects-v1-'+lesson)));
  const view=()=>page.evaluate(()=>paperReference.camera());
  const original=await view();
  for(const [kind,at] of [['box',[x-170,y]],['sphere',[x,y]]]){
    await page.locator('#createShape').click();await page.locator('[data-shape="'+kind+'"]').click();await tap([at]);
  }
  const initial=await state();await drag();const turned=await state();
  expect(turned.objects[0]).toEqual(initial.objects[0]);expect(turned.objects[1].camera).not.toEqual(initial.objects[1].camera);
  expect(await view()).toEqual(original);
  await page.mouse.click(x-50,y);
  await tap([[x-10,y],[x+10,y]]);expect(await page.evaluate(()=>strokes.length)).toBe(0);
  await tap([[x-10,y],[x+10,y]]);expect((await state()).objects).toEqual(initial.objects);
  await tap([[x-20,y],[x,y],[x+20,y]]);expect((await state()).objects).toEqual(turned.objects);
  const shown=await pixels();await page.locator('#practiceMode').click();
  expect(await pixels()).not.toBe(shown);await page.getByRole('button',{name:'참고 다시 보기'}).click();
  expect(await pixels()).toBe(shown);await page.locator('#guideToggle').click();
  await page.reload();expect((await state()).objects).toEqual(turned.objects);
  await expect(page.locator('#guideToggle')).toHaveAttribute('aria-pressed','true');
  expect(errors).toEqual([]);
});
