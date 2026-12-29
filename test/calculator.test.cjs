const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../src/calculator/calculator.js'),'utf8');
const {calculate,calculateMore}=vm.runInNewContext(source+'\nmathCalculator',{});
test('Workshop sources and the built page work without RegExp lookbehind on older iOS',()=>{
  const root=path.resolve(__dirname,'..');
  function check(file){
    const text=fs.readFileSync(path.join(root,file),'utf8');
    for(const prefix of ['(?<=','(?<!'])assert.ok(!text.includes(prefix),file+' contains '+prefix);
  }
  function visit(dir){
    for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
      const file=path.join(dir,entry.name);
      if(entry.isDirectory())visit(file);
      else if(entry.isFile())check(file);
    }
  }
  visit('src');
  check('index.html');
});
// expression, expected answer («=» exact, «≈» rounded, «!» message; a bare «!» accepts any message), radians
const cases=[
  ['−3²','=−9'],
  ['(−3)²','=9'],
  ['2^10','=1024'],
  ['2^3^2','=512'],
  ['2^−1','=0,5'],
  ['√(16)','=4'],
  ['√(2)','≈1,41421356'],
  ['√(6,25)','=2,5'],
  ['∛(−27)','=−3'],
  ['√(−4)','!No negatīva skaitļa kvadrātsakni izvilkt nevar.'],
  ['|−5|','=5'],
  ['|3−8|×2','=10'],
  ['2|3−8|','=10'],
  ['||−5|−7|','=2'],
  ['2√(9)','=6'],
  ['3π','≈9,42477796'],
  ['2(3+4)','=14'],
  ['1÷(4)','=0,25'],
  ['1÷0','!Ar nulli dalīt nedrīkst.'],
  ['0^0','!0 nulltajā pakāpē nav noteikts.'],
  ['√((−3)²−4×1×2)','=1'],
  ['(3+√(1))÷2','=2'],
  ['8^(1÷3)','≈2'],
  ['(−8)^(1÷3)','!Negatīvu skaitli tā kāpināt nevar.'],
  ['0,1+0,2','=0,3'],
  ['1÷3×3','=1'],
  ['√(2)²','≈2'],
  ['10^12','!'],
  ['99^9999','!'],
  ['5³','=125'],
  ['−2^4','=−16'],
  ['√(1÷4)','=0,5'],
  ['√16','=4'],
  ['√(12345678987654321)','=111111111'],
  ['5²−4×1×6','=1'],
  ['','!Vispirms ievadi izteiksmi.'],
  ['2^','!'],
  ['²','!'],
  ['3²³','=729'],
  ['|−4','!'],
  ['sin(30)','=0,5'],
  ['sin(30)','≈−0,98803162',true],
  ['sin(π÷6)','=0,5',true],
  ['sin(180)','=0'],
  ['sin(π)','=0',true],
  ['cos(90)','=0'],
  ['cos(60)','=0,5'],
  ['cos(−60)','=0,5'],
  ['sin(−30)','=−0,5'],
  ['sin(390)','=0,5'],
  ['tg(45)','=1'],
  ['tg(135)','=−1'],
  ['tg(90)','!Šim leņķim tg nav noteikts.'],
  ['tg(270)','!Šim leņķim tg nav noteikts.'],
  ['tg(π÷2)','!Šim leņķim tg nav noteikts.',true],
  ['tg(60)','≈1,73205081'],
  ['sin(45)','≈0,70710678'],
  ['sin(0,5)','≈0,00872654'],
  ['sin⁻¹(0,5)','=30'],
  ['cos⁻¹(−0,5)','=120'],
  ['tg⁻¹(1)','=45'],
  ['sin⁻¹(1)','≈1,57079633',true],
  ['sin⁻¹(2)','!sin⁻¹ der skaitļiem no −1 līdz 1.'],
  ['cos⁻¹(3÷5)','≈53,13010235'],
  ['sin(sin⁻¹(0,5))','=0,5',true],
  ['lg(1000)','=3'],
  ['lg(0,001)','=−3'],
  ['lg(2)','≈0,30103'],
  ['lg(0)','!Logaritms ir tikai pozitīviem skaitļiem.'],
  ['ln(−1)','!Logaritms ir tikai pozitīviem skaitļiem.'],
  ['ln(e)','≈1'],
  ['ln(1)','=0'],
  ['log₂(8)','=3'],
  ['log₂(1÷8)','=−3'],
  ['log₈(2)','≈0,33333333'],
  ['log₉(27)','=1,5'],
  ['log₁(5)','!Logaritma bāze ir vesels skaitlis no 2 līdz 999.'],
  ['log₁₀(100)','=2'],
  ['e^(1)','≈2,71828183'],
  ['e','≈2,71828183'],
  ['10^(3)','=1000'],
  ['10^(−3)','=0,001'],
  ['5!','=120'],
  ['0!','=1'],
  ['20!÷18!','=380'],
  ['(−3)!','!n! rēķina tikai veseliem skaitļiem no 0.'],
  ['2,5!','!n! rēķina tikai veseliem skaitļiem no 0.'],
  ['15!','!'],
  ['500!','!'],
  ['⁵√(32)','=2'],
  ['⁵√(33)','≈2,01234662'],
  ['³√(−8)','=−2'],
  ['⁴√(−16)','!No negatīva skaitļa šo sakni izvilkt nevar.'],
  ['¹√(5)','!Saknes pakāpe ir vesels skaitlis no 2 līdz 99.'],
  ['³²√(5)','≈1,0515812'],
  ['⁴√(16÷81)','≈0,66666667'],
  ['2×⁵√(32)+1','=5'],
  ['⁵√(32+1)','≈2,01234662'],
  ['5²√(9)','=75'],
  ['√(2)×√(2)−2','≈0'],
  ['2sin(30)','=1'],
  ['2π÷π','=2'],
  ['π−π','=0'],
  ['π²','≈9,8696044'],
  ['sin(30)²+cos(60)²','=0,5'],
  ['|sin(−30)|','=0,5'],
  ['3lg(10)','=3'],
  ['sin(','!'],
  ['sin','!'],
  ['√','!'],
  ['−sin(30)','=−0,5'],
  ['1÷sin(0)','!Ar nulli dalīt nedrīkst.'],
  ['sin(30','!'],
  ['2e','≈5,43656366'],
  ['10^(400)','!'],
  ['lg(10^(400))','!'],
  ['sin(10^(20))','≈−0,98480775'],
  ['0,000000001','≈0'],
];
function answer(expression,radians){
  try{const {value,approx}=calculateMore(expression,radians);return (approx?'≈':'=')+value}
  catch(error){return '!'+error.message}
}
test('The laboratory calculator gives exact special values and clear messages',()=>{
  for(const [expression,expected,radians=false] of cases){
    const got=answer(expression,radians);
    if(expected==='!')assert.equal(got[0],'!',expression);
    else assert.equal(got,expected,expression+(radians?' RAD':' DEG'));
  }
});
test('Both calculators agree on ordinary arithmetic',()=>{
  let seed=7;const next=n=>(seed=seed*48271%2147483647)%n;
  const run=(work,text)=>{try{const r=work(text);return r.value+r.approx}catch(error){return error.message}};
  for(let i=0;i<1500;i++){
    const n=()=>next(60),o=()=>'+−×÷'[next(4)];
    const text=n()+o()+n()+o()+'('+n()+o()+n()+')'+o()+n();
    assert.equal(run(calculateMore,text),run(calculate,text),text);
  }
});
