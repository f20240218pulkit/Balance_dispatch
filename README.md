# Balance Dispatch

Load weighted products on a pivoting tray, balance both sides and send the order. Three authored orders go from splitting a load to balancing five products at different distances.

## How to play

The game opens on a full guide and an eight-step interactive practice order. Follow the highlighted product, slot or button. The practice tray teaches selection, placement, leverage, Undo and the two conditions for dispatch. Completing practice unlocks Order 1 with a fresh score. Open **How to play** mid-game to review the guide or repeat practice, then resume the current order.

## Play locally

The game uses plain HTML, CSS and JavaScript. It runs on a static web server with no build step, account or API key.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). On Windows, `py -m http.server 8000` is equivalent. Host the repository’s root, where `index.html`, `styles.css` and `src/` are located.

- **Touch or mouse:** Select a product and activate a tray slot. You can also drag a product onto the tray.
- **Keyboard:** Tab between controls. Enter or Space activates a product, slot or action. Escape dismisses the hint or clears your selection.
- **Balance:** Every product must be loaded. A product pulls harder farther from the pivot. The heavier side dips. Use the hints, **Undo**, **Reset** and **Return to rack** to adjust your load.

## Tests

Use Node.js 22 or later and run `npm test`. The unit suite checks the three layouts against an independent signed-sum oracle, along with swaps, undo, hint levels, dispatch guards and the full 11-placement journey.

[Implementation plan](docs/implementation-plan.md) · [Systems architecture](docs/architecture.md)

The browser smoke suite uses Playwright as a development-only tool. To run it locally from the repository root:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium webkit firefox
node tests/browser-smoke.mjs
```

Pass `chromium`, `webkit` or `firefox` to run one engine. The test script starts its own local server. On Linux, the engines may also need their system libraries.

[Verification record](docs/verification.md)
