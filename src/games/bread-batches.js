// The classroom model adds a clock only to the last two orders. All temperatures refer
// to the oven near each roll. No food-safety or actual doneness inference.
const breadBatches=(()=>{
  const recipes=[
    {name:'Brokastu rausīši',temps:[226,218,220,222,224],wet:12,dry:12},
    {name:'Piena maizītes',temps:[217,220,217,221,220],wet:14,dry:8},
    {name:'Lauku kukulīši',temps:[215,225,221,219,210],wet:9,dry:17},
    {name:'Zelta radziņi',temps:[230,214,222,226,218],wet:11,dry:14},
    {name:'Vilciena maizītes',temps:[223,209,220,221,222],wet:10,dry:12,timed:'train'},
    {name:'Svētku kliņģeri',temps:[226,218,222,225,219],wet:13,dry:12,timed:'feast'}
  ];
  // Use one notation in the graph and on the baker's worksheet. T₀ is the original reading.
  const temperatureRule='T = vidējā + (T₀ − vidējā) × (1 − v) + s';
  const initial=order=>({shift:0,speed:0,steam:0,vent:16,...(order?.timed?{B:20}:{})});
  // Older plans have no B. Keep their 20-minute duration and their serialized shape.
  function valid(p){
    return !!p&&['shift','speed','steam','vent'].every(k=>Number.isInteger(p[k]))&&
      p.shift>=-4&&p.shift<=4&&p.speed>=0&&p.speed<=3&&p.steam>=0&&(p.B===undefined||Number.isInteger(p.B)&&p.B>=16&&p.B<=24)&&p.vent<=(p.B??20)&&p.vent-p.steam>=4;
  }
  const settings=({shift,speed,steam,vent,B,master})=>({shift,speed,steam,vent,
    ...(B===undefined?{}:{B,...(master===true?{master:true}:{})})});
  function fitClock(p){
    // A shorter bake may close the time window. Keep four minutes of steam possible.
    p.vent=Math.min(p.vent,p.B);
    p.steam=Math.min(p.steam,p.vent-4);
  }
  const dose=(mean,B)=>(mean-200)*B;
  const gap=(n,lo,hi)=>Math.max(0,lo-n,n-hi);
  function evaluate(recipe,p){
    if(!valid(p)||(!recipe.timed&&p.B!==undefined&&p.B!==20))throw new RangeError('Invalid oven plan');
    const v=p.speed/4,mean=recipe.temps.reduce((a,b)=>a+b)/5;
    const temps=recipe.temps.map(t=>mean+p.shift+(t-mean)*(1-v));
    const B=p.B??20,limit=recipe.timed?8:10,weight=recipe.timed?20:25;
    const wet=p.vent-p.steam,dry=(B-p.vent)*(1+v);
    // Quarter-unit steps and a four-point rate give exact integer scores.
    const rolls=temps.map(t=>Math.max(0,limit-4*gap(t,218,222)));
    const heat=rolls.reduce((sum,n)=>sum+n,0),smiles=rolls.filter(n=>n===limit).length;
    const late=Math.max(0,p.steam-2);
    const rise=Math.max(0,weight-5*(late+gap(wet,recipe.wet-1,recipe.wet+1)));
    const crust=Math.max(0,weight-4*gap(dry,recipe.dry-1,recipe.dry+1));
    const Q=dose(mean+p.shift,B),bake=recipe.timed?Math.max(0,20-gap(Q,390,410)):0;
    return {...(recipe.timed?{B,Q,bake}:{}),temps,rolls,mean:mean+p.shift,smiles,wet,dry,heat,rise,crust,total:heat+rise+crust+bake};
  }
  function analyse(recipe){
    let trials=0,perfect=0,top=0,low=100;
    const fans=new Set();
    for(let shift=-4;shift<=4;shift++)for(let speed=0;speed<4;speed++)
      for(let B=recipe.timed?16:20;B<=(recipe.timed?24:20);B++)
      for(let steam=0;steam<=B-4;steam++)for(let vent=steam+4;vent<=B;vent++){
        const r=evaluate(recipe,{shift,speed,steam,vent,B});
        trials++;low=Math.min(low,r.total);top=Math.max(top,r.total);
        if(r.total===100){perfect++;fans.add(speed*25);}
      }
    return {name:recipe.name,trials,perfect,low,top,fans:[...fans].sort()};
  }
  return {recipes,initial,valid,settings,evaluate,analyse,fitClock,dose,temperatureRule};
})();
