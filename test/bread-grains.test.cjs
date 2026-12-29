const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/games/bread-grains.js'),'utf8');
const key='klaips.graudi.v2',old='klaips.graudi.v1';
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
function open(sessionStorage=storage(),localStorage=storage(),on=false,labels=[]){
  const breadTools={deviceOn:()=>on,label:i=>labels[i]};
  const api=vm.runInNewContext(source+'\nbreadGrains',{sessionStorage,localStorage,window:{sessionStorage,localStorage},breadTools});
  api.load();
  return api;
}
const part=(level,assisted=false)=>({level,solved:true,assisted});
const third=(work={},best=[],scores=[])=>({level:3,oven:{best},moods:{mystery:{work},trio:{records:scores.map(best=>({best}))}}});
const singles=[part(1),part(2),
  ...['case0','case2','case3','case4','half0','wind2','lever3'].map(id=>third({[id]:'gold'})),
  ...[0,1,2].map(n=>third({},[0,1,2].map(i=>i===n?3:2))),
  ...[0,1,2,3,4,5].map(n=>third({},[],[0,1,2,3,4,5].map(i=>i===n?100:99)))];

test('All 18 game jobs pay once, even after reload and a worse replay',()=>{
  const session=storage();
  let api=open(session);
  for(const [i,g] of singles.entries()){
    assert.equal(api.collect(g),true);
    assert.equal(api.total(),i+1);
    assert.equal(api.collect(g),false);
    api=open(session);
    assert.equal(api.collect(g),false);
    api.collect(part(1,true));
    api.collect(third({case0:'miss'},[1,2,1],[58]));
    assert.equal(api.total(),i+1);
  }
  assert.equal(api.total()/3,6);
  assert.deepEqual([0,1,2,3,4,5].map(api.count),['1 no 1','1 no 1','4 no 4','3 no 3','3 no 3','6 no 6']);
  assert.equal(api.collect(third({half3:'gold',wind4:'gold',lever0:'gold'})),false);
});
test('Assisted, revealed, unfinished, missed, archive and other medals do not count',()=>{
  const api=open();
  for(const level of [1,2]){
    api.collect(part(level,true));
    api.collect({...part(level),seen:true});
    api.collect({...part(level),solved:false});
  }
  api.collect(third({case1:'gold',case5:'gold',case30:'gold',case2:'miss',case4:'done',
    half2:'miss',lever5:'done',wind6:'done',master2:'gold'},[1,2,0],[0,99]));
  assert.equal(api.total(),0);
});
test('Ten first-try calculations pay nine, independently of the 18 game jobs',()=>{
  const api=open();
  for(let i=1;i<=10;i++){
    const message=api.practice();
    assert.equal(api.total(),Math.min(i,9));
    if(i>=9)assert.equal(message,'Galvā nopelnīti visi 9 graudi. Pārējie gaida spēles darbos.');
  }
  singles.forEach(api.collect);
  assert.equal(api.total(),27);
});
test('Migrate only valid legacy counts and independent badges, never generic lights',()=>{
  for(const [value,n] of [['2',2],['9',9],['40',9],['-3',0],['NaN',0],['4.5',0],['0x08',0]]){
    const session=storage();session.setItem(old,value);
    assert.equal(open(session).total(),n);
    if(n)assert.equal(JSON.parse(session.getItem(key)).mental,n);
  }
  assert.equal(open(storage(),storage(),false,['patstāvīgi','ar palīdzību']).total(),1);
  for(const bad of ['{','null','[]','{"jobs":["case1"],"mental":4}','{"jobs":[],"mental":10}']){
    const session=storage();session.setItem(key,bad);
    const api=open(session);assert.equal(api.total(),0);
    api.collect(part(2));assert.equal(open(session).total(),1);
  }
});
test('Invalid device data cannot supply a restart time, restore jobs or block a new save',()=>{
  const record={jobs:['pack'],mental:2};
  for(const raw of ['{','null',JSON.stringify({...record,jobs:['invalid'],start:42}),
    ...[-1,0.5,null,'42',Date.now()+86400000].map(start=>JSON.stringify({...record,start}))]){
    const tab=storage(),device=storage();
    device.setItem(key,raw);
    const api=open(tab,device,true);
    assert.equal(api.total(),0);
    assert.equal(tab.getItem('klaips.graudi.start'),null);
    api.practice();
    assert.deepEqual(JSON.parse(device.getItem(key)),{jobs:[],mental:1});
  }
});
test('A stale game cannot overwrite or collect from a newer save, even after a reload',()=>{
  const device=storage(),a=storage(),b=storage();
  const current=open(a,device,true);
  current.collect(part(1));
  const stale=open(b,device,true);
  current.clear();
  current.sync();
  const start=Number(a.getItem('klaips.graudi.start'));
  assert.ok(start>0);
  current.practice();
  stale.collect(part(2));
  stale.practice();stale.practice();
  assert.equal(open(b,device,true).total(),4);
  assert.deepEqual(JSON.parse(device.getItem(key)),{jobs:[],mental:1,start});
  const fresh=open(storage(),device,true,['patstāvīgi']);
  assert.equal(fresh.total(),1);
  fresh.collect(part(2));current.sync();
  assert.equal(current.total(),2);
  const unsaved=storage(),off=open(storage(),unsaved);
  off.clear();off.practice();
  assert.equal(off.total(),1);
  assert.equal(unsaved.getItem(key),null);
});
test('Opt-in merges the union and maximum. Off uses only the tab. Reset clears both stores',()=>{
  const tab=storage(),device=storage();
  tab.setItem(key,JSON.stringify({jobs:['pack','pack','case4'],mental:2}));
  device.setItem(key,JSON.stringify({jobs:['case4','wind'],mental:6}));
  assert.equal(open(tab,device).total(),4);
  const api=open(tab,device,true);
  assert.equal(api.total(),9);
  assert.equal(tab.getItem(key),device.getItem(key));
  const other=open(storage(),device,true);
  other.practice();other.collect(part(2));api.collect(third({case0:'gold'}));
  assert.equal(api.total(),12);
  assert.equal(open(storage(),device,true).total(),12);
  tab.setItem(old,'7');api.clear();
  assert.equal(api.total(),0);
  assert.equal(tab.getItem(old),null);
  for(const area of [tab,device])assert.equal(area.getItem(key),null);
});
