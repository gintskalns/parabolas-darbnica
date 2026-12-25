// Run with node --test test/bread.test.cjs. Use the exact source included in index.html.
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const m=Function(fs.readFileSync(require.resolve('../src/games/bread-math.js'),'utf8')+'\nreturn breadMath;')();

test('Cover the first free cell recursively and ignore numbering only',()=>{
  const results=new Set();
  function search(boxes,used) {
    if (used.size===30) {results.add(m.signature(boxes));return;}
    let c=0;
    while (used.has(c)) c++;
    for (const v of [false,true]) {
      const p=m.shape(c%6,Math.floor(c/6),v);
      if (!m.conflict(boxes,-1,p)) search([...boxes,p],new Set([...used,...m.cells(p)]));
    }
  }
  search([],new Set());
  assert.deepEqual([...results].sort(),['0,0,0|0,2,1|2,2,1|3,0,0|4,2,1','0,0,1|0,3,0|2,0,1|3,3,0|4,0,1']);
  for (const layout of Object.values(m.layouts)) assert.ok(results.has(m.signature(layout.toReversed())));
});
test('Reject partial, overlapping and edge moves atomically, rotate on table and undo',()=>{
  const b=m.board(), start=structuredClone(b);
  for (const [x,y] of [[.5,2],[0,1],[-1,0],[4,3],[0,4]]) {
    assert.ok(m.move(b,'place',x,y));assert.deepEqual(b,start);
  }
  assert.equal(m.move(b,'turn'),'');
  assert.equal(b.pieces[4].v,true);
  m.move(b,'undo');assert.deepEqual(b,start);
  const c=m.board(2);c.index=0;
  assert.ok(m.move(c,'turn'));assert.equal(c.undo.length,0);
  assert.equal(m.move(c,'table'),'');m.move(c,'undo');assert.deepEqual(c.pieces,m.board(2).pieces);
  for(let round=0;round<12;round++){
    const current=m.board(round);
    assert.ok(current.pieces.some(p=>p.x<0));
    current.pieces.forEach((p,i)=>{if(p.x>=0)assert.equal(m.conflict(current.pieces,i,p),'')});
    assert.notDeepEqual(current.pieces,m.board(round+1).pieces);
  }
  assert.deepEqual(m.board(),start);
});

// Independent indices and means. No call to the production layout, flip or mean functions here.
const A=[[0,1,2,6,7,8],[3,4,5,9,10,11],[12,13,18,19,24,25],[14,15,20,21,26,27],[16,17,22,23,28,29]];
const B=[[0,1,6,7,12,13],[2,3,8,9,14,15],[4,5,10,11,16,17],[18,19,20,24,25,26],[21,22,23,27,28,29]];
const bases=[
  [[228,226,222,220,216,214],[226,224,218,220,214,212],[213,215,220,220,225,227],[222,220,221,221,222,220],[220,218,219,219,218,220]],
  [[223,223,220,220,217,217],[223,223,220,220,217,217],[214,214,220,220,226,226]],
  [[226,226,220,220,214,214],[226,226,220,220,214,214],[208,208,220,220,232,232]]
];
const fixtures=new Map();
for (const [j,rows] of bases.entries()) {
  while (rows.length<5) rows.push([220,220,220,220,220,220]);
  for (const flip of [false,true]) for (const mirror of [false,true]) {
    const matrix=(flip?rows.toReversed():rows).flatMap(r=>mirror?r.toReversed():r);
    const [a,b]=[[4,2],[2,0],[4,0]][j];
    fixtures.set(matrix.join(','),[flip?b:a,flip?a:b,[2,1,2][j]]);
  }
}
fixtures.set(Array(30).fill(220).join(','),[0,0,0]);
test('All 13 maps match independent 30-cell fixtures, half pairs, bounds, ties and decisions',()=>{
  assert.equal(m.maps.length,13);
  assert.deepEqual(new Set(m.maps.map(map=>map.join(','))),new Set(fixtures.keys()));
  for (const map of m.maps) {
    assert.equal(map.length,30);
    assert.equal(map.reduce((a,b)=>a+b)/30,220);
    const [a,b,t]=fixtures.get(map.join(','));
    const two=m.compare(map,2),three=m.compare(map,3);
    assert.deepEqual([two.A.D,two.B.D,three.A.D,three.B.D],[a,b,t,b]);
    for (const [series,L,R] of [[two.A,A,A],[two.B,B,B],[three.A,A,B.toReversed()],[three.B,B,B]]) {
      const mean=cells=>cells.reduce((v,i)=>v+map[i],0)/6;
      for (const [i,f] of series.forms.entries()) {
        for(const [j,g] of [L[i],R[i]].entries()) {
          assert.deepEqual(f.halves[j].indices.toSorted((a,b)=>a-b),g);
          assert.equal(f.halves[j].mean,mean(g));
        }
        assert.equal(f.mean,(mean(L[i])+mean(R[i]))/2);
        assert.ok(f.mean>=214 && f.mean<=226);
      }
      assert.equal(series.ok,series.forms.every(f=>f.mean>=218 && f.mean<=222));
    }
    for (const [level,result,d] of [[2,two,a],[3,three,t]]) {
      const best=d===b?'equal':d<b?'A':'B';
      assert.equal(result.best,best);
      const plan=d<b?'A':'B';
      assert.equal(result.plan,plan);
      for (const choice of ['A','B','equal'].slice(0,level)) {
        const grade=m.grade(level,result,{A:String(d),B:String(b),best:choice,plan},'A');
        assert.equal(!grade.error,choice===best || level===2 && d===b);
      }
    }
  }
  for(let c=0;c<30;c++) assert.equal(m.rotate(m.rotate(c)),c);
  const r=m.compare(m.maps[0],3);
  assert.deepEqual(r.A.forms.map(f=>f.halves[1].mean),[220,220,218,220,222]);
  assert.deepEqual(r.A.forms.map(f=>f.mean),[222,218,218,220,222]);
  assert.equal(r.A.ok,true);
  assert.equal(m.grade(3,r,{A:'3',best:'equal',plan:'B'},'A').key,'A');
});
test('Two independent sequences, decimal formats, blanks and cross-variant check',()=>{
  for (const level of [2,3]) {
    const h=[];
    for (let i=0;i<36;i++) {
      const recent=h.slice(-10);
      const map=m.nextMap(h);
      if (!i) assert.deepEqual(map,bases[0].flat());
      assert.ok(!recent.includes(map.join(',')),level+' round '+i);
    }
    assert.equal(new Set(h).size,13);
  }
  for (const v of ['2,0','2.0','0,6','0.6','0']) assert.equal(m.number(v),+v.replace(',','.'));
  for (const v of ['', ' ', 'x','2,','.','0,,6']) assert.equal(m.number(v),null);
  const r=m.compare(m.maps[0],2);
  assert.match(m.grade(2,r,{A:'2',B:''},'A').error,/Vai skatījies uz B/);
  assert.equal(m.grade(2,r,{A:'2',B:'-1'},'B').key,'B');
});
