import { describe, expect, it } from 'vitest';
import { BASE_RULES, GROUPS, NODES, SITES } from '../data/demo';
import { deriveRouting } from '../lib/derive';
import { initialState, reducer, type Action, type AppState } from './reducer';

const run = (...actions: Action[]): AppState => actions.reduce(reducer, initialState);
const policyOf = (state: AppState, siteId: string) =>
  deriveRouting({
    nodes: NODES,
    groups: GROUPS,
    sites: SITES,
    baseRules: state.baseRules,
    customRules: state.customRules,
    selected: state.selected,
    mode: state.mode,
    expanded: state.expanded,
    tick: 0,
  }).routeBySite[siteId]?.policy;

describe('reroute (drag a site onto a basket)', () => {
  it('adds a custom rule, focuses the site and offers undo', () => {
    const state = run({ type: 'reroute', siteId: 'youtube', policy: 'ai' });
    expect(state.customRules).toHaveLength(1);
    expect(state.focus).toEqual({ kind: 'site', id: 'youtube' });
    expect(state.toast?.text).toBe('Rule added');
    expect(policyOf(state, 'youtube')).toBe('ai');
  });

  it('says "updated" when the site already had a custom rule', () => {
    const state = run(
      { type: 'reroute', siteId: 'youtube', policy: 'ai' },
      { type: 'reroute', siteId: 'youtube', policy: 'proxy' },
    );
    expect(state.customRules).toHaveLength(1);
    expect(state.toast?.text).toBe('Rule updated');
  });

  it('removes the custom rule when the site goes back', () => {
    const state = run(
      { type: 'reroute', siteId: 'youtube', policy: 'ai' },
      { type: 'reroute', siteId: 'youtube', policy: 'stream' },
    );
    expect(state.customRules).toHaveLength(0);
    expect(state.toast?.text).toBe('Rule removed');
  });

  it('does nothing when the site already goes there', () => {
    const state = run({ type: 'reroute', siteId: 'youtube', policy: 'stream' });
    expect(state.customRules).toHaveLength(0);
    expect(state.toast).toBeNull();
  });

  it('undoes the last change', () => {
    const state = run({ type: 'reroute', siteId: 'youtube', policy: 'ai' }, { type: 'undo' });
    expect(state.customRules).toHaveLength(0);
    expect(state.toast).toBeNull();
    expect(policyOf(state, 'youtube')).toBe('stream');
  });

  it('only dismisses the toast it was started for', () => {
    const once = run({ type: 'reroute', siteId: 'youtube', policy: 'ai' });
    const id = once.toast?.id ?? -1;
    expect(reducer(once, { type: 'dismissToast', id: id + 1 }).toast).not.toBeNull();
    expect(reducer(once, { type: 'dismissToast', id }).toast).toBeNull();
  });

  it('opens the bundle the site lands in', () => {
    const state = run({ type: 'reroute', siteId: 'zhihu', policy: 'proxy' });
    expect(state.expanded).toBe('proxy');
  });

  it('is ignored outside Rule mode', () => {
    const global = run({ type: 'setMode', mode: 'global' });
    expect(reducer(global, { type: 'reroute', siteId: 'youtube', policy: 'ai' })).toBe(global);
  });
});

describe('other actions', () => {
  it('focuses a hidden website by opening its bundle', () => {
    expect(run({ type: 'focusSite', siteId: 'scholar' }).expanded).toBe('proxy');
    expect(run({ type: 'focusSite', siteId: 'github' }).expanded).toBeNull();
  });

  it('wakes a cat in a group, but only a member', () => {
    expect(run({ type: 'selectMember', groupId: 'proxy', nodeId: 'sg' }).selected.proxy).toBe('sg');
    expect(run({ type: 'selectMember', groupId: 'ai', nodeId: 'hk' }).selected.ai).toBe('tokyo');
  });

  it('changes where a rule sends traffic', () => {
    const state = run({ type: 'setRuleTarget', ruleId: 'r5', policy: 'proxy' });
    expect(state.baseRules.find((rule) => rule.id === 'r5')?.target).toBe('proxy');
    expect(policyOf(state, 'youtube')).toBe('proxy');
  });

  it('resets rules, toast and bundles', () => {
    const state = run(
      { type: 'setRuleTarget', ruleId: 'r5', policy: 'proxy' },
      { type: 'reroute', siteId: 'zhihu', policy: 'proxy' },
      { type: 'resetRules' },
    );
    expect(state.baseRules).toEqual(BASE_RULES);
    expect(state.customRules).toEqual([]);
    expect(state.toast).toBeNull();
    expect(state.expanded).toBeNull();
  });

  it('clears hover and open bundles when the mode changes', () => {
    const state = run(
      { type: 'hover', spot: { kind: 'node', id: 'us' } },
      { type: 'setExpanded', policy: 'proxy' },
      { type: 'setMode', mode: 'direct' },
    );
    expect(state.hover).toBeNull();
    expect(state.expanded).toBeNull();
  });

  it('only clears the hover it is told about', () => {
    const hovered = run({ type: 'hover', spot: { kind: 'node', id: 'us' } });
    expect(reducer(hovered, { type: 'unhover', spot: { kind: 'node', id: 'hk' } }).hover).not.toBeNull();
    expect(reducer(hovered, { type: 'unhover', spot: { kind: 'node', id: 'us' } }).hover).toBeNull();
  });

  it('toggles focus off when the same thing is clicked twice', () => {
    const focus = { kind: 'group', id: 'ai' } as const;
    expect(run({ type: 'toggleFocus', focus }).focus).toEqual(focus);
    expect(run({ type: 'toggleFocus', focus }, { type: 'toggleFocus', focus }).focus).toBeNull();
  });
});
