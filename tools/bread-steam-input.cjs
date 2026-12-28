// Run with Node and Playwright. Each browser context owns a fresh, offline workshop session.
const assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const errors=[];
async function setup(browser,width,colorScheme){
  const touch=width===390,height=touch?664:768;
  const p=await browser.newPage({offline:true,colorScheme,viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'no-preference'});
  p.on('pageerror',err=>errors.push(err.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.setDefaultTimeout(6000);
  const cdp=touch?await p.context().newCDPSession(p):null;
  const q=sel=>p.locator(sel),btn=name=>q('[data-five="'+name+'"]');
  const press=el=>touch?el.tap():el.click(),hit=name=>press(btn(name));
  const saved=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('klaips.five.steps.v1')).steam);
  const mode=()=>q('.bs').getAttribute('data-mode');
  const minute=()=>q('.bs-display strong').innerText().then(parseFloat);
  const wait=n=>p.waitForFunction(n=>parseFloat(document.querySelector('.bs-display strong').textContent)>=n,n,{timeout:21000});
  const fog=()=>q('.bs-glass').evaluate(e=>Number(e.style.opacity));
  const marker=q('[data-pin=vent]'),at=()=>marker.getAttribute('aria-valuenow').then(Number);
  const snap=async label=>{
    if(process.env.STEAM_SHOTS)await p.screenshot({path:path.join(process.env.STEAM_SHOTS,width+'-'+colorScheme+'-'+label+'.png')});
  };
  async function swipe(sel,left,right,top=.5){
    const target=q(sel);
    await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const b=await target.boundingBox(),x=f=>b.x+b.width*f,y=b.y+b.height*top;
    if(touch){
      for(let i=0;i<=12;i++){
        await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
          touchPoints:[{x:x(left+(right-left)*i/12),y,id:1}]});
        await p.waitForTimeout(15);
      }
      await p.waitForTimeout(110);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      await p.mouse.move(x(left),y);await p.mouse.down();
      await p.mouse.move(x(right),y,{steps:14});await p.mouse.up();
    }
  }
  const vent=async n=>swipe('.bs-track',(await at())/20,n/20);
  async function result(){
    assert.equal(await mode(),'done');assert.equal(await minute(),20);assert.equal(await at(),12);
    assert.ok(await btn('showLevers').isVisible());
    assert.deepEqual(await q('.bs .bf-primary:visible').evaluateAll(bs=>bs.map(b=>b.dataset.five)),['showLevers']);
    assert.equal(await btn('steamRun').textContent(),'Cept vēlreiz');
    assert.match(await q('.bs-response').innerText(),/Tvaikā 12 min, ar atvērtu lūku 8 min/);
    assert.equal(await q('.bs-roll svg').count(),5);
    assert.equal(await q('.bs-window').getAttribute('data-rise'),'100');
    assert.equal(await fog(),0);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  return {p,touch,q,btn,press,hit,saved,mode,minute,wait,fog,marker,at,snap,swipe,vent,result};
}

module.exports={url,errors,setup};
