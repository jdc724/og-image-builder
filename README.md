# OG Image Builder

[![Checks](https://github.com/jdc724/og-image-builder/actions/workflows/checks.yml/badge.svg)](https://github.com/jdc724/og-image-builder/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-8a1f3a)](LICENSE)

Generate branded Open Graph sharing images, the pictures people see when someone shares a link to your page.

**[Open the image builder](https://jdc724.github.io/og-image-builder/)** or read the [guide](https://jdc724.github.io/og-image-builder/guide/).

![The editor. A sharing image about quitting smoking is above twelve layouts to choose from, with fields for its words beside it.](assets/img/screenshot-editor.png)

## What it does

- **Keeps everything on brand.** Set your logo, colors and font once. Share them with coworkers as a file.
- **Gives you range.** Choose from 12 layouts, 17 backgrounds, 16 color sets and 11 fonts. Highlight words, blend colors, tint photos, or shuffle the look until you like one.
- **Wears your brand.** The site takes on your colors and background as you work.
- **Makes hundreds at once.** Paste a spreadsheet of pages to get a zip of images and a spreadsheet of meta tags.
- **Checks the image.** It finds words that don't fit, low contrast, missing alt text and files too large for some apps. Contrast over photos is measured from the picture itself.
- **Finishes the job.** Copy the meta tags with alt text included, and see how the image looks when it's trimmed.
- **Keeps your work private.** There are no accounts or analytics, and nothing leaves the browser.

| Your brand | Many pages |
| --- | --- |
| ![The brand page, with fields for a name, logo and colors beside three sample images](assets/img/screenshot-brand.png) | ![Six matching images made from a list of page titles](assets/img/screenshot-many.png) |

## Run it

You need [Node.js](https://nodejs.org/) 20 or later.

```sh
npm install
npm start          # http://127.0.0.1:8080/
```

To put it online, copy the files to any web server, or turn on GitHub Pages for the `main` branch. GitHub Pages needs a public repository or a paid GitHub plan. Put your own address in [`site.json`](site.json), replace or remove the `connect` message there, and run `npm run build`.

To change the starting brand, color sets, examples or layout names, edit [`assets/js/data.js`](assets/js/data.js).

## Development

The site is plain HTML, CSS and JavaScript with no framework and no outside requests.

```sh
npm run build      # refresh the guide and shared page parts
npm run validate   # color contrast, lists, tags, zip files and internal links
npm test           # features and accessibility, in a real browser
npm run images     # remake the sharing image and screenshots
npm run links      # outside links in the guide
```

```text
index.html             The app
assets/js/data.js      Layouts, backgrounds, fonts, color sets and examples
assets/js/card.js      Draws the image and measures contrast
assets/js/pattern.js   Draws the backgrounds
assets/js/theme.js     Remembers the site's colors between visits
assets/js/share.js     Alt text, meta tags and checks
assets/js/batch.js     Spreadsheet reading and zip files
assets/js/store.js     Saving in the browser
assets/js/app.js       Pages and controls
scripts/guide.mjs      The guide
guide/                 Generated page
site.json              Site address and last-updated date
```

`npm test` draws every layout on every background with short, long, accented, right-to-left and unspaced words. It also rearranges the backgrounds and highlights words. It fails if words overlap or come too close to the edge.

## Accessibility

**The site** targets WCAG 2.1 AA. Every page and layout is tested with [axe-core](https://github.com/dequelabs/axe-core) at desktop and phone widths, in light and dark themes. Automated tests can't find every barrier, so please [report any you meet](https://github.com/jdc724/og-image-builder/issues/new/choose).

**The images** use readable text colors on flat backgrounds, whatever brand colors you choose. Over photos, the app warns you when contrast is below 4.5 to 1. It doesn't check your logo, or know what your photo shows, so look at both and describe the photo in the alt text.

## Privacy

Images, photos and your brand are saved in the browser's storage. They aren't sent anywhere, don't follow you to another device, and are lost if browser data is cleared, so download a backup. Location data is removed from photos.

## License and credits

The code and guide are under the [MIT License](LICENSE). Images you make are yours, with no credit needed.

The fonts are Public Sans, Atkinson Hyperlegible Next, Archivo, Nunito Sans, Source Serif 4, Bitter, Unbounded, Fraunces, Space Grotesk, Lexend and Oswald, under the [SIL Open Font License](assets/fonts/OFL.txt). The photo of John Corbin isn't covered by the MIT License. This is a companion to the [Public Health Skill Tree](https://github.com/jdc724/public-health-skill-tree). It is an independent project, not affiliated with or endorsed by the companies it mentions.
