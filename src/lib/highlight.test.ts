import { describe, expect, it } from 'vitest';
import { BASE_RULES, DEFAULT_SELECTED, GROUPS, NODES, SITES } from '../data/demo';
import { deriveRouting } from './derive';
import { activeHighlight, bandOpacity, itemIsLit, routeIsLit, sameHighlight } from './highlight';

const view = deriveRouting({
  nodes: NODES,
  groups: GROUPS,
  sites: SITES,
  baseRules: BASE_RULES,
  customRules: [],
  selected: DEFAULT_SELECTED,
  mode: 'rule',
  expanded: null,
  tick: 0,
});
const github = view.routeBySite.github;
if (!github) throw new Error('missing github');

describe('activeHighlight', () => {
  it('prefers hover over the pinned focus', () => {
    const hover = { kind: 'node', id: 'us' } as const;
    expect(activeHighlight(hover, { kind: 'site', id: 'github' }, 'rule', false)).toEqual(hover);
    expect(activeHighlight(null, { kind: 'site', id: 'github' }, 'rule', false)).toEqual({ kind: 'site', id: 'github' });
  });

  it('lights nothing while dragging, and no rules outside Rule mode', () => {
    expect(activeHighlight({ kind: 'node', id: 'us' }, null, 'rule', true)).toBeNull();
    expect(activeHighlight({ kind: 'rule', id: 'r3' }, null, 'global', false)).toBeNull();
  });
});

describe('routeIsLit', () => {
  it('matches by site, cat, group and rule', () => {
    expect(routeIsLit(github, { kind: 'site', id: 'github' })).toBe(true);
    expect(routeIsLit(github, { kind: 'node', id: 'hk' })).toBe(true);
    expect(routeIsLit(github, { kind: 'group', id: 'proxy' })).toBe(true);
    expect(routeIsLit(github, { kind: 'rule', id: 'r3' })).toBe(true);
    expect(routeIsLit(github, { kind: 'rule', id: 'r8' })).toBe(false);
    expect(routeIsLit(github, null)).toBe(false);
  });

  it('lights a bundle when a website inside it is lit', () => {
    const bundle = view.items.find((item) => item.key === 'bundle-proxy');
    if (!bundle) throw new Error('missing bundle');
    expect(itemIsLit(bundle, { kind: 'site', id: 'scholar' })).toBe(true);
    expect(itemIsLit(bundle, { kind: 'site', id: 'github' })).toBe(false);
  });
});

describe('helpers', () => {
  it('fades unlit bands only when something is lit', () => {
    expect(bandOpacity(false, false)).toBe(0.55);
    expect(bandOpacity(true, true)).toBe(0.9);
    expect(bandOpacity(true, false)).toBe(0.12);
  });

  it('compares highlights', () => {
    expect(sameHighlight({ kind: 'site', id: 'a' }, { kind: 'site', id: 'a' })).toBe(true);
    expect(sameHighlight({ kind: 'site', id: 'a' }, { kind: 'node', id: 'a' })).toBe(false);
    expect(sameHighlight(null, { kind: 'site', id: 'a' })).toBe(false);
  });
});
