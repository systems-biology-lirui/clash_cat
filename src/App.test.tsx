import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { BASE_RULES, DEFAULT_SELECTED, GROUPS, NODES, SITES } from './data/demo';
import { deriveRouting } from './lib/derive';

afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('renders the routing page with every cat, basket and visible website', () => {
    vi.stubGlobal('window', {location:{hostname:'127.0.0.1',search:'?routing'}});
    const html = renderToString(<App />);
    expect(html).toContain('Live routing');
    expect(html).toContain('Rules');
    expect(html).toContain('Traffic by cat');
    expect(html).toContain('Config');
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

  it('opens Config with file import and the Chinese first-use tutorial', () => {
    const html = renderToString(<App />);
    expect(html).toContain('选择配置文件');
    expect(html).toContain('0.5 元新手教程包');
    expect(html).not.toContain('Live routing');
  });
});
