// Run with the same Playwright installation as the other Practice checks.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {readFileSync} = require('node:fs');

const url=pathToFileURL(path.resolve(__dirname,'..','index.html'));
url.searchParams.set('analytics','off');
const invalidInputs=[
  ['x²=4=0','vienu vienādības'],['x²=','labās puses'],['=4','kreisās puses'],
  ['x³=8','pakāpes līdz 2'],['(x−1)(x−2)=0','Iekavas'],['2/x=4','Dalīšana'],
  ['x^y=4','Pakāpei'],['x²+=4','plusa zīmes'],['x²<4','Nevienādības'],['2*x²=8','Reizināšanas zīme']
];

test('SP1.1 student flow and graph from the standalone workshop',async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  for(const width of [375,1200]) for(const theme of ['light','dark']) {
    await t.test(width+' px '+theme,async t=>{
      const page=await browser.newPage({viewport:{width,height:width===375?560:850},colorScheme:theme,hasTouch:width===375,offline:true});
      page.setDefaultTimeout(4500);
      t.after(()=>page.close());
      const errors=[],network=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
      await page.goto(url.href);
      const entry=page.getByLabel('Ieraksti savu uzdevumu',{exact:true});
      const submit=page.getByRole('button',{name:'Rādīt risinājumu',exact:true});
      for(const field of [entry,submit]){
        const box=await field.boundingBox();
        assert.ok(box && box.y>=0 && box.y+box.height<=page.viewportSize().height,'Entry fits the initial screen');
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
        await solve(expr);
        assert.ok(await panel.isVisible(),expr);
        assert.equal(await page.locator('#svg-title').textContent(),'Starpības grafiks');
        assert.equal(await solution.getAttribute('open'),null);
        const reading=await page.locator('#graph').evaluate((svg,{roots,vertex})=>{
          // The lesson starts at x in [-5,5], y in [-10,10]. Check the real SVG geometry.
          const coord=([x,y])=>new DOMPoint(50+(x+5)*53,20+(10-y)*16.5);
          const markers=[...svg.querySelectorAll('#intercept-markers circle')].map(e=>[+e.getAttribute('cx'),+e.getAttribute('cy')]);
          const vp=svg.querySelector('#vertex-marker').points.getItem(0);
          const v=coord(vertex),curve=svg.querySelector('#curve');
          return {markers:roots.every(x=>markers.some(([u,w])=>u===coord([x,0]).x && w===coord([x,0]).y)),
            vertex:vp.x===v.x && Math.abs(vp.y+10-v.y)<0.001,
            onCurve:[...roots.map(x=>[x,0]),vertex].every(p=>curve.isPointInStroke(coord(p))),
            axes:[...svg.querySelectorAll('#scales text')].map(el=>el.textContent).filter(v=>v==='x'||v==='y')};
        },{roots,vertex});
        assert.deepEqual(reading,{markers:true,vertex:true,onCurve:true,axes:['x','y']});
        await solution.locator('summary').press('Enter');
        const steps=await page.locator('#equation-steps').innerText();
        for(const str of ['D = b² − 4ac',' = '+D,'x = (−b ± √D)',...checks])assert.ok(steps.includes(str),expr+' missing '+str+' in '+steps);
        await solution.locator('summary').press('Enter');
        assert.equal(await solution.getAttribute('open'),null);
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
            p.isPointInStroke(new DOMPoint(50+(x+5)*53,20+(10-(x-3))*16.5)))));
        }
        if(height!==null) {
          const points=await page.locator('#curve').evaluate(p=>[0,.25,.5,.75,1].map(f=>p.getPointAtLength(f*p.getTotalLength()).y));
          assert.ok(points.every(y=>y===20+(10-height)*16.5));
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
      await page.locator('#c').fill('7');assert.ok(await panel.isHidden());assert.equal(new URL(page.url()).hash,'');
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

test('Equation fragments and answers stay out of analytics payloads',async t=>{
  const browser = await chromium.launch();
  t.after(()=>browser.close());
  const origin = 'https://gintskalns.github.io';
  const workshopPath = '/parabolas-darbnica/';
  const html = readFileSync(path.resolve(__dirname,'..','index.html'));
  for (const search of ['?analytics=off','']) {
    const page = await browser.newPage();
    const events = [];
    // Both the document and the collector are served in memory. No request goes to either host.
    await page.route('**/*',async route=>{
      const request = route.request();
      const address = new URL(request.url());
      if (address.origin===origin && address.pathname===workshopPath)
        return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
      if (address.href==='https://gateway.umami.is/api/send' && request.method()==='POST') {
        events.push(request.postDataJSON().payload);
        return route.fulfill({status:200,body:'{}'});
      }
      return route.abort();
    });
    await page.goto(origin+workshopPath+search+'#f='+encodeURIComponent('x²=1369'));
    const answer = page.getByLabel('Manas saknes');
    await answer.fill('−37; 37');
    await answer.press('Enter');
    assert.equal(await page.locator('#equation-feedback').innerText(),'Pareizi!');
    await page.getByRole('button',{name:'Risini pats',exact:true}).click();
    await page.waitForLoadState('networkidle');
    assert.equal(events.length===0,Boolean(search));
    for (const event of events) {
      assert.equal(event.url,workshopPath);
      assert.doesNotMatch(JSON.stringify(event),/1369|−37|; 37|#f=|%C2%B2/);
    }
    await page.close();
  }
});
