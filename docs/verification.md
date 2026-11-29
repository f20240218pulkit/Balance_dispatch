# Balance Dispatch verification

## Automated evidence

| Environment | Evidence |
|---|---|
| Node.js 24 | Eight rule tests passed. The independent oracle enumerated 4,197 complete and partial boards, including 44 eligible layouts. The suite also exercised 143,975 move and return candidates across those boards. The clean three-order run took 11 placements. |
| Chromium 158 desktop | Completed the mouse and keyboard journeys. Verified overlap-free horizontal layout, 44 CSS-pixel minimum slot targets, focus forwarding, nested hosting, reduced motion, startup recovery, and no additional requests during play. |
| Chromium 158 Android-profile emulation | Played all three orders using tap at 320px, 375px and 430px portrait and a 700px landscape viewport. A touch drag followed immediately by a tap passed through the instrumented CDP touch path. |
| WebKit 26.5 iPhone-profile emulation | Played all three orders using tap in portrait and landscape, with the expected results and replay. Exercised pointer drag and recovery separately on the same browser engine. |
| Firefox 153 desktop | Completed all three orders and replayed using desktop mouse input. |

The browser suite also checks swap, displacement, return, undo, reset, two-level hint reopening, duplicate dispatch, held Enter, canceled drops and release after reset or resize. During successful journeys it checks for console errors, failed asset responses and new network requests after the game opens. The opening screen renders from the initial HTML while one JavaScript bundle loads. The HTML, CSS and bundle total about 74 KB before compression. Artwork is rendered in CSS and loads without separate image assets.

## Release checks requiring additional evidence

| Check | Procedure |
|---|---|
| Actual Android Chrome and iOS Safari | On a physical device, open the hosted game in the normal browser. Complete and replay all orders. Try a quick drag followed by a tap, change orientation during an order, and check the loading and dispatch controls remain reachable. Record device, OS and browser version. |
| Assistive technology | Play the keyboard route with a screen reader, checking selection, board updates, hint expansion and focus on the next order or results. |
| First-time player test | Watch five new players without giving instructions. Record first-move time, understanding of Order 2, hint usage and completion. Investigate any repeated point of confusion. |
| Public demo | Verify the final hosted URL on a fresh browser after deployment. Check its root and reload behavior and the normal play-through. Local nested HTTP and direct file tests cover both shipped entry paths. |

Emulated iPhone and Android profiles check browser-engine behavior and layouts. Physical-device checks cover the platform-specific behavior left open above.

The direct-file regression opens the extracted layout in a folder name containing spaces and parentheses. It uses only `index.html`, `styles.css` and the prebuilt offline bundle, then completes practice, all three orders and replay.

The mobile UI checks measure visible buttons against a 44 × 44 CSS-pixel minimum and check for horizontal overflow after loading each order. The opening screen checks also cover vertical overflow down to a 320 × 450 viewport, toggling the preview, and closing the rules with touch or Escape.
