import { describe, expect, it } from 'vitest';
import { DEFAULT_SELECTED, DIRECT_ID, GROUPS, NODES } from '../data/demo';
import type { ProxyNode } from '../types';
import { groupsUsing, nodeForPolicy, policyIds, policyName } from './policies';

const nodeById: Record<string, ProxyNode> = Object.fromEntries(NODES.map((node) => [node.id, node]));

describe('policies', () => {
  it('lists one policy per group, then DIRECT', () => {
    expect(policyIds(GROUPS)).toEqual(['ai', 'stream', 'proxy', DIRECT_ID]);
  });

  it('names policies', () => {
    expect(policyName('stream', GROUPS)).toBe('Streaming');
    expect(policyName(DIRECT_ID, GROUPS)).toBe('DIRECT');
    expect(policyName('unknown', GROUPS)).toBe('unknown');
  });

  it("uses the group's selected cat", () => {
    expect(nodeForPolicy('ai', GROUPS, DEFAULT_SELECTED, nodeById).id).toBe('tokyo');
    expect(nodeForPolicy('stream', GROUPS, DEFAULT_SELECTED, nodeById).id).toBe('us');
    expect(nodeForPolicy(DIRECT_ID, GROUPS, DEFAULT_SELECTED, nodeById).id).toBe(DIRECT_ID);
  });

  it('falls back to the first member, then to DIRECT', () => {
    // hk is not a member of AI, so the selection is ignored.
    expect(nodeForPolicy('ai', GROUPS, { ai: 'hk' }, nodeById).id).toBe('tokyo');
    expect(nodeForPolicy('nope', GROUPS, DEFAULT_SELECTED, nodeById).id).toBe(DIRECT_ID);
  });

  it('knows which groups a cat works for', () => {
    expect(groupsUsing('tokyo', GROUPS, DEFAULT_SELECTED)).toEqual(['AI']);
    expect(groupsUsing('sg', GROUPS, DEFAULT_SELECTED)).toEqual([]);
  });
});
