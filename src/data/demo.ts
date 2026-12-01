import type { ProxyGroup, ProxyNode, Rule, Site } from '../types';

/**
 * Demo data. Everything here is sample data: no real Clash / mihomo core is
 * connected yet. See docs/ROADMAP.md for how to replace it with live data.
 */

/** Id of the "no proxy" node, and of the DIRECT policy that uses it. */
export const DIRECT_ID = 'direct';

/**
 * Group that carries every website in Global mode.
 * (Real mihomo has a separate GLOBAL selector; the demo uses the Proxy group.)
 */
export const GLOBAL_POLICY_ID = 'proxy';

/** Initial value of the rule tester input. */
export const DEFAULT_TEST_HOST = 'arxiv.org';

export const DIRECT_NODE: ProxyNode = {
  id: DIRECT_ID,
  name: 'DIRECT',
  breed: 'White cat · no proxy',
  fur: 'white',
  latencyMs: 8,
};

export const NODES: ProxyNode[] = [
  { id: 'tokyo', name: 'Tokyo 01', breed: 'Ginger cat', fur: 'ginger', latencyMs: 42 },
  { id: 'hk', name: 'Hong Kong 02', breed: 'Grey cat', fur: 'grey', latencyMs: 68 },
  { id: 'sg', name: 'Singapore 03', breed: 'Siamese cat', fur: 'siamese', latencyMs: 118 },
  { id: 'us', name: 'US West', breed: 'Black cat', fur: 'black', latencyMs: 205 },
  DIRECT_NODE,
];

/** Policy groups (type `select`), top to bottom on the map. One basket each. */
export const GROUPS: ProxyGroup[] = [
  { id: 'ai', name: 'AI', members: ['tokyo', 'sg', 'us'] },
  { id: 'stream', name: 'Streaming', members: ['hk', 'sg', 'us'] },
  { id: 'proxy', name: 'Proxy', members: ['tokyo', 'hk', 'sg', 'us'] },
];

/** The member each group starts with (the awake cat in front of the basket). */
export const DEFAULT_SELECTED: Record<string, string> = { ai: 'tokyo', stream: 'us', proxy: 'hk' };

/** Websites the demo "visits". Order matters only for the traffic wobble phase. */
export const SITES: Site[] = [
  { id: 'claude', host: 'claude.ai', baseKBps: 120, kind: 'ai' },
  { id: 'hf', host: 'huggingface.co', baseKBps: 640, kind: 'ai' },
  { id: 'youtube', host: 'youtube.com', baseKBps: 2400, kind: 'video' },
  { id: 'spotify', host: 'spotify.com', baseKBps: 320, kind: 'music' },
  { id: 'github', host: 'github.com', baseKBps: 1100, kind: 'code' },
  { id: 'biorxiv', host: 'biorxiv.org', baseKBps: 310, kind: 'paper' },
  { id: 'arxiv', host: 'arxiv.org', baseKBps: 260, kind: 'paper' },
  { id: 'nature', host: 'nature.com', baseKBps: 180, kind: 'paper' },
  { id: 'so', host: 'stackoverflow.com', baseKBps: 140, kind: 'code' },
  { id: 'gdocs', host: 'docs.google.com', baseKBps: 95, kind: 'paper' },
  { id: 'scholar', host: 'scholar.google.com', baseKBps: 86, kind: 'paper' },
  { id: 'bilibili', host: 'bilibili.com', baseKBps: 1800, kind: 'video' },
  { id: 'taobao', host: 'taobao.com', baseKBps: 220, kind: 'shop' },
  { id: 'weibo', host: 'weibo.com', baseKBps: 150, kind: 'chat' },
  { id: 'zhihu', host: 'zhihu.com', baseKBps: 64, kind: 'chat' },
];

/** Base rules, checked top to bottom. The first match wins; MATCH must stay last. */
export const BASE_RULES: Rule[] = [
  { id: 'r1', type: 'DOMAIN-SUFFIX', value: 'claude.ai', target: 'ai' },
  { id: 'r2', type: 'DOMAIN-KEYWORD', value: 'huggingface', target: 'ai' },
  { id: 'r3', type: 'DOMAIN-SUFFIX', value: 'github.com', target: 'proxy' },
  { id: 'r4', type: 'DOMAIN-KEYWORD', value: 'google', target: 'proxy' },
  { id: 'r5', type: 'GEOSITE', value: 'youtube', target: 'stream' },
  { id: 'r6', type: 'DOMAIN-KEYWORD', value: 'spotify', target: 'stream' },
  { id: 'r7', type: 'GEOSITE', value: 'cn', target: DIRECT_ID },
  { id: 'r8', type: 'MATCH', value: '', target: 'proxy' },
];

/**
 * A tiny stand-in for Clash's GEOSITE database: list name -> domain suffixes.
 * The GEOSITE "cn" rule also matches any host ending in ".cn".
 */
export const GEOSITE: Record<string, string[]> = {
  youtube: ['youtube.com', 'youtu.be', 'ytimg.com', 'googlevideo.com'],
  cn: [
    'bilibili.com',
    'zhihu.com',
    'baidu.com',
    'taobao.com',
    'qq.com',
    'weibo.com',
    'jd.com',
    'douyin.com',
    'xiaohongshu.com',
    '163.com',
    'csdn.net',
    'cnki.net',
  ],
};
