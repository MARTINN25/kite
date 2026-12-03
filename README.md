# Kite Metal — landing page

A one-page landing for a fictional steel company card with an AI ledger. The whole page is built around the card itself: a 3D card that turns, opens up into its layers and taps to pay while you scroll.

Designed and developed by Maksym Martyniuk (MARTINM).

**Live:** https://martinn25.github.io/kite/

Demo project. Every name, price and figure is made up.

## Open it

Open `index.html` in a browser. No build step and no server needed, it also works straight from disk.

## What's on the page

1. **Hero + card story** (pinned scene). One sticky stage where scroll drives the card through five poses: hero, steel edge, back, exploded layers and tap-to-pay. Pick the finish (Obsidian, Ember, Aurora, Bone) and reserve with an email.
2. **Features reel.** Vertical scroll moves five feature panels sideways: limits, virtual cards, receipts, currencies, freeze. Each panel animates when it becomes the active one. On phones the panels stack.
3. **Pricing.** Three cards. The Monthly / Yearly switch changes the prices, and each plan button carries the plan into the final form.
4. **Quotes.** Three quotes that rotate every 6 seconds, with dots you can click.
5. **FAQ.** An accordion (one open at a time).
6. **Final call** with a spinning card and an email form.
7. **Footer.** About, Careers, Press, Terms, Privacy, Imprint and Cookies open dialogs with demo text. "Sign in" opens an email-link form.

## Tech

- HTML, CSS and vanilla JS. No libraries.
- CSS 3D transforms for the card. The pose is eased every frame, so motion stays smooth on jumpy mouse wheels.
- The sky video loads after the page and pauses off-screen. There is a 540p version for phones.
- Supports `prefers-reduced-motion`.
- Text on decorative layers can't be selected, so stray blue highlights can't get stuck.
- Add `?instant` to the URL to turn off easing, which is handy for screenshots.

## Files

```
index.html
css/style.css
js/main.js
assets/video/sky-720.mp4, sky-540.mp4
assets/img/…
assets/favicon.svg
```

Footage: Pexels (free licence).
