# Made by Skows

The website for Made by Skows, Stephen “Skows” Kowalski’s independent game and app studio. Built with static HTML, CSS, and progressive JavaScript. No install is required; after editing game content, run `node tools/build-site.cjs`.

## Local preview

```powershell
node tools/preview.mjs
```

Open <http://127.0.0.1:4173>. The server binds only to the local machine. Set `PORT` to use another port. Refresh the browser after editing files.

## Validation

```powershell
node tools/check-site.mjs
node --check site.js
```

The static checker verifies local URLs, fragments, heading structure, image attributes, and motion media dimensions. Also inspect the homepage, Games catalog, game pages, About, and Contact in a browser at desktop and phone widths. Check keyboard navigation, image enlargement, motion pause/resume, and reduced-motion behavior. A local contact-form check does not verify email delivery; avoid sending test submissions without a reason.

## Structure

The site is a studio site: each game has one player-facing product page, and the work speaks for itself. Every game uses the same components everywhere, in its own colours.

- `tools/build-site.cjs`: generates `index.html`, `games.html`, the five game pages and the redirect stubs. **Edit game content there and rebuild** (`node tools/build-site.cjs`); hand edits to those generated files are overwritten.
- Home (`index.html`) features IdleReach, then shows the other available titles. Home and Games give upcoming titles and demos a compact section below the available catalog. Game pages pair a short pitch and platform links with a lead preview and a gallery, then link to support and applicable policies.
- Each title's wordmark, cover, pitch, platform actions, and media choices live in `tools/build-site.cjs`. Keep each cover usable at narrow widths and add badges for destinations with public listings.
- Logos and icons live in each game's `assets/` folder. The IdleReach and Dungeon Slots wordmarks are images rendered from the games' own pixel fonts. The IdleReach cover image is the game's existing Pixel Boy shoreline art from the [CC0 battlebacks pack](https://tale.itch.io/pixel-boy-battlebacks-pack).
- Shared components in `styles.css` include the studio shell, title covers, product heroes, store links, and galleries. Each game's colours come from `data-theme` (`idle`, `dungeon`, `sotd`, `coin`, `past`).
- The build writes a shared header, footer, and font link into the hand-written pages (About, Contact, Legal).
- Video: any media item can take `video: 'assets/<Game>/clip.mp4'` next to its poster `src`. MP4 clips play like the GIFs (only while on screen, paused by the motion button, never with reduced motion) but are much sharper and smaller. Record new clips as MP4 when you can.
- Share images: `assets/og/<game>.jpg` (1200×630, the game's logo over its art) are used when a page is linked in Discord, iMessage and similar apps. `assets/og/made-by-skows.jpg` covers Home, Games, About and Contact.
- `404.html`: the not-found page GitHub Pages shows for missing URLs.
- `about.html`, `contact.html`, `legal*.html`: hand-written pages using the same header, footer and base styles. Dungeon Slots’ privacy policy covers the one-time Google Play full-game purchase and the purchase verifier.
- `portfolio*.html`, `product*.html`: redirects from the old portfolio, product and retired-project URLs. The checker confirms each redirect target exists.
- `_archive/case-studies/`: the earlier case-study and product pages, kept for reference. `_archive/value/`: VALUE’s pages, held back while the game is on hold. Jekyll does not publish underscore folders, and the checker skips them.
- `site.js`: motion previews with a pause control, and image enlargement.
- `assets/`: game media. Each animated preview starts with a static WebP in `src` and a GIF in `data-motion-src`, with intrinsic `width`, `height` and descriptive `alt`. JavaScript animates only previews in view, pauses when the tab is hidden, and gives visitors a global pause button. Reduced-motion and data-saving preferences default to stills. Phone GIFs (Song of the Day, Cult of Coin) were recorded on a real phone with `adb screenrecord`, with ad banners cropped out; IdleReach from a local dev server with a staged hero; Dungeon Slots from a Windows build of a scratch copy of the Unity project.

## Writing voice

Write for players first: plain, warm and specific, with humor used sparingly. Describe what the game is and why it is fun to play before anything about how it was made. Keep design thinking off the game pages; the About page is the place for how Skows works. Mention AI-assisted programming only where honesty calls for it (the About page). Avoid student, junior or job-seeker framing, invented player feedback, and capture disclaimers in visible copy.

## Publishing

This repository hosts [madebyskows.com](https://madebyskows.com). `CNAME` and `app-ads.txt` remain unchanged. Preview and review locally before committing or pushing changes through the existing hosting workflow. Starting the preview does not publish the site.

IdleReach links to `legal-idlereach-privacy.html`, `legal-idlereach-terms.html`, and `legal-idlereach-data-deletion.html`. Keep those paths stable and check all three on the public site after each release. The data deletion page directs players to the studio’s support address for manual requests.
