import { DIRECT_ID, DIRECT_NODE } from '../data/demo';
import type { PolicyId, ProxyGroup, ProxyNode } from '../types';

/**
 * Policies are where rules send traffic: one per group (a basket), plus DIRECT.
 * Their order is the top-to-bottom order on the map.
 */
export function policyIds(groups: ProxyGroup[]): PolicyId[] {
  return [...groups.map((group) => group.id), DIRECT_ID];
}

/** "AI", "Streaming", "Proxy" … or "DIRECT". Unknown ids are shown as they are. */
export function policyName(policy: PolicyId, groups: ProxyGroup[]): string {
  if (policy === DIRECT_ID) return 'DIRECT';
  return groups.find((group) => group.id === policy)?.name ?? policy;
}

/**
 * The cat that does the work for a policy: the group's selected member, or the
 * DIRECT cat. Falls back to the group's first member, then to DIRECT.
 */
export function nodeForPolicy(
  policy: PolicyId,
  groups: ProxyGroup[],
  selected: Record<string, string>,
  nodeById: Record<string, ProxyNode>,
): ProxyNode {
  const direct = nodeById[DIRECT_ID] ?? DIRECT_NODE;
  if (policy === DIRECT_ID) return direct;
  const group = groups.find((item) => item.id === policy);
  if (!group) return direct;
  const chosen = selected[group.id];
  const id = chosen && group.members.includes(chosen) ? chosen : group.members[0];
  return (id && nodeById[id]) || direct;
}

/** Names of the groups whose selected cat is `nodeId`. */
export function groupsUsing(nodeId: string, groups: ProxyGroup[], selected: Record<string, string>): string[] {
  return groups.filter((group) => selected[group.id] === nodeId).map((group) => group.name);
}
