# ai-budy.com static site

This folder is the deployable marketing site.

- `index.html` — landing page
- `styles.css` — site styles
- `script.js` — reveal, nav and header behavior
- `factory.html` — animated AI Budy factory
- `cbe.png` — logo
- `CNAME` — `ai-budy.com`

## Deploy

The repo includes `.github/workflows/pages.yml`; every push that changes `docs/web` deploys this folder to GitHub Pages.

- GitHub Pages preview: https://developbat.github.io/codebase-intelligence-explorer/
- Custom domain: `ai-budy.com` is declared in `CNAME`. Point the domain DNS to GitHub Pages and set the custom domain in the repository Pages settings.

The site is plain static HTML/CSS/JS and also works on Cloudflare Pages, Netlify or any static host.
