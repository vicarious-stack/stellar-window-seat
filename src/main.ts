import record from '../testnet/record.json';
import { examples } from './examples.ts';
import { explain } from './explain.ts';
import type { Explanation, Rule } from './explain.ts';
import { formatTime, formatWindows } from './format.ts';
import { loadBalance } from './horizon.ts';
import type { Balance } from './horizon.ts';
import { parseInstant, parsePredicate } from './predicate.ts';
import type { Predicate } from './predicate.ts';

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element #${id}`);
  return found as T;
}

const source = element<HTMLSelectElement>('source');
const exampleSelect = element<HTMLSelectElement>('example');
const projectSelect = element<HTMLSelectElement>('project');
const balanceInput = element<HTMLInputElement>('balance-id');
const loadButton = element<HTMLButtonElement>('load');
const claimantSelect = element<HTMLSelectElement>('claimant');
const story = element('story');
const loadStatus = element('load-status');
const form = element<HTMLFormElement>('rule-form');
const predicateInput = element<HTMLTextAreaElement>('predicate');
const createdInput = element<HTMLInputElement>('created');
const atInput = element<HTMLInputElement>('at');
const errorBox = element('error');
const results = element('results');

// A claimed balance from the boundary checks: its window is still open but the money is gone.
const claimed = record.checks.find((check) => check.name === 'Fixed deadline still ahead');
const projectBalances = [
  ...record.balances,
  ...(claimed ? [{ name: 'Already claimed', story: 'Its time window is still open until 2027, but the balance was claimed.', balanceId: claimed.balanceId }] : []),
];

let loaded: Balance | null = null;
let current: { predicate: Predicate; created: bigint } | null = null;
let availability = '';
// The rule as last filled in from an example or a balance, to tell an edit from a re-run.
let original = { predicate: '', created: '', availability: '' };
let loadNumber = 0;

function show(id: string, visible: boolean) {
  element(id).hidden = !visible;
}

function make(tag: string, text: string, className = ''): HTMLElement {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function message(error: unknown): string {
  if (error instanceof SyntaxError) return 'The predicate is not valid JSON.';
  if (error instanceof DOMException) return 'Testnet Horizon did not answer in time. Try again.';
  if (error instanceof TypeError) return 'Testnet Horizon could not be reached. Try again.';
  return error instanceof Error ? error.message : 'Something went wrong.';
}

function readAt(): bigint {
  return parseInstant(atInput.value.trim(), 'Ledger close time');
}

function ruleItem(rule: Rule): HTMLElement {
  const item = document.createElement('li');
  const line = document.createElement('p');
  line.append(make('span', rule.trueNow ? 'true' : 'false', `chip ${rule.trueNow ? 'open' : 'closed'}`), ` ${rule.title}`);
  item.append(line, make('p', `True: ${formatWindows(rule.windows)}`, 'note'));
  if (rule.children.length > 0) {
    const list = document.createElement('ul');
    list.append(...rule.children.map(ruleItem));
    item.append(list);
  }
  return item;
}

function drawTimeline(result: Explanation) {
  const start = Number(result.created);
  const day = 86400;
  // Endpoints centuries away would flatten everything else, so they sit off the right edge.
  const near = result.boundaries.map(Number).filter((time) => time - start < 100 * 365 * day);
  const last = Math.max(start + 7 * day, ...near);
  const end = last + (last - start) * 0.15;
  const position = (time: number) => Math.min(100, Math.max(0, ((time - start) / (end - start)) * 100));

  const track = element('track');
  track.replaceChildren(...result.windows.map(({ from, to }) => {
    const bar = make('span', '', 'bar');
    const left = position(Number(from));
    bar.style.left = `${left}%`;
    bar.style.width = `${Math.max(0.4, (to === null ? 100 : position(Number(to))) - left)}%`;
    return bar;
  }));
  if (!result.beforeCreation && Number(result.at) <= end) {
    const marker = make('span', '', 'marker');
    marker.style.left = `${position(Number(result.at))}%`;
    track.append(marker);
  }
  element('track-start').textContent = `created ${formatTime(result.created)}`;
  element('track-end').textContent = formatTime(BigInt(Math.round(end)));
}

function drawStretches(result: Explanation) {
  const rows = [
    ...result.windows.map((window) => ({ state: 'Open', ...window })),
    ...result.gaps.map((gap) => ({ state: 'Closed', ...gap })),
  ].sort((a, b) => (a.from < b.from ? -1 : 1));
  element('stretches').replaceChildren(...rows.map((row) => {
    const line = document.createElement('tr');
    line.append(
      make('td', row.state, row.state === 'Open' ? 'open-text' : 'closed-text'),
      make('td', formatTime(row.from)),
      make('td', row.to === null ? 'no end' : formatTime(row.to)),
      make('td', row.to === null ? '—' : formatTime(row.to - 1n)),
    );
    return line;
  }));
}

function drawJumps(result: Explanation) {
  const jumps = result.boundaries.flatMap((time) => [
    { label: `1 s before ${formatTime(time)}`, time: time - 1n },
    { label: `at ${formatTime(time)}`, time },
  ]);
  element('jumps').replaceChildren(...jumps.map((jump) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = jump.label;
    button.addEventListener('click', () => {
      atInput.value = formatTime(jump.time);
      render();
      atInput.focus();
    });
    return button;
  }));
}

/** Redraws the answer for the current rule and close time. */
function render() {
  if (!current) return;
  errorBox.textContent = '';
  let result: Explanation;
  try {
    result = explain(current.predicate, current.created, readAt());
  } catch (error) {
    errorBox.textContent = message(error);
    results.hidden = true;
    return;
  }
  results.hidden = false;

  const verdict = element('verdict');
  verdict.textContent = result.beforeCreation ? 'Not created yet'
    : result.open ? 'Time window open' : 'Time window closed';
  verdict.className = result.open ? 'open' : 'closed';
  element('next').textContent = result.beforeCreation
    ? `The balance does not exist before ${formatTime(result.created)}.`
    : result.nextChange === null
      ? `It stays ${result.open ? 'open' : 'closed'} from here on.`
      : `It ${result.open ? 'closes' : 'opens'} at ${formatTime(result.nextChange)}.`;
  element('availability').textContent = availability;
  element('warnings').replaceChildren(...result.warnings.map((warning) => make('li', warning)));
  element('tree').replaceChildren(ruleItem(result.rule));
  drawTimeline(result);
  drawStretches(result);
  drawJumps(result);
}

function apply(at?: string) {
  errorBox.textContent = '';
  try {
    const predicate = parsePredicate(JSON.parse(predicateInput.value) as unknown);
    const created = parseInstant(createdInput.value.trim(), 'Creation time');
    current = { predicate, created };
    if (at !== undefined) atInput.value = at;
    render();
  } catch (error) {
    current = null;
    results.hidden = true;
    errorBox.textContent = message(error);
  }
}

function fill(predicate: unknown, created: string) {
  predicateInput.value = JSON.stringify(predicate, null, 2);
  createdInput.value = created;
  original = { predicate: predicateInput.value, created, availability };
}

function showExample() {
  const example = examples[exampleSelect.selectedIndex];
  story.textContent = example.story;
  availability = 'This is a local example. No balance or funds exist.';
  fill(example.predicate, example.created);
  apply(example.at);
}

function showClaimant() {
  if (!loaded) return;
  const claimant = loaded.claimants[claimantSelect.selectedIndex];
  const now = BigInt(Math.floor(Date.now() / 1000));
  fill(claimant.predicate, formatTime(loaded.created));
  apply(formatTime(now > loaded.created ? now : loaded.created));
}

async function load(id: string) {
  const number = ++loadNumber;
  loaded = null;
  current = null;
  results.hidden = true;
  errorBox.textContent = '';
  show('claimant-field', false);
  loadStatus.textContent = 'Reading the balance from Testnet…';
  try {
    const balance = await loadBalance(id);
    if (number !== loadNumber) return;
    loaded = balance;
    const asset = balance.asset === 'native' ? 'XLM' : balance.asset.split(':')[0];
    availability = balance.exists
      ? `The balance of ${balance.amount} ${asset} was still on Testnet when loaded. A claim also needs the claimant's signature and a fee${balance.asset === 'native' ? '' : ' and a trustline'}.`
      : `The balance of ${balance.amount} ${asset} no longer exists: it was claimed or clawed back. An open time window does not bring it back.`;
    loadStatus.textContent = balance.exists ? "Loaded from Testnet. The close time starts at your computer's clock." : 'Loaded from Testnet history. The balance is gone.';
    claimantSelect.replaceChildren(...balance.claimants.map((claimant) => new Option(claimant.destination)));
    show('claimant-field', balance.claimants.length > 1);
    showClaimant();
  } catch (error) {
    if (number !== loadNumber) return;
    loadStatus.textContent = '';
    errorBox.textContent = message(error);
  }
}

function showProject() {
  const item = projectBalances[projectSelect.selectedIndex];
  story.textContent = item.story;
  void load(item.balanceId);
}

function showSource() {
  loadNumber += 1;
  loaded = null;
  current = null;
  results.hidden = true;
  loadStatus.textContent = '';
  errorBox.textContent = '';
  story.textContent = '';
  show('example-field', source.value === 'example');
  show('project-field', source.value === 'project');
  show('id-field', source.value === 'id');
  show('claimant-field', false);
  if (source.value === 'example') showExample();
  else if (source.value === 'project') showProject();
}

exampleSelect.replaceChildren(...examples.map((example) => new Option(example.name)));
projectSelect.replaceChildren(...projectBalances.map((item) => new Option(item.name)));
source.addEventListener('change', showSource);
exampleSelect.addEventListener('change', showExample);
projectSelect.addEventListener('change', showProject);
claimantSelect.addEventListener('change', showClaimant);
loadButton.addEventListener('click', () => void load(balanceInput.value.trim().toLowerCase()));
balanceInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') void load(balanceInput.value.trim().toLowerCase());
});
atInput.addEventListener('change', render);
atInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') render();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  // An edited rule is a what-if: stop presenting it as the example's or the balance's own.
  const unchanged = predicateInput.value === original.predicate && createdInput.value === original.created;
  availability = unchanged ? original.availability
    : 'You edited the rule or creation time. This is a what-if, not a balance on Testnet.';
  apply(atInput.value.trim() || createdInput.value.trim());
});
showSource();
