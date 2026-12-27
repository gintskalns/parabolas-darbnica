// Check the responsive strip, dialog and the learner's current controls.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
const failures=[];
async function layout(browser,width,height,colorScheme){
  for(const n of [1,2,3]){
    const p=await browser.newPage({viewport:{width,height},colorScheme,hasTouch:true,offline:true,reducedMotion:'reduce'});
    p.on('pageerror',e=>failures.push(e.message));p.setDefaultTimeout(5200);
    if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
    const hit=q=>p.tap(q),num=n=>hit('[data-num="'+n+'"]');
    async function check(name,selector,scan=false){
      const err=await p.evaluate(async({selector,scan,width})=>{
        const bad=[],el=q=>document.querySelector(q);
        if(document.documentElement.scrollWidth>innerWidth)bad.push('page overflow');
        for(const q of ['.pg-bar','.pg-now','#pg-panel[open]','#pg-panel button']){
          const node=el(q);if(!node)continue;
          if(node.offsetWidth<44||node.offsetHeight<44||node.scrollWidth>node.clientWidth+1)bad.push(q+' size');
        }
        if(selector&&width===390){
          const nodes=[...document.querySelectorAll(selector)].filter(n=>n.offsetHeight);
          if(!nodes.length)bad.push('missing '+selector);
          for(const n of nodes){
            const {top,bottom}=n.getBoundingClientRect();
            if(top<el('.pg-now').getBoundingClientRect().bottom-1||bottom>innerHeight+1)bad.push(selector+' outside '+Math.round(top)+'..'+Math.round(bottom));
          }
        }
        if(scan&&window.axe){
          const result=await axe.run();
          for(const v of result.violations)bad.push(v.id+': '+v.nodes.slice(0,3).map(n=>n.target[0]).join(','));
        }
        return bad;
      },{selector,scan,width});
      if(err.length){console.log(width,colorScheme,name,err);failures.push(...err)}
      if(width===390&&colorScheme==='light'&&process.env.PROGRESS_SHOTS)await p.screenshot({path:process.env.PROGRESS_SHOTS+'/fit-'+name+'.png'});
    }
    await p.goto(url);await p.waitForSelector('.maja');await hit('[data-start="'+n+'"]');
    for(const q of ['.pg-bar','.pg-now']){
      const r=await p.locator(q).boundingBox();
      assert.ok(r.y>=0&&r.y+r.height<=height,'visible on entry '+q);
    }
    await check('level'+n,n===1?'#bread-table button,.pack-buttons button':n===2?'[data-num]':null,true);
    if(n===1){
      await hit('.pg-bar');await check('panel',null,true);
      // The laboratory theme must not paint an opaque box behind a locked tool.
      const icons=await p.locator('#pg-panel .pg-icon svg').evaluateAll(nodes=>nodes.map(el=>{
        const {width,height}=el.getBoundingClientRect(),style=getComputedStyle(el);
        return [width,height,style.backgroundColor,style.backgroundImage];
      }));
      assert.equal(icons.length,6);
      for(const icon of icons)assert.deepEqual(icon,[44,44,'rgba(0, 0, 0, 0)','none']);
      await hit('#pg-panel button');await p.waitForSelector('#pg-panel',{state:'hidden'});
    }
    if(n===2){
      for(let i=0;i<6;i++)await num(i);
      for(const v of [224,216]){
        await check('mean'+v,'.choice button');await num(v);await check('next'+v,'[data-cmd=next]');await hit('[data-cmd=next]');
      }
      for(const v of [218,4,2]){await check('answer'+v,'.choice button');await num(v)}
      await check('decide','.finish button');await hit('[data-cmd=B]');await check('won','[data-start="3"]');
    }
    if(n===3){
      // Move before marking anyone, then return to the already matching witness.
      const message=()=>p.innerText('.pg-now span');
      const match='Pieskaries rausītim, kurš saka «Nevienu nost!».';
      assert.equal(await message(),match);
      await p.press('#mk-adjust','ArrowRight');
      assert.equal(await message(),'Bīdi regulatoru, līdz kāds saka «Nevienu nost!».');
      await p.press('#mk-adjust','ArrowLeft');
      assert.equal(await message(),match);
      await hit('[data-case=mark][data-i="3"]');
      assert.equal(await message(),'Bīdi regulatoru, līdz to pašu saka cits rausītis.');
      for(const k of [1,2,3]){await hit('[data-mood="'+k+'"]');await check('tab'+k,null,true)}
    }
    await p.close();
  }
  console.log('checked',width,height,colorScheme);
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const [w,h] of [[390,664],[320,568],[820,1180],[1366,768]])
      for(const mode of ['light','dark'])await layout(b,w,h,mode);
    assert.deepEqual(failures,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
