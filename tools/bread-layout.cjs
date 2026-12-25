// node tools/bread-layout.cjs <output-directory>. Separate temporary profiles only.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const out=path.resolve(process.argv[2]);
fs.mkdirSync(out,{recursive:true});
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?analytics=off';
(async()=>{
  const browser=await chromium.launch();
  const issues=[];
  try {
    for(const width of [1200,375,768]) for(const colorScheme of ['light','dark']) for(const zoom of [100,150]) {
      const key=[width,colorScheme,zoom].join('-');
      const p=await browser.newPage({viewport:{width,height:1000},colorScheme,locale:'en-US',hasTouch:width<800,reducedMotion:'reduce'});
      p.setDefaultTimeout(4000);
      p.on('pageerror',e=>issues.push([key,e.message]));
      p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push([key,'network'])});
      const capture=async (name,save=true)=>{
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(overflow>0)issues.push([key,name,'overflow',overflow]);
        if(save)await p.screenshot({path:path.join(out,key+'-'+name+'.png'),fullPage:true});
      };
      try {
        await p.goto(url);
        await p.evaluate(size=>document.documentElement.style.fontSize=size+'%',zoom);
        assert.equal(await p.getAttribute('html','data-theme'),colorScheme);
        const click=sel=>width===375?p.tap(sel):p.click(sel);
        await click('#open-games');
        await capture('card',zoom===100 && colorScheme==='light');
        for(const level of [1,2,3]) {
          await click('[data-start="'+level+'"]');
          if(await p.isVisible('#bread-accept'))await click('#bread-accept');
          if(level===2)await click('[data-action="switchView"]');
          if(level===3){await click('[data-mood="2"]');await click('[data-action="turnView"]');await click('[data-half="1"]');}
          if(level===2)await p.fill('#bread-mean','223');
          await capture('level'+level);
          if(level>1) {
            assert.equal(await p.locator('#bread-tray .b-lit').count(),6);
            const overlap=await p.evaluate(()=>{
              const nodes=[...document.querySelectorAll('#bread-tray text')].map(e=>e.getBoundingClientRect());
              return nodes.some((a,i)=>nodes.slice(i+1).some(b=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top));
            });
            if(overlap)issues.push([key,level,'overlap']);
            if(width===375) {await click('[data-tab="plot"]');await capture('plot'+level);}
            await click('[data-action="reveal"]');
            await click('#bread-accept');
            await capture('answer'+level,zoom===100 || width===375);
            if(width===375)await click('[data-tab="tray"]');
            await click('[data-detail="hint"] > summary');
            await click('[data-detail="example"] > summary');
            await click('[data-example="2"]');
            await capture('compare'+level,width===375 && zoom===150);
          }
          await click('[data-action="games"]');
        }
        console.log('Checked',key);
      } catch(e) {issues.push([key,e.message.slice(0,200)]);}
      finally {await p.close()}
    }
  } finally {await browser.close()}
  console.log('Layout issues',JSON.stringify(issues));
  assert.deepEqual(issues,[]);
})().catch(e=>{console.error(e);process.exitCode=1});
