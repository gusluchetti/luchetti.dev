import { build } from 'vite';

/* src/scripts/first.ts bundled into one small classic script, to be written straight into every page's head. */
/* The build and the dev server both run from the project's root, and the built server code no longer sits next to the source. */
const root: string = (globalThis as unknown as { process: { cwd(): string } }).process.cwd();
let made: Promise<string> | undefined;
const bundle = () =>
  build({
    configFile: false, logLevel: 'silent',
    build: { write: false, minify: true, lib: { entry: root + '/src/scripts/first.ts', formats: ['iife'], name: '_first' } },
  }).then((out) => {
    const chunk = (Array.isArray(out) ? out[0] : (out as { output: { code?: string }[] })).output[0];
    return (chunk as { code: string }).code;
  });
/* Built once for the site; while developing, again for every page, so an edit to it shows up at once. */
export const firstScript = () => (import.meta.env.DEV ? bundle() : (made ??= bundle()));
