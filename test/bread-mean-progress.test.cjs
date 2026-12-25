const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const src=['math','tiles'].map(n=>fs.readFileSync(path.join(__dirname,'../src/games/bread-'+n+'.js'),'utf8')).join('\n');
const [M,T]=Function('breadViews',src+'\nreturn [breadMath,breadTiles]')({});
const move=(s,cmd,num)=>T.play(s,{dataset:{cmd,num}},null,()=>{});
function open(){
  const s={round:0,tiles:T.fresh(),assisted:false,result:M.compare(M.maps[0],2)};
  move(s,'',0);move(s,'rest');
  return s;
}
test('Both ways to unlock work at exactly the first eligible mean for all 1024 answer patterns',()=>{
  let consecutive=0,sum=0,all=0;
  for(let mask=0;mask<1024;mask++){
    const s=open(),t=s.tiles;
    let clean=0,streak=0,corrected=0;
    for(let i=0;i<10;i++){
      const avg=s.result[i<5?'A':'B'].forms[i%5].mean;
      if(mask&(1<<i)){
        move(s,'',avg+2);move(s,'',avg+2);
        streak=0;corrected++;
        assert.equal(T.progress(t.rows).streak,0);
      }else{clean++;streak++}
      move(s,'',avg);
      const earned=streak>=3||clean>=5;
      const auto=earned?9-i:0;
      assert.deepEqual(T.progress(t.rows),{clean,streak,corrected,auto,errors:corrected*2});
      assert.equal(s.assisted,false);
      if(auto){
        if(streak>=3)consecutive++;else sum++;
        assert.equal(t.manual,i+1);
        assert.equal(t.step,10);
        assert.equal(t.rows.length,10);
        assert.ok(t.rows.slice(i+1).every(r=>r.auto&&!r.guesses));
        break;
      }
      move(s,'compare');assert.equal(t.step,i);
      move(s,'next');assert.equal(t.step,i+1);
      if(i===9)all++;
    }
    assert.equal(t.step,10);
  }
  assert.ok(consecutive>0&&sum>0&&all>0);
});
test('Retries archive the answer sequence but start the new task counters at zero',()=>{
  const s=open();
  move(s,'',222);move(s,'',224);move(s,'next');move(s,'',216);
  const t=T.fresh(s);
  assert.deepEqual(t.history[0].rows.map(r=>r.guesses),[[222,224],[216]]);
  assert.equal(t.rows.length,0);
  assert.equal(t.manual,null);
});
