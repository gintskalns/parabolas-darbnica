// A pupil's scratchpad. Never read an answer key or submit anything to the game.
const breadDesk=(()=>{
  // Parse only school arithmetic. Fractions stay exact until the final display,
  // so, for example, 0,1 + 0,2 and 1 ÷ 3 × 3 do not gain rounding errors.
  function calculate(source){
    const fail=()=>{throw Error('Pārbaudi skaitļus, darbības un iekavas.')};
    if(!source.trim())throw Error('Vispirms ievadi izteiksmi.');
    if(source.length>100||/\d\s+\d/.test(source))fail();
    const text=source.replace(/\s/g,'').replace(/[,]/g,'.').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/');
    let at=0;
    function atom(){
      if(text[at]==='-'){at++;const [a,b]=atom();return [-a,b]}
      if(text[at]==='('){
        at++;const pair=sum();
        if(text[at++]!==')')fail();
        return pair;
      }
      const token=/^(?:\d+(?:\.\d+)?|\.\d+)/.exec(text.slice(at))?.[0];
      if(!token)fail();
      at+=token.length;
      const decimals=token.split('.')[1]?.length||0;
      return [BigInt(token.replace('.','')),10n**BigInt(decimals)];
    }
    function product(){
      let [a,b]=atom();
      while(text[at]==='*'||text[at]==='/'){
        const op=text[at++],[c,d]=atom();
        if(op==='/'&&!c)throw Error('Ar nulli dalīt nedrīkst.');
        if(op==='*'){a*=c;b*=d}else{a*=d;b*=c}
      }
      return [a,b];
    }
    function sum(){
      let [a,b]=product();
      while(text[at]==='+'||text[at]==='-'){
        const op=text[at++],[c,d]=product();
        a=a*d+(op==='+'?c:-c)*b;
        b*=d;
      }
      return [a,b];
    }
    const [n,d]=sum();
    if(at!==text.length)fail();
    const a=n<0n?-n:n,b=d<0n?-d:d,scale=100000000n;
    const approx=a*scale%b!==0n,rounded=(a*scale+b/2n)/b;
    if((a&&!rounded)||rounded>=scale*1000000000000n)throw Error('Rezultāts ir ārpus kalkulatora diapazona.');
    const digits=String(rounded%scale).padStart(8,'0').replace(/0+$/,'');
    const value=((n<0n)!==(d<0n)&&a?'−':'')+String(rounded/scale)+(digits?','+digits:'');
    return {value,approx};
  }

  // Each save gets its own key. Two tabs cannot overwrite one another's notes.
  const prefix='klaips.aprekins.v1.';
  function library(){
    const read=store=>{
      const items=[];
      for(let i=0;i<store.length;i++){
        const key=store.key(i);
        if(!key?.startsWith(prefix))continue;
        try{
          const row=JSON.parse(store.getItem(key));
          if(!Number.isSafeInteger(row?.time)||row.time<=0||row.time>8640000000000000||
             typeof row.title!=='string'||row.title.length>140||
             typeof row.work!=='string'||row.work.length>1200||
             typeof row.value!=='string'||row.value.length>80||!(row.work||row.value))continue;
          items.push({key,time:row.time,title:row.title,work:row.work,value:row.value});
        }catch{/* Leave unreadable entries alone. */}
      }
      return items;
    };
    return {
      list:()=>read(localStorage).sort((a,b)=>b.time-a.time),
      save(entry){
        const time=Date.now();
        const key=prefix+time+'.'+crypto.getRandomValues(new Uint32Array(1))[0];
        const raw=JSON.stringify({...entry,time});
        if(localStorage.getItem(key)!==null)throw Error();
        localStorage.setItem(key,raw);
        return localStorage.getItem(key)===raw;
      },
      remove(key){
        if(!key.startsWith(prefix))return false;
        localStorage.removeItem(key);
        return localStorage.getItem(key)===null;
      }
    };
  }

  function connect(context,state){
    const content=document.getElementById('bd-template').content.cloneNode(true);
    const toggle=content.querySelector('.bd-toggle'),panel=content.querySelector('#bd-panel');
    const one=q=>panel.querySelector(q);
    const options=[...panel.querySelectorAll('[data-bd-part]')],all=one('#bd-all');
    const work=one('#bd-work'),value=one('#bd-value'),input=one('#bd-expression'),output=one('#bd-output');
    const list=one('#bd-list'),fresh=one('#bd-fresh'),db=library();
    let result=null,origin=0,dirty=false;
    const tell=(text,error=false,near=null)=>{
      const status=one('#bd-status');
      // Keep short feedback next to the button that was used on a phone.
      if(near)near.append(status);
      status.textContent=text;status.dataset.error=String(error);
    };
    function sync(){
      const n=options.filter(el=>el.checked).length;
      all.indeterminate=n>0&&n<options.length;
      all.checked=n===options.length;
      for(const el of options)one('#'+el.dataset.bdPart).hidden=!el.checked;
      one('#bd-privacy').textContent=n?'Saglabātos darbus varēs atvērt arī citi šī pārlūka profila lietotāji.':'Atzīmē vienu vai vairākus rīkus.';
    }
    function reveal(id){
      options.find(el=>el.dataset.bdPart===id).checked=true;
      sync();
      const part=one('#'+id);
      if(part.getBoundingClientRect().top<toggle.getBoundingClientRect().bottom||
         part.getBoundingClientRect().top>innerHeight-100)part.scrollIntoView({block:'center'});
    }
    panel.addEventListener('change',e=>{
      if(e.target===all)for(const el of options)el.checked=all.checked;
      else if(!options.includes(e.target))return;
      tell('');sync();
      if(options.includes(e.target)&&e.target.checked)reveal(e.target.dataset.bdPart);
    });
    function fold(){
      const drawer=getComputedStyle(panel).position==='fixed';
      const offset=panel.nextElementSibling?.getBoundingClientRect().top;
      panel.hidden=true;
      toggle.setAttribute('aria-expanded','false');
      toggle.focus({preventScroll:true});
      if(drawer){scrollTo(0,origin);return}
      // If the pupil has already scrolled into the game, keep the same game row in view.
      if(offset!==undefined&&offset<toggle.getBoundingClientRect().bottom){
        scrollBy(0,panel.nextElementSibling.getBoundingClientRect().top-offset);
      }else scrollTo(0,origin);
    }
    toggle.onclick=()=>panel.hidden?openDesk():fold();
    function openDesk(){
      origin=scrollY;
      panel.hidden=false;
      toggle.setAttribute('aria-expanded','true');
      tell('');sync();refresh();practice.refresh();
      if(getComputedStyle(panel).position==='fixed'){
        const strip=toggle.parentElement;
        if(strip.getBoundingClientRect().top>1)strip.scrollIntoView({block:'start',behavior:'instant'});
        panel.style.setProperty('--bd-top',Math.ceil(strip.getBoundingClientRect().bottom+4)+'px');
        panel.scrollTop=0;return;
      }
      // A sticky button can already be at y=0 while the panel is far above it.
      const offset=panel.getBoundingClientRect().top-toggle.parentElement.offsetHeight-6;
      window.scrollBy({top:offset,behavior:'instant'});
    };
    const numberFrom=s=>s.match(/^([−-]?\d+(?:[,.]\d+)?)\s*(?:°C|°|min|%)?$/i)?.[1];
    const make=(tag,text,container)=>{
      const el=document.createElement(tag);el.textContent=text;container.append(el);return el;
    };
    const button=(label,parent,fn)=>{
      const el=make('button',label,parent);el.type='button';el.onclick=fn;return el;
    };
    function refresh(){
      list.replaceChildren();
      let rows;
      try{rows=db.list()}catch{
        one('#bd-count').textContent='';
        list.textContent='Pārlūka krātuve nav pieejama. Vari turpināt rēķināt un pierakstīt.';
        return;
      }
      one('#bd-count').textContent='('+rows.length+')';
      if(!rows.length)list.textContent='Šeit redzēsi savus darbus. Izvēlies «Saglabāt ierīcē» pie pieraksta vai kalkulatora.';
      for(const row of rows){
        // Stored notes are plain text, including anything pasted from outside the game.
        const item=make('details','',list),summary=make('summary','',item);
        const caption=make('span','',summary);
        make('strong',row.value||row.work.split('\n')[0],caption);
        const link=make('span','Atvērt',caption);
        item.ontoggle=()=>{link.textContent=item.open?'Sakļaut':'Atvērt'};
        make('small',row.title,summary);
        make('small',new Date(row.time).toLocaleString('lv-LV',{dateStyle:'short',timeStyle:'short'}),item);
        if(row.work)make('p',row.work,item);
        if(row.value)make('b','Rezultāts · '+row.value,item);
        const actions=make('div','',item);actions.className='bd-row';
        button('Pievienot pierakstam',actions,()=>append(row.work,row.value));
        const num=numberFrom(row.value);
        if(num)button('Lietot skaitli',actions,()=>{
          reveal('bd-calc');
          if(!result&&/[\d)]\s*$/.test(input.value)){
            tell('Vispirms izvēlies darbību vai notīri kalkulatoru.',true,one('#bd-calc'));return;
          }
          insert(num.startsWith('−')||num.startsWith('-')?'('+num+')':num);
          input.focus({preventScroll:true});
        });
        const remove=button('Dzēst',actions,()=>{
          actions.hidden=true;confirm.hidden=false;cancel.focus();
        });
        const confirm=make('div','Dzēst šo aprēķinu?',item);confirm.hidden=true;
        const choice=make('div','',confirm);choice.className='bd-row';
        const cancel=button('Atcelt',choice,()=>{confirm.hidden=true;actions.hidden=false;remove.focus()});
        button('Jā, dzēst',choice,()=>{
          try{
            if(!db.remove(row.key))throw Error();
            refresh();tell('Aprēķins dzēsts.',false,one('#bd-saved'));options[2].focus();
          }catch{tell('Neizdevās dzēst aprēķinu.',true,one('#bd-saved'))}
        });
      }
    }
    function save(notes,answer,near){
      if(!notes&&!answer){tell('Vispirms pieraksti darbību vai rezultātu.',true,near);return false}
      try{
        if(!db.save({title:context(),work:notes,value:answer}))throw Error();
        refresh();tell('✓ Saglabāts sadaļā «Saglabātie».',false,near);return true;
      }catch{
        tell('Neizdevās saglabāt. Pārbaudi pārlūka krātuvi. Darbs paliek panelī.',true,near);
        return false;
      }
    }
    function append(notes,answer){
      const lines=[work.value.trimEnd()];
      // Carry the previous answer forward instead of silently replacing it.
      const last=value.value.trim();
      if(last&&!lines[0].endsWith('= '+last)&&!lines[0].endsWith('≈ '+last))lines.push('Rezultāts · '+last);
      lines.push(notes);
      const next=lines.filter(Boolean).join('\n');
      if(next.length>work.maxLength){tell('Pierakstā nepietiek vietas. Saglabā to un sāc jaunu.',true,one('#bd-paper'));reveal('bd-paper');return}
      work.value=next;value.value=answer;dirty=true;fresh.hidden=true;
      reveal('bd-paper');work.scrollTop=work.scrollHeight;
      tell('✓ Pievienots pierakstam.',false,one('#bd-paper'));
    }
    function empty(){
      work.value=value.value='';dirty=false;fresh.hidden=true;tell('');work.focus();
    }
    function edit(){
      result=null;output.textContent='';input.removeAttribute('aria-invalid');tell('');
    }
    function insert(key){
      if(practice.locked())return;
      const previous=result;
      edit();
      if(previous)input.value=/^[+−×÷]$/.test(key)?previous.value:'';
      if(input.value.length+key.length>input.maxLength){tell('Izteiksme ir par garu.',true,one('#bd-calc'));return}
      input.value+=key;input.scrollLeft=input.scrollWidth;
    }
    function solve(){
      if(practice.locked())return false;
      try{
        result=calculate(input.value);
        output.textContent=(result.approx?'≈ ':'= ')+result.value;
        input.removeAttribute('aria-invalid');tell('');
        return true;
      }catch(error){
        result=null;output.textContent=error.message;input.setAttribute('aria-invalid','true');return false;
      }
    }
    const practice=breadPractice.connect({state,panel,toggle,one,reveal,insert,openDesk,
      needsPlus:()=>!result&&/[\d)]\s*$/.test(input.value)});
    const keys=one('.bd-keys');
    for(const key of ['C','(',')','⌫','7','8','9','÷','4','5','6','×','1','2','3','−','0',',','=','+']){
      const el=button(key,keys,()=>{
        if(key==='=')solve();
        else if(key==='C'||key==='⌫'){input.value=key==='C'?'':input.value.slice(0,-1);edit()}
        else insert(key);
      });
      if(key==='=')el.className='bd-main';
      else if(!/[\d,]/.test(key))el.className='bd-op';
      if(key==='C'||key==='⌫')el.setAttribute('aria-label',key==='C'?'Notīrīt kalkulatoru':'Dzēst pēdējo zīmi');
    }
    input.oninput=edit;
    input.addEventListener('keydown',e=>{
      if(!result||e.altKey||e.ctrlKey||e.metaKey||e.key.length!==1)return;
      if(/^[+*/×÷−-]$/.test(e.key))input.value=result.value;
      else if(/[0-9(.,]/.test(e.key))input.select();
    });
    work.oninput=value.oninput=()=>{dirty=true;fresh.hidden=true;tell('')};
    panel.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();fold()}
      if(e.target===input&&e.key==='Enter'){e.preventDefault();solve()}
    });
    panel.addEventListener('click',e=>{
      const cmd=e.target.closest('[data-bd]')?.dataset.bd;
      if(cmd==='fold')fold();
      if(cmd==='copy'||cmd==='keep'){
        if(!result&&!solve())return;
        const line=input.value.trim()+' '+output.textContent;
        if(cmd==='copy')append(line,result.value);
        else save(line,result.value,one('#bd-calc'));
      }
      if(cmd==='save'&&save(work.value.trim(),value.value.trim(),one('#bd-paper'))){dirty=false;fresh.hidden=true}
      if(cmd==='fresh'){
        if(!dirty||!work.value&&!value.value)empty();
        else{fresh.hidden=false;one('[data-bd=cancel]').focus()}
      }
      if(cmd==='clear')empty();
      if(cmd==='cancel'){fresh.hidden=true;one('[data-bd=fresh]').focus()}
    });
    window.addEventListener('storage',e=>{
      if(panel.isConnected&&!panel.hidden&&(!e.key||e.key.startsWith(prefix)))refresh();
    });
    return {
      refresh:practice.refresh,
      // Reattach the same controls after a game redraw, preserving unsaved work.
      mount(host){
        const strip=host.querySelector('.bd-strip');
        if(!strip){panel.hidden=true;toggle.setAttribute('aria-expanded','false');return}
        strip.append(toggle);strip.after(panel);
        practice.mount(host);
      }
    };
  }
  return {calculate,connect};
})();
