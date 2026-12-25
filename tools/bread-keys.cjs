// Do not use locator.press or programmatic focus. Walk the real tab order.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
(async()=>{
 const b=await chromium.launch();
 try{
   const p=await b.newPage({offline:true,colorScheme:'dark',reducedMotion:'reduce',viewport:{width:768,height:900}});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const key=n=>p.keyboard.press(n);
   async function reach(sel,back=false){
     for(let i=0;i<80;i++){
       if(await p.evaluate(q=>document.activeElement?.matches(q),sel))return;
       await key(back?'Shift+Tab':'Tab');
     }
     throw Error('Cannot reach '+sel);
   }
   const click=async(k,i,back=false)=>{
     await reach('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'),back);
     await key('Enter');
   };
   const adjust=async(q,n,back=false)=>{
     await reach(q,back);const old=+await p.inputValue(q);
     for(let i=0;i<Math.abs(n-old);i++)await key(n<old?'ArrowLeft':'ArrowRight');
     assert.equal(+await p.inputValue(q),n);
   };
   await p.goto(url+'?skats=klaips');
   for(const [i,n] of [[3,0],[0,-4],[1,4],[2,2]]){
     await adjust('#mk-adjust',n);await click('mark',i,true);
   }
   await click('continue');await click('undo',4);await click('undo',-4);
   await adjust('#mk-basket',222);await click('check');await click('next');
   await adjust('#mk-adjust',1);await click('probe');
   for(const [i,n] of [221,219,219,220,221].entries())if(i)await click('guess',i*1000+n);
   await click('door');await click('solve',221);await click('next');
   await adjust('#mk-adjust',4);await click('suspect',2,true);await click('solve',218);await click('next');
   await adjust('#mk-basket',223);await click('basket',1,true);await adjust('#mk-basket',217);
   await click('tie');await adjust('#mk-basket',216,true);await click('check');
   await click('next');
   assert.equal(await p.locator('[data-case=file]').count(),5);
   assert.match(await p.innerText('#bread-book summary'),/Ceptuves detektīva zīme/);
   assert.deepEqual(errors,[]);console.log('PASS real Tab, Shift+Tab, Enter and arrow keys through all four cases');
 }finally{await b.close()}
})();
