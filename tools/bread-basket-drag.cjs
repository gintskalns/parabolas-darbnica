// Send real browser input to the visible basket. One tick is one ninth of the beam.
module.exports=async function dragBasket(page,touch,index,ticks,beforeRelease){
  const board=page.locator('.leveler.two');
  await board.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const box=await board.locator('.basket-cross svg').nth(index).boundingBox();
  const x=box.x+box.width/2,y=box.y+box.height/2;
  const dx=ticks*await board.locator('.beam').evaluate(el=>el.offsetWidth/9);
  const steps=Math.max(2,Math.abs(ticks)*2);
  if(touch){
    const session=await page.context().newCDPSession(page);
    const send=(type,x)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]
    });
    try{
      await send('touchStart',x);
      for(let i=1;i<=steps;i++)await send('touchMove',x+dx*i/steps);
      if(beforeRelease)await beforeRelease();
      // Let the last touchmove reach the compositor before lifting the finger.
      await page.waitForTimeout(100);
      await send('touchEnd');
    }finally{await session.detach()}
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y,{steps});
    if(beforeRelease)await beforeRelease();
    await page.mouse.up();
  }
};
