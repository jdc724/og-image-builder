# Contributing

Corrections and ideas are welcome. You don't need to write code: [open an issue](https://github.com/jdc724/og-image-builder/issues/new/choose) and describe the change.

## Build and test

You need [Node.js](https://nodejs.org/) 20 or later.

```sh
npm install
npx playwright install chromium   # once, for the browser tests
npm run build                     # after editing site.json, scripts/guide.mjs or scripts/build.mjs
npm run validate
npm test
```

Don't edit `guide/index.html`, `sitemap.xml`, `404.html` or the marked blocks in `index.html`. The build overwrites them.

## Add a layout

1. Add it to `LAYOUTS` in [`assets/js/data.js`](assets/js/data.js) with the fields it uses, and add an example.
2. Place its words in `draw` in [`assets/js/card.js`](assets/js/card.js). Use `fit` so that long words shrink before they are cut.
3. Run `npm test`, which tries the new layout with hard content.

To add a background, write a function in [`assets/js/pattern.js`](assets/js/pattern.js) and name it in `PATTERNS`. Use `roll` and `pick` for anything random, so that a saved image always looks the same.

Keep layout and background ids the same once they are in use, because saved images depend on them.

## Accessibility

Changes must meet WCAG 2.1 AA. The tests catch common failures, but please also try your change with only a keyboard, at 200% zoom, and with a screen reader if you can.

By contributing, you agree that your work is shared under the [MIT License](LICENSE).
