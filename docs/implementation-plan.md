# Balance Dispatch implementation plan

Build a playable three-order HTML5 game. Publish each verified milestone to `main` in `f20240218pulkit/Balance_dispatch`.

## 1. Repository and release setup

- Start from the repository's empty default branch. Use plain HTML, CSS and JavaScript ES modules with a root `index.html`, relative URLs and local artwork.
- Use Node’s built-in test runner for rules and authored content. Start the browser version from a local HTTP server. Keep the browser bundle free of package dependencies.
- Record the architecture, feature checks and exact local-run commands alongside the source. Publish this plan before pushing game code.
- Before each publication, test the local milestone and check the remote head. Publish an atomic commit against that head. If it has changed, inspect the new head and integrate before retrying. Verify the new commit on GitHub.

## 2. Rules and content · AD-01 through AD-04

- Define the three boards, weights, slot labels, hints and reference solutions in `src/orders.js`. Verify IDs, dimensions, weights, arm directions, distinct slots and the supplied solution on boot.
- Implement `createSession`, `deriveBoard` and `applyCommand` in `src/game.js`. Keep one location per product and derive side totals, load count, tilt and eligibility from it.
- Apply placement, swaps, displacement, returns and snapshots in one transaction. Undo restores locations. Reset clears layout and history while preserving recorded effort. Hint reveals are monotonic for the round.
- Implement dispatch, confirmation, advance, results and replay with explicit phase guards. Check completeness and exact integer balance before locking the board and recording one result.
- Gate the milestone on rule tests and independent enumeration of all 4,197 legal boards, 44 complete solutions and the 11-placement reference run. Push rules, data, tests and setup.

## 3. Playable interface · AD-01, AD-03, AD-05 and AD-06

- Build the root shell and responsive dispatch station, with original branded pack controls, an animated pivot tray and visible feedback about what to do next.
- Route native buttons through one controller. Add selected product cues, both hint levels, return, undo, reset, disabled dispatch, confirmation, all three rounds, results and replay.
- Bind tilt and readiness to the same rules result. Keep button keys stable, announce changes once, move focus intentionally and respect reduced motion. Verify a complete click and keyboard journey.
- Verify root-relative deployment behavior under local HTTP, including the game at a nested URL. Push the playable version.

## 4. Drag and browser verification · AD-01, AD-02 and AD-05

- Add pointer drag as a second input adapter over the same move command. Capture order ID and board revision, resolve the live transformed slot, cancel on interruption and suppress only the follow-up click from the consumed gesture.
- Verify swaps, replacement, undo and reset through the UI. Check invalid drops, drag followed by tap, reduced motion, disabled and duplicate dispatch, and immediate replay.
- Check 320, 375 and 430 CSS-pixel portrait layouts, landscape and desktop. Run desktop and mobile-emulated browser journeys. Record physical-device and assistive-technology coverage explicitly.
- Push the tested interaction milestone and verify the remote commit.

## 5. Release verification · AD-04 through AD-06

- Run the full suite against the final code. Confirm visible controls and labels, safe startup errors, no blocking requests during gameplay and clean asset loading.
- Verify the repo contains the root game entry, source, README, plan, architecture and test evidence. Record exact browser and deployment coverage, plus the remaining physical-device, screen-reader and first-time playtest checks.
- Verify the final GitHub head and summarize shipped functionality and any open release gates for Pulkit.

The portfolio build uses a fictional dispatch brand and local results. The architecture leaves additional rounds and themes as data and real campaign rewards behind a separate service boundary.
