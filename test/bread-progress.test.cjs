const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-progress.js'),'utf8');
// There is intentionally no document or window in this context.
const {describe}=vm.runInNewContext(source+'\nbreadProgress',{});
const third=(mode,fields)=>({level:3,moods:{mode,...fields}});

test('Packing follows the selected piece and counts only occupied spaces',()=>{
  const s={level:1,index:2,pieces:[0,1,-1,3,-1].map(x=>({x}))};
  assert.equal(describe(s).value,3);
  assert.match(describe(s).text,/3\. formu/);
  s.index=0;assert.equal(describe(s).target,'#bread-table [data-piece="2"]');
  for(const p of s.pieces)p.x=1;
  assert.equal(describe(s).value,5);
  assert.match(describe(s).text,/Vienmērība/);
});
test('Means use the nearer goal, then count two comparisons and one decision',()=>{
  const s={level:2,guided:true,tiles:{slots:[0,1,2,3,4,5],step:1},options:{plot:true}};
  assert.equal(describe(s,{stats:{clean:4,streak:1}}).detail,'Kopā 4 no 5');
  assert.equal(describe(s,{stats:{clean:3,streak:2}}).detail,'Pēc kārtas 2 no 3');
  for(const [step,value] of [[10,1],[11,1],[12,2],[13,3]]){
    s.tiles.step=step;assert.equal(describe(s).value,value);
  }
});
test('Case prompts follow the next unsolved witness without naming an answer',()=>{
  const mystery={num:2,stage:'probe',solved:0,finished:1};
  const s=third(0,{mystery});
  const c={caseIndex:1,caseName:'Viens grāds',ready:true,task:{visible:[1,2,3,4]}};
  assert.match(describe(s,c).text,/Pogas/);
  mystery.solved=10;
  assert.match(describe(s,c).text,/Magones/);
  assert.equal(describe(s,c).detail,'Rausīši 2 no 4');
  assert.doesNotMatch(describe(s,c).target,/guess|data-i/);
  mystery.num=1;c.caseIndex=-1;assert.ok(describe(s,c).extra);
  mystery.stage='archive';assert.ok(describe(s,c).extra);
  s.moods.thermometer=true;assert.ok(describe(s,c).extra);
});
test('The cut prompt does not depend on either hidden position in three different rounds',()=>{
  const five={step:'cut',cut:new Set()};
  const s=third(1,{five});
  for(const hidden of [[0,2],[1,4],[2,3]]){
    five.card={hidden};const d=describe(s);
    assert.equal(d.target,'.rg-tray');
    assert.equal(d.text,'Pieskaries klaipam, ko pārgriezt.');
    assert.equal(d.value,4);
  }
  five.answered=true;assert.equal(describe(s).value,5);
});
test('Ovens never count a viewed solution as a star and do not count extras',()=>{
  const s={...third(2),oven:{best:[3,0,1],slot:2,score:1},turn:{}};
  assert.equal(describe(s).value,2);
  assert.equal(describe(s).target,'[data-repeat-oven="1"]');
  s.oven.extra=true;assert.ok(describe(s).extra);
  s.oven.score=null;s.turn={enabled:true,streak:1,clean:2,corrected:1};
  const tin={id:'A2',moving:true,step:'collect',h:1};
  assert.match(describe(s,{tin}).text,/pēc pagrieziena/);
  tin.step='combine';assert.match(describe(s,{tin}).text,/dali ar 2/);
});
test('A perfect first bake fills all three slots. Graph and formula steps point to the named controls',()=>{
  const s=third(3,{trio:{rounds:[{phase:'result',bakes:[{}]}],order:0},trioPage:{perfect:true}});
  assert.equal(describe(s).value,3);
  const page=s.moods.trioPage;
  page.lab={leave:null};assert.equal(describe(s).target,'[data-bl=apply]');
  page.lab.leave='Tālāk: Piena maizītes';
  assert.equal(describe(s).target,'[data-bl=leave]');
  assert.match(describe(s).text,/Tālāk: Piena maizītes/);
  page.sheet={what:'Aprēķini starpību ΔT',press:'Pārbaudīt',done:false};
  assert.equal(describe(s).target,'[data-bp=check]');
  page.sheet={press:'Tālāk ar 50 %',done:true};
  assert.equal(describe(s).text,'Spied «Tālāk ar 50 %».');
});

test('Only bounded six-number arrays can restore progress, with device storage opt-in',()=>{
  const flags=Array(6).fill(false);
  for(const raw of ['{','[1,2,3]','[5,3,4,5,3,4]','[1,1.5,1,1,1,1]','[0,0,"1",0,0,0]','[0,null,1,1,1,1]']){
    let saved=raw;
    const sessionStorage={getItem:()=>raw,setItem:(key,data)=>{assert.equal(key,'klaips.progress.v1');saved=data}};
    const context={window:{sessionStorage},breadTools:{deviceOn:()=>false}};
    const api=vm.runInNewContext(source+'\nbreadProgress',context);
    api.load(flags);api.save();
    assert.deepEqual(JSON.parse(saved),[0,0,0,0,0,0]);
  }
  const api=vm.runInNewContext(source+'\nbreadProgress',{
    window:{get sessionStorage(){throw Error('disabled')},get localStorage(){throw Error('disabled')}},
    breadTools:{deviceOn:()=>false}
  });
  assert.doesNotThrow(()=>{api.load(flags);api.save();api.clear()});
});
