const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Evaluate the shipped catalogue without the workshop, browser or DOM.
const code = fs.readFileSync(path.join(__dirname,'../src/skills/practice-skills.js'),'utf8');
const {practiceSkills, skillsById, connectSkills} =
  vm.runInNewContext(code + '\n({practiceSkills, skillsById, connectSkills})');

test('All 25 skills have routes, explanations and distinct, resolvable links', () => {
  assert.equal(practiceSkills.length,25);
  for (const skill of practiceSkills) {
    assert.match(skill.href,/^#.+/);
    assert.ok(skill.target && skill.name && skill.note.trim(),skill.id);
    for (const edge of [...skill.before,skill.next,skill.related].filter(Boolean)) {
      assert.ok(edge.why.trim() && skillsById.has(edge.id),skill.id + ' → ' + edge.id);
    }
    if (skill.afterSuccess) assert.ok(skill.next,skill.id);
  }
  for (const [from,to] of [
    ['quadratic.read-roots','polynomial.roots'],
    ['polynomial.roots','rational.roots-and-domain'],
    ['running.pace','running.climb'],
    ['running.week','running.reserve']
  ]) {
    const source = skillsById.get(from);
    assert.ok([source.next,source.related].some(edge=>edge?.id===to),from);
    assert.notEqual(source.family,skillsById.get(to).family);
  }
  assert.equal(skillsById.get('running.reserve').before.length,0);
  assert.equal(skillsById.get('quadratic.read-roots').before.length,0);
  const chain = [];
  for (let id='polynomial.value'; id; id=skillsById.get(id).next?.id) {
    assert.ok(!chain.includes(id),id);
    chain.push(id);
  }
  assert.deepEqual(chain,['polynomial.value','polynomial.roots','polynomial.multiplicity',
    'polynomial.behavior','polynomial.construction']);
});

test('Reject duplicate IDs and links, self links, missing IDs and prerequisite loops',()=>{
  const edge = id=>({id,why:'reason'});
  function check(a,b,c,ids=['A','B','C']) {
    return connectSkills(ids.map(id=>({id,href:'#'+id})),
      [a,b,c].map((links,i)=>({id:ids[i],note:'intro',...links})));
  }
  assert.throws(()=>check({},{},{},['A','B','A']),/Duplicate.*A/);
  assert.throws(()=>check({before:[edge('B')],next:edge('B')}),/A → B/);
  assert.throws(()=>check({related:edge('A')}),/A → A/);
  assert.throws(()=>check({next:edge('missing-id')}),/missing-id/);
  assert.throws(()=>check({before:[edge('B')]},{before:[edge('C')]},{before:[edge('A')]}),
    /A → B → C → A/);
  assert.doesNotThrow(()=>check({related:edge('B')},{related:edge('A')}));
});
