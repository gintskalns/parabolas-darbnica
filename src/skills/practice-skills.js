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
  href:'#prasme=rational.' + key, target:'practice-title'
}));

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
  {id:'running.week', difficulty:5,
    subjects:['Matemātika'], contexts:['Sports'], types:['Plānošana', 'Aprēķins'],
    name:'Saliec Matīsa treniņu nedēļu', family:'linear', exercise:'week', href:'#prasme=running.week', target:'practice-title'},
  {id:'running.pace', difficulty:3, keywords:['ātrums','ātrumu','ātruma'],
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Aprēķins'],
    name:'Pulkstenis rāda ātrumu. Kāds ir temps?', family:'hyperbola', exercise:'pace', href:'#prasme=running.pace', target:'practice-title'},
  {id:'running.reserve', difficulty:5,
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Grafika lasīšana', 'Salīdzināšana'],
    name:'Kurā kilometrā Matīss ir priekšā plānam?', family:'polynomial', exercise:'reserve', href:'#prasme=running.reserve', target:'practice-title'},
  {id:'running.climb', difficulty:5,
    subjects:['Matemātika', 'Fizika'], contexts:['Sports'], types:['Aprēķins'],
    name:'Kāds temps vajadzīgs pēc kāpuma?', family:'rational', exercise:'climb', href:'#prasme=running.climb', target:'practice-title'},
  {id:'running.hill', difficulty:5,
    subjects:['Matemātika'], contexts:['Sports'], types:['Analīze', 'Grafika lasīšana'],
    name:'Kur palika kāpuma metri?', family:'parabola', exercise:'hill', href:'#prasme=running.hill', target:'practice-title'},
];
