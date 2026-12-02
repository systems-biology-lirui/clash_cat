/** Coat colour of a cat. Each value maps to a palette in `src/theme.ts`. */
export type Fur = 'ginger' | 'grey' | 'siamese' | 'black' | 'white' | 'lilac' | 'cream' | 'sage' | 'rose' | 'sky';

/** An outbound proxy node, drawn as a cat. */
export interface ProxyNode {
  id: string;
  name: string;
  /** Short description shown in the details panel, e.g. "Ginger cat". */
  breed: string;
  fur: Fur;
  latencyMs: number;
}

/**
 * A Clash policy group of type `select`, drawn as a basket of cats.
 * The selected member is the awake cat in front; the others nap on the
 * basket rim, ordered by latency.
 */
export interface ProxyGroup {
  id: string;
  name: string;
  /** Node ids, in config order. */
  members: string[];
}

/** Where traffic can go: a group id, or `DIRECT_ID`. */
export type PolicyId = string;

/** What kind of website it is. Only picks the icon on the pill. */
export type SiteKind = 'ai' | 'code' | 'paper' | 'video' | 'music' | 'chat' | 'shop' | 'web';

/** A website (destination host) that the user is visiting. */
export interface Site {
  id: string;
  host: string;
  /** Average download rate in KB/s, used by the demo traffic simulator. */
  baseKBps: number;
  kind: SiteKind;
}

/** The subset of Clash rule types this demo understands. */
export type RuleType = 'DOMAIN-SUFFIX' | 'DOMAIN-KEYWORD' | 'GEOSITE' | 'MATCH';

export interface Rule {
  id: string;
  type: RuleType;
  /** Domain, keyword or GEOSITE list name. Empty string for MATCH. */
  value: string;
  /** Policy this rule sends traffic to: a group id or `DIRECT_ID`. */
  target: PolicyId;
  /** True for rules created by dragging a website onto a basket. */
  custom?: boolean;
  /** For custom rules: the website that created the rule. */
  siteId?: string;
}

/** Clash proxy mode. */
export type Mode = 'rule' | 'global' | 'direct';

/**
 * Something on the map that can light up.
 * `group` means a policy: a basket's group id, or `DIRECT_ID` for the DIRECT lane.
 */
export interface Highlight {
  kind: 'site' | 'node' | 'group' | 'rule';
  id: string;
}

/** What the user clicked (pinned). `null` means nothing: the details panel shows the overview. */
export type Focus = { kind: 'site' | 'node' | 'group'; id: string } | null;

export interface Point {
  x: number;
  y: number;
}
