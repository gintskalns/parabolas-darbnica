// A browser sometimes stops answering in the middle of a check. Playwright has no time limit for a tap or click
// by coordinates, evaluate() or the clock, so one lost answer would hold the whole script until it is killed.
//   guard(page)               gives those calls a limit and names the one that did not answer
//   steady(launch,name,run)   runs run(browser) and, only after such a stall, once more in a new browser
// A failed assertion, a page error or a locator timeout is never repeated.
class Stall extends Error{}
const limits={call:20_000,run:100_000,close:5_000};
function within(ms,name,work){
  let timer;
  const late=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Stall(name+' did not answer in '+ms/1000+' s')),ms)});
  return Promise.race([work,late]).finally(()=>clearTimeout(timer));
}
function guard(page,label='page'){
  for(const [part,names] of [[page,['evaluate','close']],[page.mouse,['click','move','down','up']],[page.touchscreen,['tap']],[page.clock,['install','pauseAt','fastForward']]]){
    for(const name of names){
      const call=part[name].bind(part);
      part[name]=(...args)=>within(limits.call,label+' '+name,call(...args));
    }
  }
  return page;
}
async function steady(launch,name,run,beforeRetry=()=>{}){
  for(let attempt=1;;attempt++){
    const browser=await within(limits.run,name+' launch',launch());
    try{
      return await within(limits.run,name,run(browser));
    }catch(error){
      if(!(error instanceof Stall)||attempt===2)throw error;
      // Page errors arrive on a separate event, even while the call is stalled.
      beforeRetry();
      console.log('STALL '+error.message+'. Repeating '+name+' once in a new browser.');
    }finally{
      // A stalled browser may not close either. It goes away with the process.
      await within(limits.close,name+' close',browser.close()).catch(()=>{});
    }
  }
}
module.exports={Stall,limits,guard,steady};
