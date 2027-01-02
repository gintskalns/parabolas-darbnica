// The laboratory calculator as a pupil uses it: fractions, modulus, guess, cursor, expanded view,
// the open task, enlarged phone text and colours. Offline, with no saved pupil work.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'..','index.html')).href+'?analytics=off';
const W='.mc-lab.mc-window:not([hidden]) ';
const errors=[];

async function open(browser,width,height,{scheme='light',letters=100}={}){
  const touch=width<900;
  const ctx=await browser.newContext({viewport:{width,height},colorScheme:scheme,hasTouch:touch,isMobile:touch,offline:true,reducedMotion:'reduce'});
  const p=await ctx.newPage();
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>errors.push(e.message));
  // This is how a phone enlarges the text: the style sheet is not told.
  if(letters!==100)await p.addInitScript(size=>addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style');
    style.textContent='html{-webkit-text-size-adjust:'+size+'%!important;text-size-adjust:'+size+'%!important}';
    document.head.append(style);
  }),letters);
  await p.goto(url+'#lab');
  await p.waitForSelector('#lab-calculator');
  const hit=q=>{const el=typeof q==='string'?p.locator(q).first():q;return touch?el.tap():el.click()};
  const c={p,ctx,touch,hit,
    // Keys are separated by spaces. A function key may be in another group.
    async keys(line){
      for(const key of line.split(' ')){
        const el=p.locator(W+'[data-key="'+key+'"]:visible').first();
        for(let i=0;i<4&&!await el.count();i++)await hit(W+'.mc-next');
        await hit(el);
      }
    },
    text:()=>p.inputValue(W+'.mc-input'),
    second:()=>p.inputValue(W+'.mc-second'),
    answer:()=>p.locator(W+'output').evaluate(el=>{
      const copy=el.cloneNode(true);
      for(const bar of copy.querySelectorAll('.mc-bar'))bar.replaceWith([...bar.children].map(x=>x.textContent).join('/'));
      for(const line of copy.querySelectorAll('small'))line.replaceWith(' ['+line.textContent+']');
      return copy.textContent.replace(/\s+/g,' ').trim();
    }),
    async check(keys,text,answer){
      await c.keys('C C '+keys);
      assert.equal(await c.text(),text,keys);
      if(answer instanceof RegExp)assert.match(await c.answer(),answer,keys);
      else if(answer!==undefined)assert.equal(await c.answer(),answer,keys);
    },
    // The window stays on the screen, every label is inside its key, and every key is large enough.
    async fits(label){
      assert.deepEqual(await p.evaluate(q=>{
        const box=document.querySelector(q),r=box.getBoundingClientRect(),bad=[];
        if(r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5)bad.push(['window',r.left,r.top,r.right,r.bottom]);
        if(box.scrollWidth>box.clientWidth+1)bad.push('horizontal overflow');
        for(const el of box.querySelectorAll('button')){
          if(!el.getClientRects().length)continue;
          const b=el.getBoundingClientRect(),range=document.createRange();
          range.selectNodeContents(el);
          const t=range.getBoundingClientRect(),name=el.innerText.replace(/\n/g,' ');
          if(b.width<43.9||b.height<43.9)bad.push(['size',name,b.width,b.height]);
          if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+2||
             t.width&&(t.left<b.left-1||t.right>b.right+1))bad.push(['label',name]);
        }
        return bad;
      },W.trim()),[],label);
    }
  };
  await hit('#lab-calculator');
  return c;
}

const entries=[
  // Fractions and mixed numbers, also without a whole part.
  ['1 a/b 2 + 4 a/b 5 =','1/2+4/5','= 13/10 = 1 3/10 = 1,3'],['√ 4 a/b 9 =','√(4/9)','= 2/3 ≈ 0,66666666667'],
  ['5 a/b 3 =','5/3',/1,66666666667/],['1½ 5 1½ 3 =','5/3',/1,66666666667/],['1½ 1 a/b 3 + 1½ 5 a/b 3 =','1/3+5/3','= 2'],
  ['2 1½ 1 a/b 2 × 4 =','2 1/2×4','= 10'],['2 1½ 1 1½ 2 =','2 1/2',/2,5/],['√ 1½ 1 a/b 4 ) =','√(1/4)',/0,5/],
  ['1½','','Bez veselā. Ievadi skaitītāju, tad a/b.'],['2 1½','2 ','Veseli ir. Tagad skaitītājs.'],
  ['2 1½ 1','2 1','Tagad a/b un saucējs.'],['2 1½ 1 a/b','2 1/','Tagad saucējs.'],
  ['2 1½ 1 =','2 1','Trūkst saucēja. Raksti 2 1/2 vai bez veselā 1/3.'],
  // Percent, sign, powers and standard form.
  ['5 6 0 − 3 7 % =','560−37%','= 352,8 [37% no 560 = 207,2]'],['3 +/− x² =','(−3)²','= 9'],['5 × 3 +/− +/−','5×3'],
  ['( 3 + 4 ) +/− =','(−(3+4))','= −7'],['( − 5 + 3 ) +/− =','(−(−5+3))','= 2'],['( − 5 + 3 ) +/− +/−','(−5+3)'],['( 3 + 4 ) +/− +/−','(3+4)'],['2 a/b 3 x² =','(2/3)²',/^= 4\/9/],
  ['3 ×10ⁿ − 9 =','3×10^(−9)',/^= 3 × 10/],['√ 1 2 =','√(12)','= 2√3 ≈ 3,46410161514'],['1 ÷ 0 =','1÷0','Ar nulli dalīt nedrīkst.'],
  // Modulus: after a number, a bracket or a function, or opened first.
  ['6 2 5 +/− |x| =','|−625|','= 625'],['( 3 − 8 ) |x| =','|3−8|','= 5'],['2 × ( 3 − 8 ) |x| =','2×|3−8|','= 10'],
  ['√ 9 ) |x| =','|√(9)|','= 3'],['3 − 8 |x| =','3−|8|','= −5'],['5 +/− x² |x| =','|(−5)²|','= 25'],['2 x |x|','|2x|'],
  ['|x|','|','Modulis atvērts. Ieraksti skaitli.'],['|x| 3 − 8','|3−8','Tagad |x|, lai aizvērtu moduli.'],
  ['|x| 3 − 8 =','|3−8|','= 5'],['( |x| 3 − 8 =','(|3−8|)','= 5'],['5 |x| |x|','|5|','Modulis jau ir. Tālāk + − × ÷ vai ='],
  ['( |x| √ 9 =','(|√(9)|)','= 3'],['( |x| √ 9 ) =','(|√(9)|)','= 3'],
  // The number first and the function after it: with nothing in the bracket «=» or a sign takes the part in front.
  ['9 √','9√(','Ieraksti skaitli vai spied =, lai būtu √(9)'],['9 √ =','√(9)','= 3'],['9 √ + 1 =','√(9)+1','= 4'],['9 √ − 1 =','√(9)−1','= 2'],
  ['2 √ 9 =','2√(9)','= 6'],['5 + 9 √ =','5+√(9)','= 8'],['2 × ( 9 √ ) =','2×(√(9))','= 6'],['( 9 + 7 ) √ =','√(9+7)','= 4'],['9 x² √ =','√(9²)','= 9'],
  ['8 ³√ =','³√(8)','= 2'],['8 × ³√ =','8×³√()','Zem saknes trūkst skaitļa.'],['9 = √ =','√(9)','= 3'],['9 = √ 1 6 =','√(16)','= 4'],
  // One «)» closes the function and the bracket in front, as the pupil means it.
  ['( 1 + 9 √ ) × 2 =','(1+√(9))×2','= 8'],['2 × ( 1 + 9 √ ) + 1 =','2×(1+√(9))+1','= 9'],['( 1 + √ 9 ) ) × 2 =','(1+√(9))×2','= 8'],['9 √ ) × 2 =','√(9)×2','= 6'],
  // What can only follow a finished number finishes the function too. A closed exponent is raised as a whole.
  ['9 √ x² =','√(9)²','= 9'],['9 √ a/b 2 =','√(9)/2','= 3/2 = 1 1/2 = 1,5'],['1 0 xⁿ ( 3 ) x² =','(10^(3))²','= 1000000'],['2 xⁿ 3 x² =','2^3²','= 512'],
  // After an answer ³√ starts anew, like √.
  ['6 = ³√ 2 7 =','³√(27)','= 3'],['6 = √ 9 =','√(9)','= 3'],['8 = ³√ =','³√(8)','= 2'],
  // An answer such as −2√3 is one number for |x| and +/−.
  ['1 2 √ = +/− = |x| =','|−2√(3)|',/^= 2√3/],['5 = +/− =','(−5)','= −5'],['3 − 8 = |x| =','|−5|','= 5'],['9 ³√ = |x| =','|³√(9)|',/^≈ 2,080083/],
  // Before a cube root the minus belongs to the number, and the hint names the other reading.
  ['8 ³√ −','8×³√(−','Ja gribi ³√(8) − …, spied ⌫ un ='],['8 ³√ − ⌫ =','³√(8)','= 2'],
  // Going on from a rounded answer leaves no tail of wrong digits.
  ['3 ³√ ) × 2 = x³ =','2,88449914061³','≈ 24'],
  // A single root of an exact number is not rounded at all.
  ['3 ³√ = x³ =','(³√(3))³','= 3'],['5 √ = √ = xⁿ 4 =','(√(√(5)))^4','= 5'],
  // After xⁿ a letter stays in the exponent, and ⌫ takes one press back.
  ['2 xⁿ 2 π =','2^(2π)','≈ 77,8802336484'],['e xⁿ 2 +/− π =','e^(−2π)',/^≈ 0,001867/],['2 xⁿ 2 π e ⌫','2^(2π)'],['2 xⁿ 2 π e ⌫ ⌫','2^2'],['2 xⁿ 2 +/− π ⌫ π','2^(−2π)'],
  ['2 xⁿ 2 π + 1','2^(2π)+1'],['2 xⁿ ( 2 ) π =','2^(2)×π','= 4π ≈ 12,5663706144'],['2 xⁿ 3 √ 4 =','2^3×√(4)','= 16'],
  // A written × shows that the power is for π alone.
  ['2 xⁿ , 5 π =','2^(,5π)','≈ 2,97068642355'],
  // Undo the outer square without losing which parentheses belong to an earlier key.
  ['2 xⁿ 2 π x² ⌫ ⌫','2^2'],['2 xⁿ 2 π x² ⌫ e','2^(2πe)'],['2 xⁿ ( 2 ) x² ⌫ π','2^(2)×π'],
  // 180³√(5) would look like a cube root.
  ['1 8 0 x³ √ 5 =','180³×√(5)','≈ 13040748,444779'],['1 8 0 x³ √ ⌫','180³'],['1 8 0 x³ √ =','√(180³)',/^= 1080√5/],['1 8 0 ³√ 5 =','180×³√(5)',/^≈ 307,7956/],
  ['2 π x² =','2×π²','≈ 19,7392088022'],['2 π x² ⌫','2π'],['5 eˣ 2 =','5×e^(2)','≈ 36,9452804947'],['π π =','π×π','≈ 9,86960440109'],
  // A power needs a number first, and a message says what is missing.
  ['|x| ×','|','Vispirms skaitlis: 5 × 3'],['|x| ÷','|','Vispirms skaitlis: 5 ÷ 3'],
  ['x²','','Vispirms skaitlis: 5 x²'],['5 + x³','5+','Vispirms skaitlis: 5 x³'],['√ xⁿ','√(','Vispirms skaitlis: 2 xⁿ 3'],['×','','Vispirms skaitlis: 5 × 3'],
  ['5 + =','5+','Pēc + trūkst skaitļa.'],['7 a/b =','7/','Trūkst saucēja.'],['2 + 3 ) × 4 =','2+3)×4','Iekava ) ir lieka: tai nav pāra.'],['3 , , 5 =','3,,5','Skaitlī ir divi komati.'],
  ['sin⁻¹ 0 , 5 =','sin⁻¹(0,5)','= 30°'],['sin⁻¹ 0 , 5 = sin =','sin(30)','= 0,5'],['9 0 − sin⁻¹ 0 , 5 =','90−sin⁻¹(0,5)','= 60°'],
  // A new sign replaces the last one.
  ['2 + × 3','2×3'],['2 × − 3','2×−3'],['÷ 5','5']
];
async function numbers(browser,width,height){
  const c=await open(browser,width,height),{p,keys,check,answer,text}=c;
  if(width<900)await c.hit(W+'.mc-more-keys');
  for(const entry of entries)await check(...entry);
  await c.fits('entries');
  // Exact answers stay exact when the pupil goes on, rounded ones stay rounded.
  await check('2 ÷ 3 =','2÷3','= 2/3 ≈ 0,66666666667');await keys('× 3 =');assert.equal(await answer(),'= 2');
  await check('√ 2 ) + √ 3 =','√(2)+√(3)','≈ 3,14626436994');await keys('× 2 =');assert.equal((await answer())[0],'≈');
  await check('lg 2 = a/b 4 =','0,30102999566/4',/^≈ 0,075257/);
  // A forgotten bracket around a negative number is offered, not silently changed.
  await check('− 3 x² =','−3²','= −9');await c.hit(W+'.mc-note');
  assert.deepEqual([await text(),await answer()],['(−3)²','= 9']);
  // So are the square of 2π, the square of a sine and the other angle unit.
  for(const [line,ask,after,want] of [['2 π x² =','Vai domāji (2π)²? Labot','(2π)²','≈ 39,4784176044'],['sin 3 0 x² =','Vai domāji sin(30)²? Labot','sin(30)²','= 0,25'],
    ['− 3 x² + 1 1½ 1 a/b 2 =','Vai domāji (−3)²? Labot','(−3)²+1 1/2','= 21/2 = 10 1/2 = 10,5'],['sin π =','Leņķis radiānos? Pārslēgt','sin(π)','= 0'],['sin 3 0 =','Leņķis grādos? Pārslēgt','sin(30)','= 0,5']]){
    await keys('C C '+line);
    assert.equal(await p.locator(W+'.mc-note').innerText(),ask,line);await c.hit(W+'.mc-note');
    assert.deepEqual([await text(),await answer()],[after,want],line);assert.ok(await p.locator(W+'.mc-note').isHidden(),line);
  }
  await check('2 x² sin =','sin(2²)',/^≈ 0,0697/);assert.ok(await p.locator(W+'.mc-note').isHidden());
  await check('3 x² sin + 1 =','sin(3²)+1',/^≈ 1,1564/);assert.ok(await p.locator(W+'.mc-note').isHidden());
  await keys('C C , 5 π x² =');assert.equal(await p.locator(W+'.mc-note').innerText(),'Vai domāji (,5π)²? Labot');
  await c.hit(W+'.mc-note');assert.equal(await text(),'(,5π)²');assert.match(await answer(),/^≈ 2,4674/);
  // Two extra brackets cannot fit when the 100-character input is full.
  await keys('C C');await p.fill(W+'.mc-input','−3²+'+'1+'.repeat(47)+'10');await keys('=');
  assert.equal(await answer(),'= 48');assert.ok(await p.locator(W+'.mc-note').isHidden());
  // x is asked for once and can then be changed.
  await check('x x² − 3 x + 2 =','x²−3x+2',/Ieraksti x/);
  await keys('4 =');assert.equal(await answer(),'= 6');
  await keys('2 +/− =');assert.deepEqual([await c.second(),await answer()],['(−2)','= 12']);
  // An error is red, guidance is not.
  const colour=()=>p.locator(W+'output').evaluate(el=>getComputedStyle(el).color);
  await check('2 1½ 1','2 1');const guide=await colour();
  await keys('=');assert.notEqual(await colour(),guide);
  await p.reload();await p.waitForSelector('#lab-calculator');await c.hit('#lab-calculator');
  assert.equal(await text(),'2 1');
  await c.ctx.close();console.log('PASS numbers',width);
}

// The key i is off at first. It explains itself, and the pupil decides.
async function imaginary(browser,width,height){
  const c=await open(browser,width,height),{p,keys,check,text,answer}=c,wide=p.locator(W+'.mc-size:visible');
  if(await wide.count()&&await wide.getAttribute('aria-pressed')==='false')await c.hit(W+'.mc-size');
  else if(width<900)await c.hit(W+'.mc-more-keys');
  const choose=name=>c.hit(p.locator('.mc-choice button',{hasText:name})),key=p.locator(W+'[data-key=i]').first(),off=()=>key.evaluate(el=>el.classList.contains('mc-off'));
  const note=()=>p.locator(W+'.mc-note').innerText();
  await check('√ − 4 =','√(−4)','No negatīva skaitļa kvadrātsakni izvilkt nevar.');
  await keys('C C i');await choose('Ne tagad');assert.deepEqual([await text(),await off()],['',true]);
  await keys('i');await choose('Ieslēgt');assert.equal(await off(),false);
  await check('√ − 4 =','√(−4)',/^= 2i/);await check('2 i x² =','2×i²','= −2');
  assert.equal(await note(),'Vai domāji (2i)²? Labot');await c.hit(W+'.mc-note');assert.deepEqual([await text(),await answer()],['(2i)²','= −4']);
  await check('e xⁿ i π =','e^(iπ)','= −1');await check('6 ÷ 2 i =','6÷(2i)','= −3i');await check('i i =','i×i','= −1');await check('( 3 + 4 i ) |x| =','|3+4i|','= 5');
  // ⌫ takes back one press, from the keyboard too, and looking ahead changes nothing.
  await check('2 xⁿ 2 i x² ⌫ ⌫','2^2');await check('2 xⁿ 2 i x²','(2^(2i))²');
  await p.locator(W+'.mc-input').evaluate(el=>{el.focus();el.setSelectionRange(el.value.length,el.value.length)});
  await p.keyboard.press('Backspace');assert.equal(await text(),'2^(2i)');await p.keyboard.press('Backspace');assert.equal(await text(),'2^2');
  await check('2 xⁿ 2 π x²','(2^(2π))²');
  await p.locator(W+'.mc-input').evaluate(el=>{el.focus();el.setSelectionRange(el.value.length,el.value.length)});
  await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');assert.equal(await text(),'2^2');
  await check('2 xⁿ ( √ 4 ) ) √ 9 =','2^(√(4))×√(9)','= 12');
  // A root and the same power give the number back exactly, and the note speaks about the answer.
  await check('( ³√ 5 2 5 i ) ) x³ =','(³√(525i))³',/^= 525i/);assert.match(await p.locator(W+'output').innerText(),/Visas trīs kubsaknes, kāpinot kubā, dod šo pašu skaitli\./);
  await check('( ³√ 5 ) ) x³ =','(³√(5))³','= 5');
  // The same after =: the root goes on as a root, and an answer of two parts is taken as a whole.
  await check('³√ 5 2 5 i = x³ =','(³√(525i))³',/^= 525i/);await check('³√ 5 = x³ + 1 =','(³√(5))³+1','= 6');
  await check('1 + 2 i = a/b 2 =','(1+2i)/2','= 1/2 + i = 0,5 + i');await check('1 + 2 i = ×10ⁿ 3 =','(1+2i)×10^(3)','= 1000 + 2000i');
  await check('6 ÷ , 5 i =','6÷(,5i)','= −12i');
  await check('6 ÷ , 5 i ⌫','6÷,5');
  // An expression with a real-looking variable can still have a complex result.
  await keys('C C x =');await p.fill(W+'.mc-second','i');await keys('=');
  assert.equal(await answer(),'= i');
  const field=p.locator('#student-formula'),before=await field.inputValue();
  await c.hit(W+'.mc-graph');assert.match(await answer(),/tikai reālus skaitļus/);
  assert.equal(await field.inputValue(),before);
  await keys('C C √ − 4 = +/−');
  // Disabling i must invalidate the complex result cached for undoing a sign.
  if(c.touch){
    const b=await key.boundingBox(),cd=await c.ctx.newCDPSession(p);
    await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
    await p.locator('.mc-choice button').first().waitFor({state:'visible'});
    await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await key.hover();
  await choose('Izslēgt');assert.equal(await off(),true);
  await keys('+/−');assert.equal(await text(),'√(−4)');assert.doesNotMatch(await answer(),/2i/);
  await keys('=');assert.equal(await answer(),'No negatīva skaitļa kvadrātsakni izvilkt nevar.');
  await keys('C C i');await choose('Ieslēgt');
  await c.hit(W+'[data-tool=guess]');await keys('i =');
  assert.match(await answer(),/^= i/);assert.ok(await p.isHidden(W+'.mc-second'));
  await c.hit(W+'[data-tool=guess]');
  // A complex answer stays after a reload and does not go into an exercise that expects a real number.
  await check('3 + 4 i =','3+4i','= 3 + 4i');
  await p.reload();await p.waitForSelector('#lab-calculator');if(!await p.locator(W).count())await c.hit('#lab-calculator');
  assert.equal(await answer(),'= 3 + 4i');
  const page=p.locator(W+'[data-tool=page]:visible');if(await page.count())await c.hit(page);
  assert.match(await p.locator('.mc-lab.mc-window').innerText(),/Uzdevumi te gaida reālu skaitli/);
  await c.ctx.close();console.log('PASS imaginary',width);
}

// The keys write where the pupil has put the cursor, and replace what is selected.
// The card of i must work right after any button, with nothing pressed in between. The focus stays on that button,
// and when a press moves it away, only the explanation of the button itself may close.
async function card(browser,width,height){
  const c=await open(browser,width,height),{p,keys,answer,hit}=c,wide=p.locator(W+'.mc-size:visible');
  if(await wide.count()&&await wide.getAttribute('aria-pressed')==='false')await hit(W+'.mc-size');
  else if(width<900)await hit(W+'.mc-more-keys');
  const key=p.locator(W+'[data-key=i]').first(),off=()=>key.evaluate(el=>el.classList.contains('mc-off'));
  const cdp=c.touch?await c.ctx.newCDPSession(p):null;
  // A finger holds the key, a mouse rests on it. Then the pupil presses the choice.
  const change=async after=>{
    const was=await off(),choice=p.locator('.mc-choice button',{hasText:was?'Ieslēgt':'Izslēgt'});
    if(c.touch){
      const b=await key.boundingBox();
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
      await choice.waitFor({state:'visible'});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{await p.mouse.move(2,2);await key.hover();await choice.waitFor({state:'visible'})}
    await p.waitForTimeout(60);assert.ok(await choice.isVisible(),after+': the card closed by itself');
    await hit(choice);assert.equal(await off(),!was,after+': the choice did not work');
    assert.ok(await p.isHidden(W+'.mc-tip'),after+': the card stayed open');
  };
  await keys('i');await hit(p.locator('.mc-choice button',{hasText:'Ieslēgt'}));
  await keys('C C x x² + i');await hit(W+'.mc-graph');assert.match(await answer(),/tikai reālus skaitļus/);
  assert.ok(await p.locator(W+'.mc-graph').evaluate(el=>el===document.activeElement));
  await change('graph');
  const buttons=['.mc-unit','[data-tool=guess]','[data-key="a/b"]','[data-key="1½"]','[data-key=x]','[data-key=√]','[data-key="7"]'];
  for(const q of ['steps','past','page'])if(await p.locator(W+'[data-tool='+q+']:visible').count())buttons.push('[data-tool='+q+']');
  for(const q of buttons){
    const button=p.locator(W+q+':visible').first();
    await hit(button);
    // On a phone the list takes the place of the keys; a second press brings them back.
    if(!await key.isVisible())await hit(button);
    await change(q);
  }
  await c.ctx.close();console.log('PASS card',width,buttons.length+1,'buttons');
}

// The list beside the keys: only fields that are open on the page, and every press on it counts.
async function list(browser){
  const c=await open(browser,1366,900),{p,hit,keys}=c,size=W+'.mc-size',rows=p.locator(W+'[data-view=page] .mc-row');
  if(await p.locator(size).getAttribute('aria-pressed')==='false')await hit(size);
  await keys('7 + 5 =');
  const field=p.locator('#practice-answer'),hidden=p.locator('#student-discriminant'),label=/saknes/;
  assert.ok(await field.isVisible());assert.ok(!await hidden.isVisible());
  assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),label);
  await p.locator('details',{has:hidden}).last().locator('summary').first().click();
  await p.waitForTimeout(150);assert.ok(await hidden.isVisible());assert.equal(await rows.count(),2);
  // Typing in the field and pressing a button of the list makes the field report a change.
  // The list is drawn again, but not between the press and the release.
  const row=rows.filter({hasText:label}),chip=p.locator(W+'[data-view=page] .mc-chips button').first();
  for(const [button,done] of [[row,async()=>assert.match(await field.inputValue(),/12$/)],[chip,async()=>assert.notEqual(await c.text(),'7+5')]]){
    await field.click();await field.press('End');await p.keyboard.type('3');
    // The click in the field has drawn the list again as well: let that settle first.
    await p.waitForTimeout(150);await button.scrollIntoViewIfNeeded();
    const b=await button.boundingBox();
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.waitForTimeout(150);await p.mouse.up();
    await done();await p.waitForTimeout(150);
  }
  // √(5) and √5 look the same, so the worked steps do not show both.
  const steps=p.locator(W+'[data-view=steps] li');
  for(const [line,want] of [['√ 5 ) + 1 =',['√5 + 1','≈ 3,2360679775']],['( √ √ 5 ) ) ) xⁿ 4 =',['(√(√5))4','= (√5)²','jo √(√5) ir skaitlis, kura kvadrāts ir √5','= 5']]]){
    await keys('C C '+line);assert.deepEqual((await steps.allInnerTexts()).map(t=>t.replace(/\s+/g,' ').trim()),want,line);
  }
  await c.ctx.close();console.log('PASS list beside the keys');
}

async function cursor(browser,width,height){
  const c=await open(browser,width,height),{p,keys,check,text,answer}=c;
  const place=async(from,to=from)=>{
    await p.evaluate(([q,a,b])=>{
      const el=document.querySelector(q);el.focus();el.setSelectionRange(a,b);
      el.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    },[W+'.mc-input',from,to]);
  };
  await check('6 2 5 + 1','625+1');await place(1);await keys('9 8');assert.equal(await text(),'69825+1');
  await keys('⌫ ⌫');assert.equal(await text(),'625+1');
  await place(3);await keys('×');assert.equal(await text(),'625×1','a sign replaces the next one');
  await keys('=');assert.equal(await answer(),'= 625');
  await keys('+ 5');assert.equal(await text(),'625+5','after an answer the keys go on at the end');
  await place(0,3);await keys('8');assert.equal(await text(),'8+5');
  await place(0,1);await keys('⌫');assert.equal(await text(),'+5');
  await check('4 5 + 7','45+7');await place(0,4);await keys('3');assert.equal(await text(),'3');
  await p.reload();await p.waitForSelector('#lab-calculator');await c.hit('#lab-calculator');
  await keys('4');assert.equal(await text(),'34','the end is the place after a reload');
  // In front of written signs a key edits the bracket and does not close it.
  await p.fill(W+'.mc-input','9√(4)');await place(3);await keys('−');assert.equal(await text(),'9√(−4)');
  await c.ctx.close();console.log('PASS cursor',width);
}

// The recorded first attempt: expression, «Minējums», number. Every step names the next key.
async function guess(browser,width,height){
  const c=await open(browser,width,height),{p,keys,text,second,answer}=c,button=W+'[data-tool=guess]';
  const state=async()=>[(await p.innerText(button)).replace(/\s+/g,' '),await p.getAttribute(button,'aria-pressed'),await p.isVisible(W+'.mc-aux')];
  assert.deepEqual(await state(),['Minējums (izslēgts)','false',false]);
  await c.hit(button);assert.deepEqual(await state(),['Minējums (ieslēgts)','true',false]);
  // A finger gets the explanation with the tap. It leaves with the next key.
  if(c.touch)assert.match(await p.innerText('.mc-tip:visible'),/Labi der/);
  assert.equal(await answer(),'Ieraksti darbību un spied =. Tad varēsi minēt.');
  await keys('4 5 × 4 5');assert.equal(await p.locator('.mc-tip:visible').count(),0);
  assert.equal(await answer(),'Tagad spied = un tad ieraksti minējumu.');
  await c.hit(button);assert.deepEqual(await state(),['Minējums (ieslēgts)','true',true]);
  assert.equal(await answer(),'Ieraksti minējumu un spied =');
  await keys('3 5');assert.deepEqual([await text(),await second()],['45×45','35']);
  assert.equal(await answer(),'Tagad spied =, lai salīdzinātu.');
  await keys('⌫ ⌫ 2 4 0 0 =');assert.equal(await answer(),'= 2025 [Minēji 2400, kļūda 18,5 %. Tuvu.]');
  await keys('C 1 9 × 2 1 =');assert.ok(await p.isVisible(W+'.mc-aux'),'= opens the guess too');
  await keys('4 0 0 =');assert.match(await answer(),/kļūda mazāka par 1 %\. Gandrīz precīzi!/);
  await keys('C 6 × 7 =');await c.hit(button);
  assert.deepEqual(await state(),['Minējums (izslēgts)','false',false]);
  assert.equal(await answer(),'Minējums izslēgts. Spied =, lai redzētu atbildi.');
  await keys('=');assert.equal(await answer(),'= 42');
  if(!c.touch){
    const tip=p.locator('.mc-tip:visible');
    await p.mouse.move(2,height-2);await p.hover(button);await tip.waitFor();
    assert.match(await tip.innerText(),/Mazāk der/);
    await p.keyboard.press('Escape');
    assert.deepEqual([await tip.count(),await p.isVisible(W+'.mc-grip')],[0,true],'Escape closes the explanation first');
  }
  await c.fits('guess');
  await c.ctx.close();console.log('PASS guess',width);
}

// «Izvērst» shows all functions. A wide screen adds the steps, the history and the open task.
async function expanded(browser,width,height){
  const c=await open(browser,width,height),{p,keys,answer,hit}=c,size=W+'.mc-size';
  const possible=width>=700?height>=600:width>=375&&height>=640;
  assert.equal(await p.isVisible(size),possible);
  if(!possible){await c.fits('small only');await c.ctx.close();console.log('PASS no expanded view',width,height);return}
  const before=await p.locator(W).boundingBox();
  await hit(size);
  assert.equal(await p.locator(W+'.mc-fn:visible').count(),28);
  assert.equal(await p.locator(W+'.mc-pane:visible').count(),width>=700?3:0);
  assert.equal(await p.locator(W+'.mc-next:visible,'+W+'.mc-more-keys:visible').count(),0);
  await c.fits('expanded');
  await keys('1 a/b 2 + 3 a/b 4 =');
  if(width>=700){
    assert.match(await p.innerText(W+'[data-view=steps]'),/1,25/);
    await keys('C 2 × ( 3 + 4 ) =');
    const rows=p.locator(W+'[data-view=past] .mc-row');
    assert.equal(await rows.count(),2);
    await hit(rows.nth(1));assert.match(await answer(),/1,25/);
    // The formula of the open task, its value at x = 2, and that answer back in the task.
    await keys('C');await hit(W+'[data-view=page] .mc-chips button');
    assert.equal(await c.text(),'x²−3x+2');
    await p.fill(W+'.mc-second','2');await keys('=');assert.equal(await answer(),'= 0');
    await c.fits('with x');
    const field=p.locator(W+'[data-view=page] .mc-row').last();
    await field.scrollIntoViewIfNeeded();await hit(field);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll('main input[type=text]')].some(el=>el.value==='0')));
    await hit(W+'[data-view=past] .mc-clear');assert.equal(await rows.count(),0);
    await keys('C C');
  }else{
    await hit(W+'[data-tool=steps]');assert.ok(await p.isVisible(W+'.mc-panel li'));await c.fits('steps');
    await hit(W+'[data-tool=steps]');
  }
  await p.reload();await p.waitForSelector('#lab-calculator');await hit('#lab-calculator');
  assert.equal(await p.locator(W+'.mc-fn:visible').count(),28,'the view is remembered');
  await hit(size);
  const after=await p.locator(W).boundingBox();
  assert.ok(Math.abs(after.x+after.width-before.x-before.width)<1&&Math.abs(after.y-before.y)<60);
  if(width>=900){
    // The page scrolls away with the bar: the button waits in the corner and becomes the window.
    await hit(W+'.mc-fold');await p.evaluate(()=>scrollTo(0,700));
    await p.waitForSelector('#lab-calculator.mc-pinned');
    const wait=await p.locator('#lab-calculator').boundingBox();
    assert.ok(wait.y<20&&wait.x+wait.width>width-40);
    await hit('#lab-calculator');
    assert.equal(await p.locator('#lab-calculator').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    await p.keyboard.press('Escape');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'lab-calculator');
  }
  await c.ctx.close();console.log('PASS expanded',width,height);
}

// A reopened calculation keeps its angle unit. Changing an input invalidates both side panes.
async function revisit(browser){
  const c=await open(browser,1366,768),{p,hit,keys,answer}=c;
  const rows=p.locator(W+'[data-view=past] .mc-row'),unit=W+'.mc-unit';
  const stale=p.locator(W+'[data-view=steps] li,'+W+'[data-view=page] .mc-row');
  await hit(W+'.mc-size');
  await keys('sin 3 0 =');assert.equal(await answer(),'= 0,5');
  await hit(unit);assert.equal(await stale.count(),0);
  await keys('=');assert.match(await answer(),/−0,988/);
  assert.equal(await rows.count(),2);
  await p.reload();await hit('#lab-calculator');
  await hit(rows.first());assert.equal(await p.innerText(unit),'RAD');assert.match(await answer(),/−0,988/);
  await hit(rows.nth(1));assert.equal(await p.innerText(unit),'DEG');assert.equal(await answer(),'= 0,5');
  await keys('C x + 1');await p.fill(W+'.mc-second','2');await keys('=');
  assert.equal(await answer(),'= 3');assert.ok(await stale.count()>0);
  await p.fill(W+'.mc-second','3');assert.equal(await stale.count(),0);
  // Never run digits together (2×3×x as 23x) or turn x×2 into the shorthand x2 for x squared.
  const field='#student-formula',before=await p.inputValue(field);
  await p.fill(W+'.mc-input','2×3×x');await hit(W+'.mc-graph');
  assert.equal(await p.inputValue(field),before);assert.match(await answer(),/vēl nezīmē/);
  for(const text of ['x×2','2×x']){
    await p.fill(W+'.mc-input',text);await hit(W+'.mc-graph');
    assert.equal(await p.inputValue(field),'2x');
  }
  await c.ctx.close();console.log('PASS history units, changed inputs and graph products');
}

async function enlarged(browser,letters,width,height){
  const c=await open(browser,width,height,{letters,scheme:letters===120?'dark':'light'}),label=letters+' % '+width+' ';
  await c.fits(label+'digits');
  if(await c.p.isHidden(W+'.mc-extra'))await c.hit(W+'.mc-more-keys');
  for(let i=0;i<4;i++){await c.fits(label+'group '+(i+1));await c.hit(W+'.mc-next')}
  if(await c.p.isVisible(W+'.mc-size')){await c.hit(W+'.mc-size');await c.fits(label+'expanded')}
  if(width===375){
    // Exercise the wider superscripts used by the Linux runner even on systems using narrower fonts.
    await c.hit(W+'.mc-size');
    await c.p.addStyleTag({content:'.mc-window .mc-fn{font-family:"DejaVu Sans",sans-serif!important}'});
    await c.hit(W+'.mc-size');await c.fits(label+'expanded with wide superscripts');
  }
  await c.ctx.close();console.log('PASS letters',letters,width,height);
}

// Every text on the window and its button has a contrast of at least 4.5.
async function contrast(browser,width,height,scheme){
  const c=await open(browser,width,height,{scheme}),{p}=c;
  if(await p.isVisible(W+'.mc-size'))await c.hit(W+'.mc-size');
  const scan=()=>p.evaluate(()=>{
    const parts=text=>{const n=text.match(/[\d.]+/g).map(Number);return n.length<4?[...n,1]:n};
    const light=c=>{
      const [r,g,b]=c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    };
    const behind=el=>{for(;el;el=el.parentElement){const c=parts(getComputedStyle(el).backgroundColor);if(c[3]>.99)return c}return [255,255,255]};
    const low=[];
    for(const el of document.querySelectorAll('#lab-calculator,.mc-lab:not([hidden]) :is(button,p,h4,output,b,span,small,input)')){
      const style=getComputedStyle(el),text=(el.value||el.textContent).trim();
      if(!el.getClientRects().length||!text||style.visibility==='hidden'||style.clipPath!=='none')continue;
      const [a,b]=[light(parts(style.color)),light(behind(el))].sort((x,y)=>y-x),ratio=(a+.05)/(b+.05);
      if(ratio<4.5)low.push([text.slice(0,24),ratio.toFixed(2)]);
    }
    return low;
  });
  await c.keys('5 +/− |x| =');assert.deepEqual(await scan(),[]);
  await c.hit(W+'[data-tool=guess]');await c.keys('C 5 × 6 =');assert.deepEqual(await scan(),[]);
  await c.ctx.close();console.log('PASS contrast',width,scheme);
}

// Angles, history, the graph and an answer that stays inside the display after «=».
async function follow(browser,width,height){
  const c=await open(browser,width,height),{p,keys,check,text,answer}=c,phone=width<900;
  const wide=()=>p.locator(W+'.mc-size:visible');
  const inside=async label=>{
    await p.waitForTimeout(80);
    assert.deepEqual(await p.locator(W+'output').evaluate(el=>{
      const b=el.getBoundingClientRect(),range=document.createRange();
      return [...el.querySelectorAll('.mc-form')].filter(form=>{
        range.selectNodeContents(form);const r=range.getBoundingClientRect();return r.right>b.right+.5||r.left<b.left-.5;
      }).map(form=>form.textContent);
    }),[],label);
  };
  if(await wide().count()&&await wide().getAttribute('aria-pressed')==='false')await c.hit(W+'.mc-size');
  else if(phone)await c.hit(W+'.mc-more-keys');
  // A cube followed by the square-root key is distinct from a cube root with a negative input.
  await check('4 x³ √ − 1 =','√(4³)−1','= 7');
  await check('2 ³√ − 8 =','2×³√(−8)','= −4');
  // Changing a negative answer to positive keeps the whole value together and preserves rounding.
  await check('sin − 6 0 = +/− x² =','(√(3)/2)²','= 3/4 = 0,75');
  await check('³√ − 9 = +/− =','(−³√(−9))','≈ 2,08008382305');
  for(const [line,sum,shown] of [['3 0 sin =','sin(30)','= 0,5'],['3 0 sin + 1 =','sin(30)+1','= 1,5'],['2 sin − 3 0 =','2sin(−30)','= −1'],
    ['1 0 0 lg =','lg(100)','= 2'],['( 1 + 3 0 sin ) × 2 =','(1+sin(30))×2','= 3'],['eˣ 1 ) x² =','(e^(1))²',/7,38905609893/],['2 10ˣ =','10^(2)','= 100'],['3 ×10ⁿ 2 =','3×10^(2)','= 300']])await check(line,sum,shown);
  // A minus after a closed bar subtracts, and a number after it multiplies.
  for(const [line,sum,shown] of [['5 |x| − 3 |x| =','|5|−|3|','= 2'],['5 +/− |x| − 3 |x| =','|−5|−|3|','= 2'],['5 |x| − 3 +/− =','|5|−(−3)','= 8'],['5 |x| 2 =','|5|×2','= 10'],
    // The sign belongs to the number also right after an open bracket, and in 2^3 to the exponent.
    ['( 5 +/− x² ) =','((−5)²)','= 25'],['√ 3 +/− x² =','√((−3)²)','= 3'],['( 3 +/− 10ˣ ) =','(10^(−3))','= 0,001'],['2 xⁿ 3 +/− =','2^(−3)','= 0,125'],['2 xⁿ 3 +/− +/−','2^3'],['2 xⁿ − 3 +/− +/− =','2^(−3)','= 0,125'],['2 xⁿ ( − 3 ) +/− =','(−2^(−3))','= −0,125'],['5 ×10ⁿ − 4 ) +/− =','(−5×10^(−4))','= −0,0005'],['( 4 ×10ⁿ 2 ) +/− |x| ) =','(|−4×10^(2)|)','= 400'],['5 ×10ⁿ 3 ) +/− +/− x² =','(5×10^(3))²','= 25000000'],
    // 3×10² from the key ×10ⁿ is one number for ÷, for a power and for a root.
    ['6 ÷ 3 ×10ⁿ 2 =','6÷(3×10^(2))','= 0,02'],['6 ×10ⁿ 2 ) ÷ 3 ×10ⁿ 2 =','6×10^(2)÷(3×10^(2))','= 2'],['5 ×10ⁿ 3 ) x² =','(5×10^(3))²','= 25000000'],
    ['5 ×10ⁿ 3 ) √ =','√(5×10^(3))',/^= 50√2/],['5 × 10ˣ 3 ) x² =','5×(10^(3))²','= 5000000'],
    // 10÷2π could be read in two ways, so the × is written.
    ['1 0 ÷ 2 π =','10÷2×π',/^= 5π/],['6 ÷ 2 ( 3 ) =','6÷2×(3)','= 9'],['6 ÷ 2 √ =','6÷√(2)',/^= 3√2/],['2 |x| x³ √ =','√(|2|³)',/^= 2√2/],
    // ⌫ takes back everything the last key wrote, and nothing else.
    ['9 x² √ ⌫','9²'],['6 ÷ 3 ×10ⁿ ⌫ + 1 =','6÷3+1','= 3'],['4 0 ( ⌫','40'],['5 |x| 2 ⌫','|5|']])await check(line,sum,shown);
  // A unary minus after division is part of the divisor. A separately typed π still multiplies.
  await check('6 ÷ − 3 ×10ⁿ 2 =','6÷(−3×10^(2))','= −0,02');
  await check('6 ÷ − 3 π =','6÷−3×π',/^= −2π/);
  // Erasing an exponent must take back the generated pair of closers, then the digit, then the prefix.
  await check('6 ÷ 3 ×10ⁿ 2 ) ⌫ ⌫ 1 =','6÷(3×10^(1))','= 0,2');
  await check('6 ÷ 3 ×10ⁿ 2 ) ⌫ ⌫ ⌫','6÷3');
  await check('8 ³√ 2 ⌫ ⌫','8');
  // Reversing the sign twice restores the displayed calculation as well as its result.
  await check('sin − 6 0 = +/− +/−','sin(−60)',/^= −√3\/2/);
  await keys('x² =');assert.equal(await answer(),'= 3/4 = 0,75');
  if(!phone){
    // Undo must not display an answer in degrees after switching to radians.
    await keys('C C 3 0 sin = +/−');await c.hit(W+'.mc-unit:visible');await keys('+/−');
    assert.equal(await text(),'sin(30)');assert.doesNotMatch(await answer(),/= 0,5/);
    await keys('=');assert.match(await answer(),/−0,98803/);await c.hit(W+'.mc-unit:visible');
  }
  // With the cursor in the middle a key changes the number there, and never the inside of a name.
  for(const [line,at,line2,want] of [['32÷14+5',3,'+/−','32÷(−14)|+5'],['32÷14+5',3,'+/− +/−','32÷14|+5'],['2×14+5',3,'+/−','2×(−14)|+5'],['2×14+5',3,'|x|','2×|14||+5'],
    ['32÷−14+5',3,'+/−','32÷14|+5'],['32÷14+5',3,'|x|','32÷|14||+5'],['6÷2+3',3,'×10ⁿ 1 ) ⌫','6÷(2×10^(1|+3'],
    ['2×√(9)+1',2,'+/−','2×(−√(9))|+1'],['(5+2)×3',1,'+/− x²','((−5)²|+2)×3'],['4^4×3',2,'+/−','4^(−4)|×3'],['200+10×3',6,'% ⌫','200+10|×3'],
    ['5+sin(30)+1',4,'2','5+sin(2|30)+1'],['5+sin(30)',3,'⌫','5|sin(30)'],['6÷2+3',3,'×10ⁿ 1 )','6÷(2×10^(1))|+3']]){
    await keys('C C');await p.fill(W+'.mc-input',line);
    await p.locator(W+'.mc-input').evaluate((el,at)=>{el.focus();el.setSelectionRange(at,at);el.dispatchEvent(new MouseEvent('click',{bubbles:true}))},at);
    await keys(line2);
    assert.equal(await p.locator(W+'.mc-input').evaluate(el=>el.value.slice(0,el.selectionStart)+'|'+el.value.slice(el.selectionStart)),want,line+' '+line2);
  }
  const colour=key=>p.locator(W+'[data-key="'+key+'"]').evaluate(el=>getComputedStyle(el).backgroundColor);
  assert.notEqual(await colour('C'),await colour('⌫'));
  // The division sign is drawn with large dots, so that it does not look like +.
  assert.deepEqual(await p.locator(W+'[data-key="÷"]').evaluate(el=>[el.getAttribute('aria-label'),el.querySelectorAll('circle').length]),['÷',2]);
  await check('3 √ =','√(3)',/1,73205080757/);await check('3 0 sin =','sin(30)','= 0,5');
  await c.hit(W+'.mc-unit:visible');await keys('=');
  if(phone){
    // From «Vēsture» there are two ways back to the keys, and «Kalkulators» closes the window only from the keys.
    const keysBack=async why=>{assert.ok(await p.isVisible(W+'.mc-basic'),why);assert.ok(!await p.isVisible(W+'.mc-panel'),why)};
    for(const tool of ['past','steps','page']){
      await c.hit(p.locator(W+'[data-tool='+tool+']:visible').first());
      await p.locator(W+'.mc-panel').evaluate(el=>{el.scrollTop=0});
      const [view,el]=[await p.locator(W+'.mc-panel').boundingBox(),await p.locator(W+'.mc-back').boundingBox()];
      assert.ok(el.height>=44&&el.y>=view.y&&el.y+el.height<=view.y+view.height,tool+' '+JSON.stringify([view,el]));
      await c.hit(W+'.mc-back');await keysBack(tool);
    }
    await c.hit(p.locator(W+'[data-tool=past]:visible').first());await p.locator('#lab-calculator').evaluate(el=>el.click());await keysBack('Kalkulators');
  }
  if(phone)await c.hit(p.locator(W+'[data-tool=past]:visible').first());
  const rows=(await p.locator(W+(phone?'.mc-panel':'[data-view=past]')+' .mc-row').allInnerTexts()).map(t=>t.replace(/\s+/g,' '));
  assert.match(rows[0],/^sin\(30\) RAD ≈ −0,98/);assert.match(rows[1],/^sin\(30\) = 0,5/);assert.match(rows[2],/√3 ≈ 1,73205080757/);
  if(phone)await c.hit(p.locator(W+'[data-tool=past]:visible').first());
  // The answer was made to fit the wide display. It must also fit after every change of the width.
  for(const line of ['9 ³√ =','1 7 sin =']){
    await keys('C '+line);await inside('expanded '+line);
    if(await wide().count()){await c.hit(W+'.mc-size');await inside('compact '+line)}
    await p.reload();await p.waitForSelector('#lab-calculator');if(!await p.locator(W.trim()).count())await c.hit('#lab-calculator');await inside('reload '+line);
    await p.setViewportSize({width:height,height:width});await inside('turned '+line);await p.setViewportSize({width,height});await inside('turned back '+line);
    if(await wide().count()&&await wide().getAttribute('aria-pressed')==='false')await c.hit(W+'.mc-size');
  }
  // A continued rounded answer keeps its rounding after a reload and from the history.
  if(await wide().count()){
    await check('3 ³√ ) × 2 = x³ =','2,88449914061³','≈ 24');
    await p.reload();await p.waitForSelector('#lab-calculator');if(!await p.locator(W.trim()).count())await c.hit('#lab-calculator');
    assert.equal(await answer(),'≈ 24');await check('5 + 5 =','5+5','= 10');
    if(phone)await c.hit(p.locator(W+'[data-tool=past]:visible').first());
    await c.hit(p.locator(W+(phone?'.mc-panel':'[data-view=past]')+' .mc-row').nth(1));
    assert.deepEqual([await text(),await answer()],['2,88449914061³','≈ 24']);
  }
  // «*» and spaces come from a computer keyboard.
  // On a low screen x and its graph key come only after «=».
  if(height>=620){
    await p.fill(W+'.mc-input','2 * x + 1');await c.hit(W+'.mc-graph');
    assert.equal(await p.locator('#student-formula').inputValue(),'2x + 1');
  }
  await c.ctx.close();console.log('PASS follow',width);
}

const parts={
  async keys(browser){
    for(const [w,h] of [[390,664],[1366,768]]){await imaginary(browser,w,h);await numbers(browser,w,h);await cursor(browser,w,h);await guess(browser,w,h)}
  },
  async views(browser){
    await revisit(browser);
    await list(browser);for(const [w,h] of [[390,664],[1366,768]])await card(browser,w,h);
    for(const [w,h] of [[320,568],[390,664],[1366,768]])await follow(browser,w,h);
    for(const [w,h] of [[320,568],[440,772],[768,1024],[844,390],[1024,600],[1366,768]])await expanded(browser,w,h);
    for(const letters of [120,135])for(const [w,h] of [[320,568],[375,667],[440,772],[844,390]])await enlarged(browser,letters,w,h);
    for(const scheme of ['light','dark']){await contrast(browser,440,772,scheme);await contrast(browser,1366,768,scheme)}
  }
};
// Each part has a script of its own and stays well within the time limit.
async function run(part){
  const browser=await chromium.launch();
  try{
    await parts[part](browser);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
module.exports=part=>run(part).catch(err=>{console.error(err);process.exitCode=1});
if(require.main===module)module.exports('keys');
