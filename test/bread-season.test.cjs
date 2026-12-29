const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const sources=['math','moods','five','levers','season'].map(n=>fs.readFileSync(path.join(__dirname,'../src/games/bread-'+n+'.js'),'utf8'));
const {breadLevers:L,breadFive:F,breadSeason:S,breadMoods:M}=Function('document',sources.join('\n')+'\nreturn {breadLevers,breadFive,breadSeason,breadMoods}')({getElementById:()=>null});
// The independent fixture belongs only to this test. Never include it in the workshop.
const prototype=[[1,0,[224,216,218,220,222]],[1,1,[222,218,218,220,222]],[1,2,[222,220,218,220,220]],[2,0,[216,224,222,220,218]],[2,1,[218,222,222,220,218]],[2,2,[218,220,222,220,220]],[3,0,[220,220,222,220,218]],[3,1,[218,222,222,220,218]],[3,2,[218,220,222,224,216]],[4,0,[220,220,218,220,222]],[4,1,[222,218,218,220,222]],[4,2,[222,220,218,216,224]],[5,0,[222,218,218,220,222]],[5,1,[221,219,219,220,221]],[6,0,[218,222,222,220,218]],[6,1,[219,221,221,220,219]],[7,1,[219,221,221,220,219]],[7,2,[218,220,222,222,218]],[8,1,[221,219,219,220,221]],[8,2,[222,220,218,218,222]],[9,0,[224,216,216,220,224]],[9,1,[222,218,218,220,222]],[10,0,[216,224,224,220,216]],[10,1,[218,222,222,220,218]],[11,1,[218,222,222,220,218]],[11,2,[216,220,224,224,216]],[12,1,[222,218,218,220,222]],[12,2,[224,220,216,216,224]]];
test('All 28 non-flat plans match the review prototype e6b4b59',()=>assert.deepEqual(S.plans(),prototype));
const expected=[
  [[2,-4,[222,218,220,222,220]],[-2,4,[222,218,220,218,220]]],
  [[-2,4,[218,222,220,218,220]],[2,-4,[218,222,220,222,220]]],
  [[-2,4,[220,218,220,222,218]],[2,-4,[220,222,220,222,218]]],
  [[2,-4,[220,222,220,218,222]],[-2,4,[220,218,220,218,222]]],
  [[2,-4,[222,218,218,222,222]],[-2,4,[222,218,218,218,222]]],
  [[-2,4,[218,222,222,218,218]],[2,-4,[218,222,222,222,218]]],
  [[-2,4,[218,218,222,222,218]],[2,-4,[218,222,222,222,218]]],
  [[2,-4,[222,222,218,218,222]],[-2,4,[222,218,218,218,222]]]
];
test('16 solutions, 5 pairs × 81 settings × 8 maps, invariant and every hint',()=>{
 for(const [n,{start}] of F.deck.entries()){
  const v=start.tins.map(t=>t.before.avg),key=start.key;
  const inv=L.invariant(v,key);
  assert.equal(Math.abs(inv),n<4?12:16);
  const pairs=L.choices(key);
  for(const [id,pair] of pairs.entries()){
   const ok=[];
   for(let k=-4;k<=4;k++)for(let s=-4;s<=4;s++){
    const vals=L.heat(v,pair,k,s);
    if(id>=2||s===0)assert.equal(L.invariant(vals,key),inv);
    if(vals.every(t=>t>=218&&t<=222))ok.push([k,s,vals]);
   }
   assert.deepEqual(ok,id<2?[expected[n][id]]:[]);
   if(id>=2)continue;
   const l=L.create(n+8*id,start);
   assert.deepEqual(l.good,pair);
   assert.equal(l.menu.filter(p=>p===l.good).length,1);
   assert.equal(l.menu.length,3);
   const [k,s,sol]=expected[n][id],lines=L.hints(l);
   const other=v.filter((_,i)=>!pair.includes(i));
   const names=['Pipars','Poga','Magone','Ūsa','Rūdis'];
   const who=['Piparam','Pogai','Magonei','Ūsam','Rūdim'];
   const lever=['Mēness','Zvaigzne','Atslēga'];
   const sign=t=>(t<0?'−':'+')+Math.abs(t);
   assert.deepEqual([l.k,l.s],[k,s]);assert.equal(lines.length,3);
   assert.ok(lines[1].includes('trim neatzīmētajiem'));
   assert.ok(lines[2].includes('abiem atzīmētajiem'));
   let maxGap=0,example='';
   for(const [j,marked] of l.menu.entries()){
    l.i=j;l.pair=0;l.all=0;
    L.bake(l);assert.equal(l.won,false);
    if(marked===l.good){
     assert.equal(L.advice(l),lever[j]+' der! Vispirms sakārto trīs neatzīmētos ar «Visi pieci».');
     l.all=k;L.bake(l);
     assert.equal(L.advice(l),lever[j]+' un «Visi pieci» der! Tagad maini tikai «'+['☾ Mēness','✦ Zvaigzne','Atslēga'][j]+' · s».');
     assert.ok(!lines[0].includes(lever[j]));
     continue;
    }
    const block=L.blocked(l),a=block.i,b=block.j,gap=Math.abs(v[a]-v[b]);
    assert.ok(gap>4);assert.equal(marked.includes(a),marked.includes(b));
    assert.equal(L.advice(l),'Ar '+['Mēnesi','Zvaigzni','Atslēgu'][j]+' neizdosies. '+names[a]+' un '+names[b]+' mainās vienādi, un starpība paliek '+gap+' °C. Izvēlies citu sviru.');
    if(gap>maxGap){
     maxGap=gap;
     example=lever[j]+' neder: '+names[a]+' '+v[a]+'° un '+names[b]+' '+v[b]+'°, starpība '+gap+' °C.';
    }
   }
   assert.ok(lines[0].endsWith(example));
   const [group,rest,adjust]=L.solution(l),mate=pair.find(i=>i!==l.target);
   assert.ok(group.startsWith(lever[l.menu.indexOf(l.good)]+' maina '));
   assert.ok(group.includes('ir '+Math.abs(v[pair[0]]-v[pair[1]])+' °C, starp pārējiem trim 4 °C'));
   const low=Math.min(...other),high=Math.max(...other),now=v[l.target]+k;
   assert.equal(rest,'Pārējie trīs. '+(k>0?
     'Vēsākajam ('+low+'°) jāpieliek vismaz 2, lai būtu 218°. Karstākajam ('+high+'°) drīkst pielikt ne vairāk kā 2, lai nepārsniegtu 222°.':
     'Karstākajam ('+high+'°) jāatņem vismaz 2, lai būtu 222°. Vēsākajam ('+low+'°) drīkst atņemt ne vairāk kā 2, lai nebūtu zem 218°.')+' Tātad «Visi pieci» ir '+sign(k)+'.');
   assert.equal(218-Math.min(...other),k);assert.equal(222-Math.max(...other),k);
   const shift=k>0?'+ 2':'− 2';
   assert.equal(adjust,who[l.target]+' tagad ir '+v[l.target]+' '+shift+' = '+now+'°. '+(s<0?
     'Jāatņem vismaz 4, lai būtu 222°. Svira vairāk par 4 neatņem, tātad tā ir −4. ':
     'Jāpieliek vismaz 4, lai būtu 218°. Svira vairāk par 4 nepieliek, tātad tā ir +4. ')+
     who[mate]+': '+v[mate]+' '+shift+(s>0?' + 4':' − 4')+' = '+sol[mate]+'°.');
   assert.doesNotMatch([rest,adjust].join(' '),/[≥≤]|(^|\s)[ks](\s|$)/);
   assert.deepEqual([...L.notation(l)],[
     low+' + k ≥ 218 un '+high+' + k ≤ 222, tāpēc k = '+sign(k)+'.',
     v[l.target]+' '+shift+' + s '+(s>0?'≥ 218':'≤ 222')+' un s ir no −4 līdz +4, tāpēc s = '+sign(s)+'.']);
   assert.equal(v[l.target]+k+s,s>0?218:222);
   L.solve(l);assert.equal(l.revealed,false);assert.equal(l.won,false);
   assert.deepEqual(L.heat(v,l.menu[l.i],l.all,l.pair),sol);
   L.bake(l);assert.equal(l.won,true);
  }
 }
});

const seasonRows=[[1,[224,216,218,220,222],4,null,null],[2,[218,220,222,220,220],0,null,null],[3,[221,219,219,220,221],0,null,null],[4,[216,224,222,220,218],4,null,2],[5,[224,216,218,220,222],4,1,null],[3,[224,216,216,220,224],4,null,null],[4,[222,220,218,216,224],3,null,2],[2,[216,224,224,220,216],3,null,null],[5,[218,220,222,224,216],3,0,null],[6,[224,220,216,216,224],0,1,3]];
test('Two-basket instructions follow the names, gap and edges of every case',()=>{
 const object=['Piparu','Pogu','Magoni','Ūsu','Rūdi'];
 for(const t of S.cases().filter(t=>t.second!==null)){
  const step=(basket,second,tied=false)=>S.pairStep({basket,second,tied},t,M.names);
  const a=M.names[t.first],b=M.names[t.second];
  assert.equal(step(217,223),'Velc abus grozus, līdz '+a+' ir par '+t.gap+'\u00a0°C siltāks nekā '+b+'.');
  assert.equal(step(224,224),a+' ir malā. Tagad velc '+object[t.second]+' pa kreisi.');
  assert.equal(step(216,216),b+' ir malā. Tagad velc '+object[t.first]+' pa labi.');
  assert.equal(step(224,216),step(217,223)); // Too wide, so neither edge hint applies.
  assert.equal(step(t.answer,t.other),'Starpība der! Spied «Sasiet ar '+t.gap+'\u00a0°C virvi».');
  assert.equal(step(t.answer,t.other,true),'Kustini abus grozus kopā un spied «Atlaid dēli!».');
 }
});
test('C1 and C6: exact season, unique follow-up tasks and no pre-solved board',()=>{
 const deck=S.cases();
 assert.deepEqual(deck.slice(0,10).map(t=>[t.kind,t.temp,t.first,t.second,t.liar]),seasonRows);
 assert.equal(new Set(deck.map(S.signature)).size,deck.length);
 assert.ok(deck.length>140);
 for(const [i,t] of deck.entries()){
  if(i)assert.notEqual(t.kind,deck[i-1].kind);
  assert.equal(S.matches(t,...S.startBaskets(t,i)),false);
  assert.equal(t.answer,t.temp[t.first]);
  if(t.second!==null)assert.equal(t.other,t.temp[t.second]);
  if(t.kind===3)assert.equal(t.liar,null);
 }
 console.log('Distinct tasks scheduled',deck.length);
});
test('C2, C4 and C5: 140 marks sums, 560 inversions and 228 unique two-basket solutions',()=>{
 let one=0,liars=0,both=0;
 for(const [,,v] of S.plans())for(let i=0;i<5;i++){
  const t=S.make(2,v,i);
  assert.equal(220+t.marks.reduce((a,b)=>a+b),v[i]);one++;
  for(const liar of t.visible){
   const item=S.make(4,v,i,null,liar);
   const roll=(who,amount)=>S.voice(v[who],amount,who===item.liar);
   assert.deepEqual(t.visible.filter(j=>roll(j,-4)>roll(j,4)),[liar]);
   assert.equal(roll(liar,220-v[liar]),4);liars++;
  }
  for(let j=i+1;j<5;j++)if(v[i]!==v[j]){
   const pair=S.make(5,v,i,j),solutions=[];
   for(let x=216;x<=224;x++)for(let y=216;y<=224;y++)if(S.matches(pair,x,y))solutions.push([x,y]);
   assert.deepEqual(solutions,[[Math.max(v[i],v[j]),Math.min(v[i],v[j])]]);both++;
  }
 }
 assert.deepEqual([one,liars,both],[140,560,228]);
});
test('C3: the discriminating steps are plus one and minus one',()=>{
 for(const d of [-4,-3,-2,-1,1,2,3,4]){
  const ambiguous=[];
  for(let t=216;t<=224;t++)if(S.possible(t,d).length!==1)ambiguous.push(t);
  assert.equal(!ambiguous.length,Math.abs(d)===1);
 }
});

test('The season covers all 24 hiding places and no Magone at the counter',()=>{
  let mask=0;
  for(const t of S.cases()){
    mask|=S.placeBit(t.first,t.answer);
    if(t.second!==null)mask|=S.placeBit(t.second,t.other);
  }
  assert.equal(mask,2**25-1-(1<<12));
  assert.equal((S.book({...S.fresh(),seenPlaces:mask}).match(/class="hit"/g)||[]).length,24);
});
test('Notebook seals keep actual winning levers and the selected hidden slice',()=>{
  for(let i=0;i<16;i++){
    const s=S.fresh(),card=F.deck[i%8],l=L.create(i,card.start);
    assert.doesNotMatch(S.book(s),/Regulators virvi|Lapiņa|detektīva zīme/);
    S.award(s,6,i);assert.equal(s.pages,32);
    S.award(s,8,i,card.hidden[1]);assert.equal(s.pages,160);
    assert.ok(S.book(s).includes(M.names[card.hidden[1]]+' · vidējais'));
    assert.doesNotMatch(S.book(s),/Svira palīdz tad/);
    S.award(s,7,i);assert.equal(s.pages,224);
    const first=S.book(s);
    assert.ok(first.includes(L.heat(l.v,l.good,l.k,l.s).join(', ')+' °C'));
    S.award(s,7,i+1);assert.equal(S.book(s),first);
    for(let n=1;n<=5;n++){s.turn=i%2?1:-1;S.award(s,n)}
    assert.match(S.book(s),/Ceptuves detektīva zīme/);
  }
});

test('Both clues are necessary on every two-basket card',()=>{
 const deck=S.cases(),pairs=[];
 for(let a=216;a<=224;a++)for(let b=216;b<=224;b++)pairs.push([a,b]);
 const counts=t=>[pairs.filter(([a,b])=>a+b===t.sum).length,pairs.filter(([a,b])=>a-b===t.gap).length];
 let checked=0;
 for(const t of deck)if(t.second!==null){
   assert.ok(counts(t).every(n=>n>1));
   assert.deepEqual(pairs.filter(([a,b])=>a+b===t.sum&&a-b===t.gap),[[t.answer,t.other]]);
   checked++;
 }
 assert.deepEqual(counts(deck[8]),[7,3]);assert.deepEqual(counts(deck[9]),[5,5]);
 assert.deepEqual(deck.slice(8,10).map(t=>[t.answer,t.other,t.sum,t.gap]),[[224,218,442,6],[224,220,444,4]]);
 console.log('Both clues required',checked,'of',deck.length);
});

test('The medal accepts all eight assisted pages. Later independent examples upgrade the same pages',()=>{
 const s=S.fresh();
 s.caseHelp=true;S.helpCard(s,0);
 for(let page=1;page<=8;page++)S.award(s,page,0,F.deck[0].hidden[0]);
 assert.equal(s.pages,255);assert.equal(s.helpPages,255);
 assert.equal(S.book(s).match(/Ar palīdzību/g).length,8);
 assert.match(S.book(s),/Ceptuves detektīva zīme/);
 S.reopen(s);
 for(let page=2;page<=5;page++){s.num=page-1;S.award(s,page)}
 for(let page=6;page<=8;page++)S.award(s,page,F.deck.length);
 assert.equal(s.helpPages,255);
 for(const [page,num] of [[1,0],[2,7],[3,5],[4,6],[5,8],[6,8],[7,8],[8,8]]){
   s.num=num;
   if(page<=5)assert.equal(S.cases()[num].kind,page);
   S.award(s,page,1,F.deck[1].hidden[0]);
   assert.equal(S.note(s,page),'Tagad jau patstāvīgi!');
   assert.equal(s.helpPages&(1<<(page-1)),0);
 }
 assert.equal(s.helpPages,0);assert.match(S.book(s),/Ceptuves detektīva zīme/);
 s.caseHelp=true;
 for(let page=1;page<=8;page++)S.award(s,page,0);
 assert.equal(s.helpPages,0);
});
test('Help follows the card, mistakes follow the submitted exercise, and solved work cannot earn a second award',()=>{
 const s=S.fresh();
 S.helpCard(s,0);
 for(const id of ['lever','half','wind']){
   assert.equal(S.cardMark(s,0,id,'solve'),false);
   S.cardMark(s,1,id,'miss');
   assert.equal(S.cardMark(s,1,id,'solve'),false);
   assert.equal(S.cardMark(s,2,id,'solve'),true);
   assert.equal(S.cardMark(s,2,id,'solve'),false);
   assert.equal(s.work[id+2],'gold');
 }
 for(const prefix of ['master','case']){
   S.merit(s,prefix+'1','miss');
   assert.equal(S.merit(s,prefix+'1','solve'),false);
   assert.equal(S.merit(s,prefix+'2','solve'),true);
   assert.equal(S.merit(s,prefix+'2','solve'),false);
 }
});

test('Old sessions retain gold, open pages and examples, even beyond the shorter deck',()=>{
 const read=data=>Function('document','sessionStorage',sources.join('\n')+'\nreturn breadSeason.fresh()')(
   {getElementById:()=>null},{getItem:()=>JSON.stringify(data)});
 for(const num of [0,3,8,9,443,478]){
   const state=read({num,stage:'won',pages:255,halfProof:true,gold:31,stamps:31,seenPlaces:1023,
     ropeCard:4,sliceCard:3,leverCard:7,rdFirst:true,tries:1});
   assert.deepEqual([state.pages,state.helpPages,state.gold,state.stamps,state.seenPlaces],[255,0,31,31,1023]);
   assert.deepEqual([state.ropeCard,state.sliceCard,state.leverCard],[4,3,7]);
   assert.ok(state.num<S.cases().length&&state.halfProof&&state.halfSolved);
   assert.doesNotMatch(S.book(state),/Ar palīdzību/);
   assert.match(S.book(state),/Ceptuves detektīva zīme/);
 }
 const active=read({num:3,stage:'truth',savedHint:1,pages:7});
 assert.ok(active.caseHelp);assert.equal(active.helpPages,0);
});

test('Four cases, unique archive answers, two universal turns and all tied positions',()=>{
 const deck=S.cases(),range=Array.from({length:9},(_,i)=>216+i);
 assert.deepEqual(S.path,[0,2,3,4]);
 assert.deepEqual(S.path.map(i=>deck[i].answer),[222,221,218,222]);
 assert.deepEqual(S.possible(221,0),[221,222]);
 assert.equal(S.voice(221,1),S.voice(221,0));assert.equal(S.voice(221,-1),4);
 assert.equal(440-deck[3].answer,222);assert.equal(deck[4].sum-deck[4].gap,432);
 let ropes=0,probes=0,mirrors=0;
 for(const t of deck){
   assert.equal(t.temp.reduce((a,b)=>a+b),1100);
   if(t.kind===3){
     probes++;
     for(const d of [-1,1])assert.equal(S.discriminates(t,d),true);
     for(let d=-4;d<=4;d++)if(S.discriminates(t,d)){
       for(const n of t.temp)assert.deepEqual(S.possible(n,d),[n]);
     }
   }
   if(t.liar!==null){
     // A +4 turn moves the liar into a colder mood. No honest witness does that.
     assert.deepEqual(t.visible.filter(i=>S.voice(t.temp[i],4,i===t.liar)<S.voice(t.temp[i],0,i===t.liar)),[t.liar]);
   }
   if(t.kind===4){
     mirrors++;const reflected=440-t.answer;
     assert.deepEqual(range.filter(x=>x+reflected===440),[t.answer]);
   }
   if(t.second===null)assert.deepEqual(range.filter(x=>S.matches(t,x,0)),[t.answer]);
   else{
     ropes++;
     const tied=range.filter(y=>range.includes(y+t.gap)).map(y=>[y,y+t.gap]);
     assert.deepEqual(tied.filter(([y,x])=>x+y===t.sum),[[t.other,t.answer]]);
     if(t===deck[4])assert.deepEqual(tied,[[216,222],[217,223],[218,224]]);
   }
 }
 assert.equal(ropes,129);
 const files=[2,3,4,5,6].flatMap(k=>S.archiveIds(k));
 assert.equal(new Set(files).size,files.length);
 assert.deepEqual(files.slice().sort((a,b)=>a-b),deck.flatMap((t,i)=>S.path.includes(i)||([3,4].includes(t.kind)&&t.answer===220)?[]:[i]));
 console.log('Archive',files.length,'ropes',ropes,'turns',probes,'mirrors',mirrors);
});
test('Every reachable step of the old deck retains its dossier and all earned records',()=>{
 let data;
 const Old=Function('document','sessionStorage',sources.join('\n')+'\nreturn breadSeason')(
   {getElementById:()=>null},{getItem:()=>JSON.stringify(data)});
 const original=[[],['hunt','calc','balance','choose'],['balance'],['probe','balance'],['liar','truth','balance'],['balance'],['liar','truth','balance']];
 let checks=0;
 for(const [num,t] of Old.cases().entries()){
   const stages=original[t.kind].concat('won');
   if(num===1)stages.push('choose');
   for(const stage of stages){
     data={num,stage,found:15,shift:1,turn:1,solved:31,pages:207,gold:23,stamps:31,seenPlaces:2289,helpPages:3,
       savedHint:0,caseHelp:true,work:{case0:'gold',lever3:'miss'},basket:t.answer,second:t.second===null?217:t.other,tries:1};
     const s=Old.fresh();
     assert.deepEqual([s.num,s.pages,s.helpPages,s.gold,s.stamps,s.seenPlaces,s.work,s.basket,s.second,s.caseHelp,s.solved,s.turn],
       [num,207,3,23,31,2289,data.work,t.answer,data.second,true,31,1]);
     const expected=stage==='choose'?'balance':stage==='truth'?(t.kind===4?'mirror':'balance'):
       stage==='balance'&&t.kind===3?'door':stage==='balance'&&t.kind===4?'mirror':stage;
     assert.equal(s.stage,expected);
     data=s;assert.deepEqual(Old.fresh(),s);checks++;
   }
 }
 console.log('Old steps checked',checks);
});
