import type { APIContext } from 'astro';
import { posts } from '../lib/posts';
import { intro } from '../data/site';

/* The blog as an RSS feed: every published post, newest first, with its title, subtitle and link. */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET({ site }: APIContext) {
  const at = (path: string) => new URL(path, site).href;
  const items = (await posts()).filter((post) => !post.data.draft).map((post) => `
    <item>
      <title>${esc(post.data.title)}</title>
      <link>${at(`/blog/${post.id}`)}</link>
      <guid>${at(`/blog/${post.id}`)}</guid>
      <pubDate>${post.data.pub_date.toUTCString()}</pubDate>
      <description>${esc(post.data.subtitle)}</description>
    </item>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>luchetti.dev</title>
    <link>${at('/')}</link>
    <description>${esc(intro)}</description>
    <language>en</language>
    <atom:link href="${at('/rss.xml')}" rel="self" type="application/rss+xml" />${items.join('')}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
