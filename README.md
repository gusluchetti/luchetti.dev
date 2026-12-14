## luchetti.dev

Blog and portfolio. Built with [Astro](https://astro.build), served as static files by Caddy on a VM, domain on Cloudflare.

```
bun install
bun run dev        # work on it
bun run build      # type-check and build into dist/
bun run deploy     # build and put it on the server
```

### Where things are

- `src/content/blog/`: posts, as `.md` or `.mdx`. An `.mdx` post can import and use components. `draft: true` keeps a post out of the built site.
- `src/pages/`: the pages. `now.mdx` is the now page; `cv.astro` is the résumé.
- `src/data/projects.ts`: the projects card. A project without a link shows veiled.
- `src/lib/settings.ts`: every tuned value of the design. Colors, tiles and canvases are derived from these and a seed.
- `src/lib/`, `src/scripts/`: the palette and metal (shared by the build and the browser), and the bar, Jamie and tabs.
- `public/`: files served as they are, including `cv.pdf`, `cv.docx` and the fonts.

### The résumé

`/cv` is the page, `/cv.pdf` and `/cv.docx` are the files. All three are kept by hand: when the résumé changes, update the text in `src/pages/cv.astro` and replace both files in `public/`. `cv.pdf` is the `/cv` page printed to PDF (it has its own print styles), so printing the page from a browser makes a new one.

### Deploying

`bun run deploy` builds, uploads `dist/` to the server as a new release under `/opt/sites/www/luchetti/releases/`, and switches the `current` link to it. It needs the server's address in `DEPLOY_HOST`; put it in `.deploy.env`, which git ignores:

```
DEPLOY_HOST=user@host
```

The server's Caddy needs the site's file once, and again whenever `deploy/luchetti.caddy` changes:

```
scp deploy/luchetti.caddy "$DEPLOY_HOST:/opt/sites/conf/luchetti.caddy"
ssh "$DEPLOY_HOST" docker exec caddy caddy reload --config /etc/caddy/Caddyfile
```

Caddy gets the certificate itself, which needs the domain's DNS record to point straight at the server while it does. After that the record can go behind Cloudflare's proxy, with SSL mode "Full (strict)".
