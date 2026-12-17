// A null range follows the available levels as the other filters change.
// Keep an explicit interval through an empty search and clip it to actual levels.
function catalogueRange(skills, selection) {
  const levels = [...new Set(skills.map(skill => skill.difficulty))].sort((a,b) => a-b);
  const matches = selection && levels.filter(n => n >= selection[0] && n <= selection[1]);
  const reset = !!(levels.length && matches && !matches.length);
  const bounds = matches?.length ? matches : levels;
  return {levels, from:bounds[0], to:bounds.at(-1), reset};
}

function labelGuidedLink(link) {
  const note = skillPicker.dataset.mode === 'answer' ? '. Atvērsies režīmā «Risini pats».' : '';
  link.setAttribute('aria-label',link.dataset.guidedLabel + note);
}

function setCatalogueMode(mode) {
  if (skillPicker.dataset.mode === mode) return;
  skillPicker.dataset.mode = mode;
  for (const link of skillPicker.querySelectorAll('[data-guided-label]')) labelGuidedLink(link);
}

const catalogueItems = [...practiceSkills,...linearActivities];
function setupSkillCatalogue() {
  const byId = id => document.getElementById('skill-' + id);
  const search = byId('search'), group = byId('group'), sort = byId('sort');
  const from = byId('from'), to = byId('to'), results = byId('results');
  const filters = {family:'Funkcijas veids', subjects:'Mācību joma', contexts:'Praktiskais lietojums', types:'Uzdevuma veids'};
  const categories = Object.keys(filters);
  const noContext = 'Bez praktiska konteksta';
  const collator = new Intl.Collator('lv');
  const selected = new Map();
  // Keep browsing choices separate from temporary changes to search results.
  const browsingExpansion = new Map();
  let expansion = browsingExpansion;
  const searchText = new WeakMap();
  let interval = null, renderedFamily;

  function normalize(text) {
    return text.toLocaleLowerCase('lv').normalize('NFD').replace(/\p{M}/gu,'');
  }

  function tags(skill, key) {
    if (key === 'family') return [familyNames.get(skill.family)];
    if (key === 'difficulty') return [difficultyText(skill)];
    if (key === 'contexts' && !skill.contexts.length) return [noContext];
    return skill[key];
  }
  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  for (const key of categories) {
    const panel = element('details'), summary = element('summary',filters[key]);
    const choices = new Set(), caption = element('span');
    selected.set(key,choices);
    panel.dataset.filter = key;
    summary.append(caption);
    panel.append(summary);
    const values = [...new Set(catalogueItems.flatMap(skill => tags(skill,key)))];
    if (key !== 'family') values.sort(collator.compare);
    for (const value of values) {
      const label = element('label'), box = element('input');
      box.type = 'checkbox';
      box.value = value;
      box.addEventListener('change', () => {
        if (box.checked) choices.add(value);
        else choices.delete(value);
        caption.textContent = [...choices].join(', ');
        render();
      });
      label.append(box,value);
      panel.append(label);
    }
    byId('filters').append(panel);
  }

  function matches(skill, terms) {
    for (const key of categories) {
      const choices = selected.get(key), values = tags(skill,key);
      if (choices.size && !values.some(value => choices.has(value))) return false;
    }
    if (!terms.length) return true;
    if (!searchText.has(skill)) {
      const fields = [skill.name, difficultyText(skill), ...categories.flatMap(key => tags(skill,key)),
        ...(skill.keywords || [])];
      searchText.set(skill, normalize(fields.join(' ')));
    }
    const text = searchText.get(skill);
    return terms.every(term => text.includes(term));
  }

  function setBounds({levels,from:low,to:high}) {
    byId('range').hidden = levels.length < 2;
    const single = byId('single');
    single.hidden = levels.length !== 1;
    single.textContent = single.hidden ? '' : difficultyText({difficulty:low});
    for (const select of [from,to]) {
      // Retain the focused control while adjusting the list of options.
      const options = levels.length > 1 ? levels : [];
      if (select.length !== options.length || options.some((n,i) => +select.options[i].value !== n))
        select.replaceChildren(...options.map(n => new Option(n,n)));
      if (options.length) select.value = select === from ? low : high;
    }
  }

  function list(skills) {
    const ul = element('ul');
    for (const skill of skills) {
      const item = element('li'), link = element('a');
      link.href = skill.href;
      const title = familyNames.get(skill.family) + ' · ' + skill.name;
      link.append(element('span',skill.difficulty + '/10'),' ' + title);
      link.setAttribute('aria-label',difficultyText(skill) + ' ' + title);
      if (skill.scene) {
        const badge=element('small','Izpēte');
        badge.className='explore-badge';
        link.append(' ',badge);
        link.setAttribute('aria-label',link.getAttribute('aria-label')+'. Izpēti funkciju.');
      } else if (!supportsShortAnswer(skill)) {
        const badge = element('small','→ Risini pats');
        badge.className = 'guided-badge';
        link.append(badge);
        link.dataset.guidedLabel = link.getAttribute('aria-label');
        labelGuidedLink(link);
      }
      link.addEventListener('click',event=>{
        if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        const mode = skillPicker.dataset.mode;
        // Keep shared links unchanged. Only this history entry remembers short mode.
        const state = mode === 'answer' && supportsShortAnswer(skill) ? {answerSkill:skill.id} : null;
        if (location.hash === skill.href) history.replaceState(state,'',skill.href);
        else history.pushState(state,'',skill.href);
        if (skill.scene) openLinearActivity(skill);
        else openPracticeSkill(skill,mode);
      });
      item.append(link);
      ul.append(item);
    }
    return ul;
  }

  function render() {
    renderedFamily = workshop.dataset.family;
    const active = [...selected.values()].flatMap(values => [...values]);
    if (group.value !== 'family') active.push('Grupēt pēc: ' + group.selectedOptions[0].text);
    if (sort.value !== 'course') active.push('Kārtot: ' + sort.selectedOptions[0].text);
    byId('active').textContent = active.join(' · ');
    const query = normalize(search.value).split(/\s+/).filter(Boolean);
    const eligible = catalogueItems.filter(skill => matches(skill,query));
    const range = catalogueRange(eligible,interval);
    if (range.reset) interval = null;
    setBounds(range);
    // Always sort a fresh array. The next-skill links use the original order.
    const found = eligible.filter(s => s.difficulty >= range.from && s.difficulty <= range.to);
    if (sort.value === 'name') found.sort((a,b) => collator.compare(a.name,b.name));
    if (sort.value === 'asc') found.sort((a,b) => a.difficulty-b.difficulty);
    if (sort.value === 'desc') found.sort((a,b) => b.difficulty-a.difficulty);
    byId('count').textContent = 'Vingrinājumi ' + found.length + ' no ' + catalogueItems.length;
    const message = byId('message');
    message.textContent = !found.length ? 'Nav atrasts neviens vingrinājums. Maini atlasi vai notīri filtrus.' :
      range.reset ? 'Izvēlētajā intervālā nav vingrinājumu. Rādām visas pieejamās grūtības pakāpes.' : '';
    message.hidden = !message.textContent;
    byId('actions').hidden = !found.length || group.value === 'all';
    results.replaceChildren();
    if (group.value === 'all') {
      results.append(list(found));
      return;
    }

    // Count before grouping. One exercise may belong to several subjects.
    const groups = new Map();
    for (const skill of found) {
      for (const label of new Set(tags(skill,group.value))) {
        if (!groups.has(label)) groups.set(label,[]);
        groups.get(label).push(skill);
      }
    }
    const names = [...groups.keys()];
    if (group.value === 'difficulty') names.sort((a,b) => groups.get(a)[0].difficulty-groups.get(b)[0].difficulty);
    else if (group.value === 'family') {
      const order = [...familyNames.values()];
      names.sort((a,b) => order.indexOf(a)-order.indexOf(b));
    } else names.sort(collator.compare);
    const filtered = query.length > 0 || found.length < catalogueItems.length;
    for (const name of names) {
      const members = groups.get(name);
      const section = element('details'), summary = element('summary',name);
      summary.append(' ',element('span',members.length));
      section.append(summary,list(members));
      const key = group.value + ':' + name;
      section.dataset.group = key;
      section.open = expansion.get(key) ?? (filtered || group.value !== 'family' || members[0].family === workshop.dataset.family);
      // Summary activation (including Enter/Space) precedes the native toggle.
      summary.addEventListener('click', () => expansion.set(key,!section.open));
      results.append(section);
    }
  }

  for (const select of [from,to]) select.addEventListener('change', () => {
    // When the bounds cross, move the other bound to the student's choice.
    const low = +from.value, high = +to.value;
    interval = low > high ? [+select.value,+select.value] : [low,high];
    if (low === +from.options[0].value && high === +to.options[to.length-1].value) interval = null;
    render();
  });
  search.addEventListener('input', () => {
    // Reveal each new query's matches. Sorting retains manual toggles for that query.
    expansion = search.value.trim() ? new Map() : browsingExpansion;
    render();
  });
  group.addEventListener('change',render);
  sort.addEventListener('change',render);
  document.getElementById('clear-skill-range').addEventListener('click', () => {
    search.value = '';
    expansion = browsingExpansion;
    interval = null;
    for (const choices of selected.values()) choices.clear();
    for (const panel of byId('filters').children) {
      panel.open = false;
      panel.querySelector('summary span').textContent = '';
      for (const box of panel.querySelectorAll('input')) box.checked = false;
    }
    render();
  });
  for (const action of ['expand','collapse']) byId(action).addEventListener('click', () => {
    for (const section of results.querySelectorAll('details')) {
      section.open = action === 'expand';
      expansion.set(section.dataset.group,section.open);
    }
  });
  // A native details toggle is queued after opening. Choose the active
  // group synchronously for pointer, keyboard and return-button activation.
  const summary = skillPicker.querySelector(':scope > summary');
  summary.addEventListener('click', () => {
    // A repeat visit to the same family can reuse the existing list.
    if (!skillPicker.open && renderedFamily !== workshop.dataset.family) render();
  });
  function returnToCatalogue() {
    if (renderedFamily !== workshop.dataset.family) render();
    skillPicker.open = true;
    summary.focus({preventScroll:true});
    summary.scrollIntoView({block:'start'});
  }
  for (const button of document.querySelectorAll('#return-to-skills, .back-to-catalogue')) {
    button.addEventListener('click', returnToCatalogue);
  }
  render();
  return returnToCatalogue;
}
const showCatalogue = setupSkillCatalogue();
