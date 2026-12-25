import { resolveAudience } from './audience-resolver.mjs';

// The browser adapter has no native model or React runtime. It can select
// only reviewed text and permutations of existing HTML nodes.
const capabilities = ['cap-runtime', 'cap-context', 'cap-components'];
const evidence = ['ev-architecture', 'ev-security', 'ev-ci', 'ev-contribute', 'ev-fit'];
const ctas = ['cta-docs', 'cta-security', 'cta-source'];

const presentations = new Map([
  ['unknown', {
    title: 'Governed on-device AI',
    summary: 'Explore native inference, offline-first context and registered component contracts.',
    capabilities, evidence, ctas,
  }],
  ['developer', {
    title: 'Integrate local inference and adaptive components',
    summary: 'Start with the React Native APIs, application-owned context and explicit component contracts.',
    capabilities, evidence, ctas,
  }],
  ['security_reviewer', {
    title: 'Keep model output behind deterministic controls',
    summary: 'Review validation, registry identity, trust boundaries and the limits of on-device execution.',
    capabilities: ['cap-components', 'cap-context', 'cap-runtime'],
    evidence: ['ev-security', 'ev-architecture', 'ev-ci', 'ev-contribute', 'ev-fit'],
    ctas: ['cta-security', 'cta-docs', 'cta-source'],
  }],
  ['hiring_manager', {
    title: 'Review implementation and engineering evidence',
    summary: 'See the architecture, test evidence and native integration trade-offs behind the experimental library.',
    capabilities: ['cap-runtime', 'cap-components', 'cap-context'],
    evidence: ['ev-ci', 'ev-architecture', 'ev-security', 'ev-contribute', 'ev-fit'],
    ctas: ['cta-source', 'cta-docs', 'cta-security'],
  }],
  ['open_source_contributor', {
    title: 'Contribute through explicit contracts',
    summary: 'Find the contribution workflow, implementation boundaries and verification evidence before changing code.',
    capabilities: ['cap-components', 'cap-runtime', 'cap-context'],
    evidence: ['ev-contribute', 'ev-ci', 'ev-architecture', 'ev-security', 'ev-fit'],
    ctas: ['cta-source', 'cta-docs', 'cta-security'],
  }],
  ['founder_customer', {
    title: 'Evaluate privacy-sensitive mobile use cases',
    summary: 'Understand the capabilities and constraints before choosing local AI for an application.',
    capabilities: ['cap-context', 'cap-runtime', 'cap-components'],
    evidence: ['ev-fit', 'ev-security', 'ev-architecture', 'ev-ci', 'ev-contribute'],
    ctas: ['cta-docs', 'cta-source', 'cta-security'],
  }],
]);

const byId = id => document.getElementById(id);
const identities = new Map([
  ['audience-portal', 'audience-portal@1.0.0'],
  ['audience-hero', 'audience-hero@1.0.0'],
  ['capabilities', 'audience-capabilities@1.0.0'],
  ['evidence', 'audience-evidence@1.0.0'],
  ['trust', 'audience-trust@1.0.0'],
]);

function exactOrder(order, expected) {
  return Array.isArray(order) &&
    order.length === expected.length &&
    new Set(order).size === expected.length &&
    order.every(id => expected.includes(id));
}

function exactChildren(parent, expected) {
  return parent && exactOrder(Array.from(parent.children, child => child.id), expected);
}

// Parse only the audience parameter. At most two occurrences are passed
// onward; two is sufficient to reject duplicates. Overlong values are invalid.
function queryValues() {
  const values = [];
  for (const [name, value] of new URL(window.location.href).searchParams) {
    if (name !== 'audience') continue;
    values.push(value.length <= 32 ? value : undefined);
    if (values.length === 2) break;
  }
  return values;
}

const select = byId('audience-select');
const reset = byId('audience-reset');
const clear = byId('audience-clear');
const controls = byId('audience-controls');
const state = byId('audience-state');
const viewer = byId('audience-resolution');
const portal = byId('audience-portal');
const headline = byId('audience-headline');
const summary = byId('audience-summary');
const lists = [
  { parent: byId('audience-capabilities'), expected: capabilities, field: 'capabilities' },
  { parent: byId('audience-evidence'), expected: evidence, field: 'evidence' },
  { parent: byId('audience-ctas'), expected: ctas, field: 'ctas' },
];
const boundNodes = new Map([...capabilities, ...evidence, ...ctas].map(id => [id, byId(id)]));
let manual;
let active = true;

function deny() {
  active = false;
  if (portal) portal.hidden = true;
  if (controls) controls.hidden = true;
  const unavailable = byId('audience-unavailable');
  if (unavailable) unavailable.hidden = false;
  if (viewer) viewer.textContent = 'Presentation unavailable — contract not admitted.';
  const note = byId('audience-static-note');
  if (note) note.hidden = true;
}

function validBindings() {
  return [select, reset, clear, controls, state, viewer, headline, summary, portal].every(Boolean) &&
    [...identities].every(([id, identity]) => byId(id)?.dataset.component === identity) &&
    lists.every(({parent, expected}) => exactChildren(parent, expected) &&
      expected.every(id => boundNodes.get(id)?.parentElement === parent &&
        byId(id) === boundNodes.get(id)));
}

function render() {
  if (!active) return;
  // A disabled manual control supplies no hint.
  const query = queryValues();
  const urlResolution = resolveAudience({ queryValues: query, routeDefault: 'unknown' });
  const locked = urlResolution.reason === 'explicit-query';
  const resolution = resolveAudience({
    queryValues: query,
    manual: locked ? undefined : manual,
    routeDefault: 'unknown',
  });
  const chosen = presentations.get(resolution.audience);
  if (!validBindings() || !chosen ||
      typeof chosen.title !== 'string' || typeof chosen.summary !== 'string' ||
      !lists.every(({expected, field}) => exactOrder(chosen[field], expected))) {
    deny();
    return;
  }

  try {
    headline.textContent = chosen.title;
    summary.textContent = chosen.summary;
    for (const {parent, field} of lists) {
      for (const id of chosen[field]) parent.append(boundNodes.get(id));
    }
    select.value = resolution.audience;
    select.disabled = locked;
    reset.disabled = locked;
    clear.hidden = !locked;
    state.textContent = locked
      ? 'URL preference is authoritative. Clear it to select a different preference.'
      : 'Manual preferences apply only to this document and reset on navigation.';
    viewer.textContent = JSON.stringify({
      ...resolution,
      presentation: resolution.audience,
      components: [...identities.values()],
      capabilityOrder: chosen.capabilities,
      evidenceOrder: chosen.evidence,
      ctaOrder: chosen.ctas,
    }, null, 2);
    controls.hidden = false;
    byId('audience-static-note').hidden = true;
  } catch {
    deny();
  }
}

function committedNavigation() {
  manual = undefined;
  render();
}

if (validBindings()) {
  select.addEventListener('change', () => {
    if (!active || select.disabled) return;
    manual = select.value;
    render();
  });
  reset.addEventListener('click', () => {
    if (!active || reset.disabled) return;
    manual = undefined;
    render();
  });
  clear.addEventListener('click', () => {
    if (!active || clear.hidden) return;
    const next = new URL(window.location.href);
    next.searchParams.delete('audience');
    try {
      // pushState is synchronous; only reset the manual selection after it
      // successfully commits. Back restores the original URL override.
      window.history.pushState(null, '', next);
    } catch {
      state.textContent = 'Could not clear the URL preference. It remains authoritative.';
      return;
    }
    committedNavigation();
    if (active) select.focus();
  });
  window.addEventListener('popstate', committedNavigation);
  window.addEventListener('hashchange', committedNavigation);
  window.addEventListener('pageshow', event => {
    if (event.persisted) committedNavigation();
  });
  render();
} else {
  deny();
}
