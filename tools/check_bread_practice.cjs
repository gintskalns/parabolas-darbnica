// Exercise real pointer paths, including touch capture on the child of a chip.
const assert=require('node:assert/strict');
const errors=[];
const {chromium}=require('playwright');
const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../index.html')).href+'?analytics=off#speles';
(async()=>{const browser=await chromium.launch();
try{
for(const [width,height,colorScheme] of [[1200,900,'light'],[320,568,'dark'],[390,664,'light']]){
const p=await browser.newPage({viewport:{width,height},colorScheme,hasTouch:true,isMobile:width===390,offline:true,reducedMotion:'reduce'}); p.setDefaultTimeout(8500);
p.on('pageerror',e=>errors.push(e.message));
const tap=q=>p.tap(q),cmd=c=>tap('[data-case='+c+']');
if(process.env.AXE_FILE)await p.addInitScript({path:process.env.AXE_FILE});
const scan=async()=>{
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 if(process.env.AXE_FILE)assert.deepEqual(await p.evaluate(async()=>(await axe.run(document.querySelector('#bd-panel'))).violations.map(v=>[v.id,v.nodes.map(n=>n.target[0])])),[]);
};
await p.goto(url);await tap('[data-start="3"]');await cmd('ledger');
await tap('.bd-toggle');await tap('.mc-more');await tap('#bd-all');await tap('#bd-think');
assert.equal(await p.locator('[data-bd-heat]').count(),0);
for(const correct of ['+','×','−']){
 const button=sign=>p.locator('.bd-operation button').filter({hasText:sign});
 await button('÷').tap();
 assert.equal(await p.getAttribute('#bd-why','data-right'),'false');
 assert.doesNotMatch(await p.innerText('#bd-why'),/\d/);
 await button(correct).tap();
 assert.equal(await p.getAttribute('#bd-why','data-right'),'true');
 assert.doesNotMatch(await p.innerText('#bd-why'),/\d/);
 await tap('#bd-next-goal');
}
await scan();
await tap('.bd-toggle');
for(const [i,n] of [[3,0],[0,-4],[1,4],[2,2]]){
 const steps=n-Number(await p.inputValue('#mk-adjust'));
 for(let j=0;j<Math.abs(steps);j++)await p.press('#mk-adjust',steps<0?'ArrowLeft':'ArrowRight');
 await tap('[data-case=mark][data-i="'+i+'"]');
}
await cmd('continue');
for(const n of [4,-4])await tap('[data-case=undo][data-i="'+n+'"]');
assert.deepEqual(await p.locator('[data-bd-heat]:visible').allTextContents(),['224 °C','216 °C','218 °C','220 °C']);
const cd=await p.context().newCDPSession(p);
async function drag(from,to){
const center=async sel=>{const box=await p.locator(sel).first().boundingBox();return {x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)}};
const a=await center(from),b=await center(to);
if(width<600){
const move=(type,point)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
await move('touchStart',a);await move('touchMove',{x:a.x,y:a.y-10});await move('touchMove',b);await move('touchEnd');
}else{
await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:10});await p.mouse.up()
}

}
await p.locator('.ledger .slip strong').first().evaluate(n=>n.scrollIntoView({block:'center'}));
await drag('.ledger .slip strong','.bd-toggle');
await tap('.mc-more');
assert.ok(await p.isVisible('#bd-expression'));
assert.equal(await p.inputValue('#bd-expression'),'224');
await p.locator('#bd-expression').evaluate(n=>n.scrollIntoView({block:'center'}));
await drag('.bd-chips button:nth-child(2)','#bd-expression');

assert.equal(await p.inputValue('#bd-expression'),'224+216');
await tap('.bd-chips button:nth-child(3)');
await p.press('.bd-chips button:nth-child(4)','Enter');
assert.equal(await p.inputValue('#bd-expression'),'224+216+218+220');
await p.press('#bd-expression','Enter');
assert.equal(await p.innerText('#bd-output'),'= 878');
await scan();
await tap('#bd-mental');await scan();
assert.ok(await p.isHidden('#bd-calc')&&await p.isDisabled('#bd-expression'));
await tap('.bd-toggle');await tap('.bd-toggle');
assert.ok(await p.isDisabled('#bd-expression'));
await p.fill('#bd-guess','0');await tap('#bd-judge');
assert.match(await p.innerText('.bd-medal'),/0\/3/);
// Seven errors, then a correct answer. A retry earns no grain, even on a duplicate submit.
for(let j=1;j<7;j++){await p.fill('#bd-guess','0');await tap('#bd-judge')}
const [low,high]=(await p.innerText('#bd-problem')).match(/\d+/g).map(Number);
await p.fill('#bd-guess',String(high-low));await tap('#bd-judge');
assert.equal(await p.innerText('#bd-feedback'),'Pareizi! Zelta graudu dod par pirmo mēģinājumu.');
assert.match(await p.innerText('.bd-medal'),/0\/3/);
await tap('#bd-next');
for(let i=0;i<3;i++){
 const [a,b]=(await p.innerText('#bd-problem')).match(/\d+/g).map(Number);
 await p.fill('#bd-guess',String([a+b,(a+b)/2,b/a][i]));
 await tap('#bd-judge');
 assert.equal(await p.getAttribute('#bd-feedback','data-right'),'true');
 // A duplicate dispatch cannot award an already answered question.
 await p.evaluate(()=>document.querySelector('#bd-judge').click());
 assert.equal(await p.evaluate(()=>sessionStorage.getItem('klaips.graudi.v1')),String(i+1));
 if(i<2)await tap('#bd-next');
}
assert.match(await p.innerText('.bd-medal'),/Vārpas · 1/);
await tap('#bd-next');await tap('#bd-exit');
assert.equal(await p.evaluate(()=>sessionStorage.getItem('klaips.graudi.v1')),'3');
assert.ok(await p.isEnabled('#bd-expression'));
assert.equal(await p.innerText('#bd-output'),'= 878');
await tap('.bd-toggle');
for(const [i,n] of [[1,5],[2,6],[3,5]]){
 await tap('[data-mood="'+i+'"]');await tap('.bd-toggle');await tap('.mc-more');
 assert.equal(await p.locator('.bd-chips button').count(),n,'mode '+i);
 await scan();await tap('.bd-toggle');
}
await p.reload();
await p.waitForSelector('.maja,.bd-toggle');
if(await p.isVisible('.maja'))await tap('[data-start="3"]');
await tap('.bd-toggle');await tap('.mc-more');
assert.match(await p.innerText('.bd-medal'),/Vārpas · 1/);
assert.deepEqual(errors,[]);
console.log('PASS',width,colorScheme,'operation, drag, saved work, prizes and level 3 tabs');
await p.close();
}
}finally{await browser.close()}})()
