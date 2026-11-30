import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';
import { NODES, SITES } from './data/demo';

describe('App', () => {
  it('renders the routing page with every cat and website', () => {
    const html = renderToString(<App />);
    expect(html).toContain('Live routing');
    expect(html).toContain('Rules');
    for (const node of NODES) expect(html).toContain(node.name);
    for (const site of SITES) expect(html).toContain(site.host);
  });

  it('keeps the UI copy free of CJK characters', () => {
    const text = renderToString(<App />).replace(/<[^>]*>/g, ' ');
    expect(text).not.toMatch(/[぀-ヿ㐀-䶿一-鿿가-힯]/);
  });
});
