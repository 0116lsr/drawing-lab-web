import {test,expect} from '@playwright/test';
const home='http://127.0.0.1:8000/';

test('course links reach their studios, count existing records, and work offline',async({page,context})=>{
  await page.goto(home);
  await page.evaluate(()=>localStorage.setItem('drawinglab-practice-v1',JSON.stringify({ghost:{count:2}})));
  await page.reload();
  await expect(page.locator('#progress')).toHaveText('기록한 연습 1 / 15');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  await context.setOffline(true);
  for(let i=0;i<await page.locator('#units button').count();i++){
    await page.locator('#units button').nth(i).click();
    const links=await page.locator('#exercises a').evaluateAll(nodes=>nodes.map(a=>a.href));
    for(const href of links){
      await page.goto(href);await expect(page.locator('#lesson')).toHaveValue(new URL(href).hash.slice(1));
      await page.goBack();
    }
    const demo=page.locator('#observe');
    const title=decodeURIComponent(new URL(await demo.evaluate(a=>a.href)).hash.slice(1).split('&')[0]);
    await demo.click();await expect(page.locator('h1')).toHaveText(title);await page.goBack();
  }
});
