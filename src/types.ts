/** Coat colour of a cat. Each value maps to a palette in `src/theme.ts`. */
export type Fur = 'ginger' | 'grey' | 'siamese' | 'black' | 'white' | 'lilac';

/** An outbound proxy node, drawn as a big "node cat". */
export interface ProxyNode {
  id: string;
  name: string;
  /** Short description shown in the details panel, e.g. "Ginger cat". */
  breed: string;
  fur: Fur;
  latencyMs: number;
}

/** A website (destination host) that the user is visiting. */
export interface Site {
  id: string;
  host: string;
  /** Average download rate in KB/s, used by the demo traffic simulator. */
  baseKBps: number;
}

/** The subset of Clash rule types this demo understands. */
export type RuleType = 'DOMAIN-SUFFIX' | 'DOMAIN-KEYWORD' | 'GEOSITE' | 'MATCH';

export interface Rule {
  id: string;
  type: RuleType;
  /** Domain, keyword or GEOSITE list name. Empty string for MATCH. */
  value: string;
  /** Id of the node this rule sends traffic to. */
  target: string;
  /** True for rules created by dragging a website onto a cat. */
  custom?: boolean;
  /** For custom rules: the website that created the rule. */
  siteId?: string;
}

/** Clash proxy mode. */
export type Mode = 'rule' | 'global' | 'direct';

/** What the user has selected on the map. `null` means nothing (overview). */
export type Focus = { kind: 'site'; id: string } | { kind: 'node'; id: string } | null;

export interface Point {
  x: number;
  y: number;
}
