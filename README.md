# Balance Dispatch

Load weighted products on a pivoting tray, balance both sides and send the order. Three authored orders go from splitting a load to balancing five products at different distances.

## How to play

Try balancing the tray on the opening screen, then start the eight-step interactive tutorial. Follow the highlighted product, slot or button. The practice tray teaches selection, placement, leverage, Undo and the two conditions for dispatch. Completing practice unlocks Order 1 with a fresh score. **Quick rules** opens the reference. You can get back to it or repeat practice via **How to play** mid-game, then resume the current order.

## Play locally

Download and extract the repository ZIP, then double-click `index.html` inside the extracted folder. The game uses the same JavaScript bundle from disk and over HTTP. You can also serve the repository root over HTTP.

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

On macOS or Linux, use `python3` in place of `py`. Open [127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

- **Touch or mouse:** Select a product and activate a tray slot. You can also drag a product onto the tray.
- **Keyboard:** Tab between controls. Enter or Space activates a product, slot or action. Escape dismisses the hint or clears your selection.
- **Balance:** Every product must be loaded. A product pulls harder farther from the pivot. The heavier side dips. Use the hints, **Undo**, **Reset** and **Return to rack** to adjust your load.

## Development

Run `npm ci` to install the development bundler. After changing the JavaScript modules in `src/`, run `npm run build:offline` and commit the updated `offline/balance-dispatch.js`. Run `npm run check:offline` to confirm the bundle matches the source.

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
