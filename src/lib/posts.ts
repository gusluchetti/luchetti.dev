import { getCollection } from 'astro:content';

/* Posts, newest first. Drafts show only while developing. */
export async function posts() {
  const all = await getCollection('blog', (post) => import.meta.env.DEV || !post.data.draft);
  return all.sort((a, b) => +b.data.pub_date - +a.data.pub_date);
}
export const day = (date: Date) => date.toISOString().slice(0, 10);
