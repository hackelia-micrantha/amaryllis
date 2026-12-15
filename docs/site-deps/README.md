# Website design assets

The static GitHub Pages homepage consumes Chroma from the public
`@micrantha/phyllotaxis@0.1.0-alpha.3` npm release. The exact-version lock
is intentionally separate from the React Native Yarn workspace. npm may
install the package's React peer, but the site does not load it.

From this directory:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
```

For an approved package update, pin the new release, regenerate the lock,
and copy its unmodified `dist/chroma.css` and `LICENSE` to
`../assets/phyllotaxis/` as `chroma.css` and `LICENSE.txt`. Verify byte
parity before committing. The dependency directory is excluded from
Jekyll. No runtime registry, CDN, React, or build service is required.
