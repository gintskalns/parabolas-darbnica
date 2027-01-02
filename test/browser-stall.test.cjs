const test=require('node:test');
const assert=require('node:assert/strict');
const {Stall,limits,guard,steady}=require('../tools/browser-stall.cjs');
Object.assign(limits,{call:20,run:60,close:20});
const never=()=>new Promise(()=>{});
const page=tap=>({evaluate:async x=>x,close:async()=>{},mouse:{click:async()=>'clicked',move:async()=>{},down:async()=>{},up:async()=>{}},touchscreen:{tap},clock:{install:async()=>{},pauseAt:async()=>{},fastForward:async()=>{}}});
const browsers=()=>{let opened=0,closed=0;return {launch:async()=>{opened++;return {close:async()=>{closed++}}},count:()=>[opened,closed]}};
const quiet=async work=>{const log=console.log,lines=[];console.log=line=>lines.push(line);try{return [await work().catch(error=>error),lines]}finally{console.log=log}};

test('A tap without an answer is named and the part runs once more in a new browser',async()=>{
  const b=browsers();let runs=0;
  const [result,lines]=await quiet(()=>steady(b.launch,'K4 430',async()=>{
    const p=guard(page(++runs===1?never:async()=>'tapped'),'430 touch');
    return p.touchscreen.tap(1,2);
  }));
  assert.equal(result,'tapped');assert.equal(runs,2);assert.deepEqual(b.count(),[2,2]);
  assert.deepEqual(lines,['STALL 430 touch tap did not answer in 0.02 s. Repeating K4 430 once in a new browser.']);
});
test('A second stall fails, also when the browser does not close or the call has no guard',async()=>{
  let runs=0;
  const [error]=await quiet(()=>steady(async()=>({close:never}),'K4 430',()=>{runs++;return never()}));
  assert.ok(error instanceof Stall);assert.match(error.message,/^K4 430 did not answer/);assert.equal(runs,2);
});
test('A real failure is never repeated',async()=>{
  for(const failure of [new assert.AssertionError({message:'wrong mode'}),new Error('locator.tap: Timeout 7500ms exceeded.')]){
    const b=browsers();let runs=0;
    const [error,lines]=await quiet(()=>steady(b.launch,'K4 430',async()=>{runs++;throw failure}));
    assert.equal(error,failure);assert.equal(runs,1);assert.deepEqual(b.count(),[1,1]);assert.deepEqual(lines,[]);
  }
  const b=browsers(),pageError=new Error('pageerror');
  const [error,lines]=await quiet(()=>steady(b.launch,'K4',never,()=>{throw pageError}));
  assert.equal(error,pageError);assert.deepEqual(b.count(),[1,1]);assert.deepEqual(lines,[]);
});
test('Guarded calls keep their arguments, results and errors',async()=>{
  const p=guard(page(async()=>{throw new Error('no touch')}));
  assert.equal(await p.evaluate(7),7);assert.equal(await p.mouse.click(1,2),'clicked');
  await assert.rejects(p.touchscreen.tap(1,2),{message:'no touch'});
  const mock=page(never);
  Object.assign(mock.clock,{install:never,pauseAt:never,fastForward:never});
  guard(mock,'clock');
  for(const name of ['install','pauseAt','fastForward']){
    assert.notEqual(mock.clock[name],never,name);
    await assert.rejects(mock.clock[name](),error=>error instanceof Stall&&error.message.includes('clock '+name));
  }
});
