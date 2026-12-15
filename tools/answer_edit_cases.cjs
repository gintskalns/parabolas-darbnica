// Run all six views in isolated pages sharing one browser process.
// Use the actual DOM handlers, with expected answers calculated outside the grader.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');
const url = pathToFileURL(path.resolve(__dirname,'../index.html')).href+'?analytics=off';
const edited = 'Atbilde mainīta. Pārbaudi vēlreiz.';

test('Edit and recheck all lesson families in six views',async t=>{
  const browser = await workshopBrowser();
  for (const width of [375,768,1200]) for (const colorScheme of ['light','dark']) {
    await t.test(width+' '+colorScheme,async t=>{
      const page = await browser.newPage({viewport:{width,height:900},colorScheme,hasTouch:true,reducedMotion:'reduce'});
      t.after(()=>page.close());
      page.setDefaultTimeout(5000);
      const failures = [];
      page.on('pageerror',e=>failures.push(e.message));
      page.on('request',req=>{if (!req.url().startsWith('file:')) failures.push(new URL(req.url()).origin);});
      page.on('dialog',d=>d.accept());
      const l = s=>page.locator(s);
      async function evidence(n,selector) {
        if (process.env.EDIT_CAPTURES && width!==768) {
          await l(selector).evaluate(node=>node.scrollIntoView({block:'center'}));
          await page.screenshot({path:path.join(process.env.EDIT_CAPTURES,n+'-'+width+'-'+colorScheme+'.png')});
        }
      }
      // KP22 must work without ever opening the roots task first.
      await page.goto(url+'#prasme=running.climb');
      assert.equal(await l('html').getAttribute('data-theme'),colorScheme);
      const clock=l('[data-clock]'), message=l('[data-clock-feedback]');
      assert.equal(await message.innerText(),'Atbilde vēl nav pārbaudīta.');
      for (const [raw,expected] of [['','Ievadi ierašanās laiku.'],['17:61:00','Ievadi laiku formātā hh:mm:ss.'],
        ['10:38:24','Pārbaudi, vai skrējiena ilgumam pieskaitīji starta laiku.'],
        ['17:38:40','Atceries, ka minūtes decimāldaļa jāreizina ar 60.'],['17:38:24','Pareizi!']]) {
        await clock.fill(raw);
        if (raw) assert.equal(await message.innerText(),edited);
        await clock.press('Enter');
        assert.equal(await message.innerText(),expected);
        if (raw==='17:38:40') await evidence('25','[data-clock]');
      }
      assert.match(await l('[data-clock-worked]').innerText(),/638,4.*17:38:24.*01:08:24/);
      await page.goto(url+'#prasme=quadratic.guess');
      const formula=l('#guess-formula'), verdict=l('#guess-result');
      for (const [level,correct] of [[0,'(x−2)²−1'],[1,'2(x−2)²−1']]) {
        if (level) await l('#guess-level').selectOption({index:level});
        assert.equal(await verdict.innerText(),'');
        const given=await l('#guess-curve').getAttribute('d');
        for (const [raw,state] of [['','input'],['x+','input'],[correct,'correct'],['x²','incorrect'],[level?correct:'x²−4x+3','correct']]) {
          await formula.fill(raw);
          if (raw) {
            assert.equal(await verdict.innerText(),edited);
            assert.equal(await l('#guess-compare [stroke-dasharray],#guess-compare line').count(),0);
            assert.equal(await l('#guess-curve').getAttribute('d'),given);
            if (raw==='x²−4x+3') await evidence('05','#guess-formula');
          }
          await formula.press('Enter');
          assert.equal(await verdict.getAttribute('data-state'),state);
        }
      }
      await page.keyboard.press('Escape');
      await page.goto(url+'#prakse=saknes&grutiba=1&seed=0');
      const root=l('#practice-answer'), feedback=l('#practice-feedback');
      assert.match(await l('#practice-function').innerText(),/x².*3x.*2/);
      assert.match(await l('#practice-help').innerText(),/x₁; x₂/);
      for (const [raw,state] of [['','input'],['?','input'],['1,2','input'],['4; 5','incorrect'],['2; 1','correct'],['1,0; 2,00','correct']]) {
        await root.fill(raw);
        if (raw) assert.equal(await feedback.innerText(),edited);
        await l('#practice-check').tap();
        assert.equal(await feedback.getAttribute('data-state'),state);
        if (raw==='1,2') {
          assert.match(await feedback.innerText(),/semikolu.*x₁; x₂/);
          await evidence('03','#practice-answer');
        }
      }
      const result = await page.evaluate(practiceCases,edited);
      assert.deepEqual(result.errors,[]);
      assert.equal(result.passed.length,27);
      await page.goto(new URL('matricu-darbnica/index.html?analytics=off',url).href);
      const cells=l('.cell-input'), matrix=l('#feedback');
      assert.equal(await matrix.innerText(),'');
      const check=page.getByRole('button',{name:'Pārbaudīt',exact:true});
      await check.click();
      assert.equal(await matrix.getAttribute('data-state'),'input');
      for (const [i,v] of ['−4','7','6','5'].entries()) await cells.nth(i).fill(v);
      await check.click();
      assert.match(await matrix.innerText(),/3 no 4/);
      await cells.last().fill('3');
      assert.equal(await matrix.innerText(),edited);
      await check.click();
      assert.equal(await matrix.getAttribute('data-state'),'correct');
      for (const [i,v] of ['−4','7','6','3'].entries()) {
        await cells.nth(i).fill('?');
        assert.equal(await l('.cell-input[data-state=right]').count(),3);
        await check.click();
        assert.equal(await cells.nth(i).getAttribute('aria-invalid'),'true');
        await cells.nth(i).fill(v);
        await check.click();
        assert.equal(await matrix.getAttribute('data-state'),'correct');
      }
      await page.goto(url);
      const explored = await page.evaluate(explorerCases,edited);
      assert.deepEqual([...result.passed,28,...explored].sort((a,b)=>a-b),Array.from({length:46},(_,i)=>i+1));
      assert.deepEqual(failures,[]);
    });
  }
});

// These two helpers run inside the page to exercise the real workshop in one session.
function practiceCases(edited) {
  const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
  const passed=[25,5,3], errors=[];
  let row;
  function expect(ok,detail) { if (!ok) throw Error(row+' '+detail); }
  function run(id,body) {
    row=id;
    try { body(); if (!passed.includes(id)) passed.push(id); }
    catch (e) { errors.push('Entry '+id+' '+e.message+' '+e.stack.split('\n')[1]); }
    finally { q('dialog[open]')?.close(); }
  }
  function set(el,value) {
    if (typeof el==='string') el=q(el);
    if (['radio','checkbox'].includes(el.type)) {
      if (el.checked!==value) el.click();
    } else {
      el.value=String(value);
      expect(el.value===String(value),'unavailable '+value);
      for (const name of ['input','change']) el.dispatchEvent(new Event(name,{bubbles:true}));
    }
  }
  const skill=id=>openPracticeSkill(practiceSkills.find(item=>item.id===id));
  function cycle(fields,values,bad,output,submit,options={}) {
    const controls=()=>all(fields);
    let elements=controls();
    const status=q(output);
    const send=()=>{
      if (submit) submit(); else elements[0].form.requestSubmit();
      // Some lessons rebuild option controls on submit.
      elements=controls();
    };
    const write=values=>values.forEach((v,i)=>set(elements[i],v));
    const state=()=>status.dataset.state;
    expect(elements.length===values.length,fields+' count '+elements.length);
    expect(!['incorrect','correct','input'].includes(state()),output+' initial '+state());
    expect(!elements.some(el=>el.getAttribute('aria-invalid')==='true'),'initial error');
    if (options.blank || elements.every(el=>!el.value)) {
      send();
      expect(state()==='input','blank '+status.textContent);
      expect(status.textContent.trim(),'missing field guidance');
    }
    write(values);
    set(elements[0],bad);
    send();
    expect(state()==='incorrect','wrong '+status.textContent);
    set(elements[0],values[0]);
    expect(status.textContent===edited,'wrong edit '+status.textContent);
    send();
    expect(state()==='correct','correct '+status.textContent);
    if (options.locked) return;
    for (let i=0;i<elements.length;i++) {
      const el=elements[i];
      const v=values[i];
      const changed=el.type==='checkbox'?!v:el.tagName==='SELECT'?[...el.options].find(o=>o.value!==String(v))?.value:'?';
      set(el,changed);
      expect(status.textContent===edited,output+' edit '+i+' '+status.textContent);
      expect(el.getAttribute('aria-invalid')!=='true','stale accessible error');
      if (el.type==='text') {
        send();
        expect(state()==='input' && status.textContent.trim(),'malformed '+output+' '+i);
      }
      set(elements[i],v);
      send();
      expect(state()==='correct','recheck '+i+' '+status.textContent);
    }
    expect(status.closest('[role=status]') || status.getAttribute('aria-live'),'missing live status');
    for (const el of elements) {
      const rect=el.getBoundingClientRect();
      expect(rect.width>0 && rect.left>=-1 && rect.right<=innerWidth+1,'clipping '+el.id+' '+rect.left+' '+rect.right);
    }
  }
  run(1,()=>{
    q('#discriminant-practice').open=true;
    set('[name=rootCount][value="2"]',true);
    cycle('#student-discriminant',['1'],'2','#discriminant-feedback');
  });
  run(2,()=>{
    q('#vertex-practice').open=true;
    cycle('#vertex-practice-form input',['1,5','-0.25'],'4','#vertex-practice-feedback',null,{blank:true});
  });
  const grade=()=>q('#practice-check').click();
  run(4,()=>{
    skill('quadratic.symmetry');
    cycle('#practice-answer,#sign-intervals select',['1.5','+','−','+'],'3','#practice-feedback',grade);
  });
  run(6,()=>{
    skill('quadratic.basket');
    for (const [i,p] of [4,3,5].entries()) {
      set('#basket-level',q('#basket-level').options[i].value);
      cycle('#basket-p,#basket-q',[p,7],p+1,'#basket-result');
    }
  });
  run(7,()=>{
    skill('hyperbola.coefficient');
    cycle('#practice-answer',[-6],6,'#practice-feedback',grade,{blank:true});
    cycle('#quadrant-pair',['II un IV'],'I un III','#quadrant-feedback');
  });
  run(8,()=>{
    skill('hyperbola.sketch');
    const correct=all('[name=sketch]').find(el=>el.closest('label').querySelector('desc').textContent.includes('atstarpe'));
    set(all('[name=sketch]').find(el=>el!==correct),true);
    set('[name=reason][value=division]',true);
    q('#sketch-form').requestSubmit();
    expect(q('#sketch-feedback').dataset.state==='incorrect','wrong sketch');
    set(correct,true);
    expect(q('#sketch-feedback').textContent===edited,'edited sketch');
    q('#sketch-form').requestSubmit();
    expect(q('#sketch-feedback').dataset.state==='correct','sketch');
    cycle('#sketch-fix',['remove'],'point','#sketch-repair-result',null,{locked:true});
  });
  run(9,()=>{
    skill('hyperbola.asymptotes');
    for (const [i,values] of [[1,3],[-2,-1]].entries()) {
      set('#shift-example',q('#shift-example').options[i].value);
      cycle('#shift-x,#shift-y',values,9,'#shift-verdict',null,{blank:true});
    }
  });
  run(10,()=>{
    skill('hyperbola.intersections');
    for (const n of [2,0,1]) {
      cycle('#intersection-guess',[n],(n+1)%3,'#intersection-result');
      q('#intersection-next').click();
    }
  });
  // Read generated coefficients, then independently evaluate the polynomial
  // or sample on both sides of a root. No application grader supplies answers.
  for (const [id,kind] of [[11,'value'],[12,'roots'],[14,'behavior']]) run(id,()=>{
    skill('polynomial.'+kind);
    const seen=new Set();
    for (let group=0;group<4;group++) {
      if (group) {
        q('#new-exercise-set').click();
        if (q('#save-confirm').open) q('#save-discard').click();
      }
      const cases=JSON.parse(sessionStorage.getItem(learningPrefix+'polynomial')).sets[kind].set;
      for (const [slot,key] of cases.entries()) {
        q('#poly-choice').selectedIndex=slot;
        q('#poly-choice').dispatchEvent(new Event('change'));
        if (kind==='value') {
          // Legacy value sets store integer IDs, unlike the two root catalogues.
          const expected=[-6,13,4,0.625,0,4,8,0.125,7,4,0,1.25];
          cycle('#poly-answer',[expected[key]],999,'#poly-feedback');
          continue;
        }
        const [coefficients,x]=JSON.parse(key);
        const f=t=>coefficients.reduce((v,c)=>v*t+c,0);
        if (kind==='roots') {
          const expected=x.map(t=>f(t)===0);
          cycle('#poly-root-choices input',expected,!expected[0],'#poly-feedback');
        }
        if (kind==='behavior') {
          const select=(index,value)=>set('[name=poly-prediction-'+index+'][value='+value+']',true);
          const choices=x.map(t=>f(t-0.01)*f(t+0.01)<0?'cross':'touch');
          const grade=()=>q('#poly-value-form').requestSubmit();
          const feedback=q('#poly-feedback');
          expect(!feedback.textContent,'initial behavior');
          choices.forEach((v,i)=>select(i,v));
          for (const [i,v] of choices.entries()) {
            select(i,v==='touch'?'cross':'touch');
            grade();expect(feedback.dataset.state==='incorrect','wrong prediction');
            select(i,v);
            expect(feedback.textContent===edited,'changed prediction');
            grade();expect(feedback.dataset.state==='correct','correct prediction');
          }
        }
        seen.add(key);
      }
    }
    if (kind!=='value') expect(seen.size===16,'incomplete rotation');
  });
  run(13,()=>{skill('polynomial.multiplicity');cycle('#poly-multiplicities select',[1,2,'touch',1,3,'cross'],3,'#poly-feedback');});
  run(15,()=>{skill('polynomial.construction');cycle('#poly-construction select,#poly-scale',['(x + 2)','(x − 1)²',-2],'(x − 2)','#poly-feedback');});
  run(16,()=>{skill('rational.denominator-powers');cycle('#power-table input',[2,2,-1,1],3,'#practice-feedback',grade);});
  // Replay the finite applied pools. Derive answers from the original quantities.
  function variants(key,rows,fields,answers) {
    skill((key==='hill'||key==='week'?'running.':'rational.')+key);
    for (const data of rows) {
      startExercise([key,...data]);
      const output=['hill','week'].includes(key)?'#run-'+key+' [data-feedback]':'#'+key+'-feedback';
      const [expected,extra]=answers(...data);
      cycle(fields,expected,999,output);
      if (extra!==undefined) cycle('#'+key+'-limit',[extra],key==='trip'?999:extra==='yes'?'no':'yes','#'+key+'-limit-feedback');
    }
  }
  run(18,()=>variants('trip',storyPools.trip,'#trip-size',(bus,p,c,m)=>[[bus/(c-p)],Math.ceil(bus/(m-p))]));
  run(19,()=>variants('tile',storyPools.tile,'#tile-side',(side,n,count)=>[[side/n],Number.isInteger(Math.sqrt(count))?'yes':'no']));
  run(20,()=>variants('printer',storyPools.printer,'#printer-hours',(a,t)=>[[a*t/(a-t)],'no']));
  run(21,()=>variants('week',trainingWeeks.map(w=>[w.id]),'#run-week [data-answer]',id=>{
    const {goal,days,lapKm,climbA,climbB}=trainingWeeks[id];
    const km=days.reduce((n,[x])=>n-x,goal.km);
    const climb=days.reduce((n,[,h])=>n-h,goal.climb);
    const laps=km/lapKm, b=(climb-laps*climbA)/(climbB-climbA);
    return [[km,climb,laps-b,b]];
  }));
  run(26,()=>variants('hill',storyPools.hill,'#run-hill [data-answer]',(x,c)=>{
    const peak=300+c*x*x, end=300+8*c*x-16*c;
    return [[x,peak,peak-300,peak-end,end-300,(peak-300)/(10*x)]];
  }));
  run(17,()=>{
    skill('rational.roots-and-domain');
    for (const data of domainPool) {
      startExercise(data);
      const [,k,h=0]=data;
      const answer=k>0?'Nav reālu sakņu':[h-Math.sqrt(-k),h+Math.sqrt(-k)].join(';');
      cycle('#practice-answer,#excluded-answer',[answer,h],'99;98','#practice-feedback',grade);
    }
  });
  run(3,()=>{
    skill('quadratic.read-roots');
    for (const level of [1,2,3]) for (const data of rootSetFromSeed(level,42)) {
      startExercise(data);
      const [a,b,c]=data, d=Number((b*b-4*a*c).toFixed(8)), x=-b/(2*a), y=a*x*x+b*x+c;
      const round=n=>Number(n.toFixed(8));
      q('#discriminant-practice').open=true;
      q('#vertex-practice').open=true;
      set('[name=rootCount][value="'+(d<0?0:d===0?1:2)+'"]',true);
      cycle('#student-discriminant',[round(d)],999,'#discriminant-feedback');
      cycle('#vertex-practice-form input',[round(x),round(y)],999,'#vertex-practice-feedback');
      if (d>=0) {
        const values=[(-b+Math.sqrt(d))/(2*a)];
        if (d>0) values.push((-b-Math.sqrt(d))/(2*a));
        cycle('#practice-answer',[values.map(round).join(';')],'98;99','#practice-feedback',grade);
      } else {
        set('#practice-answer','3'); grade();
        expect(q('#practice-feedback').dataset.state==='incorrect','wrong roots');
        set('#practice-no-roots',true);
        expect(q('#practice-feedback').textContent===edited,'choice edit');
        grade(); expect(q('#practice-feedback').dataset.state==='correct','no roots');
      }
    }
    const card=q('#practice-hint'), worked=q('#root-worked-example');
    card.open=true;
    for (const [level,seed] of [[1,8],[2,112]]) {
      const row=rootSetFromSeed(level,seed)[2];
      const [a,b,c]=row;
      expect([2,4].every(x=>a*x*x+b*x+c===0),'collision fixture');
      startExercise(row);
      expect(card.open && worked.textContent.includes('V(7; −8)'),'unsafe worked roots');
      expect(!worked.textContent.includes('V(3; −2)'),'stale reference');
      cycle('#practice-answer',['2;4'],'5;9','#practice-feedback',grade);
    }
    startExercise([1,-8,15]);
    expect(card.open && worked.textContent.includes('V(3; −2)'),'refresh open reference');
    expect(!q('#practice-help').textContent.includes('3; 5'),'unsafe example');
    cycle('#practice-answer',['3; 5'],'1;2','#practice-feedback',grade);
  });
  for (const [id,key,values] of [[22,'pace',[6,'5.5','10.91']],[23,'reserve',['0 < x < 3','3 < x < 6',11,25]],[24,'climb',[24,132,'5:30',120,'5:00']]]) run(id,()=>{
    skill('running.'+key);
    const prefix='#run-'+key+' ';
    if (id===22) {set(prefix+'[data-answer]',6);q(prefix+'[data-predict]').click();}
    if (id===23) for (const k of [0,3,6]) set(prefix+'[type=checkbox][value="'+k+'"]',true);
    cycle(prefix+'[data-answer]',values,id===23?values[1]:99,prefix+'[data-feedback]');
  });
  run(27,()=>{
    set('#student-task','x² = 2x + 3');
    q('#task-entry').requestSubmit();
    cycle('#equation-answer',['−1; 3'],'1;3','#equation-feedback');
  });
  return {passed,errors};
}

function explorerCases(edited) {
  const q=s=>document.querySelector(s), seen=[];
  function expect(ok,detail) { if (!ok) throw Error(detail); }
  function change(el,v) {
    el.value=v;
    for (const name of ['input','change']) el.dispatchEvent(new Event(name,{bubbles:true}));
  }
  function family(id) {
    q('.family-picker [value='+id+']').click();
    q('#show-explorer').click();
  }
  function formula(v) {
    const field=q('#student-formula');
    change(field,v);
    field.form.requestSubmit();
    expect(!q('#formula-feedback').textContent,'formula '+v);
  }
  family('parabola');
  formula('x²−3x+2'); seen.push(29);
  change(q('#point-x'),'2');
  expect(q('#point-y').textContent.includes('0'),'point ordinate'); seen.push(30);
  change(q('#c'),'5'); expect(q('#point-y').textContent.includes('3'),'changed ordinate'); seen.push(31);
  family('hyperbola');
  q('#open-determinant').click(); change(q('#det-slider'),'2');
  expect(q('#det-reading').textContent.includes('izņemts'),'determinant');
  q('#determinant-lesson').close(); seen.push(32);
  const stories=[
    [33,'garden','garden','(5; 25)'],[34,'garden',null,'(1; 0)','x²−3x+2'],
    [35,'garden','ball','(1; 5)'],[36,'garden','antenna','1,25'],
    [37,'bucket','bucket','(2; 6)'],[38,'bucket',null,'(2; 3,5)','7/x'],
    [39,'bucket',null,'(2; −3)','−6/x'],[40,'bucket','train','80'],
    [41,'bucket','resistor','(12; 3)'],[42,'cube','box','64'],[43,'cube','vessels','73']
  ];
  for (const [id,name,preset,expected,own] of stories) {
    family({garden:'parabola',bucket:'hyperbola',cube:'polynomial'}[name]);
    const card=q('#'+name+'-card'), find=s=>card.querySelector(s);
    card.open=true;
    change(find('.example-source'),own?'own':'library');
    if (own) formula(own);
    else if (name==='cube') change(find('select.example-choice'),preset);
    else find('[value='+preset+']').click();
    const toggle=find(':scope > button'), figure=find('figure');
    if (figure.hidden) toggle.click();
    expect(!figure.hidden,id+' hidden graph');
    if ([40,42,43].includes(id)) {
      const field=find('.life-variant input'), status=find('.life-variant [role=status]');
      const predict=v=>{ change(field,v); find('.life-variant > button').click(); };
      expect(!status.textContent && !field.value,id+' initial');
      predict('?'); expect(status.dataset.state==='input',id+' malformed');
      predict(id===43?'13':'99'); expect(status.dataset.state==='incorrect',id+' wrong');
      if (id===43) {
        expect(status.textContent.includes('2 dm') && !status.textContent.includes('73 L'),'vessel comparison');
        q('#cube-points circle').dispatchEvent(new MouseEvent('click',{bubbles:true}));
        expect(field.value==='13' && status.dataset.state==='incorrect','exploration changed grade');
      }
      change(field,expected);
      expect(status.textContent===edited,id+' edit');
      predict(expected);
      expect(status.dataset.state==='correct',id+' correct');
      change(field,'');
      expect(status.textContent===edited,id+' clear');
      predict(expected);
      expect(status.dataset.state==='correct',id+' recheck');
    }
    expect(figure.textContent.includes(expected),id+' missing '+expected);
    expect(figure.querySelector('svg').getBoundingClientRect().width>0,id+' graph size');
    seen.push(id);
    toggle.click();
    if ([40,42,43].includes(id)) {
      const seen=new Set();
      for (let i=0;i<lifePools[preset].length;i++) {
        const data=lifeStream(preset).current();
        const [,b,m,c]=data;
        const answer=id===40?data[0]/b:id===42?(m?b:b**3):b**3+m*b+c;
        seen.add(JSON.stringify(data));
        const field=find('.life-variant input'), status=find('.life-variant [role=status]');
        const check=find('.life-variant > button');
        if (i) expect(!field.value && !status.textContent,'variant did not reset '+preset);
        change(field,'999');check.click();
        expect(status.dataset.state==='incorrect',preset+' wrong');
        change(field,String(answer));
        expect(status.textContent===edited,preset+' edit');
        check.click();expect(status.dataset.state==='correct',preset+' correct '+answer);
        if (i+1<lifePools[preset].length) check.nextElementSibling.click();
      }
      expect(seen.size===lifePools[preset].length,'rotation '+preset);
    }
  }
  family('rational');
  const rational=q('#rational-life'), field=q('#rational-prediction'), result=q('#rational-verdict');
  rational.open=true;
  for (const [id,story,wrong,right] of [[44,'trip','Jā','Nē'],[45,'tiles','Divas reizes','Četras reizes'],[46,'printers','9 h','2 h']]) {
    change(q('#rational-story'),story);
    expect(!result.textContent && !field.value,id+' initial');
    field.form.requestSubmit();
    expect(result.textContent==='Izvēlies paredzējumu.',id+' blank');
    change(field,wrong);field.form.requestSubmit();
    expect(result.textContent && result.textContent!=='Pareizi!',id+' wrong');
    change(field,right);expect(result.textContent===edited,id+' edit');
    field.form.requestSubmit();expect(result.textContent==='Pareizi!',id+' correct');
    change(field,wrong);expect(result.textContent===edited,id+' changed');
    change(field,right);field.form.requestSubmit();
    expect(result.textContent==='Pareizi!' && !rational.querySelector('figure').hidden,id+' recheck');
    seen.push(id);
  }
  return seen;
}
