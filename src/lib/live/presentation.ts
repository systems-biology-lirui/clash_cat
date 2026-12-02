import { stringify } from 'yaml';
import { registrableDomain } from '../config/replay';
import type { SiteKind } from '../../types';

const services: Record<string, string> = {
  'chatgpt.com': 'ChatGPT', 'openai.com': 'OpenAI', 'anthropic.com': 'Anthropic', 'claude.ai': 'Claude',
  'youtube.com': 'YouTube', 'googlevideo.com': 'YouTube Video', 'github.com': 'GitHub',
  'githubusercontent.com': 'GitHub Assets', 'notion.com': 'Notion', 'notion.so': 'Notion',
  'qq.com': 'QQ', '163.com': 'NetEase', 'bilibili.com': 'Bilibili',
  'msftconnecttest.com': 'Windows Connectivity', 'msftncsi.com': 'Windows Connectivity',
};

export function siteIdentity(host: string) {
  const address = host.includes(':') || /^\d+(\.\d+){3}$/.test(host);
  const key = address ? host : registrableDomain(host);
  const label = services[key];
  const kind: SiteKind = serviceIcons[label] ?? 'web';
  return { key, label: address ? `IP · ${host}` : label ?? key, kind };
}

const serviceIcons: Record<string, SiteKind> = {
  ChatGPT: 'ai', OpenAI: 'ai', Anthropic: 'ai', Claude: 'ai',
  GitHub: 'code', 'GitHub Assets': 'code', YouTube: 'video', 'YouTube Video': 'video',
  Bilibili: 'video', QQ: 'chat', Notion: 'paper',
};

const regions: readonly [RegExp, string][] = [
  [/香港|🇭🇰|\bHK\b/i, 'Hong Kong'], [/台湾|🇹🇼|\bTW\b/i, 'Taiwan'], [/日本|东京|大阪|🇯🇵|\bJP\b/i, 'Japan'],
  [/美国|美西|美东|🇺🇸|\bUS\b/i, 'US'], [/新加坡|狮城|🇸🇬|\bSG\b/i, 'Singapore'],
  [/韩国|首尔|🇰🇷|\bKR\b/i, 'Korea'], [/英国|伦敦|🇬🇧|\bUK\b/i, 'UK'],
  [/德国|🇩🇪|\bDE\b/i, 'Germany'], [/法国|🇫🇷|\bFR\b/i, 'France'],
];

export function shortNodeName(name: string, fallback = 'Proxy node') {
  if (!/[^\x20-\x7E]/.test(name) && name.length <= 24) return name;
  const region = regions.find(([pattern]) => pattern.test(name))?.[1];
  const number = name.match(/\d{1,3}(?!\d)/)?.[0];
  if (region) return number ? `${region} ${number}` : region;
  const ascii = (name.match(/[a-z0-9]+(?:[-_ ][a-z0-9]+)*/gi) ?? []).find((part) => /[a-z]/i.test(part));
  return ascii?.slice(0, 24) || fallback;
}

/** These are edits to existing entries, not complete proxy definitions. */
export function dialerEdits(nodes: string[]): string {
  if (nodes.length < 2 || new Set(nodes).size !== nodes.length) return '';
  return stringify({ proxies: nodes.map((name, index) => ({ name, 'dialer-proxy': nodes[index - 1] ?? '' })) });
}
