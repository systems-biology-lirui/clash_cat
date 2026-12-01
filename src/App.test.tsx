import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';
import { BASE_RULES, DEFAULT_SELECTED, GROUPS, NODES, SITES } from './data/demo';
import { deriveRouting } from './lib/derive';

const html = renderToString(<App />);

describe('App', () => {
  it('renders the routing page with every cat, basket and visible website', () => {
    expect(html).toContain('Live routing');
    expect(html).toContain('Rules');
    expect(html).toContain('Traffic by cat');
    expect(html).toContain('Open config');
    for (const node of NODES) expect(html).toContain(node.name);
    for (const group of GROUPS) expect(html).toContain(group.name);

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
    for (const item of view.items) {
      if (item.route) expect(html).toContain(item.route.site.host);
      else expect(html).toContain(`+${item.hidden.length} more`);
    }
  });

  it('keeps the UI copy free of CJK characters', () => {
    const text = html.replace(/<[^>]*>/g, ' ');
    expect(text).not.toMatch(/[぀-ヿ㐀-䶿一-鿿가-힯]/);
  });
});
