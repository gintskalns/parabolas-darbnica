// Risinājumu veidojam tikai pēc panākuma vai apzinātas atsegšanas.
// Piemēra skaitļi ir neatkarīgi no pašreizējās krāsns kartes.
const breadLessons = (() => {
  const {fmt,shown,button,list,plan,tray,graph}=breadViews;
  function panel(s,id,title,content) {
    return `<details class="worked-steps" data-detail="${id}" ${s.open.has(id)?'open':''}><summary>${title}</summary>${content}</details>`;
  }
  function math(s) {
    const rows=s.level===1?[
      ['48 × 40 cm','Plāts garums un platums. Dalot ar 8 cm, iegūst 6 kolonnas un 5 rindas.'],
      ['8 × 8 cm','Viena rūtiņa plāts režģī. Tās laukums ir 64 cm².'],
      ['20 × 12 cm','Pašas formas malas bez brīvās vietas. Attēlā tas ir metāla trauks.'],
      ['2 cm','Nepieciešamā brīvā josla katrā malā. Attēlā tā ir iekrāsota līdz ārējai kontūrai.'],
      ['90°','Ceturtdaļpagrieziens samaina garumu un platumu vietām.']
    ]:[
      ['r, c','Rinda no aizmugures (1–5) un kolonna no kreisās (1–6). Temperatūru tabulu sauc par matricu.'],
      ['A, B','Divi formu izkārtojumi. A grafikā apzīmē aplis, B — rombs.'],
      ['i, x','Formas numurs no 1 līdz 5 uz plāts un uz horizontālās ass. Pagriežot numuru saglabā.'],
      ['mᵢ, y','Formas vidējā temperatūra °C. Tā nosaka punkta augstumu.'],
      ['6','Viena forma aizņem 3 × 2 rūtiņas. Saskaita visus sešus mērījumus °C un dala ar to skaitu.'],
      ['220 °C','Dotā mērķa temperatūra. Grafikā tā ir horizontāla līnija.'],
      ['|mᵢ − 220|','Modulis jeb attālums grādos līdz mērķim. Virs un zem līnijas skaita vienādi.'],
      ['max, D','No pieciem attālumiem izvēlas lielāko (max). Tas ir D, visa izkārtojuma lielākā novirze °C.'],
      ['±2 °C','Dotā pielaide. Zaļajā joslā ietilpst arī abas malas, 218 un 222 °C.'],
      ...(s.level===3?[
        ['uᵢ, vᵢ','Vienas un tās pašas formas vidējā temperatūra pirmajās un pēdējās 10 minūtēs.'],
        ['2','Divas vienādi ilgas cepšanas daļas. Abu daļu vidējiem ir vienāds svars.'],
        ['180°','Puspagrieziens ap plāts centru apmaina priekšpusi ar aizmuguri un kreiso pusi ar labo.'],
        ['6 − r, 7 − c','Pretējo rindu numuru summa ir 1 + 5 = 6. Kolonnām tā ir 1 + 6 = 7.']
      ]:[])
    ];
    return `<table class="b-symbols"><thead><tr><th>Apzīmējums</th><th>Nozīme un saikne ar attēlu</th></tr></thead>
      <tbody>${rows.map(([name,meaning])=>`<tr><th>${name}</th><td>${meaning}</td></tr>`).join('')}</tbody></table>`;
  }
  function detail(s) {
    const {index:i,series:k,level}=s, f=s.result[k].forms[i];
    const visible=shown(s), pred=breadMath.number(s.pred[k][i]);
    const value=n=>visible?fmt(n):'___';
    const moving=level===3 && k==='A';
    const halves=f.halves.slice(0,moving?2:1).map((half,j)=>{
      const start=Math.min(...half.indices);
      const time=moving?(j?'10–20 min · Pēc pagrieziena':'0–10 min · Pirms pagrieziena'):'0–20 min · Bez pagrieziena';
      return `<p>${level===3?time+' · ':''}${k}${i+1} · ${breadViews.pos({x:start%6,y:Math.floor(start/6)})}</p>
        <p>${half.values.join(' + ')} = ${value(half.total)} °C</p>
        <p>${moving?(j===0?'u':'v'):'m'}<sub>${i+1}</sub> = ${value(half.total)} / 6 = ${value(half.mean)} °C</p>`;
    }).join('');
    return `<div class="b-calc">${halves}
      ${moving?`<p>m<sub>${i+1}</sub> = (${value(f.halves[0].mean)} + ${value(f.halves[1].mean)}) / 2 = ${value(f.mean)} °C</p>`:''}
      <p>Attālums līdz mērķim · |${value(f.mean)} − 220| = ${value(f.d)} °C</p>
      ${visible?`<p>${f.d<=2?'Temperatūra ir pieļaujamajā joslā.':`Pārsniegums ${f.mean>220?'virs augšējās':'zem apakšējās'} robežas ir ${fmt(f.d-2)} °C.`} ${f.d===s.result[k].D?'Šī ir lielākā novirze.':''}</p>`:''}
      ${pred!==null?`<p>Mana prognoze ${fmt(pred)} °C${visible?' · prognozes kļūda '+fmt(Math.abs(pred-f.mean))+' °C':''}</p>`:''}
    </div>`;
  }
  function formula(s) {
    const capacity=s.level===1;
    return `<div class="b-pair"><div>${capacity?`<p>Josla vajadzīga gan kreisajā, gan labajā malā. Pieskaiti arī augšējo un apakšējo joslu.</p>
      <p>20 + 2 + 2 = 24 cm · 24 / 8 = 3 rūtiņas</p>
      <p>12 + 2 + 2 = 16 cm · 16 / 8 = 2 rūtiņas</p>
      <p>Viena forma aizņem 3 × 2 rūtiņas. Cik tādu taisnstūru vari salikt bez pārklāšanās?</p>`:
      `<p>Izcelto sešu rūtiņu summu sadali vienādi, lai iegūtu vidējo.</p>
       ${s.level===3?'<p>Pagriežot (r, c) pāriet uz (6 − r, 7 − c). Numerācija sākas ar 1, tāpēc atņem no rindu vai kolonnu skaita plus viens.</p><p>A izkārtojumā mᵢ = (uᵢ + vᵢ) / 2, jo katrā vietā forma pavada vienādu laiku. B izkārtojumā forma paliek savā vietā, tāpēc pietiek ar vienu aprēķinu.</p>':''}
       <p>Grafikā mēri vertikālo attālumu no punkta līdz 220 °C līnijai. Atrodi tālāko punktu.</p>
       <p>D = max |mᵢ − 220|</p>${detail(s)}`}</div>
       <div><strong>Mana plāts · ${capacity?'forma '+(s.index+1):s.series+(s.index+1)}</strong>${tray(s,s.pieces,false)}</div></div>`;
  }
  function other(s) {
    const data=s.level===1?`<svg class="b-small-tray" viewBox="0 0 240 180" role="img" aria-label="Divas 2 reiz 2 formas un viena brīva rinda">
       <rect width="120" height="120" fill="var(--surface-tinted)"/><rect x="120" width="120" height="120" fill="var(--notice-bg)"/>
       ${list(12,i=>`<rect x="${60*(i%4)}" y="${60*Math.floor(i/4)}" width="60" height="60" fill="none" stroke="var(--grid-major)"/>`)}
       <path d="M0 0H240V120H0ZM120 0V120" fill="none" stroke="var(--accent)" stroke-width="4"/>
       <g fill="var(--text)" text-anchor="middle" font-size="16"><text x="60" y="65">2 × 2</text><text x="180" y="65">2 × 2</text><text x="120" y="155">4 × 1</text></g></svg>
       <p>Uz 4 × 3 plāts blakus ir divas 2 × 2 formas. Paliek 4 × 1 josla. Brīvas ir četras rūtiņas, bet formai trūkst augstuma.</p>`:
      s.level===2?`<p>1. forma · (221 + 222 + 223 + 223 + 224 + 225) / 6 = 1338 / 6 = 223 °C</p>
        <p>2. forma · (217 + 218 + 219 + 219 + 220 + 221) / 6 = 1314 / 6 = 219 °C</p>
        <p>Attālumi ir |223 − 220| = 3 °C un |219 − 220| = 1 °C. Lielākā novirze ir 3 °C.</p>`:
      `<p>Divas formas pēc pagrieziena nonāk iepriekš tukšās vietās.</p>
       <div class="b-mini"><span>① 225 °C</span><span>② 217 °C</span><span>② 220 °C</span><span>① 216 °C</span></div>
       <p>Augšā redzamas sākuma vietas, apakšā — vietas pēc pagrieziena.</p><p>1. forma · (225 + 216) / 2 = 220,5 °C</p>
       <p>2. forma · (217 + 220) / 2 = 218,5 °C</p>
       <p>Attālumi ir 0,5 un 1,5 °C. Lielākā novirze ir 1,5 °C.</p>
       <p>(5 + 4) / 2 = 4,5 °C zaudē noviržu virzienus. Pirms pagrieziena ir par 5 °C vairāk, pēc tā par 4 °C mazāk. Vidēji ir tikai par 0,5 °C vairāk.</p>`;
    return `<div class="b-row">${['Piemērs','Mans uzdevums','Abi blakus'].map((name,i)=>button(name,'data-example="'+i+'"',s.example===i)).join('')}</div>
      <div class="${s.example===2?'b-pair':''}">
      ${s.example===1?'':`<section><h3>Cits piemērs · divas formas</h3>${s.level>1?graph(s,'example'):''}${data}</section>`}
      ${s.example===0?'':`<section><h3>Mans uzdevums · piecas formas</h3>${s.level===1?tray(s,s.pieces,false):graph(s,'own')+detail(s)}</section>`}
      </div>
      <strong>Kā to izmantot savā uzdevumā?</strong>
      <p>${['','Pārbaudi abas malas arī savā plātī.','Savā plātī salīdzini visu piecu formu attālumus līdz mērķa līnijai.','Izseko katrai no piecām formām. Vispirms apvieno temperatūras, tad mēri attālumus.'][s.level]}</p>`;
  }
  function solution(s) {
    if (s.level===1) {
      const both=s.revealed || s.found.size===2;
      return `<h3>Kāpēc tā drīkst darīt?</h3>
        <p>Plātī ir 6 × 5 = 30 rūtiņas. Viena forma ar joslām aizņem 3 × 2 = 6 rūtiņas.</p>
        <p>30 / 6 = 5. Vairāk par piecām formām nevar ievietot.</p>
        <div class="b-pair">${Object.values(breadMath.layouts).filter(p=>both || s.found.has(breadMath.signature(p))).map(p=>tray(s,p,false)).join('')}</div>
        <h3>Pārbaudīt rezultātu</h3><p>Piecu formu ārējās malas saskaras. Tās nepārklājas un aizpilda visas 30 rūtiņas.</p>
        ${both?'<p>Pirmajā rindā 6 = 3 + 3 vai 6 = 2 + 2 + 2. Cita sadalījuma nav. Pirmajā gadījumā pēc divām rindām atliek trīs, kurās horizontāla forma atstātu neaizpildāmu rindu. Otrajā paliek divas rindas tikai horizontālām formām. Tātad ir tieši divi izkārtojumi.</p>':''}`;
    }
    const a=s.result.A.forms[0], k=s.series;
    const table=['A','B'].map(key=>{
      const r=s.result[key];
      return `<section><h3>${plan(s,key)}</h3>
        ${s.level===3 && key==='A'?list(2,j=>`<p>${j?'Pēc pagrieziena':'Pirms pagrieziena'} · ${r.forms.map(f=>fmt(f.halves[j].mean)).join(' / ')} °C</p>`):''}
        <p>Vidējie 1.–5. formai · ${r.forms.map(f=>fmt(f.mean)).join(' / ')} °C</p>
        <p>D(${key}) = max(${r.forms.map(f=>fmt(f.d)).join(', ')}) = ${fmt(r.D)} °C</p>
        <p>${r.ok?'D ≤ 2 °C. Visas formas ir pieļaujamajās robežās.':'D > 2 °C. Vismaz viena forma ir ārpus joslas.'} Lielākā novirze · ${r.forms.map((f,i)=>f.d===r.D?key+(i+1):null).filter(Boolean).join(', ')}.</p></section>`;
    }).join('');
    return `<p>Katram plānam atrodi tālāko punktu no 220 °C līnijas. Salīdzini šo divu punktu attālumus. Izvēlies formu uz plāts, lai mainītu aprēķinu.</p>
      <h3>${k}${s.index+1} · no mērījumiem līdz punktam</h3>${detail(s)}
      <h3>Kāpēc tā drīkst darīt?</h3>
      <p>Visām rūtiņām ir vienāds laukums. Katra dod vienu no sešām vienādām daļām formas vidējā temperatūrā.</p>
      ${s.level===3?'<p>Abas cepšanas daļas ir vienādi ilgas. Katrai formai vispirms aprēķini vidējo temperatūru visā cepšanas laikā. Tikai tad meklē lielāko novirzi.</p>':''}
      <div class="b-pair">${table}</div>
      <p><strong>${verdict(s)}</strong></p><h3>Pārbaudīt rezultātu</h3>
      ${s.level===3?`<p>A1 · (${a.halves.flatMap(h=>h.values).join(' + ')}) / 12 = ${fmt(a.mean)} °C</p>
        <p>(${a.halves[0].mean} + ${a.halves[1].mean}) / 2 = ${fmt(a.mean)} °C. Abas metodes sakrīt.</p>
        <p>A bez pagrieziena D = ${breadMath.series(s.map,'A').D} °C, ar pagriezienu D = ${s.result.A.D} °C.</p>`:
        `<p>A1 · (${a.halves[0].values.join(' + ')}) / 6 = ${a.mean} °C.</p>
        <p>Novirze no mērķa ir ${a.d} °C. ${a.d>2?'Pārsniegums '+(a.mean>220?'virs augšējās':'zem apakšējās')+' robežas ir '+(a.d-2)+' °C.':'Tā ir pieļaujamajā joslā.'}</p>`}
      <p>Abos izkārtojumos visas plāts vidējais ir 6600 / 30 = 220 °C.</p>
      <p>Ja abos izkārtojumos vidējā temperatūra ir 220 °C, kāpēc Jānim vēl jāpārbauda katra forma?</p>`;
  }
  function verdict(s) {
    const {best,plan:choice}=s.result;
    return (best==='equal'?'Vienādi.':'Vienmērīgāk · '+plan(s,best)+'.')+
      (s.level===3?' Jāņa izvēle · '+plan(s,choice)+(best==='equal'?', jo B nav jāpagriež.':'.'):'');
  }
  function help(s,needsNewRound=false) {
    const note=needsNewRound?'<p role="status">Risinājums apskatīts. Lai iedegtos gaisma, atrisini jaunu kārtu pats.</p>':'';
    const initial=s.level===1 && breadMath.signature(s.pieces)===breadMath.signature(breadMath.board().pieces);
    const hint=['',initial?'Brīvas sešas rūtiņas vienā rindā. Cik rindu vajag formas īsākajai malai?':'Kā blakus novietot formas, lai pilnībā aizņemtu visas sešas kolonnas?',
      'Cik iegūsi, saskaitot vienas formas sešus mērījumus?', s.series==='B'?'B plāts visu laiku stāv uz vietas. Cik iegūsi, saskaitot sešus mērījumus un dalot ar 6?':'Izseko vienai formai. Kur tā atradās pirmās 10 minūtes? Kur tā cepās nākamās 10 minūtes?'][s.level];
    return `<div class="b-help">
      ${panel(s,'hint','Špikeris',`${s.level===3?'<p class="turn-rule-help"><strong>Kā atklāt pārējās temperatūras?</strong> Aprēķini bez kļūdām un mājieniem 5 formas vienā krāsnī vai 3 pēc kārtas. Virkne turpinās nākamajā krāsnī. Ja virknē jau ir 3, pietiek ar vienu jaunu formu. A formai vajag 3 aprēķinus, B formai vienu.</p>':''}<p>${hint}</p>${panel(s,'symbols','Ko nozīmē formulā izmantotie apzīmējumi?',math(s))}
        ${panel(s,'formula','Kā rodas formula?',formula(s))}${panel(s,'example','Cits piemērs',other(s))}`)}
      ${panel(s,'math','Kā tas saistīts ar matemātiku?',`<p>${['','Laukums rāda, cik vietas ir kopā. Malu garumi nosaka, vai izvēlētā forma tajā ietilpst.','Matrica ir skaitļu tabula rindās un kolonnās. Salīdzini vienas un tās pašas kartes grupu vidējos.','Divu vienāda ilguma posmu vidējai temperatūrai abiem posmiem ir vienāds svars.'][s.level]}</p>`)}
      ${shown(s)?panel(s,'solution','Risinājums soli pa solim',note+solution(s)+button('Atgriezties spēlē','data-action="return"')):''}
      ${!s.revealed && (!s.solved || s.level===1 && s.found.size<2)?button('Parādīt risinājumu','data-action="reveal"'):''}
      </div>`;
  }
  return {help,detail,panel,verdict};
})();
