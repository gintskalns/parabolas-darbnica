// Skill IDs identify the maths skill independently of the current exercise set.
// The menu and the optional next step follow this learning order.
const hyperbolaSkills = [
  [1, 'coefficient','point','Noteikt koeficientu k pēc dota grafika punkta','practice-title', ['Matemātika'], [], ['Aprēķins']],
  [2, 'sketch','sketch','Atpazīt un izlabot kļūdu hiperbolas skicē','sketch-title', ['Matemātika'], [], ['Kļūdas labošana', 'Grafika lasīšana']],
  [3, 'asymptotes','shift','Noteikt pārbīdītas hiperbolas asimptotas','shift-title', ['Matemātika'], [], ['Grafika lasīšana', 'Aprēķins']],
  [4, 'intersections','intersections','Paredzēt hiperbolas un taisnes krustpunktu skaitu','intersection-card', ['Matemātika'], [], ['Prognoze', 'Grafika lasīšana']],
].map(([difficulty, key, exercise, name, target, subjects, contexts, types]) => ({
  difficulty, subjects, contexts, types, id:'hyperbola.' + key, name, exercise, family:'hyperbola', href:'#prasme=hyperbola.' + key, target
}));

const polynomialSkills = [
  [2, 'value', 'Aprēķināt funkcijas vērtību pie dota x', ['Matemātika'], [], ['Aprēķins']],
  [3, 'roots', 'Atrast polinoma saknes', ['Matemātika'], [], ['Aprēķins']],
  [4, 'multiplicity', 'Noteikt saknes daudzkārtību', ['Matemātika'], [], ['Analīze']],
  [4, 'behavior', 'Paredzēt, vai grafiks šķērso x asi vai tai pieskaras', ['Matemātika'], [], ['Prognoze', 'Grafika lasīšana']],
  [6, 'construction', 'Izveidot polinomu pēc saknēm un punkta', ['Matemātika'], [], ['Formulas veidošana']],
].map(([difficulty, exercise, name, subjects, contexts, types]) => ({
  difficulty, subjects, contexts, types, id:'polynomial.' + exercise, name, exercise, family:'polynomial',
  href:'#prasme=polynomial.' + exercise, target:'poly-practice-title'
}));

const rationalSkills = [
  [3, 'denominator-powers','powers','Salīdzināt funkciju vērtības, ja saucējā ir x² vai x³', ['Matemātika'], [], ['Salīdzināšana', 'Aprēķins']],
  [5, 'roots-and-domain','domain','Atrast saknes un izslēgto x vērtību', ['Matemātika'], [], ['Aprēķins', 'Analīze']],
  [3, 'trip','trip','Aprēķināt ekskursijas dalībnieku skaitu', ['Matemātika'], ['Ceļošana'], ['Aprēķins']],
  [4, 'tile','tile','Noteikt bruģa plāksnes malas garumu', ['Matemātika', 'Ģeometrija'], ['Būvniecība'], ['Aprēķins']],
  [5, 'printer','printer','Aprēķināt otrā printera darba laiku', ['Matemātika'], ['Druka'], ['Aprēķins']],
].map(([difficulty, key, exercise, name, subjects, contexts, types]) => ({
  difficulty, subjects, contexts, types, id:'rational.' + key, name, exercise, family:'rational',
  href:'#prasme=rational.' + key, target:'practice-title',
  keywords: key==='trip' ? ['Ekskursija','Autobuss'] : key==='printer' ? ['Printeri'] : []
}));

const spartathlonKeywords = ['Spartatlons','Spartatlona','Spartatlonu','Spartathlon'];
const practiceSkills = [
  {id:'quadratic.discriminant', difficulty:2,
    subjects:['Matemātika'], contexts:[], types:['Aprēķins'],
    name:'Aprēķināt diskriminantu',
    family:'parabola', exercise:'roots', href:'#discriminant-practice', target:'discriminant-practice'},
  {id:'quadratic.vertex', difficulty:3,
    subjects:['Matemātika'], contexts:[], types:['Aprēķins'],
    name:'Noteikt parabolas virsotnes koordinātas',
    family:'parabola', exercise:'roots', href:'#vertex-practice', target:'vertex-practice'},
  {id:'quadratic.read-roots', difficulty:2,
    subjects:['Matemātika'], contexts:[], types:['Grafika lasīšana'],
    name:'Nolasīt parabolas saknes no grafika',
    family:'parabola', exercise:'roots', href:'#practice-title', target:'practice-title'},
  {id:'quadratic.symmetry', difficulty:4,
    subjects:['Matemātika'], contexts:[], types:['Analīze', 'Grafika lasīšana'],
    name:'Simetrijas ass un zīmju intervāli',
    family:'parabola', exercise:'symmetry', href:'#prasme=quadratic.symmetry', target:'practice-title'},
  {id:'quadratic.guess', difficulty:5,
    subjects:['Matemātika'], contexts:[], types:['Formulas veidošana', 'Grafika lasīšana'],
    name:'Uzmini formulu pēc grafika',
    family:'parabola', exercise:'guess', href:'#prasme=quadratic.guess', target:'guess-title'},
  {id:'quadratic.basket', difficulty:3,
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Spēle', 'Prognoze'],
    name:'Iemet bumbu grozā',
    family:'parabola', exercise:'basket', href:'#prasme=quadratic.basket', target:'basket-title'},
  ...hyperbolaSkills,
  ...polynomialSkills,
  ...rationalSkills,
  {id:'running.week', difficulty:5, keywords:spartathlonKeywords,
    subjects:['Matemātika'], contexts:['Sports'], types:['Plānošana', 'Aprēķins'],
    name:'Saliec Matīsa treniņu nedēļu', family:'linear', exercise:'week', href:'#prasme=running.week', target:'practice-title'},
  {id:'running.pace', difficulty:3, keywords:[...spartathlonKeywords,'ātrums','ātrumu','ātruma'],
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Aprēķins'],
    name:'Pulkstenis rāda ātrumu. Kāds ir temps?', family:'hyperbola', exercise:'pace', href:'#prasme=running.pace', target:'practice-title'},
  {id:'running.reserve', difficulty:5, keywords:[...spartathlonKeywords,'Laika rezerve'],
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Grafika lasīšana', 'Salīdzināšana'],
    name:'Kurā kilometrā Matīss ir priekšā plānam?', family:'polynomial', exercise:'reserve', href:'#prasme=running.reserve', target:'practice-title'},
  {id:'running.climb', difficulty:5, keywords:[...spartathlonKeywords,'Kāpums','KP22'],
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Aprēķins'],
    name:'Kāds temps vajadzīgs pēc kāpuma?', family:'rational', exercise:'climb', href:'#prasme=running.climb', target:'practice-title'},
  {id:'running.hill', difficulty:5, keywords:[...spartathlonKeywords,'Paugurs'],
    subjects:['Matemātika'], contexts:['Sports'], types:['Analīze', 'Grafika lasīšana'],
    name:'Kur palika kāpuma metri?', family:'parabola', exercise:'hill', href:'#prasme=running.hill', target:'practice-title'},
];

// Links express a learning purpose, never an access requirement. Names, levels
// and URLs stay on the original catalogue entries above.
function skillLink(id, why) { return {id, why}; }

const skillPaths = [
  {id:'quadratic.discriminant', note:'Atpazīsti koeficientus a, b un c un ievēro to zīmes.',
    next:skillLink('quadratic.read-roots','Salīdzini diskriminanta zīmi ar grafika krustpunktu skaitu uz x ass.')},
  {id:'quadratic.vertex', note:'Proti ievietot skaitli formulā un aprēķināt tā kvadrātu.',
    next:skillLink('quadratic.symmetry','Caur virsotni iet parabolas simetrijas ass.')},
  {id:'quadratic.read-roots', note:'Atrodi x asi un nolasi to punktu x koordinātas, kuros grafiks saskaras ar šo asi.',
    next:skillLink('quadratic.symmetry','Divu dažādu sakņu viduspunkts uz x ass palīdz atrast simetrijas asi.'),
    related:skillLink('polynomial.roots','Gan parabolai, gan polinoma grafikam sakne ir x vērtība, kurai funkcijas vērtība ir nulle.')},
  {id:'quadratic.symmetry', note:'Atšķir grafika daļas virs un zem x ass.',
    before:[skillLink('quadratic.read-roots','Saknes sadala x asi intervālos, kuros vari pārbaudīt funkcijas zīmi.')],
    next:skillLink('quadratic.guess','Simetrijas ass palīdz noteikt virsotnes vietu un izvēlēties formulu.')},
  {id:'quadratic.guess', note:'Pēc zaru virziena nosaki koeficienta a zīmi.',
    before:[skillLink('quadratic.vertex','Virsotnes koordinātas vari izmantot tieši parabolas virsotnes formā.')],
    next:skillLink('quadratic.basket','Izvēloties virsotni, vari mainīt bumbas lidojuma augstumu un attālumu.')},
  {id:'quadratic.basket', note:'Salīdzini metēja un groza attālumu līdz simetrijas asij.',
    before:[skillLink('quadratic.vertex','Virsotne rāda, kur bumba sasniedz lielāko augstumu.')],
    related:skillLink('polynomial.value','Lai pārbaudītu metienu, aprēķini augstumu pie groza x koordinātas.')},
  {id:'hyperbola.coefficient', note:'Proti nolasīt punkta koordinātas un reizināt skaitļus ar dažādām zīmēm.',
    next:skillLink('hyperbola.sketch','Koeficienta zīme palīdz pārbaudīt, kuros kvadrantos jāatrodas zariem.'), afterSuccess:true},
  {id:'hyperbola.sketch', note:'Pārbaudi, pie kurām x vērtībām drīkst dalīt.',
    before:[skillLink('hyperbola.coefficient','Punkta koordinātu zīmes palīdz spriest par zaru novietojumu.')],
    next:skillLink('hyperbola.asymptotes','Izpēti, kā mainās taisnes, kurām tuvojas pārbīdītas hiperbolas zari.'), afterSuccess:true},
  {id:'hyperbola.asymptotes', note:'Atšķir vertikālu taisni no horizontālas.',
    before:[skillLink('hyperbola.sketch','Vispirms apskati, kā nepārbīdītas hiperbolas zari tuvojas asīm.')],
    next:skillLink('hyperbola.intersections','Zaru novietojums palīdz paredzēt, kur taisne tos var krustot.'), afterSuccess:true},
  {id:'hyperbola.intersections', note:'Krustpunktā abu funkciju vērtības pie viena un tā paša x sakrīt.',
    related:skillLink('quadratic.discriminant','Pielīdzinot abas izteiksmes, vari iegūt kvadrātvienādojumu un noteikt tā sakņu skaitu.')},
  {id:'polynomial.value', note:'Aizstāj katru x ar doto skaitli un negatīvu skaitli raksti iekavās.',
    next:skillLink('polynomial.roots','Pārbaudi, pie kurām x vērtībām polinoma vērtība ir nulle.'), afterSuccess:true},
  {id:'polynomial.roots', note:'Meklē x vērtības, kurām polinoma vērtība ir nulle.',
    before:[skillLink('polynomial.value','Ievietojot skaitli formulā, vari pārbaudīt, vai tas ir sakne.')],
    next:skillLink('polynomial.multiplicity','Noskaidro, cik reižu katrai saknei atbilstošais reizinātājs atkārtojas.'), afterSuccess:true,
    related:skillLink('rational.roots-and-domain','Ar skaitītāja nulli vien nepietiek. Pārbaudi arī sākotnējo saucēju, jo ar nulli dalīt nedrīkst.')},
  {id:'polynomial.multiplicity', note:'Atceries, ka kāpinātājs rāda vienādu reizinātāju skaitu.',
    before:[skillLink('polynomial.roots','Vispirms atrodi sakni, tad saskaiti tai atbilstošos reizinātājus.')],
    next:skillLink('polynomial.behavior','Saknes daudzkārtība palīdz paredzēt, vai grafiks šķērsos x asi vai tikai pieskarsies tai.'), afterSuccess:true},
  {id:'polynomial.behavior', note:'Salīdzini funkcijas zīmes abās pusēs no saknes.',
    before:[skillLink('polynomial.multiplicity','Atšķir pāra un nepāra daudzkārtību, lai paredzētu zīmes maiņu.')],
    next:skillLink('polynomial.construction','Izmanto grafika gaitu pie saknēm, lai izvēlētos reizinātāju pakāpes.'), afterSuccess:true},
  {id:'polynomial.construction', note:'No saknes r veido reizinātāju (x − r).',
    before:[skillLink('polynomial.multiplicity','Daudzkārtība nosaka katra reizinātāja pakāpi.'),
      skillLink('polynomial.value','Ievieto dotā punkta koordinātas, lai noteiktu kopīgo reizinātāju.')]},
  {id:'rational.denominator-powers', note:'Proti kāpināt negatīvu skaitli un atšķirt pāra pakāpi no nepāra pakāpes.',
    next:skillLink('rational.roots-and-domain','Pārbaudi, kad saucējs liedz aprēķināt funkcijas vērtību.'), afterSuccess:true,
    related:skillLink('hyperbola.coefficient','Salīdzini zaru novietojumu ar grafiku, kura saucējā ir x.')},
  {id:'rational.roots-and-domain', note:'Vispirms nosaki, kurām x vērtībām sākotnējais saucējs ir nulle.',
    before:[skillLink('polynomial.roots','Skaitītāja saknes ir iespējamās daļas saknes. Atstāj tikai atļautās x vērtības.')],
    next:skillLink('rational.trip','Izmaksu uzdevumā pārbaudi, kuras vienādojuma saknes der cilvēku skaitam.'), afterSuccess:true},
  {id:'rational.trip', note:'Proti sadalīt kopējo maksājumu vienādās daļās.',
    next:skillLink('rational.tile','Arī laukuma uzdevumā no aprēķinātajām vērtībām jāizvēlas situācijai derīga atbilde.'), afterSuccess:true},
  {id:'rational.tile', note:'Izsaki taisnstūra laukumu ar malu garumu reizinājumu.',
    next:skillLink('rational.printer','Līdzīgi kā malas garumam, arī darba laikam jābūt pozitīvam.'), afterSuccess:true,
    related:skillLink('quadratic.discriminant','Laukuma vienādojuma diskriminants palīdz noteikt iespējamo sakņu skaitu.')},
  {id:'rational.printer', note:'Proti izteikt, kādu darba daļu katrs printeris paveic vienā laika vienībā.',
    related:skillLink('running.pace','Abos piemēros jāsaprot, kā laiks vienai vienībai saistīts ar vienību skaitu noteiktā laikā.')},
  {id:'running.week', note:'Saskaiti dienu attālumus un kāpumus atsevišķi un salīdzini tos ar nedēļas mērķi.',
    related:skillLink('running.reserve','Turpini pētīt Matīsa treniņus un salīdzini viņa faktisko laiku ar plānoto.')},
  {id:'running.pace', note:'Proti pārvērst stundas minūtēs un minūtes sekundēs.',
    next:skillLink('running.climb','Abos uzdevumos sasaisti laiku un distanci. Pēc kāpuma izmanto atlikušo laiku un ceļu.')},
  {id:'running.reserve', note:'Salīdzini plānoto un faktisko laiku vienā un tajā pašā kilometrā.',
    related:skillLink('running.week','Salīdzini ar nedēļas plānu, kur laika vietā uzskaita attālumu un kāpumu.')},
  {id:'running.climb', note:'Atņem jau patērēto laiku un veikto attālumu no kopējā plāna.',
    before:[skillLink('running.pace','Temps parāda, cik laika vajag vienam kilometram.')]},
  {id:'running.hill', note:'Atšķir augstumu konkrētā punktā no augstuma pieauguma ceļa posmā.',
    related:skillLink('running.week','Treniņu plānā saskaiti dažādu posmu kāpuma metrus.')}
];

// Only prerequisites form a dependency graph. Related skills may point back.
function connectSkills(skills, paths) {
  const index = new Map(), urls = new Set(), defined = new Set();
  for (const skill of skills) {
    if (!skill.id || index.has(skill.id)) throw new Error('Duplicate or missing ID: ' + skill.id);
    if (!skill.href || urls.has(skill.href)) throw new Error('Invalid route: ' + skill.href);
    index.set(skill.id, skill);
    urls.add(skill.href);
  }
  for (const path of paths) {
    const {id, before = [], related, next} = path;
    if (!index.has(id) || defined.has(id) || !path.note?.trim()) throw new Error('Invalid skill path: ' + id);
    defined.add(id);
    const targets = new Set();
    for (const edge of [...before, next, related].filter(Boolean)) {
      if (!index.has(edge.id) || edge.id === id || targets.has(edge.id) || !edge.why?.trim())
        throw new Error('Invalid link: ' + id + ' → ' + edge.id);
      targets.add(edge.id);
    }
    Object.assign(index.get(id), path, {before});
  }
  const done = new Set();
  function visit(id, chain) {
    if (done.has(id)) return;
    if (chain.includes(id)) throw new Error([...chain, id].join(' → '));
    if (!defined.has(id)) throw new Error('Missing skill path: ' + id);
    for (const edge of index.get(id).before) visit(edge.id, [...chain, id]);
    done.add(id);
  }
  for (const id of index.keys()) visit(id, []);
  return index;
}
const skillsById = connectSkills(practiceSkills, skillPaths);
function nextPracticeSkill(skill) {
  return skill.next && skillsById.get(skill.next.id);
}

// These are interactive investigations. They share the catalogue and its
// filters, but opening a graph is not evidence of solving a graded exercise.
const linearActivities = [
  {scene:'free',href:'#taisnes',difficulty:3,name:'Trīs taisnes un to krustpunkti',
    contexts:[],keywords:['slīpums','krustpunkti ar asīm','paralēlas','funkciju grafiki']},
  {scene:'rent',href:'#taisnes=noma',difficulty:4,name:'Mērierīces noma. Kurš tarifs ir izdevīgākais?',
    contexts:['Pakalpojumi'],keywords:['cena','tarifi','izmaksas','krustpunkts']},
  {scene:'run',href:'#taisnes=skrejiens',difficulty:4,name:'Skrējiens. Kad Matīss satiekas ar pārējiem?',
    contexts:['Sports'],keywords:['distance','satikšanās','ātrums','krustpunkts']},
  {scene:'water',href:'#taisnes=udens',difficulty:2,name:'Ūdens tvertne. Kad tā būs tukša?',
    contexts:['Ūdens patēriņš'],keywords:['tilpums','litri','iztukšošanās','krustpunkts ar x asi']}
].map(activity=>({...activity,id:'linear.'+activity.scene,family:'linear',
  subjects:['run','water'].includes(activity.scene)?['Matemātika','Fizika']:['Matemātika'],
  types:['Grafika lasīšana','Izpēte']}));
