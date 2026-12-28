// Every visible instruction must lead somewhere, including repeated text on a
// different step. A trial click checks hit testing without submitting an answer.
const assert=require('node:assert/strict');
async function checkStep(page){
  const now=page.locator('.pg-now');
  const message=await now.locator('span').innerText();
  assert.ok(message.trim()&&await now.isEnabled()&&await now.locator('u').isVisible(),message);
  await now.click();
  const focus=page.locator('#bread-game .pg-focus');
  assert.ok(await focus.isVisible(),message+' has no visible destination');
  const bad=await focus.evaluate(el=>{
    const r=el.getBoundingClientRect();
    if(r.bottom<50||r.top>innerHeight||!r.width)return 'outside '+el.className;
    if(el.matches('[data-answer],[data-num],[data-loaf],[data-proof-choice],[data-case=guess],[data-case=solve],[data-case=mark]'))return 'answer revealed';
    return '';
  });
  assert.equal(bad,'',message+' '+bad);
  const labels=[...message.matchAll(/(?:[Ss]pied|vai) «(.+?)»(?=\.| vai|$)/g)].map(m=>m[1]);
  for(const name of labels){
    const button=await page.locator('#bread-game button:visible:enabled').evaluateAll((buttons,name)=>{
      const clean=s=>s.replace(/[→←↻✓]/g,'').trim().replace(/\s+/g,' ');
      return buttons.findIndex(b=>clean(b.innerText)===clean(name));
    },name);
    assert.ok(button>=0,'Missing button for '+message);
    await page.locator('#bread-game button:visible:enabled').nth(button).click({trial:true,timeout:2400});
  }
  return labels.length;
}
module.exports={checkStep};
