The documentation site of spec-proof, built with Astro Starlight and served at https://re-cinq.github.io/spec-proof/.

```sh
# from the repository root
npm ci --prefix website
npm run docs:dev
npm run docs:build
```

Astro needs Node 22.23.4 or newer.

Pages are in `src/content/docs/`, one folder per group of the sidebar. Link between pages with absolute paths that include the base, such as `/spec-proof/concepts/rules/`, because the link validator accepts that form.

Every command output on a page is pasted from a real run. The models the tutorials build are in `examples/tutorials/`, and the project's CI lints, links and checks them, so a tutorial that stops working fails there. When a command's output changes, paste the new output into the pages that quote it.

`.github/workflows/docs.yml` builds and deploys the site when `website/` changes on `main`.
