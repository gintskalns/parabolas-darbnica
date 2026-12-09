// Skill IDs identify the maths skill independently of the current exercise set.
// The menu and the optional next step follow this learning order.
const hyperbolaSkills = [
  ['coefficient','point','Noteikt koeficientu k pēc dota grafika punkta','practice-title'],
  ['sketch','sketch','Atpazīt un izlabot kļūdu hiperbolas skicē','sketch-title'],
  ['asymptotes','shift','Noteikt pārbīdītas hiperbolas asimptotas','shift-title'],
  ['intersections','intersections','Paredzēt hiperbolas un taisnes krustpunktu skaitu','intersection-card'],
].map(([key, exercise, name, target]) => ({
  id:'hyperbola.' + key, name, exercise, family:'hyperbola', href:'#prasme=hyperbola.' + key, target
}));

const polynomialSkills = [
  ['value', 'Aprēķināt funkcijas vērtību pie dota x'],
  ['roots', 'Atrast polinoma saknes'],
  ['multiplicity', 'Noteikt saknes daudzkārtību'],
  ['behavior', 'Paredzēt, vai grafiks šķērso x asi vai tai pieskaras'],
  ['construction', 'Izveidot polinomu pēc saknēm un punkta'],
].map(([exercise, name]) => ({
  id:'polynomial.' + exercise, name, exercise, family:'polynomial',
  href:'#prasme=polynomial.' + exercise, target:'poly-practice-title'
}));

const rationalSkills = [
  ['denominator-powers','powers','Salīdzināt funkciju vērtības, ja saucējā ir x² vai x³'],
  ['roots-and-domain','domain','Atrast saknes un izslēgto x vērtību'],
  ['trip','trip','Aprēķināt ekskursijas dalībnieku skaitu'],
  ['tile','tile','Noteikt bruģa plāksnes malas garumu'],
  ['printer','printer','Aprēķināt otrā printera darba laiku'],
].map(([key, exercise, name]) => ({
  id:'rational.' + key, name, exercise, family:'rational',
  href:'#prasme=rational.' + key, target:'practice-title'
}));

const practiceSkills = [
  {id:'quadratic.discriminant', name:'Aprēķināt diskriminantu',
    family:'parabola', exercise:'roots', href:'#discriminant-practice', target:'discriminant-practice'},
  {id:'quadratic.vertex', name:'Noteikt parabolas virsotnes koordinātas',
    family:'parabola', exercise:'roots', href:'#vertex-practice', target:'vertex-practice'},
  {id:'quadratic.read-roots', name:'Nolasīt parabolas saknes no grafika',
    family:'parabola', exercise:'roots', href:'#practice-title', target:'practice-title'},
  ...hyperbolaSkills,
  ...polynomialSkills,
  ...rationalSkills,
  {id:'running.week', name:'Saliec Matīsa treniņu nedēļu', family:'linear', exercise:'week', href:'#prasme=running.week', target:'practice-title'},
  {id:'running.pace', name:'Pulkstenis rāda ātrumu. Kāds ir temps?', family:'hyperbola', exercise:'pace', href:'#prasme=running.pace', target:'practice-title'},
  {id:'running.reserve', name:'Kurā kilometrā Matīss ir priekšā plānam?', family:'polynomial', exercise:'reserve', href:'#prasme=running.reserve', target:'practice-title'},
  {id:'running.climb', name:'Kāds temps vajadzīgs pēc kāpuma?', family:'rational', exercise:'climb', href:'#prasme=running.climb', target:'practice-title'},
  {id:'running.hill', name:'Kur palika kāpuma metri?', family:'parabola', exercise:'hill', href:'#prasme=running.hill', target:'practice-title'},
];
