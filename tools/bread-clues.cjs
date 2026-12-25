// Hints must follow the actual turn, pending witness, reflection and rope.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url=require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href;
(async()=>{
 const b=await chromium.launch();
 try{
 const p=await b.newPage({offline:true,colorScheme:'dark',reducedMotion:'reduce',viewport:{width:375,height:667}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const c=(k,i)=>p.click('[data-case="'+k+'"]'+(i===undefined?'':'[data-i="'+i+'"]'));
 const move=async(q,n)=>{let a=+await p.inputValue(q);for(let i=0;i<Math.abs(n-a);i++)await p.press(q,n<a?'ArrowLeft':'ArrowRight')};
 const heat=n=>move('#mk-adjust',n),basket=n=>move('#mk-basket',n);
 const help=async()=>{await c('hint');return p.innerText('.mc-clue')};
 const checkAll=async re=>{for(let j=0;j<4;j++)assert.doesNotMatch(await help(),re)};
 await p.goto(url+'?skats=klaips');
 for(const [i,n] of [[3,0],[0,-4],[1,4],[2,2]]){await heat(n);await c('mark',i)}
 await c('continue');await c('undo',4);await c('undo',-4);
 assert.match(await help(),/Pipars.*Poga/);assert.match(await help(),/Magone.*2 grādus zem/);
 await basket(222);await c('check');await c('next');
 await heat(-2);await c('probe');const msg=await p.innerText('.mc-feedback');
 assert.match(msg,/Poga un Magone/);
 await heat(0);await c('probe');assert.ok((await p.innerText('.mc-feedback')).includes(msg));
 assert.match(await help(),/Poga un Magone.*218.*219/);
 assert.match(await help(),/−2.*218.*216.*219.*217/);assert.match(await help(),/\+1.*219.*220/);
 await heat(1);await c('probe');assert.match(await help(),/Poga.*Nevienu.*220.*\+1/);
 await c('guess',1219);assert.match(await help(),/Magone/);
 for(let i=0;i<3;i++)assert.doesNotMatch(await help(),/pagriez|griez|regulator/i);
 await c('guess',2219);await c('guess',3220);await c('guess',4221);await c('door');
 assert.match(await help(),/Pipars.*\+1.*221.*222.*223/);
 await c('solve',221);await c('next');
 assert.match(await help(),/\+4/);await heat(4);await c('suspect',2);await checkAll(/melis|melo|pagriez|atrodi meli/i);
 await c('solve',218);await c('next');
 await basket(222);await c('basket',1);await basket(223);
 assert.match(await help(),/par 1 °C vēsāks/);await basket(217);await c('basket',0);await basket(223);await c('check');
 assert.match(await help(),/Sasien.*Labā.*pa kreisi/);await c('tie');assert.doesNotMatch(await p.innerText('.mc-clue'),/Sasien/);
 assert.match(await help(),/4 − 2 \+ 0 = 2/);assert.match(await help(),/216.*222/);
 assert.deepEqual(errors,[]);console.log('PASS B hints from current evidence, zero, last turn, new witness, mirror and rope');
 }finally{await b.close()}
})();
