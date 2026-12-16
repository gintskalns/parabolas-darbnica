// Independently filter the eligible choices, then check every actual selection.
// Run with node tools/adaptive_priorities.cjs. No DOM or recorded student sessions.
const assert=require('node:assert/strict');
const {models,seeded,expected,check}=require('./adaptive_cases.cjs');
const api=models();
const keys=['printer','trip','hill'];
const simple=([a],x)=>[.5,1,2].includes(x/a);
const group=([b,p,,m])=>{
  const q=b/(m-p);
  return Number.isInteger(q)?0:q-Math.floor(q)<.5?1:2;
};

function examine(key,mode) {
  const {stream,state}=api.fresh(key);
  const pool=api.storyPools[key],recent=[],used=new Set();
  const values=new Map(pool.map(row=>[row,expected(key,row)]));
  const random=seeded(2026121691+keys.indexOf(key));
  const counts={},speed={faster:0,equal:0,slower:0};
  let follow=false;
  for(let i=0;i<10000;i++){
    const row=stream.current(),[a,t]=row,x=values.get(row);
    recent.push(row);
    if(recent.length>10)recent.shift();
    used.add(row);
    if(used.size===pool.length) used.clear();
    const eligible=pool.filter(r=>!used.has(r) && !recent.includes(r));
    const input=mode==='correct'?x:key==='printer'?a-t:key==='trip'?x-1:-x;
    const outcome=api.adaptiveOutcome(key,row,check(api,key,row,input),String(input));
    assert.equal(outcome==='correct',input===x);
    api.observeAdaptiveStep(state,outcome);
    const next=api.nextAdaptiveRow(stream,key,state,true,random);
    assert.ok(eligible.includes(next));
    if(follow){ follow=false; continue; }

    const choices=[];
    if(key==='printer'){
      const changed=eligible.filter(r=>values.get(r)!==x && r[1]/r[0]!==t/a);
      if(input===x && simple(row,x))
        choices.push(['avoidShortcut',changed.filter(r=>!simple(r,values.get(r)))]);
      if(input===a-t) choices.push(['differenceAtMostT',changed.filter(([b,s])=>b-s<=s)]);
      choices.push(['ratioAndTime',changed]);
      const relative=values.get(next)-next[0];
      speed[relative<0?'faster':relative>0?'slower':'equal']++;
    }else if(key==='trip'){
      const changed=eligible.filter(r=>values.get(r)!==x && group(r)!==group(row));
      const target=input===x ? (group(row)===1?0:1) : group(row)===1?2:null;
      const gap=r=>r[3]-r[2]!==row[3]-row[2];
      if(target!==null){
        const desired=changed.filter(r=>group(r)===target);
        choices.push(['targetAndGap',desired.filter(gap)],['target',desired]);
      }
      choices.push(['changedAndGap',changed.filter(gap)],['changed',changed]);
    }else if(x===0){
      if(i===0) choices.push(['openingLower',eligible.filter(r=>values.get(r)<0)]);
      choices.push(['nonzero',eligible.filter(r=>values.get(r)!==0)]);
    }else{
      const flip=eligible.filter(r=>x*values.get(r)<0);
      choices.push(['oppositeAndDifferent',flip.filter(r=>values.get(r)!==-x)],['opposite',flip]);
    }
    const [label,options]=choices.find(([,rows])=>rows.length)??['ordinary',eligible];
    assert.ok(options.includes(next),key+' '+mode+' at '+i+' expected '+label);
    counts[label]=(counts[label]??0)+1;
    follow=label!=='openingLower';
  }
  if(key==='printer' && pool.length===27)assert.ok(speed.faster && speed.slower);
  return key==='printer'?{counts,speed}:{counts};
}
const results={};
for(const key of keys)results[key]={correct:examine(key,'correct'),alternative:examine(key,'alternative')};
console.log(JSON.stringify(results,null,2));
