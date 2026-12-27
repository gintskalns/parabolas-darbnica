// Run with the same Playwright installation as the other Practice checks.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {workshopBrowser} = require('./workshop_browser.cjs');
const {seededIntegers} = require('./seeded-integers.cjs');
const {readFileSync} = require('node:fs');
const {createServer} = require('node:http');

const url=pathToFileURL(path.resolve(__dirname,'..','index.html'));
url.searchParams.set('analytics','off');
const invalidInputs=[
  ['x²=4=0','vienu vienādības'],['x²=','labās puses'],['=4','kreisās puses'],
  ['x³=8','pakāpes līdz 2'],['(x−1)(x−2)=0','Iekavas'],['2/x=4','Dalīšana'],
  ['x^y=4','Pakāpei'],['x²+=4','plusa zīmes'],['x²<4','Nevienādības'],['2*x²=8','Reizināšanas zīme']
];

test('SP1.1 student flow and graph from the standalone workshop',async t=>{
  const browser=await workshopBrowser();
  for(const width of [375,1200]) for(const theme of ['light','dark']) {
    await t.test(width+' px '+theme,async t=>{
      const page=await browser.newPage({viewport:{width,height:width===375?560:850},colorScheme:theme,hasTouch:width===375,offline:true});
      page.setDefaultTimeout(4500);
      t.after(()=>page.close());
      const errors=[],network=[];
      // Observe real opens of the Latvian application dialog, including repeat opens.
      const confirmations=()=>page.evaluate(()=>window.confirmationCount);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
      await page.goto(url.href);
      await page.evaluate(()=>{
        window.confirmationCount=0;
        const dialog=document.querySelector('#eq-confirm');
        new MutationObserver(records=>{
          window.confirmationCount+=records.filter(r=>r.oldValue===null).length;
        }).observe(dialog,{attributeFilter:['open'],attributeOldValue:true});
      });
      const entry=page.getByLabel('Ieraksti savu uzdevumu',{exact:true});
      const submit=page.getByRole('button',{name:'Rādīt risinājumu',exact:true});
      for(const field of [entry,submit]){
        const box=await field.boundingBox();
        assert.ok(box && box.y>=0 && box.y+box.height<=page.viewportSize().height,
          'Entry fits the initial screen: '+await field.getAttribute('id')+' '+JSON.stringify(box)+' in '+JSON.stringify(page.viewportSize()));
      }
      assert.equal(await page.locator('html').getAttribute('data-theme'),theme);
      const solve=async expr=>{await entry.fill(expr);await entry.press('Enter');};
      const panel=page.locator('#equation-panel'),solution=page.locator('#equation-solution');
      const answer=page.getByLabel('Manas saknes'),kind=page.getByLabel('Atbildes veids');
      const grade=async(type,text='')=>{
        await kind.selectOption(type);
        if(type==='roots'){await answer.fill(text);await answer.press('Enter');}
        else await panel.getByRole('button',{name:'Pārbaudīt saknes'}).click();
        return page.locator('#equation-feedback').innerText();
      };
      for(const [expr,roots,vertex,D,checks] of [
        ['x²=4',[-2,2],[0,-4],16,['x = (0 ± 4)/2','(−2)² = 4','2² = 4']],
        ['x²=2x+3',[-1,3],[1,-4],16,['x = (2 ± 4)/2','(−1)² = 1, labā puse 2·(−1) + 3 = 1','3² = 9, labā puse 2·3 + 3 = 9']],
        ['2x²−3x+1=0',[0.5,1],[0.75,-0.125],1,['x = (3 ± 1)/4','2·(0,5)² − 3·(0,5) + 1 = 0','x₁ = 0,5, x₂ = 1']],
      ]){
        const before=await confirmations();
        await solve(expr);
        assert.ok(await panel.isVisible(),expr);
        assert.equal(await page.locator('#svg-title').textContent(),'Starpības grafiks');
        assert.equal(await solution.getAttribute('open'),null);
        assert.equal(await panel.locator('#intercept-markers circle[visibility="visible"],.eq-root,#equation-steps li').count(),0);
        assert.ok(await panel.locator('#eq-roots').isDisabled());
        await solution.locator('summary').press('Enter');
        assert.match(await page.locator('#eq-confirm').innerText(),/Šajā skatā/);
        await page.locator('#eq-reveal').press('Enter');
        await page.locator('#eq-vertex').check();
        // Keep the original SVG coordinate assertions after intentional disclosure.
        const reading=await page.locator('#graph').evaluate((svg,{roots,vertex})=>{
          // The lesson starts centered at zero with 26.5 SVG units per coordinate unit. Check the real SVG geometry.
          const coord=([x,y])=>new DOMPoint(315+x*26.5,185-y*26.5);
          const markers=[...svg.querySelectorAll('#intercept-markers circle')].map(e=>[+e.getAttribute('cx'),+e.getAttribute('cy')]);
          const vp=svg.querySelector('#vertex-marker').points.getItem(0);
          const v=coord(vertex),curve=svg.querySelector('#curve');
          return {markers:roots.every(x=>markers.some(([u,w])=>u===coord([x,0]).x && w===coord([x,0]).y)),
            vertex:vp.x===v.x && Math.abs(vp.y+10-v.y)<0.001,
            onCurve:[...roots.map(x=>[x,0]),vertex].every(p=>curve.isPointInStroke(coord(p))),
            axes:[...svg.querySelectorAll('#scales text')].map(el=>el.textContent).filter(v=>v==='x'||v==='y')};
        },{roots,vertex});
        assert.deepEqual(reading,{markers:true,vertex:true,onCurve:true,axes:['x','y']});
        assert.equal(await confirmations(),before+1);
        const steps=await page.locator('#equation-steps').innerText();
        for(const str of ['D = b² − 4ac',' = '+D,'x = (−b ± √D)',...checks])assert.ok(steps.includes(str),expr+' missing '+str+' in '+steps);
        await solution.locator('summary').press('Enter');
        assert.equal(await solution.getAttribute('open'),null);
        await solution.locator('summary').press('Enter');
        assert.equal(await solution.getAttribute('open'),'');
        assert.equal(await confirmations(),before+1);
        await solution.locator('summary').press('Enter');
        if(expr==='x²=4'){
          assert.equal(await grade('roots','2; −2'),'Pareizi!');
          assert.match(await grade('roots','2'),/Viena sakne/);
        }
        if(expr==='x²=2x+3' && process.env.EQUATION_SCREENSHOTS && theme===(width===375?'dark':'light')){
          await grade('roots','−1; 3');
          await solution.locator('summary').click();
          await panel.scrollIntoViewIfNeeded();
          await page.screenshot({fullPage:width===375,path:path.join(process.env.EQUATION_SCREENSHOTS,'sp1-equation-'+width+'.png')});
        }
      }
      for(const [expr,type,value,markerCount,height] of [
        ['2x²+x=2x²+3','roots','3',1,null],['x²=x²','all','',0,0],['x²=x²+1','none','',0,-1],
        ['0,1x²+0,2x²=0,3x²','all','',0,0],['x²+2x+1=0','roots','-1',1,null],
        ['3x²+2x+5=0','none','',0,null]
      ]){
        await solve(expr);assert.equal(await grade(type,value),'Pareizi!',expr);
        assert.equal(await panel.locator('#intercept-markers circle[visibility="visible"]').count(),markerCount);
        if(expr==='2x²+x=2x²+3') {
          assert.ok(await page.locator('#curve').evaluate(p=>[-1,0,3].every(x=>
            p.isPointInStroke(new DOMPoint(315+x*26.5,185-(x-3)*26.5)))));
        }
        if(height!==null) {
          const points=await page.locator('#curve').evaluate(p=>[0,.25,.5,.75,1].map(f=>p.getPointAtLength(f*p.getTotalLength()).y));
          assert.ok(points.every(y=>y===185-height*26.5));
          assert.equal(await panel.locator('#vertex-marker').getAttribute('visibility'),'hidden');
        }
      }
      for(const [input,reason] of invalidInputs){
        await solve(input);assert.ok(await panel.isHidden());
        assert.equal(await entry.getAttribute('aria-invalid'),'true');
        const message = await page.locator('#task-error').innerText();
        assert.ok(message.includes(reason));
        if(width===375 && theme==='light') t.diagnostic(input+' → '+message);
      }
      for(const raw of ['<b data-probe=sp1>tests</b>=4','x'.repeat(513)+'=0']){
        await solve(raw);assert.equal(await entry.getAttribute('aria-invalid'),'true');
        assert.ok(await panel.isHidden());assert.equal(await page.locator('[data-probe=sp1]').count(),0);
      }
      await solve('0.5x^2=2');
      assert.ok(page.url().includes('?analytics=off#f='));
      await page.reload();assert.equal(await entry.inputValue(),'0.5x^2=2');
      assert.ok(await panel.isVisible());assert.equal(await grade('roots','2;-2'),'Pareizi!');
      await page.getByRole('button',{name:'Izpētīt koeficientus'}).click();
      await page.locator('#c').fill('7');assert.ok(await panel.isHidden());assert.equal(new URL(page.url()).hash,'#izpete=parabola');
      assert.match(await page.locator('#current-formula').innerText(),/7/);
      const formula=page.getByLabel('Sava formula',{exact:true});
      await formula.fill('x2=4');await formula.press('Enter');assert.ok(await panel.isVisible());
      await page.getByRole('button',{name:'Risini pats',exact:true}).click();assert.ok(await panel.isHidden());
      assert.equal(await entry.inputValue(),'');
      for(const [expr,family] of [['y=x²−4','parabola'],['2/x','hyperbola'],['x−4/x','rational']]){
        await solve(expr);
        assert.equal(await page.locator('main').getAttribute('data-family'),family);
        assert.ok(await panel.isHidden());
        await page.getByRole('button',{name:'Risini pats',exact:true}).click();
      }
      await page.goto(url.href+'#f=%E0%');assert.equal(await entry.getAttribute('aria-invalid'),'true');
      await page.goto(url.href+'#f='+encodeURIComponent('x²+=4'));
      assert.ok((await page.locator('#task-error').innerText()).includes('plusa'));
      await page.goto(url.href+'#f='+encodeURIComponent('1'.repeat(513)+'=2'));
      assert.match(await page.locator('#task-error').innerText(),/512/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    });
  }
});

test('The same fractional roots are graded and checked exactly in both lessons', async t => {
  const browser = await workshopBrowser();
  const page = await browser.newPage({offline:true});
  t.after(() => page.close());
  await page.goto(url.href);
  const entry = page.getByLabel('Ieraksti savu uzdevumu', {exact:true});
  await entry.fill('y = 3x² − x');
  await entry.press('Enter');
  await page.getByRole('button', {name:'Risināt pašam', exact:true}).click();

  const practiceAnswer = page.locator('#practice-answer');
  const practiceCheck = page.locator('#practice-check');
  const retry = 'Nepareizi. Vari mēģināt vēlreiz.\nViena sakne ir pareiza. Pārbaudi otru.';
  await practiceAnswer.fill('0; 1/2');
  await practiceCheck.click();
  assert.equal(await page.locator('#practice-feedback').innerText(), retry);
  await practiceAnswer.fill('0; 1/3');
  await practiceCheck.click();
  assert.equal(await page.locator('#practice-feedback').innerText(), 'Pareizi!');
  await page.locator('#practice-substitution summary').click();
  await page.locator('#substitution-lines').getByText('f(1/3) = 3·(1/3)² − (1/3) = 0 — ir sakne.', {exact:true}).waitFor();

  await entry.fill('3x² − x = 0');
  await entry.press('Enter');
  const equationAnswer = page.getByLabel('Manas saknes');
  await equationAnswer.fill('0; 1/2');
  await equationAnswer.press('Enter');
  assert.equal(await page.locator('#equation-feedback').innerText(), retry);
  await equationAnswer.fill('0; 1/3');
  await equationAnswer.press('Enter');
  assert.equal(await page.locator('#equation-feedback').innerText(), 'Pareizi!');
  await page.locator('#equation-solution summary').click();
  assert.ok(await page.locator('#eq-confirm').isHidden());
  await page.locator('#equation-steps').getByText(
    'Pārbaude pie x = 1/3: kreisā puse 3·(1/3)² − (1/3) = 0, labā puse 0 = 0.', {exact:true}
  ).waitFor();
});

test('Student equation answers, worked text and visible graph agree', async t => {
  const browser = await workshopBrowser();
  const page = await browser.newPage({offline:true});
  t.after(() => page.close());
  await page.goto(url.href);
  const entry = page.getByLabel('Ieraksti savu uzdevumu', {exact:true});
  const answer = page.getByLabel('Manas saknes');
  const feedback = page.locator('#equation-feedback');
  const steps = page.locator('#equation-steps');
  async function solve(equation) {
    await entry.fill(equation);
    await entry.press('Enter');
    await page.locator('#equation-solution summary').click();
    await page.locator('#eq-reveal').click();
    assert.ok(await steps.isVisible(), equation);
  }
  async function grade(text) {
    await answer.fill(text);
    await answer.press('Enter');
    return feedback.innerText();
  }

  await t.test('Decimal separators in the equation and the answer', async () => {
    for (const equation of ['0,5x² = 1,125', '0.5x² = 1.125']) {
      await solve(equation);
      assert.equal(await page.locator('#equation-original').innerText(), 'Tava ievade: ' + equation);
      assert.match(await steps.innerText(), /x₁ = −1,5, x₂ = 1,5\./);
      for (const text of ['−1,5; 1,5', '−1.5; 1.5']) {
        assert.equal(await grade(text), 'Pareizi!', equation + ' with ' + text);
      }
    }
  });

  await t.test('Rounded roots are graded and described as approximations', async () => {
    await solve('x² = 2');
    assert.equal(await grade('−1,4142; 1,4142'), 'Pareizi!');
    assert.match(await grade('−1,4; 1,4'), /Ievieto katru savu x vērtību/);
    const text = await steps.innerText();
    assert.match(text, /x₁ ≈ −1,4142, x₂ ≈ 1,4142\./);
    for (const x of ['−1,4142', '1,4142']) {
      assert.ok(text.includes('(' + x + ')² = 1,99996164'), text);
    }
    assert.doesNotMatch(text, /1,4142\)?²\s*=\s*2\b/);
  });

  await t.test('Switching equations replaces the root markers and worked answer', async () => {
    const cases = [
      {equation:'x² = 4', roots:[-2, 2], result:'x₁ = −2, x₂ = 2.'},
      {equation:'x² + 2x + 1 = 0', roots:[-1], result:'x = −1.'},
      {equation:'x² + 1 = 0', roots:[], result:'Reālu sakņu nav.'},
    ];
    for (const {equation, roots, result} of cases) {
      await solve(equation);
      assert.equal(await answer.inputValue(), '', equation);
      assert.equal(await feedback.innerText(), '', equation);
      // The visible x-axis crosses y=185, with x=0 at 315 and 26.5 SVG units per x unit.
      const markers = await page.locator('#graph #intercept-markers circle:visible').evaluateAll(
        circles => circles.map(c => [c.cx.baseVal.value, c.cy.baseVal.value]).sort((a,b) => a[0]-b[0])
      );
      assert.deepEqual(markers, roots.map(x => [315 + 26.5*x, 185]), equation);
      const text = await steps.innerText();
      assert.deepEqual(cases.filter(c => text.includes(c.result)).map(c => c.result), [result], text);
      const substitutions = [...text.matchAll(/Pārbaude pie x = ([^:]+):/g)].map(m => m[1]);
      assert.deepEqual(substitutions, roots.map(x => String(x).replace('-', '−')), equation);
      if (roots.length) assert.equal(await grade(roots.join('; ')), 'Pareizi!');
    }
  });
});

test('Generated Latvian equation explanations use decimal commas and valid signs', async t => {
  const seed = 20261208, integer = seededIntegers(seed);
  const browser = await workshopBrowser();
  const page = await browser.newPage({offline:true});
  t.after(() => page.close());
  await page.goto(url.href);

  for (let number=1; number<=1000; number++) {
    // Construct a(x − h)² − a·offset = 0, or a linear/constant difference.
    const a = integer(1,8) * (integer(0,1) ? 1 : -1);
    const h = integer(-15,15)/2;
    const distance = integer(1,8)/2;
    const right = integer(0,100) + 0.5;
    const kind = number % 7;
    let left;
    if (kind < 4) {
      const squared = distance*distance;
      const offset = [squared, 0, -squared, 2][kind];
      left = a+'x² '+signed(-2*a*h)+'x '+signed(a*(h*h-offset)+right);
    } else if (kind === 4) {
      left = a+'x '+signed(right-h);
    } else {
      left = String(kind === 5 ? right : right+1);
    }
    const raw = left+' = '+right;
    const equation = number%2 ? raw : raw.replaceAll('.',',');
    const label = 'seed='+seed+', case='+number+', equation='+equation;

    // Use the real submission path. Exclude the student's verbatim input from formatting checks.
    const rendered = await page.evaluate(value => {
      const entry = document.querySelector('#student-task');
      entry.value = value;
      entry.form.requestSubmit();
      const solution = document.querySelector('#equation-solution');
      solution.querySelector('summary').click();
      document.querySelector('#eq-reveal').click();
      return {
        original:document.querySelector('#equation-original').innerText,
        understood:document.querySelector('#equation-understood').innerText,
        reduced:document.querySelector('#equation-reduced').innerText,
        steps:[...solution.querySelectorAll('li')].map(step=>step.innerText),
        visible:solution.getBoundingClientRect().height>0,
      };
    },equation);
    assert.equal(rendered.original,'Tava ievade: '+equation,label);
    assert.ok(rendered.visible && rendered.steps.length>=2,label+' missing visible solution');
    // Every right-hand side has a known fractional digit, even in the constant cases.
    const decimal = String(right).replace('.',',');
    assert.ok(rendered.understood.endsWith(' = '+decimal),label+' got '+rendered.understood);
    assert.ok(rendered.steps[0].includes('('+decimal+')'),label+' got '+rendered.steps[0]);
    for (const text of [rendered.understood,rendered.reduced,...rendered.steps]) {
      assert.ok(text.trim(),label+' empty generated line');
      assert.doesNotMatch(text,/NaN|undefined|\+\s*[−-]|\d\.\d/u,label+' got '+text);
    }
  }

  function signed(value) {
    return (value<0 ? '− ' : '+ ')+Math.abs(value);
  }
});

const workshopPath = '/parabolas-darbnica/';
const workshopAddress = 'https://gintskalns.github.io'+workshopPath;
const collector = 'https://gateway.umami.is/api/send';

// Serve the release HTML from disk under its normal origin. All traffic is intercepted.
async function localWorkshop(page,receive) {
  const html = readFileSync(path.resolve(__dirname,'..','index.html'));
  await page.route('**/*',async route=>{
    const request = route.request();
    const address = new URL(request.url());
    if (address.origin+address.pathname===workshopAddress)
      return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if (address.href===collector && request.method()==='POST') return receive(route);
    return route.abort();
  });
}

test('A teacher shares the displayed root set without sharing work', async t => {
  const browser = await workshopBrowser();
  const home = workshopAddress + '?analytics=off';
  const seeded = home + '#prakse=saknes&grutiba=1&seed=4821';
  const expected = ['2x² + 12x + 18', '−x² + 3x', '−x² − 4x − 3', 'x² + 2x + 2'].map(f => 'y = ' + f);

  for (const width of [375,1200]) await t.test(width + ' px', async t => {
    async function freshProfile(address) {
      const context = await browser.newContext({viewport:{width,height:800}, permissions:['clipboard-read','clipboard-write']});
      t.after(() => context.close());
      const page = await context.newPage();
      await localWorkshop(page, () => assert.fail('Unexpected analytics request'));
      await page.goto(address);
      return page;
    }
    async function equations(page) {
      const choice = page.locator('#practice-choice'), original = await choice.inputValue(), formulas = [];
      for (let i=0; i<4; i++) {
        await choice.selectOption(String(i));
        formulas.push(await page.locator('#practice-function').innerText());
      }
      await choice.selectOption(original);
      return formulas;
    }
    async function copy(page) {
      await page.getByRole('button',{name:'Kopēt saiti uz šo skatu'}).click();
      await page.getByText('Saite nokopēta',{exact:true}).waitFor();
      return page.evaluate(() => navigator.clipboard.readText());
    }
    async function verifyRecipient(page, level, formulas) {
      assert.equal(await page.locator('#show-practice').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#practice-type').inputValue(),'roots');
      assert.equal(await page.locator('#practice-difficulty').inputValue(),level);
      assert.equal(await page.locator('#set-progress').innerText(),'Atrisināti 0 no 4');
      assert.equal(await page.locator('#practice-answer').inputValue(),'');
      assert.equal(await page.locator('#practice-notes').inputValue(),'');
      assert.deepEqual(await equations(page),formulas);
    }
    const seededTeacher = await freshProfile(seeded);
    await verifyRecipient(seededTeacher,'1',expected);
    await seededTeacher.locator('#practice-answer').fill('−3');
    await seededTeacher.locator('#practice-check').click();
    const seedLink = await copy(seededTeacher);
    assert.equal(seedLink,seeded);
    await verifyRecipient(await freshProfile(seedLink),'1',expected);
    await seededTeacher.reload();
    assert.equal(await seededTeacher.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
    assert.equal(await seededTeacher.locator('#practice-answer').inputValue(),'−3');
    await seededTeacher.locator('#new-exercise-set').click();
    const next = await equations(seededTeacher);
    assert.ok(next.every(formula => !expected.includes(formula)));
    await seededTeacher.reload();
    assert.deepEqual(await equations(seededTeacher),next);
    await verifyRecipient(await freshProfile(await copy(seededTeacher)),'1',next);

    const teacher = await freshProfile(home);
    const starter = await equations(teacher);
    await teacher.locator('#practice-notes').fill('Skolotāja pieraksts');
    await teacher.locator('#practice-answer').fill('1; 2');
    await teacher.locator('#practice-check').click();
    const copied = await copy(teacher);
    assert.equal(copied,home + '#prakse=saknes&grutiba=1&seed=0');
    await verifyRecipient(await freshProfile(copied),'1',starter);
    assert.equal(await teacher.locator('#set-progress').innerText(),'Atrisināti 1 no 4');
    assert.equal(await teacher.locator('#practice-notes').inputValue(),'Skolotāja pieraksts');

    for (const level of ['1','2','3']) {
      if (level==='1') await teacher.locator('#new-exercise-set').click();
      else await teacher.locator('#practice-difficulty').selectOption(level);
      const generated = await equations(teacher);
      assert.notDeepEqual(generated,starter);
      const link = await copy(teacher);
      assert.match(link,new RegExp('#prakse=saknes&grutiba=' + level + '&seed=[1-9]\\d*$'));
      await teacher.reload();
      assert.equal(await copy(teacher),link);
      await verifyRecipient(await freshProfile(link),level,generated);
    }
    const entry = teacher.locator('#student-task');
    await entry.fill('x² = 4');
    await entry.press('Enter');
    const pupil = await freshProfile(teacher.url());
    assert.ok(await pupil.locator('#equation-panel').isVisible());
    assert.equal(await pupil.locator('#student-task').inputValue(),'x² = 4');
    assert.equal(await pupil.locator('#equation-answer').inputValue(),'');

    // A pre-SP5 browser already has its four equations, but no seed to reproduce them.
    const old = await freshProfile(seeded);
    await old.evaluate(() => {
      const key = 'parabolas-darbnica.learning.v1.active';
      const pointer = JSON.parse(sessionStorage.getItem(key));
      delete pointer.seed;
      // Seed an existing device profile. A new navigation starts in temporary mode.
      localStorage.setItem(key,JSON.stringify(pointer));
    });
    await old.goto(home);
    await old.click('#session-list');
    await old.click('#legacy-root-set');
    await verifyRecipient(await freshProfile(await copy(old)),'1',expected);
  });
});

test('Projector reveals the existing equation steps one at a time', async t => {
  const browser = await workshopBrowser();
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  t.after(() => page.close());
  await localWorkshop(page, () => assert.fail('Unexpected analytics'));
  await page.goto(workshopAddress+'?analytics=off');
  const entry = page.locator('#student-task');
  await entry.fill('x² = 4');
  await entry.press('Enter');
  await page.locator('#equation-answer').fill('2');
  const previousURL = page.url();
  assert.equal(await page.locator('#equation-steps li').count(),0);
  const steps = await page.evaluate(()=>studentEquationSteps(activeEquation).steps);
  const rootIndex = steps.findIndex(text => text.includes('x₁ = −2, x₂ = 2'));
  assert.ok(rootIndex > 0);
  const plot = page.locator('#graph');
  const curve = await page.locator('#curve').getAttribute('d');
  const enter = page.getByRole('button',{name:'Projektora režīms',exact:true});
  await enter.click();
  const dialog = page.getByRole('dialog',{name:'x² = 4'});
  const shown = dialog.locator('ol li');
  assert.equal(await shown.count(),0);
  const next = dialog.getByRole('button',{name:'Nākamais solis'});
  for (const element of [dialog.getByRole('heading',{name:'x² = 4'}),plot,next]) {
    const box = await element.boundingBox();
    assert.ok(box && box.width>0 && box.height>0 && box.y>=0 && box.y+box.height<=768);
  }
  assert.ok(await dialog.evaluate(el => el.scrollHeight<=el.clientHeight+1 && getComputedStyle(el).fontSize==='24px'));
  assert.equal(await page.locator('#curve').evaluate(el=>getComputedStyle(el).strokeWidth),'4px');
  for(let i=0;i<steps.length;i++){
    assert.equal(await dialog.locator('#root-marker-1').isVisible(), i>rootIndex);
    if(i%2===0) await next.click(); else await page.keyboard.press('ArrowRight');
    assert.deepEqual(await shown.allTextContents(),steps.slice(0,i+1));
    if(i===rootIndex) {
      for (const id of ['root-marker-1','root-marker-2']) assert.ok(await dialog.locator('#'+id).isVisible());
      if(process.env.SP5_ARTIFACTS) await page.screenshot({path:path.join(process.env.SP5_ARTIFACTS,'projektors.png')});
    }
  }
  assert.ok(await next.isDisabled());
  await dialog.getByRole('button',{name:'Iziet no projektora režīma'}).click();
  await page.locator('#equation-plot #graph').waitFor();
  assert.equal(await page.locator('#curve').getAttribute('d'),curve);
  assert.equal(await page.locator('#equation-steps li,#intercept-markers circle[visibility="visible"]').count(),0);
  assert.equal(page.url(),previousURL);
  assert.equal(await page.locator('#equation-answer').inputValue(),'2');
  await enter.click();
  assert.equal(await shown.count(),0);
  await page.keyboard.press('Escape');
  await page.locator('#equation-plot #graph').waitFor();
});

for (const width of [375,1200]) test('The A4 worksheet prints optional answers at '+width+' px', async t => {
  const seed = width===375 ? 4821 : 0;
  const slot = seed===4821 ? '0' : '1';
  const key = seed===4821
    ? ['x = −3 (dubultsakne)','x = 0 un x = 3','x = −3 un x = −1','Nav reālu sakņu.']
    : ['x = 1 un x = 2','x = −1 (dubultsakne)','Nav reālu sakņu.','x = −1 un x = 1'];
  const browser = await workshopBrowser();
  const context = await browser.newContext({viewport:{width,height:812},permissions:['clipboard-read','clipboard-write']});
  t.after(() => context.close());
  const page = await context.newPage();
  if (!process.env.WORKSHOP_URL) await localWorkshop(page, () => assert.fail('Unexpected analytics'));
  const url = new URL('?analytics=off#prakse=saknes&grutiba=1&seed='+seed,process.env.WORKSHOP_URL || workshopAddress).href;
  await page.goto(url);
  const equations = [];
  for(let i=0;i<4;i++){
    await page.locator('#practice-choice').selectOption(String(i));
    equations.push((await page.locator('#practice-function').innerText()).replace(/^y = /,'')+' = 0');
  }
  await page.locator('#practice-choice').selectOption(slot);
  const note = 'Privāta skolotāja piezīme', answer = seed===4821 ? 'x₁ = −3' : 'x₁ = −1';
  await page.locator('#practice-notes').fill(note);
  await page.locator('#practice-answer').fill(answer);
  await page.locator('#practice-check').click();
  const progress = page.locator('#set-progress');
  assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const open = page.getByRole('button',{name:'Drukāt darba lapu'});
  const preview = page.locator('#worksheet-preview');
  const tasksOnly = preview.getByRole('radio',{name:'Tikai uzdevumus',exact:true});
  const withAnswers = preview.getByRole('radio',{name:'Uzdevumus un atbilžu lapu',exact:true});
  const print = preview.getByRole('button',{name:'Drukāt',exact:true});
  async function checkPreview(answers) {
    assert.equal(await tasksOnly.isChecked(),!answers);
    assert.equal(await withAnswers.isChecked(),answers);
    assert.deepEqual(await preview.locator('#worksheet-tasks li').allTextContents(),equations);
    assert.deepEqual(await preview.locator('article:visible footer span').allInnerTexts(),
      answers ? ['1 / 2','2 / 2'] : ['1 / 1']);
    assert.equal(await preview.getByRole('heading',{name:'Atbildes',exact:true}).isVisible(),answers);
    if (answers) assert.deepEqual(await preview.locator('#worksheet-answers li p').allInnerTexts(),key);
    assert.ok(!(await preview.innerText()).includes(note) && !(await preview.innerText()).includes(answer));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  async function openPreview() {
    await open.focus();
    await page.keyboard.press('Enter');
    await checkPreview(false);
    await page.keyboard.press('Tab');
    assert.ok(await tasksOnly.evaluate(el=>el===document.activeElement));
  }
  async function checkReturn() {
    await preview.waitFor({state:'hidden'});
    assert.ok(await open.evaluate(el=>el===document.activeElement));
    assert.equal(await page.locator('#practice-choice').inputValue(),slot);
    assert.equal(await page.locator('#practice-answer').inputValue(),answer);
    assert.equal(await page.locator('#practice-notes').inputValue(),note);
    assert.equal(await page.locator('#practice-feedback').innerText(),'Pareizi!');
    assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
  }
  async function printPdf(filename,pages) {
    const pdf = await page.pdf({preferCSSPageSize:true,displayHeaderFooter:false,
      path:process.env.SP5_ARTIFACTS && path.join(process.env.SP5_ARTIFACTS,filename)});
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,pages);
    await checkReturn();
  }
  await openPreview();
  await printPdf('darba-lapa-'+seed+'-uzdevumi.pdf',1);
  await openPreview();
  await page.keyboard.press('ArrowRight');
  await checkPreview(true);
  await page.keyboard.press('Tab');
  assert.ok(await print.evaluate(el=>el===document.activeElement));
  await printPdf('darba-lapa-'+seed+'.pdf',2);

  // Switching back must also remove the answer page from actual pagination.
  await openPreview();
  await withAnswers.check();
  await checkPreview(true);
  await tasksOnly.check();
  await checkPreview(false);
  await printPdf('darba-lapa-'+seed+'-atpakal.pdf',1);
  await openPreview();
  await withAnswers.check();
  await page.keyboard.press('Escape');
  await checkReturn();
  await openPreview();
  await preview.getByRole('button',{name:'Aizvērt priekšskatījumu'}).click();
  await checkReturn();
  await page.getByRole('button',{name:'Kopēt saiti uz šo skatu'}).click();
  await page.getByText('Saite nokopēta',{exact:true}).waitFor();
  const copied = await page.evaluate(()=>navigator.clipboard.readText());
  assert.equal(copied,url);
  const pupil = await browser.newPage({viewport:{width:375,height:812}});
  t.after(() => pupil.close());
  if (!process.env.WORKSHOP_URL) await localWorkshop(pupil, () => assert.fail('Unexpected analytics'));
  await pupil.goto(copied);
  assert.equal(await pupil.locator('#set-progress').innerText(),'Atrisināti 0 no 4');
  assert.equal(await pupil.locator('#practice-notes').inputValue(),'');
  for (let i=0;i<4;i++) {
    await pupil.locator('#practice-choice').selectOption(String(i));
    assert.equal((await pupil.locator('#practice-function').innerText()).slice(4)+' = 0',equations[i]);
  }
});

test('Equation fragments and answers stay out of analytics payloads',async t=>{
  const browser = await workshopBrowser();
  for (const search of ['?analytics=off','']) {
    const page = await browser.newPage();
    const events = [];
    const receive = route=>{
      events.push(route.request().postDataJSON().payload);
      return route.fulfill({status:200,body:'{}'});
    };
    await localWorkshop(page,receive);
    await page.goto(workshopAddress+search);
    const entry = page.getByLabel('Ieraksti savu uzdevumu',{exact:true});
    await entry.fill('x²=1369');
    await entry.press('Enter');
    const answer = page.getByLabel('Manas saknes');
    await answer.fill('−37; 37');
    await page.fill('#eq-x','2,73159');
    await page.click('#eq-copy summary');
    await page.fill('#eq-right-2','1368');
    assert.match(await page.innerText('#eq-source'),/1368/);
    await answer.press('Enter');
    assert.equal(await page.locator('#equation-feedback').innerText(),'Pareizi!');
    const link = page.url();
    assert.equal(decodeURIComponent(new URL(link).hash),'#f=x²=1369');
    const classmate = await browser.newPage();
    await localWorkshop(classmate,receive);
    await classmate.goto(link,{waitUntil:'networkidle'});
    assert.equal(await classmate.locator('#student-task').inputValue(),'x²=1369');
    assert.ok(await classmate.locator('#equation-panel').isVisible());
    assert.equal(await classmate.getByLabel('Manas saknes').inputValue(),'');
    assert.equal(await classmate.inputValue('#eq-x'),'');
    assert.equal(await classmate.inputValue('#eq-right-2'),'1369');
    await classmate.close();
    await page.getByRole('button',{name:'Risini pats',exact:true}).click();
    await page.waitForLoadState('networkidle');
    assert.equal(events.length===0,Boolean(search));
    for (const event of events) {
      assert.equal(event.url,workshopPath);
      assert.doesNotMatch(JSON.stringify(event),/1369|1368|73159|−37|; 37|#f=|%C2%B2/);
    }
    await page.close();
  }
});

test('Public pages hide the opt-out control and respect the preference saved in settings',async t=>{
  const browser = await workshopBrowser();
  const receipts = [];
  const server = createServer(async (req,res)=>{
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    receipts.push(JSON.parse(Buffer.concat(chunks).toString()).payload);
    res.writeHead(204).end();
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const localAddress = 'http://127.0.0.1:'+server.address().port+'/api/send';
  for (const width of [375,1200]) await t.test(width+' px',async t=>{
    const context = await browser.newContext({viewport:{width,height:800},hasTouch:width===375,colorScheme:width===375?'dark':'light'});
    t.after(()=>context.close());
    const page = await context.newPage();
    const requests = [];
    page.on('request',req=>{if(req.url()===collector)requests.push(req.url());});
    const receive = async route=>{
      const response = await route.fetch({url:localAddress});
      await route.fulfill({response});
    };
    await localWorkshop(page,receive);
    const start = receipts.length;
    await page.goto(workshopAddress,{waitUntil:'networkidle'});
    assert.equal(receipts.length,start+1,'One page view reaches the local receiver before opt-out');
    const about = page.getByRole('region',{name:'Par šo lapu'});
    const optOut = about.getByLabel('Neuzskaitīt šo pārlūku');
    const remove = about.getByRole('button',{name:'Dzēst šīs nodarbības un pārlūkā saglabātos mācību datus'});
    assert.ok(await optOut.isHidden());
    assert.ok(await about.locator('#analytics-status').isHidden());
    await about.scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const box = await remove.boundingBox();
    assert.ok(box && box.x>=0 && box.x+box.width<=width && box.height>=44);
    if(width===375 && process.env.ABOUT_SCREENSHOT) {
      const clip = await about.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return {x:0,y:r.top+scrollY,width:innerWidth,height:r.height};
      });
      await page.screenshot({path:process.env.ABOUT_SCREENSHOT,fullPage:true,clip});
    }
    await page.locator('#practice-notes').fill('SP6a testa pieraksts');
    await page.locator('#practice-answer').fill('1; 2');
    await page.locator('#practice-check').click();
    await page.locator('#save-work').click();
    await page.waitForSelector('#session-options[data-state=saved]');
    const notebook = page.locator('#notebook');
    const savedNotes = notebook.locator('article').getByText('Pieraksti: SP6a testa pieraksts',{exact:true});
    await notebook.locator('summary').click();
    await savedNotes.waitFor();
    await page.reload({waitUntil:'networkidle'});
    await notebook.locator('summary').click();
    await savedNotes.waitFor();
    assert.ok(receipts.slice(start).some(e=>e.name==='check-answer'));
    assert.ok(receipts.slice(start).every(e=>e.url===workshopPath && !JSON.stringify(e).includes('SP6a testa pieraksts') && !JSON.stringify(e).includes('1; 2')));
    const settings = await context.newPage();
    await localWorkshop(settings,receive);
    await settings.goto(workshopAddress+'?analytics=settings');
    await settings.getByLabel('Neuzskaitīt šo pārlūku').check();
    await page.waitForFunction(()=>document.getElementById('analytics-opt-out').checked);
    await settings.close();
    const checkedRequests=requests.length, checkedReceipts=receipts.length;
    page.once('dialog',dialog=>dialog.dismiss());
    await remove.click();
    assert.ok(await savedNotes.isVisible());
    page.once('dialog',dialog=>dialog.accept());
    await remove.click();
    await about.locator('#clear-work-status').filter({hasText:'Mācību dati dzēsti.'}).waitFor();
    assert.equal(await about.locator('#clear-work-status').innerText(),'Mācību dati dzēsti.');
    await page.reload({waitUntil:'networkidle'});
    assert.ok(await optOut.isHidden());
    await notebook.locator('summary').click();
    await notebook.getByText('Šeit parādīsies melnraksti un saglabātie mēģinājumi.').waitFor();
    assert.equal(await notebook.locator('article').count(),0);
    await page.locator('#practice-answer').fill('1; 2');
    await page.locator('#practice-check').click();
    await page.getByRole('button',{name:'Izpēti funkciju',exact:true}).click();
    assert.ok(await about.isVisible());
    assert.ok(await optOut.isHidden());
    await page.waitForLoadState('networkidle');
    assert.equal(requests.length-checkedRequests,0);
    assert.equal(receipts.length-checkedReceipts,0);
    t.diagnostic('Confirmed a saved attempt before deletion, 0 entries after reload, and 0 collector requests/receipts after opt-out.');
  });
});

// Read the displayed questions before opening print preview. The expected answers
// below come from the mathematics on screen, independently of worksheet generation.
const worksheetSkills = [
  {skill:'hyperbola.coefficient', family:'Hiperbola', title:'Atrodi k pēc punkta', fields:['k aprēķins','Zaru kvadranti']},
  {skill:'polynomial.value', family:'Polinoms', title:'Aprēķini polinoma vērtību punktā', fields:[]},
  {skill:'rational.roots-and-domain', family:'Racionāla funkcija', title:'Atrodi saknes un izslēgto x vērtību', fields:['Reālās saknes','Izslēgtā x vērtība']}
];
const worksheetNumber = n => String(n).replace('-', '−').replace('.', ',');
async function displayedQuestion(page, family) {
  if (family === 'Hiperbola') {
    const marker = page.locator('#given-point text');
    assert.ok(await marker.isVisible());
    const point = await marker.textContent();
    const [x,y] = point.replace(/[()]/g,'').replaceAll('−','-').split(';').map(Number);
    const factors = [x,y].map(n => n < 0 ? '(' + worksheetNumber(n) + ')' : String(n));
    return {prompt:'y = k/x · punkts ' + point, answer:'k = ' + factors.join(' · ') + ' = ' + worksheetNumber(x*y) +
      '. Zari atrodas ' + (x*y > 0 ? 'I un III' : 'II un IV') + ' kvadrantā.'};
  }
  if (family === 'Racionāla funkcija') {
    const prompt = await page.locator('#practice-function').innerText();
    const [,shift,m,sign,n,denominator] = /^y = x(?: ([+−]) (\d+))? ([+−]) (\d+)\/(.+)$/.exec(prompt);
    const h = shift ? (shift==='−'?1:-1)*Number(m) : 0;
    assert.equal(denominator,shift ? '(x '+shift+' '+m+')' : 'x');
    const roots = sign === '−' ? 'Reālās saknes: ' + worksheetNumber(h-Math.sqrt(n)) + ' un ' + worksheetNumber(h+Math.sqrt(n)) + '.' : 'Nav reālu sakņu.';
    return {prompt, answer:roots + ' Izslēgtā x vērtība: '+worksheetNumber(h)+'.'};
  }
  const formula = await page.locator('#poly-practice-formula').innerText();
  const [,arg] = /f\(([^)]+)\)/.exec(await page.locator('label[for="poly-answer"]').innerText());
  const x = Number(arg.replace('−','-').replace(',','.'));
  const terms = formula.slice('f(x) = '.length).replaceAll(' ','').replaceAll('−','-').match(/[+-]?[^+-]+/g);
  const y = terms.reduce((sum,term) => {
    const [,sign,n,variable] = /^([+-]?)(\d*)(x³|x²|x)?$/.exec(term);
    const power = {'x³':3,'x²':2,x:1}[variable] || 0;
    return sum + (sign==='-' ? -1 : 1) * Number(n || 1) * x ** power;
  },0);
  return {prompt:formula+', ja x = '+arg, result:' = '+worksheetNumber(y)+'.'};
}

// Run the same fixed grading cases against the script the browser actually loads.
test('Assembled workshop preserves representative grading and the fixed hyperbola worksheet', async t => {
  const browser = await workshopBrowser();
  const page = await browser.newPage({offline:true});
  t.after(() => page.close());
  await page.goto(url.href+'#prasme=hyperbola.coefficient');
  const actual = await page.evaluate(() => {
    const exercise = practiceExercise(['1','-3','2']);
    const single = practiceExercise(['1','-2.4','1.44']);
    const point = [-2,3];
    // Use the real worksheet while forcing the specified point into its first row.
    const original = pointSeries.set;
    let worksheet;
    try {
      pointSeries.set = [point, ...original.slice(1)];
      worksheet = practiceWorksheet().rows[0].answer;
    } finally {
      pointSeries.set = original;
    }
    const duplicate = assessAnswer(exercise.roots,'1;1',false);
    const comma = assessAnswer(exercise.roots,'1,2',false);
    return {
      point: ['−6','-6','-12/2','6','','x'].map(input => assessPoint(point,input).status),
      roots: [
        assessAnswer(exercise.roots,'2,0;1',false).status,
        duplicate.status,
        duplicate.hint,
        assessAnswer(exercise.roots,'',false).status,
        comma.status,
        comma.hint,
        assessAnswer(single.roots,'1,2',false).status
      ],
      vertex: assessVertex(exercise,'1,5','-0.25').message,
      discriminant: assessDiscriminant(exercise,'1,0','2').message,
      worksheet
    };
  });

  // Independent expectations: xy = −6, roots 1 and 2, vertex (1.5, −0.25), D = 1.
  assert.deepEqual(actual, {
    point: ['correct','correct','correct','incorrect','empty','invalid'],
    roots: [
      'correct','incorrect','Viena sakne ir pareiza. Pārbaudi otru.','empty','invalid',
      'Šķiet, ka ievadīji divas saknes. Atdali tās ar semikolu, piemēram: x₁; x₂.',
      'correct'
    ],
    vertex: 'Pareizi!',
    discriminant: 'Pareizi!',
    worksheet: 'k = (−2) · 3 = −6. Zari atrodas II un IV kvadrantā.'
  });
});

for (const width of [375,1200]) for (const {skill,family,title,fields} of worksheetSkills) {
  test('Family worksheet '+skill+' at '+width+' px', async t => {
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:812}});
    page.setDefaultTimeout(5000);
    if (!process.env.WORKSHOP_URL) await localWorkshop(page,() => assert.fail('Unexpected analytics'));
    const address = new URL('?analytics=off#prasme='+skill,process.env.WORKSHOP_URL || workshopAddress);
    await page.goto(address.href);
    const poly = skill==='polynomial.value';
    const picker = page.locator(poly ? '#poly-choice' : '#practice-choice');
    const input = page.locator(poly ? '#poly-answer' : '#practice-answer');
    const feedback = page.locator(poly ? '#poly-feedback' : '#practice-feedback');
    const check = page.locator(poly ? '#poly-value-form button[type=submit]' : '#practice-check');
    const open = page.getByRole('button',{name:'Drukāt darba lapu'});
    const preview = page.locator('#worksheet-preview');
    const key = preview.getByRole('radio',{name:'Uzdevumus un atbilžu lapu'});
    const tasks = preview.getByRole('radio',{name:'Tikai uzdevumus'});
    const artifacts = process.env.SP5_ARTIFACTS;
    let previous;
    for (const set of ['initial','new']) {
      if (set==='new') {
        await page.getByRole('button',{name:'4 jauni vingrinājumi'}).click();
        if (poly) await page.click('#save-discard');
      }
      const questions = [];
      for (let slot=0;slot<4;slot++) {
        await picker.selectOption({index:slot});
        questions.push(await displayedQuestion(page,family));
      }
      if (previous) assert.notDeepEqual(questions,previous);
      previous = questions;
      if (set==='initial') {
        await picker.selectOption({index:0});
        await input.fill(poly || family==='Hiperbola' ? '−6' : '−2; 2');
        if (family==='Racionāla funkcija') await page.locator('#excluded-answer').fill('0');
        await check.click();
        assert.match(await feedback.innerText(),/Pareizi!/);
      }
      await picker.selectOption({index:1});
      await input.fill('887766');
      if (family==='Racionāla funkcija') await page.locator('#excluded-answer').fill('12345');
      await check.click();
      const verdict = await feedback.innerText();
      assert.match(verdict,/Nepareizi/);
      const progress = await page.locator('#set-progress').innerText();
      assert.equal(progress,'Atrisināti '+(set==='initial'?1:0)+' no 4');
      const stem = [skill,width,set].join('-');
      for (const variant of ['tasks','answers','back']) {
        await open.click();
        assert.ok(await tasks.isChecked());
        assert.equal(await preview.locator('#worksheet-title').innerText(),title);
        assert.equal(await preview.locator('.worksheet-info').first().innerText(),family);
        if (variant!=='tasks') await key.check();
        if (variant==='back') await tasks.check();
        const withAnswers = variant==='answers';
        assert.equal(await preview.locator('#worksheet-answer-page').isVisible(),withAnswers);
        const rows = preview.locator('#worksheet-tasks li');
        assert.deepEqual(await rows.evaluateAll(items=>items.map(el=>el.firstChild.textContent)), questions.map(q=>q.prompt));
        assert.deepEqual(await rows.first().locator('.worksheet-field').allInnerTexts(),fields);
        assert.deepEqual(await preview.locator('article:visible footer span').allInnerTexts(),withAnswers?['1 / 2','2 / 2']:['1 / 1']);
        const solutions = await preview.locator('#worksheet-answers li p').allTextContents();
        if (withAnswers) {
          questions.forEach((q,i) => q.answer ? assert.equal(solutions[i],q.answer) : assert.ok(solutions[i].endsWith(q.result),solutions[i]));
          if (poly && set==='initial') assert.equal(solutions[0],'f(−2) = (−2)³ − (−2) = −8 + 2 = −6.');
          if (artifacts) require('node:fs').writeFileSync(path.join(artifacts,stem+'.json'),JSON.stringify({questions,solutions,fields,title,family}));
        }
        assert.doesNotMatch(await preview.innerText(),/887766|12345/);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        const pdf = await page.pdf({preferCSSPageSize:true,displayHeaderFooter:false,
          path:artifacts && path.join(artifacts,stem+'-'+variant+'.pdf')});
        assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,withAnswers?2:1);
        await preview.waitFor({state:'hidden'});
        assert.ok(await open.evaluate(el=>el===document.activeElement));
        assert.equal(await picker.evaluate(el=>el.selectedIndex),1);
        assert.equal(await input.inputValue(),'887766');
        if (family==='Racionāla funkcija') assert.equal(await page.locator('#excluded-answer').inputValue(),'12345');
        assert.equal(await feedback.innerText(),verdict);
        assert.equal(await page.locator('#set-progress').innerText(),progress);
      }
    }
  });
}

for (const [width,theme] of [[320,'light'],[390,'dark'],[1200,'light']]) {
  test('Irrational roots, sliders, precision and the separated solution at '+width+' px',async t=>{
    const browser = await workshopBrowser();
    const page = await browser.newPage({viewport:{width,height:844},colorScheme:theme,hasTouch:width<600,offline:true});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    t.after(()=>page.close());
    page.setDefaultTimeout(4500);
    const example = '1,4x^2-6,8x+3,2';
    const load = expression => page.goto(url.href+'#f='+encodeURIComponent(expression));
    const fits = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await load(example);
    await page.click('#root-kind summary');
    assert.match(await page.innerText('#root-kind'),/53² < 2832 < 54²/);
    assert.match(await page.innerText('#root-kind'),/bezgalīgs un neperiodisks/);
    await fits();
    await page.fill('#a','1');
    await page.fill('#b','0');
    await page.fill('#c','-4');
    const title = () => page.innerText('#root-kind-title');
    assert.equal(await title(),'Divas racionālas saknes');
    await page.locator('#c-slider').press('PageDown');
    assert.equal(await title(),'Divas iracionālas saknes');
    await page.fill('#c','0');
    assert.equal(await title(),'Viena divkārša sakne');
    await page.fill('#c','1');
    assert.equal(await title(),'Nav reālu sakņu');
    await page.fill('#a','0');
    assert.match(await page.innerText('#root-kind-values'),/Ja a = 0/);
    await page.fill('#student-formula','1,4x² − 6,8x + 3,2');
    await page.press('#student-formula','Enter');
    await page.click('#solve-own');
    assert.equal(await page.inputValue('#root-places'),'4');
    assert.equal(await page.textContent('#practice-key'),'');
    assert.equal(await page.locator('#practice-marks circle').count(),0);
    await page.click('#root-precision summary');
    assert.doesNotMatch(await page.innerText('#practice-form'),/√177|0,5280|4,3292/);
    const check = async answer=>{
      await page.fill('#practice-answer',answer);
      await page.click('#practice-check');
      return page.innerText('#practice-feedback');
    };
    assert.match(await check('0,5280;4,3291'),/Viena sakne ir pareiza/);
    assert.match(await page.innerText('#student-comparison'),/Tuvinājums ir pareizs/);
    assert.match(await check('4.3292;0.528'),/Pareizi!/);
    assert.match(await page.textContent('#substitution-lines'),/pareizs tuvinājums/);
    assert.doesNotMatch(await page.textContent('#substitution-lines'),/nav sakne/);
    page.once('dialog',d=>d.accept());
    await page.click('#practice-solution > summary');
    await page.waitForSelector('#practice-marks circle');
    assert.equal(await page.locator('#practice-marks circle').count(),2);
    assert.equal(await page.innerText('#practice-key'),'x₁ = (17 − √177)/7 ≈ 0,5280\nx₂ = (17 + √177)/7 ≈ 4,3292');
    assert.match(await page.innerText('#practice-roots'),/0,52798… ≈ 0,5280/);
    await fits();
    await page.selectOption('#root-places','2');
    assert.equal(await page.textContent('#practice-key'),'');
    assert.equal(await page.inputValue('#practice-answer'),'4.3292;0.528');
    assert.equal(await page.getAttribute('#practice-feedback','data-state'),'idle');
    assert.match(await check('0,53; 4,33'),/Pareizi!/);
    await page.click('#show-answer-only');
    assert.equal(await page.getAttribute('#practice-solution','open'),null);
    assert.equal(await page.textContent('#practice-key'),'');
    assert.ok(await page.isHidden('#root-precision summary'));
    assert.ok(await page.isVisible('#root-places'));
    await fits();
    await load(example+'=0');
    await page.waitForSelector('#equation-answer');
    await page.fill('#equation-answer','4,3292; 0,528');
    await page.press('#equation-answer','Enter');
    assert.match(await page.innerText('#equation-feedback'),/Pareizi!/);
    assert.match(await page.textContent('#equation-steps'),/√177/);
    assert.deepEqual(errors,[]);
  });
}

const eqExample = 'x² = 2x + 3';
const eqCases = [
  ['−1','1','1','0','0'],['0','0','3','−3','3'],['1','1','5','−4','4'],
  ['2','4','7','−3','3'],['3','9','9','0','0'],['4','16','11','5','5'],
];

for (const width of [375,768,1200]) for (const theme of ['light','dark']) {
  test('Equation comparison, input and disclosure at '+width+' px '+theme,async t=>{
    const browser=await workshopBrowser();
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:width!==1200,offline:true});
    page.setDefaultTimeout(6000);
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url.href+'#f='+encodeURIComponent(eqExample));
    const q=s=>page.locator(s), answer=q('#equation-answer'), field=q('#eq-x');
    const chart=q('#eq-side-graph'), diff=q('#graph'), summary=q('#equation-solution summary');
    const row=()=>q('#eq-table td').allTextContents();
    const view=key=>q('#eq-views [data-view="'+key+'"]').click();
    const snapshot=()=>page.evaluate(()=>[location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage),
      document.querySelector('#equation-panel .lesson-prompt').innerText,document.querySelector('#equation-answer').value]);
    const capture=async name=>{
      if (process.env.EQUATION_SCREENSHOTS) await q('#equation-panel').screenshot({
        path:path.join(process.env.EQUATION_SCREENSHOTS,'eq-'+width+'-'+theme+'-'+name+'.png')
      });
    };
    assert.equal(await q('html').getAttribute('data-theme'),theme);
    assert.match(await q('#equation-panel .lesson-prompt').innerText(),/Tavs uzdevums[\s\S]*x² = 2x \+ 3[\s\S]*Kurām x vērtībām/);
    const concealed=async()=>{
      assert.equal(await q('#equation-steps li,#eq-rows tr,.eq-root,#intercept-markers circle[visibility=visible]').count(),0);
      assert.ok(await q('#eq-roots').isDisabled());
      assert.ok(await q('#eq-full').isHidden());
      assert.doesNotMatch(await q('#equation-panel').ariaSnapshot(),/x₁ = −1|x₂ = 3|\(−1; 1\)|\(3; 9\)/);
    };
    await concealed();
    await answer.fill('−1;3');
    const before=await snapshot();
    for (const key of ['sides','difference','compare']) {
      await view(key);
      assert.equal(await chart.isVisible(),key!=='difference');
      assert.equal(await diff.isVisible(),key!=='sides');
      for (const expected of eqCases) {
        await field.fill(expected[0]);
        assert.deepEqual(await row(),expected);
        assert.equal(await q('.eq-common').count(),expected[3]==='0'?2:0);
      }
    }
    await field.fill('2,137');
    await field.press('Enter');
    assert.equal((await row())[0],'2,137');
    assert.equal(await q('#equation-feedback').innerText(),'');
    await field.fill('2.137');
    await q('#eq-slider').press('ArrowRight');
    assert.equal((await row())[0],'2,237');
    await q('#eq-slider').press('ArrowLeft');
    assert.equal((await row())[0],'2,137');
    assert.ok(await q('#eq-slider').evaluate(el=>getComputedStyle(el).outlineStyle!=='none'));
    await field.fill('2');
    await view('sides');
    await view('compare');
    assert.deepEqual(await row(),eqCases[3]);
    const layout=await page.evaluate(()=>{
      const svg=[document.querySelector('#eq-side-graph'),document.querySelector('#graph')];
      const [a,b]=svg.map(el=>el.getBoundingClientRect());
      const collides=svg.some(el=>{
        const area=el.getBoundingClientRect(),labels=[...el.querySelectorAll('text')].map(t=>t.getBoundingClientRect());
        return labels.some((r,i)=>r.width===0 || r.left<area.left-1 || r.right>area.right+1 || r.top<area.top-1 || r.bottom>area.bottom+1 ||
          labels.slice(i+1).some(l=>l.left<r.right && l.right>r.left && l.top<r.bottom && l.bottom>r.top));
      });
      return {overflow:document.documentElement.scrollWidth>innerWidth,collides,
        aligned:Math.abs(a.width-b.width)<1 && Math.abs(+svg[0].querySelector('.eq-guide').getAttribute('x1')-
          +svg[1].querySelector('.eq-guide').getAttribute('x1'))<0.01,
        stacked:a.bottom<=b.top,sideBySide:a.right<=b.left && Math.abs(a.top-b.top)<1};
    });
    assert.deepEqual(layout,{overflow:false,collides:false,aligned:true,stacked:width===375,sideBySide:width!==375});
    await capture('independent');
    await q('#zoom-in').click();
    const [a,b]=await Promise.all([chart,diff].map(async el=>JSON.parse(await el.getAttribute('data-bounds'))));
    assert.deepEqual([a.xMin,a.xMax],[b.xMin,b.xMax]);
    assert.equal(a.xMax-a.xMin,10);
    await q('#zoom-reset').click();
    await q('#eq-fine').check();
    await q('#show-grid').uncheck();
    assert.ok(await q('#eq-fine').isDisabled());
    await q('#show-grid').check();
    assert.ok(await q('#eq-fine').isChecked());
    await q('#eq-guides').uncheck();
    assert.equal(await q('.eq-guide').count(),0);
    await q('#eq-guides').check();
    await q('#eq-axis').check();
    assert.equal(await q('.eq-axis').count(),1);
    assert.equal(await q('.eq-vertex').count(),0);
    await q('#eq-vertex').check();
    await q('#eq-axis').uncheck();
    assert.equal(await q('.eq-axis').count(),0);
    assert.equal(await q('.eq-vertex').count(),1);
    await q('#eq-vertex').uncheck();
    for (const [svg,n] of [[chart,-2],[diff,2]]) {
      await svg.scrollIntoViewIfNeeded();
      const p=await svg.evaluate((el,x)=>{
        const v=new DOMPoint(315+26.5*x,185).matrixTransform(el.getScreenCTM());
        return [v.x,v.y];
      },n);
      if (width===1200) {
        await page.mouse.click(...p);
        assert.ok(Math.abs(Number((await field.inputValue()).replace('−','-').replace(',','.'))-n)<.1);
        await page.mouse.move(...p);
        await page.mouse.down();
        await page.mouse.move(p[0]+34,p[1],{steps:3});
        await page.mouse.up();
        assert.ok(Number((await field.inputValue()).replace('−','-').replace(',','.'))>n+1);
      } else {
        await page.touchscreen.tap(...p);
        assert.ok(Math.abs(Number((await field.inputValue()).replace('−','-').replace(',','.'))-n)<.15);
        assert.match(await svg.evaluate(el=>getComputedStyle(el).touchAction),/pan-y/);
      }
    }
    await field.fill('2');
    await concealed();
    await summary.press('Enter');
    assert.ok(await q('#eq-cancel').evaluate(el=>document.activeElement===el));
    await q('#eq-cancel').press('Enter');
    assert.deepEqual(await snapshot(),before);
    await concealed();
    await q('#eq-copy summary').click();
    await q('#eq-right-2').fill('4');
    assert.deepEqual(await row(),['2','4','8','−4','4']);
    assert.equal(await q('.eq-original').count(),2);
    assert.deepEqual(await snapshot(),before);
    await q('#open-projector').click();
    assert.equal(await q('#projector-plot .eq-original,#projector-plot .eq-point').count(),0);
    await page.keyboard.press('Escape');
    await q('#equation-plot #graph').waitFor();
    assert.deepEqual(await row(),['2','4','8','−4','4']);
    await q('#eq-reset').click();
    assert.deepEqual(await row(),eqCases[3]);
    assert.deepEqual(await snapshot(),before);
    await q('#eq-right-2').fill('4');
    await answer.press('Enter');
    assert.equal(await q('#equation-feedback').innerText(),'Pareizi!');
    assert.deepEqual(await row(),eqCases[3]);
    assert.equal(await q('.eq-root').count(),2);
    assert.match(await q('#eq-roots-text').innerText(),/−1; 1.*−1; 0[\s\S]*3; 9.*3; 0/);
    assert.equal(await q('#eq-rows tr').count(),0);
    await q('#eq-full summary').click();
    await q('#eq-rows tbody').waitFor();
    assert.deepEqual(await q('#eq-rows td').allTextContents(),eqCases.slice(0,5).flat());
    await capture('revealed');
    await q('#eq-roots').uncheck();
    assert.equal(await q('.eq-root,#intercept-markers circle[visibility=visible]').count(),0);
    assert.deepEqual(errors,[]);
  });
}

test('Equation corrections, a new task, and exact versus displayed equality',async t=>{
  const page=await (await workshopBrowser()).newPage({offline:true});
  t.after(()=>page.close());
  page.setDefaultTimeout(5000);
  const q=s=>page.locator(s);
  const solve=async eq=>{
    await q('#student-task').fill(eq);
    await q('#student-task').press('Enter');
    assert.ok(await q('#equation-panel').isVisible());
  };
  const submit=async text=>{
    await q('#equation-answer').fill(text);
    await q('#equation-answer').press('Enter');
    return q('#equation-feedback').innerText();
  };
  await page.goto(url.href);
  await solve(eqExample);
  await q('#eq-x').fill('2');
  await submit('2');
  const message=await q('#eq-mistake').innerText();
  assert.match(message,/Tu iesniedzi x = 2\. Kreisā puse ir 4, labā ir 7\. Starpība ir −3\. Atrodi vietu, kur abas vērtības sakrīt\./);
  assert.equal(await q('.eq-wrong').count(),3);
  await q('#eq-x').fill('0');
  assert.equal(await q('#eq-mistake').innerText(),message);
  await q('#equation-answer').fill('−1');
  assert.equal(await q('#eq-mistake').textContent(),'');
  assert.equal(await q('.eq-wrong').count(),0);
  assert.doesNotMatch(await q('#equation-feedback').innerText(),/Nepareizi|Pareizi!/);
  for (const invalid of ['','bad']) {
    await submit(invalid);
    assert.equal(await q('.eq-wrong').count(),0);
  }
  assert.match(await submit('−1'),/Viena sakne/);
  const partial=await submit('−1;2');
  assert.match(partial,/Viena sakne/);
  assert.doesNotMatch(partial,/Pareizi!|x = 3/);
  assert.equal(await q('#equation-answer').inputValue(),'−1;2');
  await q('#eq-copy summary').click();
  await q('#eq-right-2').fill('0');
  assert.match(await submit('0;2'),/izpētes kopijai/);
  assert.equal(await submit('−1;3'),'Pareizi!');
  await solve('x² = 2');
  assert.equal(await q('#eq-x').inputValue(),'');
  assert.equal(await q('#equation-answer').inputValue(),'');
  assert.equal(await q('#equation-steps li,#eq-table tr,.eq-wrong,.eq-point,.eq-original,.eq-root').count(),0);
  await q('#eq-x').fill('1,4142');
  await q('#precision').selectOption('0');
  assert.match(await q('#eq-coords').innerText(),/≈ 2/);
  assert.equal(await q('.eq-common').count(),0);
  assert.match(await q('#eq-reading').innerText(),/h\(x\) < 0/);
  await q('#equation-solution summary').click();
  await q('#eq-reveal').click();
  assert.match(await q('#eq-assistance').innerText(),/palīdzību/);
  assert.equal(await q('#equation-feedback').innerText(),'');
  for (const [equation,count] of [['x²=2x−1',1],['x²=0',1],['x²=0.00000000000001',2],['x²=10000000000000000',2]]) {
    await solve(equation);
    await q('#equation-solution summary').click();
    await q('#eq-reveal').click();
    assert.equal((await q('#eq-roots-text').innerText()).match(/x =/g)?.length,count,equation);
    if (count===2) assert.match(await q('#eq-roots-text').innerText(),/pārklājas|ārpus skata/);
  }
});

// Exercise the built page with the same independent task in each layout.
async function equationRegression(t,equation,check) {
  const browser=await workshopBrowser();
  for (const width of [375,768,1200]) for (const theme of ['light','dark']) {
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:width<1200,offline:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(5000);
    const q=s=>page.locator(s);
    async function solve(value) {
      await q('#student-task').fill(value);
      await q('#student-task').press('Enter');
      assert.ok(await q('#equation-panel').isVisible());
    }
    const capture=async (name,selector='#eq-charts')=>{
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'layout '+width);
      if (process.env.EQUATION_SCREENSHOTS) await q(selector).screenshot({
        path:path.join(process.env.EQUATION_SCREENSHOTS,name+'-'+width+'-'+theme+'.png')
      });
    };
    try {
      await page.goto(url.href+'#f='+encodeURIComponent(equation));
      assert.equal(await q('html').getAttribute('data-theme'),theme);
      await check({q,solve,capture});
      assert.deepEqual(errors,[]);
      t.diagnostic(width+' px '+theme+' verified');
    } finally { await page.close(); }
  }
}

test('Equation regression P1: both intersections inside the initial clip after vertical translation',async t=>{
  await equationRegression(t,eqExample,async ({q,solve,capture})=>{
    for (const [shift,source] of [[100,'x² + 100 = 2x + 103'],[-100,'x² − 100 = 2x − 97'],[0,eqExample]]) {
      await solve(source);
      assert.equal(await q('#eq-x').inputValue(),'');
      assert.equal(await q('.eq-common,.eq-root,.eq-point,#equation-steps li').count(),0);
      assert.match(await q('#eq-h').innerText(),/x² − 2x − 3/);
      const chart=q('#eq-side-graph'),before=await chart.getAttribute('data-bounds');
      await capture('initial'+shift);
      const geometry=await chart.evaluate((svg,shift)=>{
        const {xMin,xMax,yMin,yMax}=JSON.parse(svg.dataset.bounds);
        const point=(x,y)=>new DOMPoint(50+530*(x-xMin)/(xMax-xMin),20+330*(yMax-y)/(yMax-yMin));
        const clip=svg.querySelector('#eq-clip rect');
        const lines=[...svg.querySelectorAll('#eq-curves path')];
        // Inspect the painted neighbourhood on either side of a possible dash gap.
        return [-1,3].map(x=>{
          const p=point(x,x*x+shift);
          return clip.isPointInFill(p) && p.y>30 && p.y<340 && lines.length===2 &&
            lines.every((line,i)=>line.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
              Array.from({length:41},(_,j)=>x+(j-20)/100).some(u=>{
                const v=point(u,(i?2*u+3:u*u)+shift);
                return clip.isPointInFill(v) && line.isPointInStroke(v);
              }));
        });
      },shift);
      assert.deepEqual(geometry,[true,true],source+' '+before);
      assert.equal(await q('#eq-axes line[x1="50"][x2="580"]').count(),shift?0:1);
      assert.equal(await q('#eq-axes line[y1="20"][y2="350"]').count(),1);
      assert.deepEqual(await q('#eq-axes text:not([data-axis])').allTextContents(),['x','y']);
      await q('#eq-x').fill('2');
      assert.deepEqual(await q('#eq-table td').allTextContents(),['2',String(shift+4).replace('-','−'),String(shift+7).replace('-','−'),'−3','3']);
      assert.equal(await chart.getAttribute('data-bounds'),before);
      await q('#equation-solution summary').click();
      await q('#eq-reveal').click();
      const roots=await q('#eq-roots-text').innerText();
      for (const x of [-1,3]) assert.ok(roots.includes(('('+x+'; '+(shift+x*x)+')').replaceAll('-','−')),roots);
      assert.equal(await q('.eq-root').count(),2);
      await q('#zoom-in').click();
      assert.notEqual(await chart.getAttribute('data-bounds'),before);
      await q('#zoom-reset').click();
      assert.equal(await chart.getAttribute('data-bounds'),before);
    }
  });
});

test('Equation regression P2: exact coordinates and nonzero residual after rounded entry',async t=>{
  await equationRegression(t,'x² = 2',async ({q,solve,capture})=>{
    const row=['1,4142','1,99996164','2','−0,00003836','0,00003836'];
    await q('#eq-x').fill('1,4142');
    assert.deepEqual(await q('#eq-table td').allTextContents(),row);
    assert.doesNotMatch(await q('#eq-reading').innerText(),/sakn|tuvinājum/);
    await q('#equation-answer').fill('−1,4142;1,4142');
    await q('#equation-answer').press('Enter');
    assert.equal(await q('#equation-feedback').innerText(),'Pareizi!');
    await capture('rounded','.eq-lab');
    const text=await q('#eq-roots-text').innerText();
    for (const sign of ['−','']) {
      assert.ok(text.includes('x = '+sign+'√2 ≈ '+sign+'1,4142'),text);
      assert.ok(text.includes('('+sign+'√2; 2) ↔ ('+sign+'√2; 0)'),text);
    }
    assert.doesNotMatch(text,/\(−?1,4142; 0\)/);
    assert.match(await q('#eq-reading').innerText(),/noapaļoto sakni/);
    assert.deepEqual(await q('#eq-table th[scope="row"]').allTextContents(),['x','f(x)','g(x)','h(x)','|h(x)|']);
    assert.deepEqual(await q('#eq-table td').allTextContents(),row);
    await q('#eq-x').fill('1');
    assert.doesNotMatch(await q('#eq-reading').innerText(),/noapaļoto sakni/);
    await solve('3x = 1');
    await q('#equation-answer').fill('1/3');
    await q('#equation-answer').press('Enter');
    assert.match(await q('#eq-roots-text').innerText(),/x = 1\/3.*\(1\/3; 1\).* \(1\/3; 0\)/);
  });
});

test('Equation regression P3: submitted point remains distinct from exploration and copy',async t=>{
  await equationRegression(t,eqExample,async ({q,capture,solve})=>{
    const answer=q('#equation-answer'),field=q('#eq-x'),mistake=q('#eq-mistake');
    const submit=async value=>{
      await answer.fill(value);
      await answer.press('Enter');
      return q('#equation-feedback').innerText();
    };
    await submit('2');
    assert.equal(await field.inputValue(),'');
    assert.doesNotMatch(await q('#eq-reading').textContent(),/Tu pēti/);
    await field.fill('3');
    await submit('2');
    await capture('submitted','#equation-panel');
    const message=await mistake.innerText();
    assert.match(message,/Tu iesniedzi x = 2.*4.*7.*−3.*Krustiņi/);
    assert.match(await q('#eq-reading').innerText(),/Tu pēti x = 3.*Abas puses ir vienādas ar 9/);
    assert.equal(await q('#eq-roots-text').innerText(),'');
    assert.equal(await q('.eq-root,#equation-steps li').count(),0);
    await field.fill('4');
    assert.deepEqual(await q('#eq-table td').allTextContents(),['4','16','11','5','5']);
    assert.equal(await mistake.innerText(),message);
    await field.fill('2');
    assert.doesNotMatch(await q('#eq-reading').innerText(),/Tu pēti x = 2/);
    await answer.fill('−1;3');
    assert.equal(await q('.eq-wrong').count(),0);
    assert.equal(await mistake.innerText(),'');
    await q('#eq-copy summary').click();
    await q('#eq-right-2').fill('4');
    assert.equal(await q('#eq-table td').nth(3).innerText(),'−4');
    await q('#eq-reset').click();
    assert.equal(await q('#eq-table td').nth(3).innerText(),'−3');
    assert.equal(await answer.inputValue(),'−1;3');
    assert.equal(await field.inputValue(),'2');
    await q('#eq-right-2').fill('4');
    const verdict=await submit('−1,2361;3,2361');
    assert.doesNotMatch(verdict,/Pareizi!/);
    assert.match(verdict,/izpētes kopijai/);
    await q('#eq-right-2').fill('4');
    assert.equal(await submit('−1;3'),'Pareizi!');
    await solve('x² = 2');
    assert.equal((await q('#eq-reading').innerText()).trim(),'');
    assert.equal(await q('#eq-roots-text').textContent(),'');
    assert.equal(await mistake.textContent(),'');
  });
});
