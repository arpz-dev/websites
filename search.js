const query = document.querySelector('#query');
const results = document.querySelector('#results');
const status = document.querySelector('#status');
const collator = new Intl.Collator('es', { sensitivity: 'base' });
let directory = [];
let loadState = 'loading';

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}

function decode(text) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'" };
  return text.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (_, entity) => entities[entity])
    .replace(/\\([\\[\]|])/g, '$1');
}

function parseDirectory(markdown) {
  const levels = [];
  const links = [];
  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim();
    if (line === '<details>') {
      levels.push('');
    } else if (line === '</details>') {
      levels.pop();
    } else {
      const summary = line.match(/^<summary><(?:h2|strong)>(.*)<\/(?:h2|strong)><\/summary>$/);
      if (summary && levels.length) {
        levels[levels.length - 1] = decode(summary[1]);
        continue;
      }
      const entry = line.match(/^- \[(.+)\]\(<(https?:\/\/[^>]+)>\) — (.+)$/i);
      if (!entry || !levels[0]) continue;
      const name = decode(entry[1]);
      const categories = levels.filter(Boolean);
      links.push({
        name,
        url: entry[2],
        nameKey: normalize(name),
        searchKey: normalize([name, ...categories].join(' '))
      });
    }
  }
  return links;
}

function findLinks(links, input) {
  const term = normalize(input);
  if (!term) return [];
  const words = term.split(/\s+/);
  const rank = link => Number(link.nameKey.includes(term));
  return links.filter(link => words.every(word => link.searchKey.includes(word)))
    .sort((a, b) => rank(b) - rank(a) || collator.compare(a.name, b.name));
}

function updateResults() {
  const input = query.value.trim();
  const matches = findLinks(directory, input);
  const list = document.createDocumentFragment();

  for (const { name, url } of matches) {
    const item = document.createElement('li');
    const anchor = document.createElement('a');
    anchor.textContent = name;
    anchor.href = url;
    item.append(anchor);
    list.append(item);
  }

  results.replaceChildren(list);
  results.hidden = !matches.length;
  status.hidden = !input || Boolean(matches.length);
  status.textContent = {
    loading: 'Loading…',
    ready: 'No results.',
    error: 'Could not load the directory.'
  }[loadState];
}

query.addEventListener('input', updateResults);
window.addEventListener('pageshow', updateResults);

async function loadDirectory() {
  try {
    const response = await fetch('./README.md');
    if (!response.ok) throw new Error('README unavailable');
    directory = parseDirectory(await response.text());
    if (!directory.length) throw new Error('Directory is empty');
    loadState = 'ready';
  } catch {
    loadState = 'error';
  }
  updateResults();
}

loadDirectory();
