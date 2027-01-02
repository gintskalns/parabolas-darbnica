const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.resolve(__dirname,'../src/calculator/calculator.js'),'utf8');
const more=fs.readFileSync(path.resolve(__dirname,'../src/calculator/math.js'),'utf8');
const {calculate,beforeSign}=vm.runInNewContext(source+'\nmathCalculator',{});
const schoolMath=vm.runInNewContext(more+'\nschoolMath',{});
const calculateMore=(text,radians=false)=>{const {value,approx}=schoolMath.calculate(text,{radians});return {value,approx}};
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
  ['√(2)','≈1,41421356237'],
  ['√(6,25)','=2,5'],
  ['∛(−27)','=−3'],
  ['√(−4)','!No negatīva skaitļa kvadrātsakni izvilkt nevar.'],
  ['|−5|','=5'],
  ['|3−8|×2','=10'],
  ['2|3−8|','=10'],
  ['||−5|−7|','=2'],
  ['2√(9)','=6'],
  ['3π','≈9,42477796077'],
  ['2(3+4)','=14'],
  ['1÷(4)','=0,25'],
  ['1÷0','!Ar nulli dalīt nedrīkst.'],
  ['0^0','!0 nulltajā pakāpē nav noteikts.'],
  ['√((−3)²−4×1×2)','=1'],
  ['(3+√(1))÷2','=2'],
  ['8^(1÷3)','=2'],
  ['(−8)^(1÷3)','!Negatīvu skaitli tā kāpināt nevar.'],
  ['0,1+0,2','=0,3'],
  ['1÷3×3','=1'],
  ['√(2)²','=2'],
  ['10^12','=10^(12)'],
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
  ['sin(30)','≈−0,98803162409',true],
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
  ['tg(60)','≈1,73205080757'],
  ['sin(45)','≈0,70710678119'],
  ['sin(0,5)','≈0,0087265355'],
  ['sin⁻¹(0,5)','=30'],
  ['cos⁻¹(−0,5)','=120'],
  ['tg⁻¹(1)','=45'],
  ['sin⁻¹(1)','≈1,57079632679',true],
  ['sin⁻¹(2)','!sin⁻¹ der skaitļiem no −1 līdz 1.'],
  ['cos⁻¹(3÷5)','≈53,1301023542'],
  ['sin(sin⁻¹(0,5))','=0,5',true],
  ['lg(1000)','=3'],
  ['lg(0,001)','=−3'],
  ['lg(2)','≈0,30102999566'],
  ['lg(0)','!Logaritms ir tikai pozitīviem skaitļiem.'],
  ['ln(−1)','!Logaritms ir tikai pozitīviem skaitļiem.'],
  ['ln(e)','=1'],
  ['ln(1)','=0'],
  ['log₂(8)','=3'],
  ['log₂(1÷8)','=−3'],
  ['log₈(2)','≈0,33333333333'],
  ['log₉(27)','=1,5'],
  ['log₁(5)','!Logaritma bāze ir vesels skaitlis no 2 līdz 999.'],
  ['log₁₀(100)','=2'],
  ['e^(1)','≈2,71828182846'],
  ['e','≈2,71828182846'],
  ['10^(3)','=1000'],
  ['10^(−3)','=0,001'],
  ['5!','=120'],
  ['0!','=1'],
  ['20!÷18!','=380'],
  ['(−3)!','!n! rēķina tikai veseliem skaitļiem no 0.'],
  ['2,5!','!n! rēķina tikai veseliem skaitļiem no 0.'],
  ['15!','≈1,30767437×10^(12)'],
  ['500!','!'],
  ['⁵√(32)','=2'],
  ['⁵√(33)','≈2,01234661709'],
  ['³√(−8)','=−2'],
  ['⁴√(−16)','!No negatīva skaitļa šo sakni izvilkt nevar.'],
  ['¹√(5)','!Saknes pakāpe ir vesels skaitlis no 2 līdz 99.'],
  ['³²√(5)','≈1,0515811985'],
  ['⁴√(16÷81)','≈0,66666666667'],
  ['2×⁵√(32)+1','=5'],
  ['⁵√(32+1)','≈2,01234661709'],
  ['5²√(9)','=75'],
  ['√(2)×√(2)−2','=0'],
  ['2sin(30)','=1'],
  ['2π÷π','=2'],
  ['π−π','=0'],
  ['π²','≈9,86960440109'],
  ['sin(30)²+cos(60)²','=0,5'],
  ['|sin(−30)|','=0,5'],
  ['3lg(10)','=3'],
  ['sin(','!'],
  ['sin','!'],
  ['√','!'],
  ['−sin(30)','=−0,5'],
  ['1÷sin(0)','!Ar nulli dalīt nedrīkst.'],
  ['sin(30','!'],
  ['2e','≈5,43656365692'],
  ['10^(400)','=10^(400)'],
  ['lg(10^(400))','!'],
  ['sin(10^(20))','≈−0,98480775301'],
  ['0,000000001','=10^(−9)'],
  ['3×10^(−9)','=3×10^(−9)'],
  ['6×10^(23)','=6×10^(23)'],
  ['560−37%','=352,8'],
  ['100+20%','=120'],
  ['150×20%','=30'],
  ['2 1/2×4','=10'],
  ['1/2÷3/4','≈0,66666666667'],
  ['2/3²','≈0,22222222222'],
  ['2 1','!Trūkst saucēja. Raksti 2 1/2 vai bez veselā 1/3.'],
  ['2 1/2²','!Jauktu skaitli liec iekavās: (2 1/2)².'],
  ['√2/2','≈0,70710678119'],
  ['1/0','!Ar nulli dalīt nedrīkst.'],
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
test('A new sign replaces the last one and only a minus can start a number',()=>{
  for(const [old,sign,expected] of [
    ['5+','×','5'],['5×','+','5'],['5+','−','5'],['5−','−','5'],['5×','−','5×'],['5×−','−','5×'],['5×−','+','5'],['5÷','÷','5'],
    ['','−',''],['','×',null],['−','+',null],['2×(','−','2×('],['2×(','÷',null],['2^','−','2^'],['2^','×',null],
    ['7','+','7'],['(2+3)','×','(2+3)'],['5+','3','5+'],['5+','(','5+']
  ])assert.equal(beforeSign(old,sign),expected,old+' '+sign);
});
test('Both calculators agree on ordinary arithmetic',()=>{
  let seed=7;const next=n=>(seed=seed*48271%2147483647)%n;
  const run=(work,text)=>{try{const r=work(text);return r.value+r.approx}catch(error){return error.message}};
  for(let i=0;i<1500;i++){
    const n=()=>next(60),o=()=>'+−×÷'[next(4)];
    const text=n()+o()+n()+o()+'('+n()+o()+n()+')'+o()+n();
    const got=run(calculateMore,text);
    // The full calculator writes very small answers as 4,07 × 10⁻⁵ instead of 0,00004.
    if(!got.includes('10^('))assert.equal(got,run(calculate,text),text);
  }
});
test('Exact forms, mixed numbers and notes',()=>{
  for(const [text,exact,mixed='',note=''] of [['1/2+4/5','⟦13¦10⟧','1 ⟦3¦10⟧'],['√(4/9)','⟦2¦3⟧'],['√(1/2)','⟦√2¦2⟧'],['√(12)','2√3'],
    ['√(9/2)','⟦3√2¦2⟧'],['sin(60)','⟦√3¦2⟧'],['2π÷4','⟦π¦2⟧'],['1÷4',''],['2÷3','⟦2¦3⟧'],['560−37%','','','37% no 560 = 207,2']]){
    const r=schoolMath.calculate(text);assert.deepEqual([r.exact,r.mixed,r.note],[exact,mixed,note],text);
  }
});
test('Worked steps follow the order of operations',()=>{
  const lines=(text,x)=>schoolMath.steps(text,{x}).map(l=>l.sign+schoolMath.flat(l.text)).join(' ');
  assert.equal(lines('2+3×4²'),'2+3×4² =2+3×16 =2+48 =50');
  assert.equal(lines('1/2+4/5'),'1/2+4/5 =5/10+8/10 =13/10 =1 3/10 =1,3');
  assert.equal(lines('1/2÷3/4'),'1/2÷3/4 =1/2×4/3 =1×4/2×3 =4/6 =2/3 ≈0,66666666667');
  // Under ÷ a product such as 2√2 or 2π keeps its brackets, and so does a negative number after a sign.
  assert.equal(lines('√(8)÷√(18)'),'√(8)÷√(18) =√(4×2)÷√(9×2) =2√(2)÷(3√(2)) =2/3 ≈0,66666666667');
  assert.equal(lines('5÷(2π)'),'5÷(2π) ≈0,79577471546');
  assert.equal(lines('5−(−3)÷√(8)'),'5−(−3)÷√(8) =5−(−3)÷√(4×2) =5−(−3)÷(2√(2)) =5−(−3√(2)/4) ≈6,06066017178');
  assert.equal(lines('560−37%'),'560−37% =560−207,2 =352,8');
  // This fits the 100-character input but needs more than 40 reductions.
  const sum=schoolMath.steps(Array(42).fill('1').join('+'));
  assert.equal(sum.length,42);
  assert.equal(sum.at(-1).text,'42');
  assert.equal(lines('x²−3x+2','−4'),'x²−3x+2 =(−4)²−3×(−4)+2 =16−3×(−4)+2 =16−(−12)+2 =28+2 =30');
  // Zero times a rounded number is still a number, not a missing one.
  assert.equal(lines('1/2+0×³√(3)'),'1/2+0×³√(3) ≈1/2+0×1,4422 ≈1/2+0 ≈1/2 ≈0,5');
  // A power of ten under ÷ needs brackets, and a small rounded number keeps enough digits for the next line.
  assert.equal(lines('6÷0,003³'),'6÷0,003³ =6÷3³/1000³ =6÷(2,7×10^(−8)) ≈222222222,22222222');
  assert.equal(lines('cos(24)÷sin(2)²'),'cos(24)÷sin(2)² ≈0,9135÷0,0349² ≈0,9135÷0,001218 ≈750,052796719');
  assert.deepEqual({...schoolMath.signSlip('5+−3²')}.meant,'(−3)²');
  assert.equal(schoolMath.signSlip('|5|−3²'),null);
  assert.equal(schoolMath.signSlip('5−3²'),null);
});
test('Another reading is offered with the same signs and only other brackets',()=>{
  const meant=text=>{const slip=schoolMath.signSlip(text);return slip&&[slip.meant,slip.text]};
  for(const [text,...want] of [
    ['−3²+1 1/2','(−3)²','(−3)²+1 1/2'],['2π²','(2π)²','(2π)²'],['5−1/2e³','(1/2e)³','5−(1/2e)³'],['−2π²','(−2π)²','(−2π)²'],
    ['2^2π','2^(2π)','2^(2π)'],['e^−2x+1','e^(−2x)','e^(−2x)+1'],['sin(30²)','sin(30)²','sin(30)²'],
    ['sin(30²+cos(30²))','sin(30)²','sin(30)²+cos(30²)'],['2×tg(π÷4²)×3','tg(π÷4)²','2×tg(π÷4)²×3'],
    [',5π²','(,5π)²','(,5π)²'],['2^,5π','2^(,5π)','2^(,5π)'],['2^1 1/2π','2^(1 1/2π)','2^(1 1/2π)']
  ])assert.deepEqual(meant(text),want,text);
  // The alternative can move parentheses, never a decimal comma or the space in a mixed number.
  for(const s of ['−3²+1 1/2',',5π²','2^,5π','2^1 1/2π','2^2x','sin(30²+cos(30²))']){
    const {text}=schoolMath.signSlip(s);
    assert.equal(text.replace(/[()]/g,''),s.replace(/[()]/g,''));
    assert.doesNotThrow(()=>schoolMath.calculate(text,{x:'1'}),s);
  }
  for(const text of ['−2^(2π)','2^(2π)','2^3²','2x²','π²','sin(30)²','sin(x²)','√(9²)','tg(2²)³'])assert.equal(meant(text),null,text);
});
test('The other angle unit is offered only when it was probably meant',()=>{
  const other=(text,radians=false,x)=>schoolMath.otherUnit(text,{radians,x});
  for(const text of ['sin(π)','cos(π/3)','tg(2π×50×0,02)'])assert.deepEqual([other(text),other(text,true)],['RAD',''],text);
  for(const text of ['sin(30)','1+cos(60×2)'])assert.deepEqual([other(text),other(text,true)],['','DEG'],text);
  for(const text of ['sin(1)','5×π','sin(0,5×180÷π)','sin(tg⁻¹(π))','lg(100)'])assert.deepEqual([other(text),other(text,true)],['',''],text);
  assert.deepEqual([other('sin(x)',false,'π/2'),other('sin(x)',true,'30')],['RAD','DEG']);
  // An explicit conversion still counts when the original angle contained π or the factor comes first.
  for(const t of ['sin(π×180÷π)','cos(π÷2×180÷(π))','sin(180÷π×π)','sin(π÷2×(180÷π))'])
    assert.deepEqual([other(t),other(t,true)],['',''],t);
});
test('An angle in degrees carries its unit, also in the last step',()=>{
  const unit=(text,radians=false)=>schoolMath.calculate(text,{radians}).unit;
  for(const text of ['sin⁻¹(0,5)','−tg⁻¹(1)','90−sin⁻¹(0,8)','2×tg⁻¹(1)'])assert.deepEqual([unit(text),unit(text,true)],['°',undefined],text);
  for(const text of ['sin(sin⁻¹(0,5))','sin⁻¹(0,5)×π÷180','tg⁻¹(1)÷tg⁻¹(1)','30'])assert.equal(unit(text),undefined,text);
  assert.deepEqual(Array.from(schoolMath.steps('90−sin⁻¹(0,5)').filter(s=>!s.why),s=>s.sign+s.text),['90−sin⁻¹(0,5)','=90−30','=60°']);
  assert.equal(schoolMath.calculate('sin⁻¹(0,5)').carry,'30');
});
test('A text that cannot be read names what is missing',()=>{
  for(const [text,want] of [
    ['5+','Pēc + trūkst skaitļa.'],['(5×)+2','Pēc × trūkst skaitļa.'],['5+×3','Starp + un × trūkst skaitļa.'],['×3','Pirms × trūkst skaitļa.'],['5+²','Pirms ² trūkst skaitļa.'],
    ['7/','Trūkst saucēja.'],['1 2/','Trūkst saucēja.'],['/3','Trūkst skaitītāja.'],['2^','Trūkst kāpinātāja.'],['2^+3','Trūkst kāpinātāja.'],
    ['2+3)×4','Iekava ) ir lieka: tai nav pāra.'],['()','Iekavās trūkst skaitļa.'],['8×³√()','Zem saknes trūkst skaitļa.'],['sin()','Pēc sin trūkst skaitļa.'],['|','Modulī trūkst skaitļa.'],
    ['3,,5','Skaitlī ir divi komati.'],['4,5,6','Skaitlī ir divi komati.'],['5,','Pēc komata trūkst cipara.'],['π3','Pirms 3 trūkst darbības zīmes.'],
    ['2 3','Trūkst saucēja. Raksti 2 1/2 vai bez veselā 1/3.'],['sqrt(9)','Sakni raksti ar taustiņu √.'],['2pi','Pī raksti ar taustiņu π.'],['abc','Kalkulators nepazīst «abc».'],['xe+','Pēc + trūkst skaitļa.'],['xsin()','Pēc sin trūkst skaitļa.']
  ])assert.throws(()=>schoolMath.calculate(text),{message:want},text);
});
test('Twelve digits, at least eight decimals for exact arithmetic, and no tail after a rounded answer',()=>{
  for(const [text,value,approx=true] of [['1÷3','0,33333333333'],['1000÷3','333,333333333'],['1000000÷3','333333,33333333'],['1÷512','0,001953125',false],
    ['√(27)','5,19615242271'],['³√(9)','2,08008382305'],['e^(20)','485165195,40979'],['12345678×0,00000001','0,12345678',false]]){
    const r=schoolMath.calculate(text);assert.deepEqual([r.value,r.approx],[value,approx],text);
  }
  assert.equal(calculate('1000÷3').value,'333,333333333');
  assert.equal(schoolMath.calculate('1,44224957031³',{soft:true}).value,'3');
  assert.equal(schoolMath.calculate('sin⁻¹(0,34202014333)',{soft:true}).value,'20');
});
test('No regular expression needs a look-behind, which iOS before 16.4 cannot read',()=>{
  for(const f of ['math.js','calculator.js','laboratory.js'])assert.doesNotMatch(fs.readFileSync(path.resolve(__dirname,'../src/calculator',f),'utf8'),/\(\?<[=!]/,f);
});
test('Complex numbers: exact parts, the usual rules and school notation',()=>{
  const answer=text=>{const r=schoolMath.calculate(text,{complex:true});return [r.exact||r.value,r.complex?Array.from(r.complex):null]};
  for(const [text,value,parts] of [
    ['√(−4)','2i',['0','2']],['i²','−1'],['2×i²','−2'],['(2i)²','−4'],['(1+2i)×(3−i)','5+5i',['5','5']],['(1+i)÷(1−i)','i',['0','1']],['6÷2i','−3i',['0','−3']],
    ['√(2i)','1+i',['1','1']],['2i√(2i)','−2+2i',['−2','2']],['|3+4i|','5'],['(1+i)^(−2)','−0,5i',['0','−0,5']],['e^(iπ)','−1'],['³√(−8)','−2'],['3+4i−4i','3'],['√(−1/4)','⟦1¦2⟧i',['0','0,5']]
  ])assert.deepEqual(answer(text),[value,parts??null],text);
  assert.throws(()=>schoolMath.calculate('1÷(i−i)',{complex:true}),/nulli/);
  // A large real part cannot make a smaller imaginary component disappear (or vice versa).
  assert.deepEqual(answer('(10^14+ei)−10^14'),answer('ei'));
  assert.deepEqual(answer('(e+10^14×i)−10^14×i'),answer('e'));
  assert.equal(answer('1÷(10^14+ei)')[1][1].startsWith('−'),true);
  // Two nearly equal terms leave only a rounding error. It is not a part of the answer: these are school checks.
  for(const [text,value] of [['(³√(i))³','i'],['(³√(2i))^6','−4'],['(e^(iπ÷7))^7','−1'],['(e^(2iπ÷5))^10','1'],['(e^(iπ÷99))^99','−1'],
    ['(cos(10)+i×sin(10))^18','−1'],['(cos(40)+i×sin(40))×(cos(50)+i×sin(50))','i'],['(³√(1000i))³','1000i'],
    ['1+e^(2iπ÷7)+e^(4iπ÷7)+e^(6iπ÷7)+e^(8iπ÷7)+e^(10iπ÷7)+e^(12iπ÷7)','0']
  ])assert.deepEqual(answer(text),[value,/i/.test(value)?['0',value.slice(0,-1)||'1']:null],text);
  assert.equal(schoolMath.calculate('(e^(iπ÷7)+e^(−iπ÷7))÷2',{complex:true}).value,schoolMath.calculate('cos(π÷7)',{radians:true}).value);
  // Going on from a rounded answer: ³√(i) ≈ 0,86602540378+0,5i, and its cube is i again.
  const going=text=>schoolMath.calculate(text,{complex:true,soft:true}).value;
  assert.equal(going('(0,86602540378+0,5i)³'),'i');assert.equal(going('(1,09112363597+0,62996052495i)^6'),'−4');
  assert.equal(going('(1,67414922804+0,89597747613i)²−2'),'3i');
  // A small part that was really typed stays.
  assert.equal(going('(1,67414922804+10^(−12)×i)+1'),'2,674149228+10^(−12)i');
  // Neither underflow nor overflow of a Number means that two exact terms cancel.
  assert.equal(going('(1+10^(−325)×i)+2'),'3+10^(−325)i');
  assert.equal(going('(1+10^400×i)+2'),'3+10^(400)i');
  assert.equal(going('10^(−400)×i−3×10^(−401)×i'),'7×10^(−401)i');
  assert.equal(going('10^400×i−10^400×i+10^390×i'),'10^(390)i');
  // Continue with the wider tolerance only for this calculation, then use full precision again.
  const near='(1+i)−0,99999999999i';
  assert.equal(going(near),'1');
  assert.equal(schoolMath.calculate(near,{complex:true}).value,'1+10^(−11)i');
  assert.equal(going('(1+i)−0,99999999i'),'1+10^(−8)i');
  assert.equal(schoolMath.steps(near,{complex:true}).filter(s=>!s.why).at(-1).text,'1+10^(−11)i');
  assert.equal(schoolMath.calculate('sin⁻¹(0,5)+i',{complex:true}).unit,undefined);
  assert.equal(schoolMath.steps('sin⁻¹(0,5)+i',{complex:true}).filter(s=>!s.why).at(-1).text,'30+i');
  // As in 2^2π, only the digit is raised unless brackets include the letter.
  assert.deepEqual(answer('2^2i'),['4i',['0','4']]);
  assert.deepEqual(answer(schoolMath.signSlip('2^2i',true).text),answer('2^(2i)'));
  assert.notDeepEqual(answer('2^2i'),answer('2^(2i)'));
});
test('Without the switch nothing changes: i is refused and a root of a negative number keeps its message',()=>{
  assert.throws(()=>schoolMath.calculate('2i'),/i vēl nav ieslēgts/);
  assert.throws(()=>schoolMath.calculate('√(−4)'),{message:'No negatīva skaitļa kvadrātsakni izvilkt nevar.'});
  assert.equal(schoolMath.calculate('³√(−8)').value,'−2');
  for(const text of ['2+3×4','√(8)','sin(30)','1/2+4/5','2^(−3)'])assert.equal(schoolMath.calculate(text,{complex:true}).value,schoolMath.calculate(text).value,text);
});
test('A step that is not obvious says why it is so',()=>{
  const why=(text,complex=true)=>Array.from(schoolMath.steps(text,{complex})).filter(s=>s.why).map(s=>s.text);
  assert.deepEqual(why('√(9)',false),['3² = 9']);
  assert.deepEqual(why('√(−1)'),['i² = −1']);
  for(const [text,...want] of [
    ['√(2i)','(1+i)² = 1+2i+i² = 2i'],['√(−4)','(2i)² = 4×i² = −4'],['2×i²','i² = −1'],['³√(−8)','(−2)³ = −8'],['lg(1000)','10³ = 1000'],['sin⁻¹(0,5)','sin(30°) = 0,5'],['2+3']
  ])assert.deepEqual(why(text),want,text);
});
test('Questions for i, for the sine of a negative angle and after a finished power',()=>{
  const slip=(text,settled='')=>{const s=schoolMath.signSlip(text,true,settled);return s&&[s.meant,s.text]};
  for(const [text,...want] of [['2i²','(2i)²','(2i)²'],['5−2i³','(2i)³','5−(2i)³'],['e^2i','e^(2i)','e^(2i)'],['sin(−30²)','sin(−30)²','sin(−30)²'],['sin((−30)²)','sin(−30)²','sin(−30)²'],['−,5²','(−,5)²','(−,5)²'],['sin(,5²)','sin(,5)²','sin(,5)²']])
    assert.deepEqual(slip(text),want,text);
  assert.equal(schoolMath.signSlip('2i²'),null);
  assert.equal(slip('sin(3²)+1','sin(3²)'),null);
  assert.deepEqual(slip('sin(3²)+sin(30²)','sin(3²)'),['sin(30)²','sin(3²)+sin(30)²']);
  assert.deepEqual(slip('1i²+2i²'),['(2i)²','1i²+(2i)²']);
  assert.deepEqual(slip('−2^3+(−3²)'),['(−3)²','−2^3+((−3)²)']);
});
test('A power in front of a root is never written like a cube root',()=>{
  const first=text=>schoolMath.steps(text)[0].text;
  assert.equal(first('2^(√(4))√(9)'),'2^(√(4))×√(9)');
  assert.deepEqual(['180³√(5)','180²√(5)','2^(4)√(9)','2√(9)','180×³√(5)'].map(first),['180³×√(5)','180²×√(5)','2^(4)×√(9)','2√(9)','180×³√(5)']);
});

test('A number beyond the range of the calculator is named, never written as Infinity',()=>{
  const outcome=(text,options)=>{try{return schoolMath.calculate(text,options).value}catch(error){return error.message}};
  const large='Skaitlis ir par lielu.';
  for(const text of ['π×10^300×10^300','√(2)×10^400','√(200!)','ln(200!)','³√(10^900)'])assert.equal(outcome(text),large,text);
  for(const text of ['(π×10^300×i)×10^300','√(10^400×i)','|10^400×i|','√(−10^400)','(10^400+πi)×π'])assert.equal(outcome(text,{complex:true}),large,text);
  // Below the range there is nothing left to show, as with e^(−800).
  for(const text of ['e^(−800)','π÷10^400','√(2)×10^(−400)'])assert.equal(outcome(text),'0',text);
  // A tiny symbolic part rounds to zero on screen, but scaling it back must recover the original value.
  const tiny=schoolMath.calculate('(π÷10^400)×i',{complex:true});
  assert.equal(tiny.value,'0');
  assert.equal(tiny.approx,true);
  for(const factor of ['π','√(2)']){
    const part='('+factor+'÷10^400)';
    assert.equal(outcome(part+'÷'+part),'1');
    assert.equal(outcome('('+part+'+0)×10^400'),outcome(factor));
    assert.equal(outcome(part+'×i×10^400',{complex:true}),outcome(factor+'×i',{complex:true}));
  }
  // Exact numbers have no such limit.
  assert.deepEqual(['10^400','|10^400|','10^(−400)','10^400÷10^399'].map(text=>outcome(text)),['10^(400)','10^(400)','10^(−400)','10']);
  assert.equal(outcome('(10^200×i)^2',{complex:true}),'−10^(400)');
});

test('A power takes back a root of its own degree exactly, and only then',()=>{
  const result=(text,options)=>schoolMath.calculate(text,options),complex={complex:true};
  const sign=(text,options)=>{const r=result(text,options);return (r.approx?'≈ ':'= ')+r.value};
  // Without i as well: the rounded value of the root is not needed.
  assert.deepEqual(['(³√(5))³','(³√(−5))³','(⁵√(7))^5','(³√(5))^6','(³√(5))^(−3)','((³√(5))³)²','2(³√(7))³'].map(text=>sign(text)),['= 5','= −5','= 7','= 25','= 0,2','= 25','= 14']);
  assert.deepEqual(['(³√(i))³','(³√(525i))³','(⁵√(1025i))^5','(³√(i))^6','(³√(³√(i)))^9','(³√(i))^(1+2)','(⁴√(1+2i))^4'].map(text=>sign(text,complex)),['= i','= 525i','= 1025i','= −1','= i','= i','= 1+2i']);
  // The other way round the principal root may be another number.
  assert.equal(sign('√((−3)²)'),'= 3');assert.equal(sign('⁴√((1+2i)^4)',complex),'= 2−i');
  assert.equal(sign('³√((2i)³)',complex),'≈ 1,73205080757−i');
  // ³√(−64) is −4 here, but the square of the sixth root is 2+2√3i.
  assert.equal(sign('(⁶√(−64))²',complex),'≈ 2+3,46410161514i');
  // Only the reduced power needs to fit. A negative real radicand must still be rejected for even roots.
  assert.equal(sign('(√(2))^62'),'= 2147483648');
  assert.equal(sign('(³√(10^400))³'),'= 10^(400)');
  assert.equal(sign('(³√(−10^(−400)))³'),'= −10^(−400)');
  assert.throws(()=>result('(√(−10^(−400)))²'),/No negatīva skaitļa/);
  assert.equal(sign('(√(−10^(−400)))²',complex),'= −10^(−400)');
  assert.throws(()=>result('(√(³√(−5)))^6'),/No negatīva skaitļa/);
  assert.equal(sign('(³√(5))^0'),'= 1');
  assert.throws(()=>result('(³√(0))^0'),/nav noteikts/);
  // Close to a whole number is not the same as equal to it, and what is rounded inside stays rounded.
  assert.match(sign('1,70997594668³'),/^≈ 5|^≈ 4,9999/);assert.match(sign('(0,86602540378+0,5i)³',complex),/^≈/);
  assert.equal(result('(³√(ln(2)))³').approx,true);assert.equal(result('(³√(5)+1)³').approx,true);
  // What could not be worked out before still cannot.
  assert.throws(()=>result('(√(−4))²'),/No negatīva skaitļa/);assert.throws(()=>result('(³√(0))^(−3)'),/Ar nulli/);
  const lines=(text,options)=>[...schoolMath.steps(text,options)].map(s=>(s.why?'jo ':s.sign)+s.text);
  assert.deepEqual(lines('(³√(525i))³',complex),['(³√(525i))³','=525i','jo ³√(525i) ir skaitlis, kura kubs ir 525i']);
  assert.deepEqual(lines('(³√(i))^6',complex),['(³√(i))^(6)','=i²','jo ³√(i) ir skaitlis, kura kubs ir i','=−1','jo i² = −1']);
  assert.deepEqual(lines('(√(4))²'),['(√(4))²','=2²','jo 2² = 4','=4']);
  assert.equal(lines('(√(2))^62').at(-1),'=2147483648');
  assert.equal(lines('(³√(10^400))³').find(l=>l==='=10^(400)'),'=10^(400)');
});

test('A very small number keeps its sign, and no answer calls it too large',()=>{
  const complex={complex:true},shown=(text,options)=>{try{const r=schoolMath.calculate(text,options);return (r.approx?'≈ ':'= ')+r.value}catch(e){return e.message}};
  // 10^(−400) is zero as a double, but it is an exact number here.
  assert.deepEqual(['−10^(−400)','|−10^(−400)|','2×(−10^(−400))','1−10^(−400)−1'].map(text=>shown(text)),['= −10^(−400)','= 10^(−400)','= −2×10^(−400)','= −10^(−400)']);
  assert.match(shown('√(−10^(−400))'),/No negatīva skaitļa/);
  assert.deepEqual([...schoolMath.steps('|−10^(−400)|')].map(s=>s.text),['|−10^(−400)|','10^(−400)']);
  for(const text of ['lg(10^(−400))','ln(π÷10^400)'])assert.equal(shown(text),'Skaitlis ir par mazu.',text);
  for(const text of ['ln(0)','lg(−10^(−400))','ln(−1)'])assert.equal(shown(text),'Logaritms ir tikai pozitīviem skaitļiem.',text);
  // The same as √(π÷10^400). The squares of the parts do not fit, the root does.
  assert.equal(shown('√(π÷10^400)'),'≈ 0');assert.equal(shown('√((π÷10^400)×i)',complex),'≈ 0');
  assert.equal(shown('√(2×10^200×i)',complex),'≈ 10^(100)+10^(100)i');assert.equal(shown('√(2×10^(−200)×i)',complex),'≈ 10^(−100)+10^(−100)i');
  // The root fits even when the sum r + |x| or the modulus itself would overflow.
  for(const [text,value] of [['√(10^308+i)','10^(154)+5×10^(−155)i'],['√(−10^308−i)','5×10^(−155)−10^(154)i'],
    ['√(12×10^307+16×10^307×i)','1,26491106×10^(154)+6,32455532×10^(153)i']]){
    assert.equal(shown(text,complex),'≈ '+value,text);
    assert.equal(schoolMath.steps(text,complex).at(-1).text,value,text);
  }
  // With the smallest nonzero floating-point input, halving first would give zero.
  const parts=schoolMath.calculate('√(10^(−308)×ln(2)×10^(−15)×i)',complex).complex;
  assert.equal(parts[0],parts[1]);assert.match(parts[0],/10\^\(−162\)$/);
  assert.equal(shown('|10^200×i|',complex),'≈ 10^(200)');assert.equal(shown('√(10^400×i)',complex),'Skaitlis ir par lielu.');
});

test('A single root of an exact number goes on as that root, anything else as before',()=>{
  const on=(text,options)=>{const r=schoolMath.calculate(text,options);return [r.carry,!!r.kept]},complex={complex:true};
  for(const [text,carry,options] of [['³√(5)','³√(5)'],['³√(2+3)','³√(5)'],['³√(−7)','³√(−7)'],['³√(1/3)','³√(1/3)'],['³√(0,2)','³√(0,2)'],['√(√(5))','√(√(5))'],['√(1234567)','√(1234567)'],['³√(x)','³√(7)',{x:'7'}],
    ['³√(525i)','³√(525i)',complex],['⁵√(1+2i)','⁵√(1+2i)',complex]])assert.deepEqual(on(text,options),[carry,true],text);
  // An exact answer needs no root, a rounded number inside stays rounded, and so does a longer expression.
  for(const [text,carry,options] of [['√(5)','√(5)'],['³√(8)','2'],['³√(ln(2))','0,8849970445'],['³√(5)+1','2,70997594668'],['√(√(√(5)))','1,22284454499'],['³√(−2+2i)','1+i',complex],['³√(5)','1,709975947',{soft:true}]])assert.deepEqual(on(text,options),[carry,false],text);
});

test('The note about the values of a root describes the answer, not a step on the way',()=>{
  const note=text=>schoolMath.calculate(text,{complex:true}).note;
  assert.equal(note('³√(i)'),'Šai saknei ir 3 dažādas vērtības. Te ir galvenā no tām.');
  assert.equal(note('²¹√(i)'),'Šai saknei ir 21 dažāda vērtība. Te ir galvenā no tām.');
  for(const text of ['(³√(i))³','(³√(525i))³','(³√(−2+2i))³'])assert.equal(note(text),'Visas trīs kubsaknes, kāpinot kubā, dod šo pašu skaitli.',text);
  assert.equal(note('(⁵√(1025i))^5'),'Visas 5. pakāpes saknes, kāpinot 5. pakāpē, dod šo pašu skaitli.');
  assert.equal(note('(³√(i))^6'),'Visas trīs kubsaknes, kāpinot 6. pakāpē, dod šo pašu skaitli.');
  // (³√(³√i))³ is ³√i again.
  assert.equal(note('(³√(³√(i)))³'),note('³√(i)'));
  assert.equal(note('(√(³√(i)))²'),note('³√(i)'));
  assert.equal(note('(³√(³√(i)+³√(2i)))^6'),'Aprēķinā izmantotas galvenās saknes.');
  assert.equal(note('(³√(i))^(1+2)'),note('(³√(i))³'));
  for(const text of ['³√(i)+5','(³√(i))²','|³√(i)|'])assert.equal(note(text),'Aprēķinā izmantota galvenā sakne.',text);
  assert.equal(note('³√(i)×³√(2i)'),'Aprēķinā izmantotas galvenās saknes.');
  for(const text of ['(³√(i))³+5','(³√(5))³','√(2i)','³√(−8)'])assert.equal(note(text),'',text);
  assert.match(note('560−37%'),/^37% no 560/);
});
