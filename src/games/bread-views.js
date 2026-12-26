// Attēlos izmantojam vienu mērogu visām kartēm un atsevišķu slāni skolēna datiem.
const breadViews = (() => {
  const fmt=n=>String(Number(n.toPrecision(15))).replace('.',',');
  const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const shown=s=>s.solved || s.revealed;
  const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const plan=(s,key)=>s.level===3?(key==='A'?'A ar pagriezienu':'B bez pagrieziena'):key;
  function button(label,attr='',active) {
    return `<button type="button" class="work-button" ${attr} ${active===undefined?'':'aria-pressed="'+active+'"'}>${label}</button>`;
  }
  function toggle(s,key,label,disabled=false) {
    return `<label class="fit-choice"><input type="checkbox" data-option="${key}" ${s.options[key]?'checked':''} ${disabled?'disabled':''}>${label}</label>`;
  }
  function art() {
    return `<svg class="b-art" viewBox="0 0 240 110" aria-hidden="true">
      <ellipse cx="123" cy="96" rx="105" ry="7" fill="var(--accent)" opacity=".16"/>
      <g fill="none" stroke="#c79138" stroke-width="2.7" stroke-linecap="round">
        <path d="M143 94Q174 47 220 19M140 95Q176 54 232 53"/>
        ${list(6,i=>`<path transform="translate(${178+i*8} ${54-i*6}) rotate(50)" d="M0 0q-10 -2 -7 -12Q1 -10 0 0M0 0Q10 -2 7 -12Q-1 -10 0 0" fill="#f3bd55"/>`)}
        ${list(5,i=>`<path transform="translate(${182+i*10} ${65-i*3}) rotate(73)" d="M0 0q-10 -2 -7 -12Q1 -10 0 0M0 0Q10 -2 7 -12Q-1 -10 0 0" fill="#f3bd55"/>`)}
      </g>
      <g stroke="#284b47" stroke-width="2.6" stroke-linejoin="round">
        <path d="M21 57Q8 25 43 23Q63 10 85 21Q105 9 125 23Q159 16 168 48L164 74H25Z" fill="#ec9a37"/>
        <path d="M46 23Q28 34 36 51M85 21Q66 30 73 50M125 23Q111 32 118 51" fill="none" stroke="#ffe0a2" stroke-width="7" stroke-linecap="round"/>
        <path d="M14 54H174L160 94H29Z" fill="#65b7a4"/>
        <path d="M144 55H174L160 94H134Z" fill="#31887c"/>
        <rect x="8" y="51" width="172" height="9" rx="4" fill="#a5e1ce"/>
        <path d="M39 69l4 15M52 69l4 15" stroke="#bcead9" stroke-linecap="round"/>
      </g>
      <path d="M59 12q-8 -5 0 -11M99 12q-8 -5 0 -11" stroke="var(--muted)" stroke-width="2" fill="none" opacity=".7"/>
    </svg>`;
  }
  // 100 vienības ir 8 cm. 25 vienības katrā malā ir tieši 2 cm.
  // Cuts belong to the piece number. The same group rotates on and off the tray.
  const cuts=[
    [[-66,0],[0,0],[66,0]],
    [[-66,0,-54],[0,0,-54],[66,0,-54]],
    [[-56,0],[56,0,-54]],
    [[-73,0,-20],[-27,0,-20],[27,0,-20],[73,0,-20]],
    [[-69,-12,28],[-69,14,-84],[69,-12,-84],[69,14,28]]
  ];
  function scoring(i) {
    return cuts[i].map(([x,y,a=0])=>
      `<use href="#mz-cut" transform="translate(${150+x} ${100+y}) rotate(${a}) scale(${i===4 ? 0.65 : 1})"/>`).join('');
  }
  function loaf(p,i,selected,numbers) {
    const x=p.x*100,y=p.y*100,w=p.v?200:300,h=p.v?300:200;
    return `<g transform="translate(${x} ${y})" class="b-loaf ${selected?'b-active':''}">
      <rect width="${w}" height="${h}" class="b-space"/>
      <g transform="${p.v?'translate(200 0) rotate(90)':''}">
        <use href="#mz-forma" x="25" y="25"/>
        <rect x="59" y="48" width="182" height="103" rx="28" fill="url(#mz-glaze)"/>
        ${scoring(i)}
      </g>
      ${numbers?tag(w/2,h/2,i,selected):''}
    </g>`;
  }
  function tag(x,y,i,active) {
    return `<g transform="translate(${x} ${y})"><circle r="23" fill="${active?'var(--action)':'var(--surface)'}" stroke="var(--accent-text)" stroke-width="3"/>
      <text y="10" font-size="31" font-weight="800" text-anchor="middle" fill="${active?'var(--on-action)':'var(--text)'}">${i+1}</text></g>`;
  }
  const pos=p=>`${p.y+1}. rinda, ${p.x+1}. kolonna`;
  // Describe the same area as the highlighted six cells, relative to the oven door.
  function ovenPosition(s,half) {
    const cells=s.result[s.series].forms[s.index].halves[half].indices;
    const start=Math.min(...cells),x=start%6;
    return (start<6?'aizmugurē ':'priekšā ')+(x===0?'pa kreisi':x===2?'vidū':'pa labi');
  }
  // Miniature tray for the time selector. Use the same cell indices as the main map.
  function timeTray(s,half) {
    const selected=s.result[s.series].forms[s.index].halves[half].indices;
    const marks=list(30,i=>'<rect x="'+(1+i%6*10)+'" y="'+(1+Math.floor(i/6)*10)+
      '" width="9" height="9" rx="1" opacity="'+(selected.includes(i)?1:.18)+'"/>');
    return '<svg class="b-time-tray" viewBox="0 0 61 51" aria-hidden="true" fill="currentColor">'+marks+'</svg>';
  }
  function tray(s,pieces=s.pieces,interactive=true,tiles='') {
    const heat=s.level>1, series=s.series, turned=s.level===3 && series==='A' && s.half===1;
    const boxes=heat ? breadMath.layouts[turned?'B':series] : pieces;
    const groups=boxes.map((p,j)=>{
      const i=turned?4-j:j;
      if (p.x<0) return '';
      const active=i===s.index && (interactive || heat || pieces===s.pieces);
      const worst=heat && shown(s) && s.result[series].forms[i].d===s.result[series].D;
      const w=p.v?200:300,h=p.v?300:200,x=p.x*100,y=p.y*100;
      const label=(heat?series:'Forma ')+(i+1)+', '+pos(p)+
        (heat?', '+s.result[series].forms[i].halves[s.half].values.join(', ')+' °C':p.v?', vertikāli':', horizontāli')+
        (worst?', lielākā novirze':'');
      return `<g ${interactive?'data-piece="'+i+'" role="button" tabindex="0" aria-label="'+label+'" aria-pressed="'+active+'"':''}>
        ${heat?`<rect class="b-outline ${active?'b-active':''}" x="${x+4}" y="${y+4}" width="${w-8}" height="${h-8}" rx="7"/>
        ${worst?`<rect x="${x+12}" y="${y+12}" width="${w-24}" height="${h-24}" fill="none" stroke="var(--curve)" stroke-width="5" stroke-dasharray="12 7"/>`:''}
        ${s.options.numbers && !(active && tiles)?tag(x+w/2,y+100,i,active):''}`:loaf(p,i,active,s.options.numbers)}
        <rect class="b-hit" x="${x+4}" y="${y+4}" width="${w-8}" height="${h-8}" fill="transparent"/>
      </g>`;
    });
    const grid=list(30,i=>{
      const x=i%6*100, y=Math.floor(i/6)*100, t=s.map?.[i];
      const color=heat && s.options.color?(t<218?'var(--point-blue)':t>222?'var(--hyperbola)':'var(--accent)'):'transparent';
      const lit=heat && s.result[series].forms[s.index].halves[s.half].indices.includes(i);
      return `<g transform="translate(${x} ${y})" data-cell="${i}" ${lit?'class="b-lit"':''}>
        <rect width="100" height="100" fill="${color}" fill-opacity=".16" stroke="var(--grid-major)" stroke-width="1.8"/>
        ${heat?`<text x="50" y="61" fill="var(--text)" font-size="34" font-weight="${lit?800:520}" text-anchor="middle">${t}</text>`:''}
      </g>`;
    });
    return `<div class="b-oven"><div>Krāsns aizmugure</div>${tiles?'<div class="turn-grid">':''}
      <svg class="b-tray" viewBox="0 0 600 500" ${interactive?'id="bread-tray" role="group"':'role="img"'} aria-label="Plāts, sešas kolonnas un piecas rindas">
        ${grid}<g class="b-pans">${groups.join('')}</g>
        ${!heat && interactive?'<rect id="bread-ghost" visibility="hidden" pointer-events="none" stroke-width="7" stroke-dasharray="14 6"/>':''}
      </svg>${tiles?tiles+'</div>':''}<div>Krāsns durvis</div></div>`;
  }

  function gridControls(s,prefix) {
    return `<div class="b-row b-grid-controls">${toggle(s,prefix+'Grid','Rādīt režģi')}${toggle(s,prefix+'Fine','Rādīt smalko režģi',!s.options[prefix+'Grid'])}</div>`;
  }
  function graph(s,kind='main') {
    const example=kind==='example', own=kind==='own', guided=kind==='tiles', live=!example && !own;
    const count=example?2:5, prefix=live?'main':kind;
    // Guided pupils enter this graph only after calculating the means or requesting help.
    // Earned means have their own row. Keep the pupil's predictions and the final decision separate.
    const unlocked=live && s.level===3 && (s.turn?.auto>0||s.turn?.clean+s.turn?.corrected===10);
    const answer=example || shown(s) || guided || unlocked, grid=s.options[prefix+'Grid'], fine=grid && s.options[prefix+'Fine'];
    const highlight=!example && (!guided || s.tiles.inspected);
    // Use a shorter y scale for the compact question. Both series, ticks and
    // tolerance band use exactly the same transform and keep the 220 line at 127.
    const X=i=>76+60*i, Y=t=>127-(t-220)*(guided?10:16);
    const top=Y(226)-6, bottom=Y(214)+6;
    const pointList=[],distances=[],off=[],limits=new Map([[220,['Mērķis']]]);
    const line=(x,y,x2,y2,stroke,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
    const band=example || s.options.band;
    if (band) [218,222].forEach(t=>limits.set(t,['Pieļaujamā robeža']));
    if (!example && !guided && !unlocked) for (const [key,d] of Object.entries(s.bounds)) {
      for (const t of new Set([220-d,220+d])) limits.set(t,[...(limits.get(t)||[]),'Tava atbilde '+key]);
    }
    // Keep the drawn centres exact, but put the touch areas on opposite
    // sides of a shared midpoint. The shelves also select each series directly.
    function pointTarget(key,i,t) {
      if(!guided)return '<circle class="b-hit" r="10" fill="transparent"/>';
      const other=s.result[key==='A'?'B':'A'].forms[i].mean;
      const above=t>other || (t===other && key==='A');
      const split=(Y(t)+Y(other))/2;
      const start=above?Math.min(Y(t)-27,split-54):Math.max(Y(t)-27,split);
      return '<rect class="b-hit" x="-27" y="'+(start-Y(t))+'" width="54" height="54" rx="6" fill="transparent"/>';
    }
    function point(key,i,t,guess,worst) {
      const title=(guess?'Mana prognoze ':'')+key+(i+1)+' · '+fmt(t)+' °C'+(worst?' · lielākā novirze':'');
      const action=live?`data-dot="${key}${i}${guess?'p':'r'}" tabindex="0" role="button"`:'';
      if (t<214 || t>226) {off.push(title);return;}
      const active=highlight && s.index===i && s.series===key;
      const dim=guided && s.tiles.step<12 && key!==(s.tiles.step===10?'A':'B') && !active;
      const color=guess?'var(--hyperbola)':key==='A'?'var(--accent-text)':s.level===2?'#22498b':'var(--point-blue)';
      const r=s.level===2&&!guess?(key==='B'?10:5):guess?8:key==='B'?8:5;
      // The distance guide must never enlarge the point's hit box or steal a click.
      if (active) distances.push(line(X(i),Y(t),X(i),127,color,2,'3 2'));
      pointList.push({active,svg:`<g transform="translate(${X(i)} ${Y(t)})" ${action} aria-label="${title}" class="b-dot${dim?' muted-point':''}">
        <title>${title}</title>
        ${worst?'<circle r="11" stroke="var(--curve)" stroke-width="2" stroke-dasharray="3 2" fill="none"/>':''}
        ${pointTarget(key,i,t)}
        <${key==='A'?`circle r="${r}"`:`path d="M0 -${r} L${r} 0 0 ${r} -${r} 0Z"`} fill="${guess||key==='B'?'none':color}" stroke="${color}" stroke-width="${s.level===2?2:2.4}" stroke-dasharray="${guess?'4 2':''}"/>
      </g>`});
    }
    const rows=[];
    for (const key of example?['A']:['A','B']) {
      for (const guess of example || guided || unlocked?[false]:[true,false]) {
        if (!guess && !answer) continue;
        const values=list(count,i=>{
          const f=example?null:s.result[key].forms[i];
          const value=example?(s.level===2?[223,219]:[220.5,218.5])[i]:guess?breadMath.number(s.pred[key][i]):f.mean;
          const worst=!guess && !example && shown(s) && f.d===s.result[key].D;
          if (value!==null) point(key,i,value,guess,worst);
          const label=value===null?'–':fmt(value)+(worst?' *':'');
          return `<td>${live?button(label,`data-pick="${key}${i}${guess?'p':''}" aria-label="${guess?'Prognoze':'Vidējais'} ${key}${i+1} · ${label}${worst?' lielākā novirze':''}"`,s.series===key && s.index===i):label}</td>`;
        });
        rows.push(`<tr><th>${example?'Vid.':key+(guess?' mans':' vid.')}</th>${values}</tr>`);
      }
    }
    const labels=[],lines=[];
    for (const [t,names] of limits) {
      const mine=names.some(n=>n.startsWith('Tava'));
      if (mine) labels.push(names.join(' · ')+' = '+fmt(t)+' °C'+(t<214||t>226?' (ārpus skalas)':''));
      if (t>=214 && t<=226) {
        lines.push(line(44,Y(t),347,Y(t),t===220?'var(--accent-text)':names[0].startsWith('Pieļaujamā')?'var(--correct-border)':'var(--hyperbola)',t===220?2.5:1.6,mine && names.length===1?'5 3':''));
        if (mine) lines.push(line(44,Y(t),347,Y(t),'var(--hyperbola)',2,'4 5'));
      }
    }
    const table=()=>`<table class="b-values"><caption>Vidējā temperatūra (°C)</caption><thead><tr><th>Nr.</th>${list(5,i=>'<th>'+(i+1)+'</th>')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
    return `<figure class="practice-plot b-plot" data-graph="${kind}">
      <div class="b-axis">y — vidējā temperatūra (°C)</div>
      <svg viewBox="${guided?'0 53 360 175':'0 0 360 254'}" role="group" aria-label="Vidējā temperatūra no 214 līdz 226 °C">
        ${band?'<rect x="44" y="'+Y(222)+'" width="303" height="'+(Y(218)-Y(222))+'" fill="var(--correct-border)" opacity=".15"/>':''}
        ${highlight?`<rect x="${X(s.index)-21}" y="${top-4}" width="42" height="${bottom-top+7}" fill="var(--accent)" opacity=".12"/>`:''}
        ${fine?list(6,i=>line(44,Y(215+i*2),347,Y(215+i*2),'var(--grid-minor)',.65))+list(5,i=>line(X(i)-30,top,X(i)-30,bottom,'var(--grid-minor)',.65)):''}
        ${list(7,i=>{
          const t=214+i*2,y=Y(t);
          return line(grid?347:39,y,44,y,'var(--grid-major)',1.1)+`<text x="36" y="${y+5}" font-size="15" text-anchor="end" fill="var(--axis-label)">${t}</text>`;
        })}
        ${list(count,i=>line(X(i),grid?top:bottom,X(i),bottom+4,'var(--grid-major)',1.1))}
        <path d="M44 ${top-9}V${bottom}H351" stroke="var(--axis)" stroke-width="2" fill="none"/>
        ${lines.join('')}
        ${list(count,i=>`<g ${live?'data-x="'+i+'" tabindex="0" role="button" aria-label="Forma '+(i+1)+'"':''}>
          <rect class="b-hit" x="${X(i)-(guided?27:20)}" y="${bottom+(guided?-19:1)}" width="${guided?54:40}" height="${guided?54:24}" rx="5" fill="${!guided&&highlight && i===s.index?'var(--action)':'transparent'}"/>
          ${guided&&highlight&&i===s.index?'<rect x="'+(X(i)-18)+'" y="'+(bottom+2)+'" width="36" height="28" rx="6" fill="var(--action)"/>':''}
          <text x="${X(i)}" y="${bottom+(guided?24:19)}" font-size="17" font-weight="700" fill="${highlight && i===s.index?'var(--on-action)':'var(--text)'}" text-anchor="middle">${i+1}</text></g>`)}
        <g pointer-events="none">${distances.join('')}</g>
        ${pointList.sort((a,b)=>Number(a.active)-Number(b.active)).map(p=>p.svg).join('')}
      </svg>
      <div class="b-axis">x — formas numurs</div>
      ${unlocked?'':gridControls(s,prefix)}
      ${unlocked?'<figcaption>○ A ar pagriezienu · ◇ B bez pagrieziena</figcaption>'+table():guided?'<figcaption class="plot-note">○ A　◇ B　·　Mērķis 220 °C<br>Pieļaujami 218–222 °C</figcaption>':`
      <figcaption>Mērķis 220 °C · ${band?'Zaļā josla':'Pieļaujams'} 218–222 °C, ieskaitot robežas.
        ${example?'Aplis — vidējais.':`<b>○ Aplis</b> — ${plan(s,'A')}. <b>◇ Rombs</b> — ${plan(s,'B')}. Pārtraukta kontūra — mana prognoze.${shown(s)?' Zvaigznīte un pārtraukts gredzens — lielākā novirze.':''}`}
      </figcaption>
      ${labels.length?`<div class="b-bound">${labels.join('<br>')}</div>`:''}
      ${off.length?'Ārpus skalas · '+off.join(', '):''}
      <table class="b-values"><caption>${example?'Piemērs':'Formu vidējie'} (°C)${example?'':' · '+(s.active===s.series?'Tavs uzdevums':'Salīdzinājums')+' '+s.series+(s.index+1)}</caption>
        <thead><tr><th>Nr.</th>${list(count,i=>'<th>'+(i+1)+'</th>')}</tr></thead><tbody>${rows.join('')}</tbody></table>`}
    </figure>`;
  }
  return {fmt,escape,shown,list,plan,button,toggle,art,loaf,pos,ovenPosition,timeTray,tray,graph};
})();
