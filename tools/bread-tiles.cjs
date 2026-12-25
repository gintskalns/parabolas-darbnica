// Run from the local preview with node tools/bread-tiles.cjs and Playwright installed.
// Use fresh, offline browser contexts. Nothing is written to the student's profile.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const url=require('node:url').pathToFileURL(path.resolve(__dirname,'../index.html')).href;
const num=k=>'#klaips-lab [data-num="'+k+'"]',cmd=k=>'#klaips-lab [data-cmd="'+k+'"]';
const action=k=>'#bread-game [data-action="'+k+'"]';
const slot=k=>'#klaips-lab [data-drop="'+k+'"]';
const answers=[224,216,218,220,222,222,220,218,220,220];
const errors=[];
async function open(browser,width=1200,colorScheme='light',font=100){
  const p=await browser.newPage({offline:true,colorScheme,viewport:{width,height:960},hasTouch:true,reducedMotion:'reduce'});
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  p.setDefaultTimeout(4000);
  await p.goto(url+'?skats=klaips');
  await p.click(action('games'));
  await p.click('[data-start="2"]');
  await p.evaluate(size=>document.documentElement.style.fontSize=size+'%',font);
  assert.equal(await p.innerText('#bread-title'),'Vienmērība');
  return p;
}
async function fit(p){
  const issues=await p.evaluate(()=>{
    const elements=document.querySelectorAll('#klaips-lab,#klaips-lab .piece,#klaips-lab .square,#klaips-lab .oven,#klaips-lab .choice,#klaips-lab .sum,#klaips-lab .rack,#klaips-lab .bakes,#klaips-lab .bun,#klaips-lab .mean-goal,#klaips-lab .mean-history,#klaips-lab .goal-count,#bread-mental,#bread-mental button,#bread-mental span');
    const clipped=Array.from(elements).filter(el=>el.clientWidth+1<el.scrollWidth).map(el=>el.className);
    if(document.documentElement.scrollWidth>innerWidth)clipped.push('page');
    return clipped;
  });
  assert.deepEqual(issues,[],p.viewportSize().width+' px, clipping '+issues.join(','));
}
async function mouseDrag(p,from,to,cancel=false) {
  const pos=async selector=>{
    const a=await p.locator(selector).boundingBox();
    return [a.x+a.width/2,a.y+a.height/2];
  };
  await p.mouse.move(...await pos(from));await p.mouse.down();
  await p.mouse.move(...await pos(to),{steps:6});
  assert.ok(await p.isVisible('#kl-ghost'));
  if(cancel)await p.keyboard.press('Escape');
  await p.mouse.up();
}
async function play(browser){
  const p=await open(browser);
  await mouseDrag(p,num(0),slot(0),true);
  assert.equal(await p.locator(slot(0)).count(),1);
  await mouseDrag(p,num(0),'#bread-title');
  assert.equal(await p.locator('.landing .filled').count(),0);
  await mouseDrag(p,num(1),slot(4));
  await mouseDrag(p,num(3),slot(0));
  assert.deepEqual(await p.locator('.landing .filled').allTextContents(),['226','226']);
  await p.click(action('switchView'));
  await p.fill('#bread-mean','223');
  await p.click(action('switchView'));
  await p.click(action('games'));await p.click('[data-start="2"]');
  assert.equal(await p.locator('.landing .filled').count(),2);
  for(const [i,d] of [[0,5],[2,1],[4,2],[5,3]])await mouseDrag(p,num(i),slot(d));
  await p.click(num(222));
  assert.match(await p.textContent('#klaips-lab .help'),/1332/);
  await mouseDrag(p,num(224),slot(0));
  await p.click(action('switchView'));
  assert.equal(await p.inputValue('#bread-mean'),'223');
  await p.click(action('switchView'));
  // Exercise the long path by making a correction on every form. No shortcut is earned.
  for(let i=0;i<10;i++){
    if(i>0){
      const other=(await p.locator('.choice button').allTextContents()).map(Number).find(n=>n!==answers[i]);
      await p.press(num(other),'Enter');await p.press(num(answers[i]),'Enter');
    }
    assert.match(await p.innerText('#klaips-lab .result'),new RegExp('= '+answers[i]+' °C'));
    await p.press(cmd('next'),'Enter');
    await fit(p);
  }
  assert.equal(await p.locator('[data-graph=tiles] [data-dot]').count(),10);
  assert.equal(await p.locator('.mean-log li').filter({hasText:'Pēc labojuma'}).count(),10);
  await p.click('[data-pick="B2"]');
  assert.match(await p.innerText('.question-side'),/B3 · 218/);
  await p.click('[data-graph=tiles] [data-dot="A0r"]');
  assert.match(await p.innerText('.question-side'),/A1 · 224/);
  await p.click(num(2));assert.ok(await p.innerText('#klaips-lab .help'));
  await mouseDrag(p,num(4),slot(0));await p.press(num(2),'Enter');
  await p.click(cmd('A'));assert.ok(await p.innerText('#klaips-lab .help'));
  await p.click(cmd('B'));assert.match(await p.innerText('#bread-status'),/patstāvīgi.*Uzvaras 1/);
  await p.click('[data-start="3"]');assert.equal(await p.innerText('#bread-title'),'Lēmums');
  await p.click(action('games'));await p.click('[data-start="2"]');
  await p.click(action('retry'));
  assert.equal(await p.locator('#klaips-lab [data-drop]').count(),6);
  await p.close();console.log('PASS mouse, keyboard, correction, progress, switching, full round');
}

// The hint must teach without playing a move, even after switching methods.
async function division(browser){
  const help=action('division'), method=id=>'#bread-mental [data-method="'+id+'"]';
  for(const [width,theme,font] of [[1200,'light',100],[375,'dark',100],[320,'light',150]]){
    const p=await open(browser,width,theme,font);
    const press=selector=>width===1200?p.press(selector,'Enter'):p.tap(selector);
    assert.equal(await p.locator(help).count(),0);
    await press(num(0));await press(cmd('rest'));
    for(const n of [224,216]){await press(num(n));await press(cmd('next'))}
    assert.match(await p.innerText('#klaips-lab .sum'),/1308 ÷ 6/);
    const values=()=>p.locator('#klaips-lab .choice button').allTextContents();
    const before=await values();
    assert.equal(await p.getAttribute(help,'aria-expanded'),'false');
    await press(help);
    assert.equal(await p.getAttribute(help,'aria-expanded'),'true');
    assert.match(await p.innerText('#bread-status'),/Izmantots mājiens/);
    for(const [key,last] of [['near','220 − 2 = ?'],['parts','200 + 10 + 8 = ?'],['half','200 + (54 ÷ 3) = ?']]){
      await press(method(key));
      assert.equal(await p.getAttribute(method(key),'aria-pressed'),'true');
      assert.equal(await p.textContent('.mental-steps span:last-child'),last);
      assert.doesNotMatch(await p.innerText('#bread-mental'),/218/);
      assert.deepEqual(await values(),before);
      await fit(p);
    }
    await press(num(222));
    assert.ok(await p.isVisible('#bread-mental'));
    assert.equal(await p.getAttribute(method('half'),'aria-pressed'),'true');
    assert.ok(await p.innerText('#klaips-lab .help'));
    await press(help);assert.ok(!await p.isVisible('#bread-mental'));
    await press(help);await press(num(218));await press(cmd('next'));
    assert.equal(await p.getAttribute(help,'aria-expanded'),'false');
    await press(help);await press(method('near'));
    assert.equal(await p.textContent('.mental-steps span:last-child'),'210 + 10 = ?');
    await press(num(220));await press(cmd('next'));await press(help);
    assert.equal(await p.textContent('.mental-steps span:last-child'),'220 + 2 = ?');
    await press(action('new'));
    assert.equal(await p.locator(help).count(),0);
    assert.doesNotMatch(await p.innerText('#bread-status'),/mājiens/);
    await p.close();console.log('PASS mental arithmetic, hint tracking and retries',width,theme,font);
  }
}

async function layout(browser){
  for(const width of [320,375,768,1200])for(const theme of ['light','dark'])for(const font of [100,150]){
    const p=await open(browser,width,theme,font);
    await fit(p);
    await p.tap(num(0));await p.tap(cmd('rest'));await fit(p);
    await p.tap(num(224));await fit(p);
    assert.equal(await p.locator(cmd('compare')).count(),0);
    for(const n of [216,218]){await p.tap(cmd('next'));await p.tap(num(n))}
    assert.match(await p.innerText('.mean-award'),/3 pēc kārtas/);
    await p.tap('.mean-history>summary');await fit(p);
    assert.equal(await p.locator('.mean-log li').filter({hasText:'Atklāja spēle'}).count(),7);
    await p.tap('.mean-history>summary');await fit(p);
    await p.tap(num(4));await p.tap(num(2));await fit(p);
    await p.tap(cmd('B'));await fit(p);
    assert.match(await p.innerText('#bread-status'),/patstāvīgi.*Uzvaras 1/);
    await p.close();
    console.log('PASS touch and layout',width,theme,font);
  }
}
// Independent expectations for the original, reflected and constant maps.
async function maps(browser){
  const p=await open(browser);
  const rows=[
    [224,4,2],[216,4,2],[220,2,4],[220,2,4],
    [222,2,0],[218,2,0],[220,0,2],[220,0,2],
    [224,4,0],[216,4,0],[220,0,4],[220,0,4],[220,0,0]
  ];
  const following=[[216,218],[224,222],[220,222],[220,218],[218,218],[222,222],[220,220],[220,220],[216,216],[224,224],[220,220],[220,220],[220,220]];
  async function complete(avg,i){
    await p.click(num(0));await p.click(cmd('rest'));await p.click(num(avg));
    for(const v of following[i]){await p.click(cmd('next'));await p.click(num(v))}
    assert.match(await p.innerText('.mean-award'),/3 pēc kārtas/);
  }
  for(const [i,[avg,a,b]] of rows.entries()){
    if(i)await p.click(action('new'));
    await complete(avg,i);
    await p.click(num(a));await p.click(num(b));await p.click(cmd(a<=b?'A':'B'));
    assert.match(await p.innerText('#bread-feedback'),/Pareizi/);
    assert.match(await p.innerText('#bread-status'),new RegExp('Uzvaras '+(i+1)+' ·'));
  }
  await p.click(action('retry'));
  await p.click(num(0));await p.click(cmd('rest'));
  for(let i=0;i<10;i++){
    await p.click(num(220));
    if(i===2)assert.equal(await p.locator('.goal-count b').first().innerText(),'0 / 5');
    await p.click(cmd('next'));
  }
  await p.click(num(0));await p.click(num(0));await p.click(cmd('B'));
  assert.match(await p.innerText('#bread-status'),/Uzvaras 13 ·/);
  await p.close();console.log('PASS all 13 maps, both equal choices and no duplicate win');
}
(async()=>{
  const browser=await chromium.launch();
  try{
    await division(browser);
    await play(browser);
    await maps(browser);
    await layout(browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
