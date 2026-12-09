// Run from check_labels.cjs with the same Chromium instance and label checks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

async function capture(page, name) {
  const directory = process.env.DZ_CAPTURES;
  if (!directory) return;
  fs.mkdirSync(directory, {recursive:true});
  await page.screenshot({path:path.join(directory, name + '.png'), animations:'disabled'});
}

// Compare the theme colors used for text with their actual surface colors (WCAG sRGB).
function contrastPairs() {
  const style = getComputedStyle(document.documentElement);
  function luminance(token) {
    let hex = style.getPropertyValue('--' + token).trim().slice(1);
    if (hex.length === 3) hex = [...hex].map(v=>v+v).join('');
    const channels = hex.match(/../g).map(pair => {
      const c = parseInt(pair,16)/255;
      return c<=0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4;
    });
    return channels[0]*0.2126 + channels[1]*0.7152 + channels[2]*0.0722;
  }
  const pairs = [];
  for (const fg of ['text','muted','accent','accent-text','equation','hyperbola','point-blue','error-text','curve','intercept','vertex','axis-label']) {
    for (const bg of ['page','surface','surface-muted','surface-tinted','plot','hint-surface']) pairs.push([fg,bg]);
  }
  pairs.push(['on-action','action'],['on-action','disabled'],['correct-text','correct-bg'],
    ['incorrect-text','incorrect-bg'],['notice-text','notice-bg'],['incorrect-text','surface-tinted']);
  return pairs.map(([fg,bg]) => {
    const a=luminance(fg), b=luminance(bg);
    return {fg,bg,ratio:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)};
  });
}

async function checkPracticeFeedback(browser, workshop, measureLabels, checkSpacing) {
  for (const width of [375,1200]) for (const colorScheme of ['light','dark']) {
    const page = await browser.newPage({viewport:{width,height:812}, colorScheme, offline:true,
      reducedMotion:colorScheme==='dark'?'reduce':'no-preference'});
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e=>errors.push(e.message));
    try {
      await page.goto(workshop.href);
      const effective=()=>page.locator('html').getAttribute('data-motion');
      const picker=page.getByLabel('Punktu parādīšanās animācija',{exact:true});
      assert.equal(await picker.inputValue(),'system');
      assert.equal(await effective(),colorScheme==='dark'?'off':'on');
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>document.documentElement.dataset.motion==='off');
      assert.equal(await effective(),'off');
      await picker.selectOption('on');
      await page.reload();
      assert.equal(await picker.inputValue(),'on');
      assert.equal(await effective(),'on');
      assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme);
      const contrasts=await page.evaluate(contrastPairs);
      const lowest=contrasts.reduce((a,b)=>a.ratio<b.ratio?a:b);
      assert.ok(lowest.ratio>=4.5, colorScheme+' '+JSON.stringify(lowest));
      if(width===375) console.log(colorScheme+' minimum tested text contrast: '+lowest.ratio.toFixed(2)+' ('+lowest.fg+'/'+lowest.bg+')');
      const names=['Parabola','Hiperbola','Polinoms','Racionāla funkcija','Lineārā funkcija'];
      assert.deepEqual(await page.locator('.family-picker button').allInnerTexts(),names);
      for(const name of names) {
        const icon=page.getByRole('button',{name,exact:true}).locator('svg path');
        assert.ok(await icon.isVisible() && await icon.evaluate(p=>p.getTotalLength()>0));
      }
      await capture(page,'after-home-'+colorScheme+'-'+width);

      const progress=page.locator('#set-progress');
      const feedback=page.locator('#practice-feedback');
      const answer=page.locator('#practice-answer');
      const svg=page.locator('#practice-graph');
      const marks=svg.locator('#student-points');
      const labels=marks.locator('text');
      const message='Pie x = 4 funkcijas vērtība ir 2. Saknē tai jābūt 0.';
      const compare=page.locator('#student-comparison');
      async function geometry(title) {
        await svg.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)));
        const measured=await svg.evaluate(measureLabels, 'practice');
        assert.equal(measured.length,3,title);
        const failures=[];
        checkSpacing(measured,title,failures);
        for (const label of measured) assert.ok(!label.outside && !label.intersects,title+' '+JSON.stringify(label));
        assert.deepEqual(failures,[]);
      }
      // A shared set opens the normal exercise selector and exposes the real progress counter.
      const shared=new URL(workshop);
      shared.hash=new URLSearchParams({prakse:'saknes',grutiba:'1',komplekts:JSON.stringify([[1,-5,6],[1,-2,1],[-1,3,0],[1,0,1]])});
      let reference;
      for(const motion of ['on','off']) {
        await picker.selectOption(motion);
        await page.goto(shared.href);
        await page.reload();
        assert.equal(await effective(),motion);
        assert.equal(await picker.inputValue(),motion);
        assert.equal(await page.locator('#practice-function').innerText(),'y = x² − 5x + 6');
        await answer.fill('2; 4');
        await page.locator('#practice-check').click();
        assert.equal(await feedback.innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nViena sakne ir pareiza. Pārbaudi otru.');
        assert.deepEqual(await labels.allTextContents(),['(2; 0)','(4; 0)','(4; 2)']);
        assert.ok((await compare.innerText()).includes(message));
        const line=marks.locator('.guess-distance');
        assert.ok(await line.evaluate(e=>e.x1.baseVal.value===e.x2.baseVal.value && e.y2.baseVal.value<e.y1.baseVal.value));
        const row=await marks.locator('g').evaluateAll(groups=>groups.map(g=>[g.transform.baseVal[0].matrix.e,g.transform.baseVal[0].matrix.f]));
        const segment=await line.evaluate(e=>[e.x1.baseVal.value,e.y1.baseVal.value,e.x2.baseVal.value,e.y2.baseVal.value]);
        assert.deepEqual(segment,[...row[1],...row[2]]);
        assert.deepEqual(await svg.locator('#practice-curve').evaluate((p,row)=>
          row.map(([x,y])=>p.isPointInStroke(new DOMPoint(x,y))),row),[true,false,true]);
        assert.equal(await marks.locator('g').first().evaluate(e=>getComputedStyle(e).animationName),motion==='off'?'none':'show-practice-marks');
        await geometry('roots '+width+' '+colorScheme);
        if(motion==='on') await capture(page,'roots-'+colorScheme+'-'+width);
        const initialProgress=await progress.innerText();
        assert.equal(initialProgress,motion==='on'?'Atrisināti 0 no 4':'Atrisināti 1 no 4');
        await page.locator('#show-student-points').uncheck();
        assert.equal(await labels.count(),0);
        await page.locator('#show-student-points').check();
        assert.equal(await progress.innerText(),initialProgress);
        await answer.fill('2; 3');
        assert.equal(await labels.count(),0);
        await answer.press('Enter');
        assert.equal(await feedback.innerText(),'Pareizi!');
        assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
        const vertex=page.locator('#vertex-practice');
        if(!await vertex.evaluate(e=>e.open)) await vertex.locator(':scope > summary').click();
        await page.locator('#vertex-practice-x').fill('2');
        await page.locator('#vertex-practice-y').fill('0');
        await page.getByRole('button',{name:'Pārbaudīt virsotni'}).click();
        assert.deepEqual(await labels.allTextContents(),['x = 2,5','(2; 0)','(2,5; −0,25)']);
        assert.ok((await compare.innerText()).includes('× Tavs punkts'));
        assert.equal(await page.locator('#vertex-practice-feedback').innerText(),'Nepareizi. Vari mēģināt vēlreiz.\nVispirms aprēķini xᵥ = −b/(2a).');
        assert.equal(await marks.locator('g').first().evaluate(e=>getComputedStyle(e).animationName),motion==='off'?'none':'show-practice-marks');
        assert.ok(await marks.evaluate(g=>{
          const axis=g.querySelector('line'), point=g.querySelector('g:last-of-type').transform.baseVal[0].matrix;
          return axis.x1.baseVal.value===point.e && axis.x2.baseVal.value===point.e &&
            g.ownerSVGElement.querySelector('#practice-curve').isPointInStroke(new DOMPoint(point.e,point.f));
        }));
        await geometry('vertex '+width+' '+colorScheme);
        const value={row,vertex:await labels.allTextContents(),legend:await compare.innerText(),grade:await page.locator('#vertex-practice-feedback').innerText()};
        if(reference) assert.deepEqual(value,reference);
        reference=value;
        assert.equal(await progress.innerText(),'Atrisināti 1 no 4');
        if(motion==='on') await capture(page,'vertex-'+colorScheme+'-'+width);
        await page.locator('#vertex-practice-y').fill('−0,25');
        assert.equal(await labels.count(),0);
        await page.locator('#practice-choice').selectOption('1');
        assert.equal(await labels.count(),0);
        await page.locator('#practice-choice').selectOption('0');
      }
      // Exercise the two compact layouts in the same theme as the feedback checks.
      if (width === 375) await page.setViewportSize({width,height:560});
      await page.getByRole('button',{name:'Hiperbola',exact:true}).click();
      await page.locator('#show-explorer').click();
      if (width === 375) {
        for (const selector of ['#k','#k-slider','#graph']) {
          const box=await page.locator(selector).boundingBox();
          assert.ok(box && box.y>=-1 && box.y+box.height<=561,selector+' '+JSON.stringify(box));
        }
      }
      const card=page.locator('#bucket-card');
      await card.locator('summary').first().click();
      await card.locator('.example-source').selectOption({label:'Gatavie piemēri'});
      const titles=card.locator('label').filter({has:page.locator('input[type="radio"]')}).locator('span');
      assert.equal(await titles.count(),3);
      for(const span of await titles.all()) {
        // A word broken over two visual lines produces two client rectangles.
        const fits=await span.evaluate(el=>{
          const row=el.parentElement.getBoundingClientRect();
          const rect=el.getBoundingClientRect();
          const node=el.firstChild;
          return rect.width>row.width/2 && rect.right<=row.right+1 &&
            [...node.textContent.matchAll(/\S+/g)].every(match=>{
              const range=document.createRange();
              range.setStart(node,match.index);
              range.setEnd(node,match.index+match[0].length);
              return range.getClientRects().length===1;
            });
        });
        assert.ok(fits,await span.innerText());
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await picker.selectOption('system');
      assert.equal(await effective(),'off');
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  }
}

module.exports={checkPracticeFeedback};
