// One in-memory practice track per skill. Never add indices from this pool
// to the legacy notebook. The shared rows keep their original order and IDs.
function createRunningCoachModel(weeks, hills, {
  hillResults, hillHeight, newAdaptiveSession, adaptiveRank, observeAdaptiveStep
}) {
  const pools = [
    [
      ...weeks.map(({ id, days, lapKm, climbA, climbB, a, b }) => [id, days, lapKm, climbA, climbB, a, b]),
      ...[
        [
          21,
          [
            [0, 0],
            [6, 70],
            [9, 180],
            [10, 100],
            [0, 0],
            [15, 250]
          ],
          3,
          60,
          130,
          4,
          0
        ],
        [
          22,
          [
            [5, 80],
            [0, 0],
            [8, 140],
            [7, 120],
            [0, 0],
            [16, 250]
          ],
          4,
          65,
          125,
          0,
          3
        ]
      ]
    ],
    // Speed in km/h and the other segment's seconds per km.
    [
      [10, 330],
      [8, 270],
      [8, 300],
      [8, 345],
      [8, 375],
      [8, 420],
      [8, 465],
      [10, 285],
      [10, 315],
      [10, 360],
      [10, 390],
      [10, 435],
      [10, 480],
      [12, 300],
      [12, 330],
      [12, 375],
      [12, 405],
      [12, 450],
      [12, 495],
      [15, 315],
      [15, 345],
      [15, 390],
      [15, 420],
      [15, 465]
    ],
    // Planned min/km, internal zero, sign and scale divisor of R.
    [
      [6, 3, 1, 8],
      [5, 2, -1, 10],
      [5, 2, 1, 10],
      [5, 3, -1, 8],
      [5, 3, 1, 8],
      [5, 4, -1, 10],
      [5, 4, 1, 10],
      [6, 2, -1, 10],
      [6, 2, 1, 10],
      [6, 3, -1, 8],
      [6, 4, -1, 10],
      [6, 4, 1, 10],
      [7, 2, -1, 10],
      [7, 2, 1, 10],
      [7, 3, -1, 8],
      [7, 3, 1, 8],
      [7, 4, -1, 10],
      [7, 4, 1, 10],
      [8, 2, -1, 10],
      [8, 2, 1, 10],
      [8, 3, -1, 8],
      [8, 3, 1, 8],
      [8, 4, -1, 10],
      [8, 4, 1, 10]
    ],
    // Uphill kilometres, min/km and stop minutes.
    [
      [6, 8, 12],
      [5, 7, 5],
      [5, 7, 10],
      [5, 7, 15],
      [6, 7, 6],
      [6, 7, 12],
      [6, 7, 14],
      [10, 7, 6],
      [10, 7, 9],
      [5, 8, 5],
      [5, 8, 10],
      [5, 8, 15],
      [6, 8, 6],
      [6, 8, 14],
      [10, 8, 6],
      [10, 8, 9],
      [3, 9, 9],
      [5, 9, 5],
      [5, 9, 10],
      [5, 9, 15],
      [6, 9, 6],
      [6, 9, 12],
      [6, 9, 14],
      [10, 9, 6],
      [10, 9, 9]
    ],
    // Seconds per km and seconds stopped at 40 km.
    [
      [480, 0],
      [420, 684],
      [390, 0],
      [390, 720],
      [400, 0],
      [400, 720],
      [410, 0],
      [410, 720],
      [420, 0],
      [420, 720],
      [430, 0],
      [430, 720],
      [440, 0],
      [440, 720],
      [450, 0],
      [450, 720],
      [460, 0],
      [460, 720],
      [470, 0],
      [470, 720],
      [480, 720],
      [490, 0],
      [490, 720],
      [400, 1800]
    ],
    hills
  ];

  const titles = [
    'Treniņu nedēļa',
    'Temps un ātrums',
    'Laika rezerve',
    'Pēc kāpuma',
    'Spartatlona KP22',
    'Paugurs'
  ];
  const names = ['Nedēļa', 'Temps', 'Rezerve', 'Kāpums', 'KP22', 'Paugurs'];
  const topics = [
    'Lineāra sakarība',
    'Hiperbola',
    'Polinoms',
    'Racionāla funkcija',
    'Laika aprēķins',
    'Kvadrātfunkcija'
  ];
  const fmt = (x) =>
    String(Math.round(x * 1e6) / 1e6)
      .replace('.', ',')
      .replace('-', '−');
  const two = (x) => String(x).padStart(2, '0');
  const pace = (sec) => Math.floor(Math.round(sec) / 60) + ':' + two(Math.round(sec) % 60);
  const clock = (t) => [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(two).join(':');
  const val = (v, unit = '') => fmt(v) + (unit ? ' ' + unit : '');
  const sign = (v) => (v > 0 ? '+' : '') + fmt(v);
  const toNumber = (src) => {
    const x = src.trim().replace(/−/g, '-').replace(',', '.');
    if (!/^[+-]?(?:\d{1,8}(?:\.\d{1,7})?|\.\d{1,7})$/.test(x)) return null;
    return Number(x);
  };
  function shown(step, v) {
    if (step.type === 'pair') return step.ids.map((x, j) => x + ' = ' + val(v[j], step.unit)).join(' · ');
    if (step.type === 'roots') return v.join(', ') + ' km';
    if (step.type === 'choose') return step.choices[v];
    if (step.type === 'clock') return clock(v);
    if (step.type === 'tempo') return pace(v) + ' min/km';
    return val(v, step.unit);
  }
  function step(title, question, goal, hint, why, unit = '', other = {}) {
    return { title, question, goal, hint, why, unit, type: 'number', ...other };
  }
  function lessonFor(k, i) {
    const row = pools[k][i];
    if (k === 0) {
      const [, days, len, A, B, a, b] = row;
      const km = days.reduce((s, p) => s + p[0], 0),
        gain = days.reduce((s, p) => s + p[1], 0);
      const n = a + b,
        d = n * len,
        h = a * A + b * B;
      return {
        focus: 2,
        skill: 'A un B apļu sadalījums',
        goalKey: a + '/' + b,
        group: Math.sign(a - b),
        prompt:
          'Matīsa nedēļas mērķis ir <strong>' +
          (km + d) +
          ' km</strong> un <strong>' +
          (gain + h) +
          ' m kāpuma</strong>. D+ ir visu kāpumu summa. Svētdien viņš skries tikai pilnus A vai B apļus. Mērķi jāsasniedz precīzi.',
        table: days,
        desc:
          'Mērķis ' +
          (km + d) +
          ' km un ' +
          (gain + h) +
          ' m D+. A un B apļi pa ' +
          len +
          ' km ar ' +
          A +
          ' un ' +
          B +
          ' m kāpumu.',
        formula: 'A aplis · ' + len + ' km, ' + A + ' m D+<br>B aplis · ' + len + ' km, ' + B + ' m D+',
        steps: [
          step(
            'Distance',
            'Cik kilometru vēl jānoskrien svētdien?',
            d,
            'Saskaiti pirmo sešu dienu distances un atņem summu no nedēļas mērķa.',
            km + d + ' − ' + km + ' = ' + d + ' km.',
            'km'
          ),
          step(
            'Kāpums',
            'Cik kāpuma metru vēl vajag svētdien?',
            h,
            'Saskaiti tikai D+ rindas vērtības un salīdzini ar nedēļas mērķi.',
            gain + h + ' − ' + gain + ' = ' + h + ' m.',
            'm'
          ),
          step(
            'Apļu skaits',
            'Cik pilnu katra veida apļu vajag, lai sasniegtu abus mērķus? Vari ievadīt arī 0.',
            [a, b],
            'Dali ' +
              d +
              ' km ar ' +
              len +
              ' km. Iztēlojies, ka visi apļi ir A. Aizstājot vienu A apli ar B apli, kāpums pieaug par ' +
              (B - A) +
              ' m.',
            d +
              ' ÷ ' +
              len +
              ' = ' +
              n +
              ' apļi. B apļu skaits ir (' +
              h +
              ' − ' +
              n +
              ' × ' +
              A +
              ') ÷ ' +
              (B - A) +
              ' = ' +
              b +
              '. A apļu skaits ir ' +
              n +
              ' − ' +
              b +
              ' = ' +
              a +
              '.',
            '',
            {
              type: 'pair',
              ids: ['A apļi', 'B apļi'],
              integer: true,
              error: (v) =>
                v[0] + v[1] !== n
                  ? 'Šādi sanāk ' + (v[0] + v[1]) * len + ' km. Pārbaudi kopējo apļu skaitu.'
                  : 'Distance ir pareiza. Šis sadalījums dod ' +
                    (A * v[0] + B * v[1]) +
                    ' m kāpuma. Salīdzini ar svētdienas mērķi.'
            }
          )
        ],
        summary:
          'Pārbaude — ' +
          a +
          ' × ' +
          A +
          ' + ' +
          b +
          ' × ' +
          B +
          ' = ' +
          h +
          ' m. Kopā ar pārējām dienām ir ' +
          (km + d) +
          ' km un ' +
          (gain + h) +
          ' m D+.'
      };
    }
    if (k === 1) {
      const [v, s] = row,
        x = Math.round(360000 / s) / 100,
        u = s / 60;
      return {
        focus: 2,
        skill: 'No tempa uz ātrumu',
        goalKey: x,
        group: s < 360 ? 'fast' : 'slow',
        prompt:
          'Pirmajā posmā Matīsa pulkstenis rāda <strong>' +
          v +
          ' km/h</strong>. Otrajā posmā tas rāda tempu <strong>' +
          pace(s) +
          ' min/km</strong>.',
        desc: v + ' km/h un ' + pace(s) + ' min/km.',
        formula: 'Temps = 60 ÷ ātrums',
        note: 'Tempu norādi minūtēs uz kilometru ar sekundes precizitāti. Ātrumu mēra kilometros stundā.',
        steps: [
          step(
            'Pirmais posms',
            'Cik ilgā laikā Matīss veic vienu kilometru pirmajā posmā?',
            3600 / v,
            'Vienā stundā ir 60 minūtes. Sadali tās vienādi starp ' + v + ' kilometriem.',
            '60 ÷ ' + v + ' = ' + fmt(60 / v) + ' min/km jeb ' + pace(3600 / v) + ' min/km.',
            'min/km',
            { type: 'tempo' }
          ),
          step(
            'Decimālminūtes',
            'Kā otrā posma tempu ' + pace(s) + ' min/km pierakstīt decimālminūtēs?',
            u,
            'Sekunžu skaitu dali ar 60. Piemēram, 4:15 nozīmē 4 + 15/60 = 4,25 minūtes.',
            pace(s) + ' = ' + Math.floor(s / 60) + ' + ' + (s % 60) + '/60 = ' + fmt(u) + ' min/km.',
            'min/km',
            {
              error: (v) =>
                v === Number(pace(s).replace(':', '.'))
                  ? fmt(v) +
                    ' minūtes ir ' +
                    pace(v * 60) +
                    '. Lai pārvērstu ' +
                    (s % 60) +
                    ' sekundes minūtes daļā, dali ar 60.'
                  : 'Pārbaudi, kādu minūtes daļu veido ' + (s % 60) + ' sekundes.'
            }
          ),
          step(
            'Otrais posms',
            'Kāds bija ātrums otrajā posmā? Noapaļo līdz simtdaļām.',
            x,
            'Dali 60 ar otrā posma tempu decimālminūtēs. Noapaļo tikai rezultātu.',
            '60 ÷ ' + fmt(u) + (3600 % s === 0 ? ' = ' : ' ≈ ') + fmt(x) + ' km/h.',
            'km/h'
          )
        ],
        summary: 'Pieaugot ātrumam, viena kilometra veikšanai vajag mazāk laika.'
      };
    }
    if (k === 2) {
      const [t, r, z, d] = row,
        l = r === 2 ? 1 : 2,
        u = r === 4 ? 5 : 4,
        R = (x) => (z * x * (x - r) * (x - 6)) / d;
      const opts = ['0 < x < ' + r, r + ' < x < 6'],
        ahead = z > 0 ? 0 : 1,
        behind = 1 - ahead;
      const equation = 'R(x) = ' + (z < 0 ? '−' : '') + 'x(x − ' + r + ')(x − 6) / ' + d;
      return {
        focus: 3,
        skill: 'Faktiskais laiks abos posmos',
        goalKey: [t * l - R(l), t * u - R(u)].join('/'),
        group: z,
        prompt:
          'Matīss plāno veikt <strong>6 km</strong> ar tempu <strong>' +
          pace(t * 60) +
          ' min/km</strong>. Lai iegūtu laika rezervi, no plānotā laika atņem faktisko laiku.',
        desc: 'Plāns ' + pace(t * 60) + ' min/km. ' + equation,
        formula: equation,
        note: 'x — distance kilometros no 0 līdz 6. R(x) — rezerve minūtēs.',
        steps: [
          step(
            'Tieši laikā',
            'Pie kurām kilometru atzīmēm Matīss ir tieši laikā? Atzīmē visas.',
            [0, r, 6],
            'Atrodi visas vietas, kur R(x) ir nulle. Pārbaudi arī startu un finišu.',
            'R(x) ir nulle, ja kāds no reizinātājiem ir nulle. Tātad 0, ' + r + ' un 6 km.',
            '',
            { type: 'roots' }
          ),
          step(
            'Priekšā',
            'Kurā posmā Matīss ir priekšā plānam?',
            ahead,
            'Atrodi posmu, kur rezerve ir pozitīva. Apskati līkni virs horizontālās ass.',
            opts[ahead] + '. Pozitīva rezerve nozīmē, ka patērēts mazāk laika, nekā plānots.',
            '',
            { type: 'choose', choices: opts }
          ),
          step(
            'Atpaliek',
            'Kurā posmā Matīss atpaliek no plāna?',
            behind,
            'Meklē, kur līkne ir zem nulles. Punktus ar rezervi 0 neiekļauj.',
            opts[behind] + '. Negatīva rezerve nozīmē, ka patērēts vairāk laika.',
            '',
            { type: 'choose', choices: opts }
          ),
          step(
            'Faktiskais laiks',
            'Cik minūtes kopš starta pagājušas pie ' + l + ' km un pie ' + u + ' km?',
            [t * l - R(l), t * u - R(u)],
            'Faktiskais laiks = plāna laiks − rezerve. Atņemot negatīvu rezervi, laiks palielinās.',
            [l, u]
              .map((x) => x + ' km — ' + x * t + ' − (' + sign(R(x)) + ') = ' + fmt(t * x - R(x)) + ' min.')
              .join(' '),
            'min',
            {
              type: 'pair',
              ids: [l + ' km', u + ' km'],
              error: (v) => {
                const first = v[0] !== t * l - R(l),
                  x = first ? l : u,
                  other = first ? u : l;
                if (v[first ? 0 : 1] === t * other - R(other))
                  return 'Šis ir laiks pie ' + other + ' km. Pārbaudi atzīmi pie ' + x + ' km.';
                return 'Pārbaudi laiku pie ' + x + ' km. Plāns ir ' + x * t + ' min. Ņem vērā rezerves zīmi.';
              }
            }
          )
        ],
        summary: 'Finišā R(6) = 0. Matīss 6 km veic ' + 6 * t + ' minūtēs.'
      };
    }
    if (k === 3) {
      const [x, q, s] = row,
        d = 30 - x,
        t = 180 - q * x,
        p = (60 * t) / d,
        h = (60 * (t - s)) / d;
      return {
        focus: 4,
        skill: 'Kustības temps ar pieturu',
        goalKey: h,
        group: x,
        prompt:
          'Matīss plāno noskriet <strong>30 km tieši 3 stundās</strong>. Pirmos <strong>' +
          x +
          ' km</strong> viņš skrien kalnā ar tempu <strong>' +
          pace(q * 60) +
          ' min/km</strong>. Salīdzini skrējienu bez pieturas un ar ' +
          s +
          ' minūšu pieturu pēc kāpuma.',
        desc: '30 km 3 stundās. Kāpums ' + x + ' km, temps ' + q + ' min/km, pietura ' + s + ' min.',
        formula: 'p(x) = (180 − ' + q + 'x − s) / (30 − x)',
        note: 'x — kāpuma garums (km), s — pieturas ilgums (min), p — atlikušā posma temps (min/km). Tempu norādi ar sekundes precizitāti.',
        steps: [
          step(
            'Distance',
            'Cik kilometru atliek pēc kāpuma?',
            d,
            'No kopējās distances atņem kāpuma garumu.',
            '30 − ' + x + ' = ' + d + ' km.',
            'km'
          ),
          step(
            'Bez pieturas',
            'Cik minūtes atliek skriešanai pēc kāpuma, ja Matīss nepietur?',
            t,
            'Pārvērt trīs stundas minūtēs un atņem kāpumā pavadīto laiku.',
            '180 − ' + q + ' × ' + x + ' = ' + t + ' min.',
            'min'
          ),
          step(
            'Pirmais temps',
            'Kāds temps vajadzīgs atlikušajā posmā bez pieturas?',
            p,
            'Atlikušās minūtes dali ar atlikušajiem kilometriem. Minūtes daļu reizini ar 60.',
            t + ' × 60 ÷ ' + d + ' = ' + p + ' s/km jeb ' + pace(p) + ' min/km.',
            'min/km',
            { type: 'tempo' }
          ),
          step(
            'Ar pieturu',
            'Cik minūtes atlikušajā posmā paliek kustībai, ja pietura ilgst ' + s + ' minūtes?',
            t - s,
            'Pietura ietilpst plānotajās trīs stundās.',
            t + ' − ' + s + ' = ' + (t - s) + ' min.',
            'min',
            {
              error: (v) =>
                v === t
                  ? 'Tik daudz laika būtu bez pieturas. Atņem arī pieturas ilgumu.'
                  : 'No atlikušā laika atņem pieturas ilgumu.'
            }
          ),
          step(
            'Otrais temps',
            'Kāds kustības temps tagad vajadzīgs pēc kāpuma?',
            h,
            'Atlikušais attālums nemainās. Kustībai atvēlētās minūtes reizini ar 60 un dali ar kilometriem.',
            t - s + ' × 60 ÷ ' + d + ' = ' + h + ' s/km jeb ' + pace(h) + ' min/km.',
            'min/km',
            {
              type: 'tempo',
              error: (v) =>
                v === p
                  ? 'Tas ir temps bez pieturas. Tagad tikpat kilometru jāveic īsākā laikā.'
                  : 'Pārbaudi laiku, kas paliek tieši skriešanai, un pārrēķini to sekundēs.'
            }
          )
        ],
        summary: 'Pieturas dēļ katrs no atlikušajiem ' + d + ' km jāveic par ' + (p - h) + ' sekundēm ātrāk.'
      };
    }
    if (k === 4) {
      const [p, s] = row,
        run = (p * 798) / 10,
        arr = 25200 + run + s,
        gap = 59400 - arr;
      const stop = s ? 'Pie 40 km viņš apstājas uz ' + clock(s) + ' (hh:mm:ss).' : 'Pieturu nav.';
      return {
        focus: 1,
        skill: 'Ierašanās pulksteņa laiks',
        goalKey: arr,
        group: Math.sign(gap),
        prompt:
          'Mācību modelī Matīss startē plkst. <strong>07:00</strong>. KP22 atrodas pie <strong>79,8 km</strong> un tiek slēgts plkst. <strong>16:30</strong>. Temps ir <strong>' +
          pace(p) +
          ' min/km</strong>. ' +
          stop,
        desc:
          'KP22 · 79,8 km · starts 07:00 · slēgšana 16:30 · ' + pace(p) + ' min/km · pietura ' + clock(s) + '.',
        steps: [
          step(
            'Ilgums',
            'Cik ilgi Matīss skries līdz KP22, neskaitot pieturas?',
            run,
            'Pārvērt viena kilometra tempu sekundēs un reizini ar 79,8. Tad izsaki ilgumu stundās, minūtēs un sekundēs.',
            p + ' × 79,8 = ' + run + ' s jeb ' + clock(run) + '.',
            '',
            { type: 'clock' }
          ),
          step(
            'Ierašanās',
            'Cikos Matīss ieradīsies KP22? Ieskaiti arī paredzētās pieturas.',
            arr,
            'Sāc ar starta pulksteņa laiku. Pieskaiti skriešanas ilgumu un pieturas laiku.',
            '07:00:00 + ' + clock(run) + ' + ' + clock(s) + ' = ' + clock(arr) + '.',
            '',
            {
              type: 'clock',
              error: (v) =>
                v === run
                  ? 'Tas ir skriešanas ilgums. Vēl jāpieskaita starts un visas pieturas.'
                  : s && v === arr - s
                    ? 'Neaizmirsti pieturas laiku.'
                    : 'Pārbaudi pilnās minūtes un sekundes. Stundā ir 60 minūtes.'
            }
          ),
          step(
            'Kontrollaiks',
            'Kā ierašanās laiks attiecas pret slēgšanas brīdi?',
            gap > 0 ? 0 : gap === 0 ? 1 : 2,
            'Salīdzini ierašanās laiku ar 16:30:00, ņemot vērā arī sekundes.',
            gap === 0
              ? 'Ierašanās tieši 16:30:00 šajā modelī vēl tiek ieskaitīta.'
              : 'Starpība ir ' + clock(Math.abs(gap)) + '.',
            '',
            { type: 'choose', choices: ['Pirms slēgšanas', 'Tieši slēgšanas brīdī', 'Pēc slēgšanas'] }
          )
        ],
        summary:
          gap === 0
            ? 'Matīss paspēj tieši laikā.'
            : gap > 0
              ? 'Līdz slēgšanai vēl ir ' + clock(gap) + '.'
              : 'Matīss nokavē par ' + clock(-gap) + '.'
      };
    }
    const [q, c] = row,
      b = 2 * q * c,
      [, top, up, down, net, slope] = hillResults(row),
      z = top - down;
    const equation = 'h(x) = 300 + ' + b + 'x − ' + c + 'x²';
    return {
      focus: 4,
      skill: 'Augstuma izmaiņa Δh',
      goalKey: net,
      group: Math.sign(net),
      prompt:
        'Matīss skrien <strong>4 km</strong> pāri pauguram. Augstumu virs jūras līmeņa aprēķini pēc formulas.',
      desc: equation + ' · 0 ≤ x ≤ 4 km.',
      formula: equation,
      note: 'x — attālums no starta (km), h(x) — augstums (m).',
      steps: [
        step(
          'Virsotne',
          'Cik kilometru no starta līdz paugura virsotnei?',
          q,
          'Izmanto xᵥ = −b / (2a). Šeit a = −' + c + ' un b = ' + b + '.',
          '−' + b + ' ÷ (−' + 2 * c + ') = ' + fmt(q) + ' km.',
          'km'
        ),
        step(
          'Augstums',
          'Cik metru virs jūras līmeņa ir paugura virsotne?',
          top,
          'Ievieto x = ' + fmt(q) + ' funkcijā h(x).',
          'h(' + fmt(q) + ') = ' + fmt(top) + ' m.',
          'm'
        ),
        step(
          'Kāpums D+',
          'Par cik metriem Matīss uzkāpj no starta līdz virsotnei?',
          up,
          'No virsotnes augstuma atņem starta augstumu.',
          fmt(top) + ' − 300 = ' + fmt(up) + ' m.',
          'm'
        ),
        step(
          'Kritums D−',
          'Par cik metriem Matīss nolaižas no virsotnes līdz finišam?',
          down,
          'Aprēķini h(4). Kritums ir pozitīva starpība starp virsotnes un finiša augstumu.',
          fmt(top) + ' − ' + fmt(z) + ' = ' + fmt(down) + ' m.',
          'm'
        ),
        step(
          'Izmaiņa Δh',
          'Kāda ir augstuma izmaiņa metros no starta līdz finišam? Ievēro zīmi.',
          net,
          'No finiša augstuma atņem starta augstumu. To pašu dod D+ mīnus D−.',
          fmt(z) + ' − 300 = ' + sign(net) + ' m.',
          'm',
          {
            signed: true,
            error: (v) =>
              v === -net
                ? 'Pārbaudi zīmi. Vai Matīss finišē augstāk vai zemāk, nekā sāka?'
                : 'Salīdzini starta un finiša augstumu. Kāpums viens pats vēl nenosaka izmaiņu.'
          }
        ),
        step(
          'Slīpums',
          'Kāds ir vidējais augšupceļa slīpums procentos?',
          slope,
          'Kāpumu metros dali ar attālumu līdz virsotnei metros un reizini ar 100.',
          fmt(up) + ' ÷ ' + q * 1000 + ' × 100 % = ' + fmt(slope) + ' %.',
          '%'
        )
      ],
      summary: 'Augstuma izmaiņa ir ' + sign(net) + ' m. Vidējais augšupceļa slīpums ir ' + fmt(slope) + ' %.'
    };
  }
  function graphModel(k, i) {
    const row = pools[k][i];
    if (k === 0) {
      const [, , , A, B, a, b] = row,
        n = a + b,
        y = (x) => n * A + x * (B - A);
      return {
        targets: [],
        title: 'Svētdienas apļi un kāpums',
        label: 'B apļu skaits',
        min: 0,
        max: n,
        step: 1,
        y,
        discrete: true,
        xt: 'B apļi',
        yt: 'D+ (m)',
        ticks: 1,
        show: (x) => 'A apļi — ' + (n - x) + ' · B apļi — ' + x + ' · D+ ' + y(x) + ' m',
        note: 'Katrs punkts ir viens iespējams apļu sadalījums, saglabājot vajadzīgo distanci. Izpēti, kā mainās kāpums.'
      };
    }
    if (k === 1) {
      const y = (x) => 60 / x;
      return {
        targets: [row[0]],
        title: 'Kā ātrums ietekmē tempu?',
        label: 'Ātrums (km/h)',
        min: 6,
        max: 18,
        step: 0.01,
        y,
        xt: 'km/h',
        yt: 'min/km',
        ticks: 2,
        show: (x) =>
          fmt(x) + ' km/h · temps ' + (Number.isInteger(3600 / x) ? '' : '≈ ') + pace(3600 / x) + ' min/km',
        note: 'Uz vertikālās ass ir decimālminūtes. Pulksteņa rādījums noapaļots līdz veselai sekundei.'
      };
    }
    if (k === 2) {
      const [, r, z, d] = row,
        y = (x) => (z * x * (x - r) * (x - 6)) / d;
      return {
        targets: [r === 2 ? 1 : 2, r === 4 ? 5 : 4],
        title: 'Laika rezerve trasē',
        label: 'Attālums no starta (km)',
        min: 0,
        max: 6,
        step: 0.1,
        y,
        xt: 'km',
        yt: 'R (min)',
        ticks: 1,
        show: (x) =>
          fmt(x) +
          ' km · R = ' +
          sign(y(x)) +
          ' min · ' +
          (y(x) > 0 ? 'priekšā plānam' : y(x) < 0 ? 'atpaliek' : 'tieši laikā'),
        note: 'Horizontālā līnija pie 0 minūtēm atbilst plānam. Pārvieto punktu arī pāri šai līnijai.'
      };
    }
    if (k === 3) {
      const [, q, s] = row,
        y = (x) => (180 - q * x - s) / (30 - x),
        alt = (x) => (180 - q * x) / (30 - x);
      return {
        targets: [row[0]],
        title: 'Atlikušā posma temps',
        label: 'Kāpuma garums (km)',
        min: 0,
        max: 10,
        step: 0.1,
        y,
        alt,
        xt: 'km',
        yt: 'min/km',
        ticks: 2,
        show: (x) =>
          fmt(x) + ' km · bez pieturas ' + pace(alt(x) * 60) + ' · ar pieturu ' + pace(y(x) * 60) + ' min/km',
        note:
          'Pārtrauktā līnija rāda tempu bez pieturas. Nepārtrauktā līnija ietver ' +
          s +
          ' minūšu pieturu. Tempi noapaļoti līdz sekundei.'
      };
    }
    if (k === 4) {
      const [p, s] = row,
        sec = (x) => 25200 + Math.round(x * p) + (x > 40 ? s : 0),
        y = (x) => sec(x) / 3600;
      return {
        targets: [79.8],
        title: 'Pulksteņa laiks trasē',
        label: 'Attālums no starta (km)',
        min: 0,
        max: 79.8,
        step: 0.1,
        y,
        xt: 'km',
        yt: 'Laiks',
        ticks: 20,
        limit: 16.5,
        points: [
          [0, 7],
          [40, y(40)],
          [40, y(40) + s / 3600],
          [79.8, y(79.8)]
        ],
        show: (x) =>
          fmt(x) + ' km · ' + clock(sec(x)) + (x === 40 && s ? ' → ' + clock(sec(x) + s) + ' pēc pieturas' : ''),
        note:
          'Pārtrauktā līnija atbilst plkst. 16:30.' +
          (s ? ' Pie 40 km laiks rit, kamēr distance nemainās.' : '') +
          ' Slīdņa galā ir KP22.'
      };
    }
    const y = (x) => hillHeight(row, x);
    return {
      targets: [0, 4],
      title: 'Paugura augstuma profils',
      label: 'Attālums no starta (km)',
      min: 0,
      max: 4,
      step: 0.1,
      y,
      xt: 'km',
      yt: 'm',
      ticks: 1,
      show: (x) => fmt(x) + ' km no starta · augstums ' + fmt(y(x)) + ' m',
      note: 'Pārvieto punktu pa līkni vai izvēlies vietu grafikā. Salīdzini starta un finiša augstumu.'
    };
  }
  function parse(s, example) {
    if (s.type === 'choose') return example.picks[0] ?? null;
    if (s.type === 'roots') return example.picks.length ? [...example.picks] : null;
    if (s.type === 'pair') {
      const v = [0, 1].map((j) => toNumber(example.raw[j] || ''));
      return v.some((n) => n === null || (s.integer && (!Number.isInteger(n) || n < 0))) ? null : v;
    }
    const raw = (example.raw[0] || '').trim();
    if (s.type === 'clock') {
      const a = /^([01]?\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(raw);
      return a ? 3600 * +a[1] + 60 * +a[2] + +a[3] : null;
    }
    if (s.type === 'tempo') {
      const a = /^(\d{1,2}):([0-5]\d)$/.exec(raw);
      if (a) return +a[1] * 60 + +a[2];
      const v = toNumber(raw);
      return v === null || v < 0 || v >= 100 ? null : Math.round(v * 60);
    }
    return toNumber(raw);
  }

  // A cycle counts every variant shown, including those skipped. Graded evidence
  // advances only on a valid submission at the designated step.
  const ids = pools.map((pool) => pool.map((_, i) => i));
  const traits = ids.map((list, k) =>
    list.map((i) => {
      const { goalKey, group } = lessonFor(k, i);
      return { goalKey, group };
    })
  );
  function session(k, first = 0) {
    return {
      k,
      cycle: [first],
      tail: [first],
      stats: [0, 0, 0],
      receipt: '',
      adaptive: newAdaptiveSession(k === 5 ? 'hill' : 'coach', pools[k][first])
    };
  }
  function draw(state, random = Math.random) {
    state.receipt = '';
    const { k, adaptive } = state;
    if (state.cycle.length === pools[k].length) state.cycle = [];
    let options = ids[k].filter((i) => !state.tail.includes(i) && !state.cycle.includes(i));
    const prev = state.tail.at(-1),
      last = traits[k][prev];
    function prefer(test) {
      const best = options.filter((i) => test(traits[k][i]));
      if (best.length) options = best;
    }
    prefer((x) => x.goalKey !== last.goalKey);
    if (k === 5) {
      const rank = adaptiveRank('hill', pools[k][prev], adaptive.latest, adaptive.phase === 'opening', hillResults);
      const best = Math.max(...options.map((i) => rank(pools[k][i])));
      options = options.filter((i) => rank(pools[k][i]) === best);
    } else if (adaptive.latest) {
      // Reinforce the same kind after difficulty. Vary it after unassisted success.
      prefer((x) => (adaptive.latest === 'correct' ? x.group !== last.group : x.group === last.group));
    }
    const i = options[Math.floor(options.length * random())];
    state.cycle.push(i);
    state.tail = [...state.tail, i].slice(-10);
    adaptive.current = JSON.stringify(pools[k][i]);
    adaptive.latest = null;
    adaptive.step = 'fresh';
    adaptive.phase = 'ordinary';
    return i;
  }
  function observe(state, e, ok) {
    const first = e.first === null;
    if (first) {
      e.first = ok;
      state.stats[0]++;
    }
    if (ok) {
      state.stats[1]++;
      if (e.first && !e.helped) state.stats[2]++;
    }
    if (e.helped) state.adaptive.step = 'blocked';
    if (observeAdaptiveStep(state.adaptive, ok && e.first ? 'correct' : 'incorrect')) e.offer = true;
    if (ok) e.offer = false;
    state.receipt = ok
      ? e.helped
        ? 'Pareizi ar palīdzību.'
        : e.first
          ? 'Pareizi uzreiz.'
          : 'Pareizi pēc labojuma.'
      : 'Pamēģini vēlreiz. Skaitām vienu piemēru.';
  }
  return {
    pools,
    names,
    titles,
    topics,
    fmt,
    pace,
    clock,
    lessonFor,
    graphModel,
    shown,
    parse,
    session,
    draw,
    observe
  };
}
