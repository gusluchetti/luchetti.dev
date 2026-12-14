/* The projects card on the home page. The name leads to the project itself where it has a place of its own (site), else to its
   repository; the GitHub mark always leads to the repository (href). One without a link is still being built and shows veiled. */
export const projects: { name: string; tag?: string; href?: string; site?: string }[] = [
  { name: 'donguri', tag: 'media tracker', href: 'https://github.com/gusluchetti/donguri', site: 'https://donguri.app' },
  { name: 'dots', tag: 'dotfiles', href: 'https://github.com/gusluchetti/dots' },
  { name: 'tangocho' },
];
