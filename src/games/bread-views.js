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
  function loaf(p,i,selected,numbers) {
    const x=p.x*100,y=p.y*100,w=p.v?200:300,h=p.v?300:200;
    return `<g transform="translate(${x} ${y})" class="b-loaf ${selected?'b-active':''}">
      <rect width="${w}" height="${h}" class="b-space"/>
      <g transform="${p.v?'translate(200 0) rotate(90)':''}">
        <rect x="25" y="25" width="250" height="150" rx="19" fill="#68847e" stroke="#253f3d" stroke-width="4"/>
        <rect x="34" y="34" width="232" height="132" rx="15" fill="#344b45"/>
        <rect x="40" y="40" width="220" height="120" rx="42" fill="#b9631c"/>
        <rect x="43" y="42" width="214" height="108" rx="42" fill="#eea646"/>
        <path d="M59 92Q60 57 98 57H209" fill="none" stroke="#f8c56d" stroke-width="10" stroke-linecap="round"/>
        ${list(4,j=>`<path transform="translate(${92+j*42} 0)" d="M10 58Q-25 94 -16 126Q13 112 10 58" fill="#ffe1a3" stroke="#d7892c" stroke-width="3"/>`)}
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
    const X=i=>76+60*i, Y=t=>127-(t-220)*16;
    const pointList=[],distances=[],off=[],limits=new Map([[220,['Mērķis']]]);
    const line=(x,y,x2,y2,stroke,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-dasharray="${dash}"/>`;
    const band=example || s.options.band;
    if (band) [218,222].forEach(t=>limits.set(t,['Pieļaujamā robeža']));
    if (!example && !guided && !unlocked) for (const [key,d] of Object.entries(s.bounds)) {
      for (const t of new Set([220-d,220+d])) limits.set(t,[...(limits.get(t)||[]),'Tava atbilde '+key]);
    }
    function point(key,i,t,guess,worst) {
      const title=(guess?'Mana prognoze ':'')+key+(i+1)+' · '+fmt(t)+' °C'+(worst?' · lielākā novirze':'');
      const action=live?`data-dot="${key}${i}${guess?'p':'r'}" tabindex="0" role="button"`:'';
      if (t<214 || t>226) {off.push(title);return;}
      const active=highlight && s.index===i && s.series===key;
      const dim=guided && s.tiles.step<12 && key!==(s.tiles.step===10?'A':'B') && !active;
      const color=guess?'var(--hyperbola)':key==='A'?'var(--accent-text)':'var(--point-blue)';
      const r=guess?8:key==='B'?8:5;
      // The distance guide must never enlarge the point's hit box or steal a click.
      if (active) distances.push(line(X(i),Y(t),X(i),127,color,2,'3 2'));
      pointList.push({active,svg:`<g transform="translate(${X(i)} ${Y(t)})" ${action} aria-label="${title}" class="b-dot${dim?' muted-point':''}">
        <title>${title}</title>
        ${worst?'<circle r="11" stroke="var(--curve)" stroke-width="2" stroke-dasharray="3 2" fill="none"/>':''}
        <circle class="b-hit" r="10" fill="transparent"/>
        <${key==='A'?`circle r="${r}"`:`path d="M0 -${r} L${r} 0 0 ${r} -${r} 0Z"`} fill="${guess||key==='B'?'none':color}" stroke="${color}" stroke-width="2.4" stroke-dasharray="${guess?'4 2':''}"/>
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
      <svg viewBox="0 0 360 254" role="group" aria-label="Vidējā temperatūra no 214 līdz 226 °C">
        ${band?'<rect x="44" y="95" width="303" height="64" fill="var(--correct-border)" opacity=".15"/>':''}
        ${highlight?`<rect x="${X(s.index)-21}" y="21" width="42" height="211" fill="var(--accent)" opacity=".12"/>`:''}
        ${fine?list(6,i=>line(44,Y(215+i*2),347,Y(215+i*2),'var(--grid-minor)',.65))+list(5,i=>line(X(i)-30,25,X(i)-30,229,'var(--grid-minor)',.65)):''}
        ${list(7,i=>{
          const t=214+i*2,y=Y(t);
          return line(grid?347:39,y,44,y,'var(--grid-major)',1.1)+`<text x="36" y="${y+5}" font-size="15" text-anchor="end" fill="var(--axis-label)">${t}</text>`;
        })}
        ${list(count,i=>line(X(i),grid?25:229,X(i),233,'var(--grid-major)',1.1))}
        <path d="M44 16V229H351" stroke="var(--axis)" stroke-width="2" fill="none"/>
        ${lines.join('')}
        ${list(count,i=>`<g ${live?'data-x="'+i+'" tabindex="0" role="button" aria-label="Forma '+(i+1)+'"':''}>
          <rect class="b-hit" x="${X(i)-20}" y="230" width="40" height="24" rx="5" fill="${highlight && i===s.index?'var(--action)':'transparent'}"/>
          <text x="${X(i)}" y="248" font-size="17" font-weight="700" fill="${highlight && i===s.index?'var(--on-action)':'var(--text)'}" text-anchor="middle">${i+1}</text></g>`)}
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
