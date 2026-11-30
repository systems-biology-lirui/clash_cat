import type { ProxyNode, Rule, Site } from '../types';

/**
 * Demo data. Everything here is sample data: no real Clash / mihomo core is
 * connected yet. See docs/ROADMAP.md for how to replace it with live data.
 */

/** Id of the "no proxy" node. Direct mode sends every website here. */
export const DIRECT_ID = 'direct';

/** Node used by Global mode until the user clicks another cat. */
export const DEFAULT_GLOBAL_NODE_ID = 'tokyo';

/** Initial value of the rule tester input. */
export const DEFAULT_TEST_HOST = 'arxiv.org';

export const NODES: ProxyNode[] = [
  { id: 'tokyo', name: 'Tokyo 01', breed: 'Ginger cat', fur: 'ginger', latencyMs: 42 },
  { id: 'hk', name: 'Hong Kong 02', breed: 'Grey cat', fur: 'grey', latencyMs: 68 },
  { id: 'sg', name: 'Singapore 03', breed: 'Siamese cat', fur: 'siamese', latencyMs: 118 },
  { id: 'us', name: 'US West', breed: 'Black cat', fur: 'black', latencyMs: 205 },
  { id: DIRECT_ID, name: 'DIRECT', breed: 'White cat · no proxy', fur: 'white', latencyMs: 8 },
];

/**
 * Websites, top to bottom in the order they are drawn. The default order keeps
 * the yarn from crossing with the default rules.
 */
export const SITES: Site[] = [
  { id: 'claude', host: 'claude.ai', baseKBps: 120 },
  { id: 'github', host: 'github.com', baseKBps: 1100 },
  { id: 'scholar', host: 'scholar.google.com', baseKBps: 86 },
  { id: 'biorxiv', host: 'biorxiv.org', baseKBps: 310 },
  { id: 'youtube', host: 'youtube.com', baseKBps: 2400 },
  { id: 'bilibili', host: 'bilibili.com', baseKBps: 1800 },
  { id: 'zhihu', host: 'zhihu.com', baseKBps: 64 },
];

/** Base rules, checked top to bottom. The first match wins; MATCH must stay last. */
export const BASE_RULES: Rule[] = [
  { id: 'r1', type: 'DOMAIN-SUFFIX', value: 'claude.ai', target: 'tokyo' },
  { id: 'r2', type: 'DOMAIN-SUFFIX', value: 'github.com', target: 'tokyo' },
  { id: 'r3', type: 'DOMAIN-KEYWORD', value: 'google', target: 'hk' },
  { id: 'r4', type: 'GEOSITE', value: 'youtube', target: 'us' },
  { id: 'r5', type: 'GEOSITE', value: 'cn', target: DIRECT_ID },
  { id: 'r6', type: 'MATCH', value: '', target: 'sg' },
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
