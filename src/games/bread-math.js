// Plāts koordinātas kodā sākas ar 0. Uz galda esošai formai x ir -1.
const breadMath = (() => {
  const shape = (x=-1,y=0,v=false) => ({x,y,v});
  const layouts = {
    A:[shape(0,0),shape(3,0),shape(0,2,true),shape(2,2,true),shape(4,2,true)],
    B:[shape(0,0,true),shape(2,0,true),shape(4,0,true),shape(0,3),shape(3,3)]
  };
  function cells({x,y,v}) {
    const width = v ? 2 : 3;
    return Array.from({length:6},(_,i)=>(y+Math.floor(i/width))*6+x+i%width);
  }
  function conflict(pieces,index,next) {
    const {x,y,v} = next;
    if (!Number.isInteger(x) || !Number.isInteger(y)) return 'Izvēlies veselu rūtiņu.';
    if (x<0 || y<0 || x+(v?2:3)>6 || y+(v?3:2)>5) return 'Forma ar brīvo joslu iziet ārpus plāts.';
    const area = cells(next);
    if (pieces.some((p,i)=>i!==index && p.x>=0 && cells(p).some(c=>area.includes(c))))
      return 'Formas vai to brīvās joslas pārklājas. Malas drīkst tikai saskarties.';
    return '';
  }
  // Salīdzinām taisnstūrus, nevis aizņemtās rūtiņas vai formu numurus.
  const signature = pieces => pieces.map(p=>[p.x,p.y,+p.v].join(',')).sort().join('|');
  function initial(round) {
    return [
      [shape(0,0),shape(3,0),shape(0,2),shape(3,2),shape()],
      [shape(0,0,true),shape(2,0,true),shape(4,0,true),shape(),shape()],
      [shape(0,3),shape(3,3),shape(0,0),shape(3,0),shape()],
      [shape(0,2,true),shape(2,2,true),shape(4,2,true),shape(),shape()]
    ][round%4];
  }
  function board(round=0) {
    return {pieces:initial(round),undo:[],index:4};
  }
  function move(state,action,x,y) {
    const {pieces,index}=state, old=pieces[index];
    if (action==='undo') {
      const previous=state.undo.pop();
      if (!previous) return 'Vēl nav ko atsaukt.';
      Object.assign(state,previous);
      return '';
    }
    const next=action==='turn' ? {...old,v:!old.v} : action==='table' ? shape(-1,0,old.v) : shape(x,y,old.v);
    if (action==='place' || next.x>=0) {
      const error=conflict(pieces,index,next);
      if (error) return error;
    }
    if (old.x===next.x && old.y===next.y && old.v===next.v) return 'Forma jau ir šajā vietā.';
    state.undo.push({pieces,index});
    state.pieces=pieces.map((p,i)=>i===index?next:p);
    return '';
  }

  const M = [
    228,226,222,220,216,214, 226,224,218,220,214,212,
    213,215,220,220,225,227, 222,220,221,221,222,220, 220,218,219,219,218,220
  ];
  function C(k) {
    const row=d=>[220+d,220+d,220,220,220-d,220-d];
    return [...row(k),...row(k),...row(-2*k),...row(0),...row(0)];
  }
  const maps=[M,C(3),C(6)].flatMap(source=>[0,1,2,3].map(flip=>source.map((_,i)=>{
    const y=Math.floor(i/6), x=i%6;
    return source[(flip&2?4-y:y)*6+(flip&1?5-x:x)];
  })));
  maps.push(Array(30).fill(220));
  function nextMap(history) {
    // Atkārtošanās logam salīdzinām visus 30 mērījumus. Pirmais cikls sākas ar M.
    const options=maps.filter(m=>!history.slice(-10).includes(m.join(',')));
    const chosen=maps[history.length%maps.length];
    const map=options.includes(chosen)?chosen:options[0];
    history.push(map.join(','));
    return map;
  }
  const rotate = cell => 29-cell;
  const sum = values => values.reduce((a,b)=>a+b,0);
  const deviation = m => Math.abs(m-220);
  function series(map,key,turn=false) {
    const forms=layouts[key].map(piece=>{
      const first=cells(piece);
      // Saglabājam fiziskās formas indeksu. Krāsns karte nemainās.
      const second=turn ? first.map(rotate) : first;
      const halves=[first,second].map(indices=>{
        const values=indices.map(c=>map[c]);
        return {indices,values,total:sum(values),mean:sum(values)/6};
      });
      const mean=(halves[0].mean+halves[1].mean)/2;
      return {halves,mean,d:deviation(mean)};
    });
    const D=Math.max(...forms.map(f=>f.d));
    return {forms,D,ok:D<=2};
  }
  function compare(map,level) {
    const A=series(map,'A',level===3), B=series(map,'B');
    const best=A.D===B.D?'equal':A.D<B.D?'A':'B';
    return {A,B,best,original:map.join()===M.join(),plan:best==='A'?'A':'B'};
  }
  function number(raw) {
    const text=raw.trim().replace(',','.');
    if (!/^[+-]?\d+(\.\d+)?$/.test(text)) return null;
    const value=Number(text);
    return Number.isFinite(value)?value:null;
  }
  function grade(level,result,answer,active) {
    const checked={}, bounds={};
    const keys=level===2 && active==='B'?['B','A']:level===2?['A','B']:['A'];
    for (const key of keys) {
      const raw=answer[key], n=number(raw), field='D('+key+')';
      if (!raw.trim()) return {checked,bounds,key,error:'Ievadi '+field+' grādos.'};
      if (n===null) return {checked,bounds,key,error:'Pārbaudi skaitļa pierakstu laukā '+field+'. Lieto vienu komatu vai punktu.'};
      if (n<0) return {checked,bounds,key,error:'Attālums '+field+' nevar būt negatīvs.'};
      bounds[key]=n;
      if (n!==result[key].D) {
        const other=key==='A'?'B':'A';
        const message=n===result[other].D
          ? 'Vai skatījies uz '+other+'? '+(key==='A' && level===2 && result.original?'Pārbaudi abas malējās A formas aizmugurē.':'Pārbaudi '+field+' savā plānā.')
          : level===3?'Katrai A formai atrodi vidējo temperatūru pirms un pēc pagrieziena. Saskaiti abus skaitļus un dali ar 2. Tikai tad salīdzini attālumus līdz 220 °C.':
            'Pārbaudi '+field+'. Salīdzini visus piecus attālumus līdz 220 °C abos virzienos.';
        return {checked,bounds,key,error:message};
      }
      checked[key]=true;
    }
    if (!answer.best || (answer.best!==result.best && !(level===2 && result.best==='equal')))
      return {checked,bounds,key:'best',error:answer.best?'Salīdzini abas lielākās novirzes. Mazāka nozīmē vienmērīgāku siltumu.':'Izvēlies, kur siltums sadalās vienmērīgāk.'};
    checked.best=true;
    if (level===3 && answer.plan!==result.plan)
      return {checked,bounds,key:'plan',error:result.best==='equal' && answer.plan==='A'?
        'Cik reižu Jānim jāgriež plāts katrā plānā?':'Izvēlies Jāņa plānu. Vispirms salīdzini vienmērību, tad darbību skaitu.'};
    return {checked:{...checked,plan:true},bounds};
  }
  return {shape,layouts,cells,conflict,signature,board,move,maps,nextMap,rotate,series,compare,number,grade};
})();
