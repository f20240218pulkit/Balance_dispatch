# Balance Dispatch systems architecture

29 November 2026 · Implementation specification for the portfolio release

Balance Dispatch is a static, mobile-first browser game. The browser holds one in-memory session. A single rules engine decides where every product is, whether the tray is level and whether an order can dispatch. Touch, mouse, keyboard and drag all submit commands to that engine. The browser renders the resulting board and records each dispatched order exactly once. This document defines the implementation and the evidence needed before release. [Game design and implementation plan](https://chatgpt.com/library?file_id=libfile_c689474f31308191a781371b87e0ed0e&account_id=personal)

## 1. System boundary and architecture decisions

The release opens to a written guide and an eight-step interactive practice order. Completing practice opens the three authored scored orders. A player can place, swap and unload products, recover from mistakes, reveal hints, dispatch each balanced load, review the results and replay. The site uses plain HTML, CSS and JavaScript modules. A static host serves the game files. During play, the browser performs rule evaluation, interaction handling and rendering locally. Reloading or reopening the page starts a new session. The demonstration models dispatch completion inside the game. Any future voucher campaign would have a separate, authenticated service that decides eligibility and issuance.

```mermaid
flowchart TD
    H[Static host] --> B[Browser shell]
    B --> A[Session controller]
    I[Input adapters] --> A
    O[Authored orders] --> G[Rules engine]
    O --> A
    A --> G
    G -->|Next session and result event| A
    A --> V[DOM view]
    V -->|Rendered controls| I
    T[Theme assets] --> V
```

| Decision | Rationale | Consequence and verification |
|---|---|---|
| **AD-01. One browser session and synchronous command processing** | The game is single-player, deterministic and small. | The controller reads the current session, applies one command and installs its result before running DOM effects. Duplicate commands, stale pointer releases and focus events are explicit test cases. |
| **AD-02. Browser-independent rules and one position per product** | The entire board can be derived from product locations. | Rack and tray controls read the same state. Swaps replace a complete location vector in one transaction. A Node test can exercise the game without a DOM. |
| **AD-03. Exact integer balance and derived readiness** | All weights and lever arms are whole numbers. | Zero is an exact equality. Readiness, heavy side and displayed progress come from one calculation. CSS animation never gates dispatch. |
| **AD-04. Authored rounds and enumerable solutions** | A fixed progression teaches one new idea at a time. | Test fixtures verify the reference arrangements and every legal full assignment. Round 2’s narrow solution space is a playtest risk. |
| **AD-05. Semantic HTML controls and CSS transforms** | Slots and products need native activation, labels, focus and predictable hit areas. | The visible tray and slot controls share a transform. Drag hit testing uses live DOM geometry. No canvas, physics engine or continuous simulation loop is required. |
| **AD-06. Static entry and portable assets** | The reviewer should open the URL and play immediately. | Deploy `index.html` at the published root with relative asset paths. Smoke-test the actual published URL and the extracted ZIP under a local HTTP server. |

### Modules and ownership

| Path | Owns | Contract |
|---|---|---|
| `index.html` | Initial loading message, JS-disabled message, landmarks, persistent announcement region, gameplay and results containers. | Imports the app using a relative URL and replaces the loading message with a recoverable startup error if a required module fails. |
| `styles.css` | Responsive layout, control target sizes, tray visuals, appearance of each state, focus treatment, reduced motion and theme variables. | Receives visual state from the view. CSS does not calculate game readiness or change counters. |
| `src/orders.js` | Frozen order definitions, products, slots, help copy and verified examples. | Supplies stable IDs, weights, signed lever arms, spatial placement hints and ordered round metadata. |
| `src/game.js` | Session creation, valid state transitions, move transactions, undo/reset, hints and round snapshots. | Exposes `createSession`, `applyCommand` and `deriveBoard`. Imports no DOM, assets, timers or storage. |
| `src/app.js` | Boot, the current session reference, command routing, stale gesture protection and coordination of rendering, focus and announcements. | All game changes go through its synchronous `send` path. Guards event context before calling the rules engine. |
| `src/view.js` | Keyed DOM updates, visible labels and feedback, enabled controls, hint panel, summary, focus targets and announcement text. | Renders from definitions and session data. Maps semantic events to human-readable copy and locally configured branding. |
| `src/drag.js` | Pointer tracking, preview, release hit testing, gesture cleanup and pointer-click deduplication. | Returns a proposed slot move with the originating board revision. Touch, mouse and keyboard tap placement work independently of this adapter. |
| `assets/` | Original product-pack images and decorative artwork. | Uses local paths and a readable label/weight fallback. The visual skin may change product names, colors and art without changing any weight or ID. |
| `package.json`, `tests/game.test.mjs` | ES-module setup and dependency-free automated rule/content checks. | `npm test` runs the built-in Node test runner. The browser release has no package installation or build requirement. |
| `README.md` | Local-run instructions, controls, testing evidence and source/demo links. | Documents a local static server, the release entry point and the actual browser/device coverage. |

The controller uses the rules, content, view and drag adapter. The view and drag adapter receive callbacks and emit intent. They do not import the running app or each other. The rules module receives the authored data explicitly, allowing small synthetic fixtures in tests. The extra view and drag modules isolate browser behavior from the core files in the original plan. [Node test runner](https://nodejs.org/api/test.html)

## 2. State, data and invariants

### Authored records

| Record | Fields and constraints |
|---|---|
| `Product` | `id`, `name`, `weight`, optional `assetKey`. IDs are unique within an order. The authored release uses integer weights from 1 to 5. Reject unsafe values that could make a turning total lose integer precision. |
| `Slot` | `id`, `arm`, `label`, `column`, `row`. IDs are unique within an order. `arm` is a nonzero signed integer from −3 to +3. `column` and `row` determine the visual layout. Identical arms on the same side use the same visual distance and distinct rows. |
| `Order` | `id`, `title`, `products`, `slots`, `principleHint`, `solutionByProductId`. The list order controls the round sequence, the product array controls rack order and the slot array controls DOM traversal. |
| `Theme` | CSS properties and an asset/name mapping keyed by product asset key. If an asset or name is unavailable, the default label and integer weight still render. |

At boot, validate IDs, sizes, slot positions, signed arms and the references used in each hint. Check that every reference solution places every product in a distinct legal slot and balances. The test suite checks the complete solution space. A future round outside the release content bounds needs its own validation and performance review. The runtime works from the same canonical data as the tests. A worked hint formats the solution from product and slot IDs so brand names or artwork changes cannot leave stale hint labels.

### Session and view data

| State owner | Fields | Lifetime and update rule |
|---|---|---|
| Game session | `phase`, `orderIndex`, active `round`, `results[]`. | Replaced on every accepted game transition. Phase is `playing`, `dispatched` or `results`. Keep the locked board through dispatch confirmation. Entering results clears the active round and renders from dispatch snapshots. |
| Active round | `locations[]`, `selectedProductId`, `undoBoards[]`, `placementActions`, `hintLevel`. | `locations[i]` is a valid slot ID or `null`, indexed by the order’s product array. Each undo entry contains the pre-move location vector. `hintLevel` is 0, 1 or 2. |
| Dispatch snapshot | `orderId`, `title`, `placementActions`, `hintLevel`. | Created once at dispatch. Later orders and replay cannot mutate snapshots from that run. |
| Board calculations | Loaded count, remaining count, left and right turning totals, signed imbalance, heavy side and dispatch eligibility. | Computed from the current definitions and locations. No duplicate stored value can fall out of sync with the board. |
| Controller/view state | Monotonic `boardRevision`, hint panel visibility, active pointer reference and focus intent. | Browser-only state. It never determines the puzzle outcome. A pending drag carries the revision captured when its gesture began. |

**Invariants after every accepted command**

1. There is exactly one location entry per product. Each location is `null` or names an existing slot for that order.
2. Every occupied slot has one occupant. The rack shows the products at `null`. A swap or displacement conserves the product inventory.
3. The model used to calculate the indicator is the model checked by **Dispatch order**. `eligible = phase === playing && remaining === 0 && imbalance === 0`.
4. Within one order, placement count and highest hint level are nondecreasing. Undo and reset change the board without reducing recorded effort.
5. A result exists once per dispatched order, in the authored order. A finished order’s board and record are frozen against further moves.
6. The controller has at most one active drag. Preview coordinates are never part of the game session. A replay starts with a clean session and a new board revision.

The engine calculates `leftTotal` with the absolute distances of left slots and `rightTotal` with the distances of right slots. `imbalance = rightTotal - leftTotal`. Negative is left-heavy, positive is right-heavy and zero is level. An empty or partially loaded tray can read level while the dispatch control remains disabled. The tilt can use `clamp(imbalance × 1.25°, −8°, +8°)`. This is a display mapping and can be tuned independently of the puzzle. All required status information remains visible without the motion.

## 3. Lifecycle and control flow

```mermaid
stateDiagram-v2
    [*] --> Playing
    Playing --> Playing: Place, undo, reset or request hint
    Playing --> Dispatched: Valid dispatch
    Dispatched --> Playing: Next order
    Dispatched --> Results: View final results
    Results --> Playing: Play again
```

Loading and ready are two computed presentations of `playing`. Deriving readiness on every move, undo and reset removes a whole class of invalid state transitions. An order confirmation is a separate phase so users can control the pace. A double activation of **Next order** cannot skip an order because the first command returns the model to `playing`.

### Command processing

1. The event adapter takes a snapshot of the identified product/slot and the origin context. Pointer proposals also carry `boardRevision` and `orderId` from pointer-down. Hit-tested destination data is captured before a render can replace the round’s controls.
2. `app.send(command)` rejects stale proposals and commands that belong to a different order. The reducer applies only commands valid for the current phase. Named actions such as `ADVANCE` and `DISPATCH` remain distinct even though their buttons occupy nearby screen regions.
3. `applyCommand(session, orders, command)` returns the next session and an event such as `placed`, `swapped`, `displaced`, `invalid`, `roundDispatched` or `replayed`. An ordinary rejected command returns the original session. A harmless no-op can be silent. Useful invalid actions get a concise message.
4. The controller installs the session first, then increases `boardRevision` for accepted board mutations, reset, undo, dispatch, advance or replay. A hint and a selection can update the UI without changing the board revision. Opening a hint cancels any pending drag explicitly.
5. The view renders the new board using the derived data, applies focus when requested and updates the live region once for the action. CSS transitions run after the logical commit. No gameplay command depends on an animation or an asynchronous network callback.

```mermaid
sequenceDiagram
    participant I as Input adapter
    participant C as Controller
    participant G as Rules engine
    participant V as DOM view
    I->>C: Submit action and origin context
    C->>G: Apply action to current session
    alt Valid state change
        G-->>C: Next session and event
        C->>C: Commit session and advance revision when needed
        C->>V: Render board, focus and feedback
    else No-op or rejected action
        G-->>C: Existing session and optional feedback
        C->>V: Preserve board and show feedback if useful
    end
```

### Command contract

| Command | Guard and effect | Board revision and user feedback |
|---|---|---|
| `SELECT_PRODUCT(productId)` | Playing phase. Select the current valid product or clear it when reactivated. | Revision unchanged. Highlight the selection. |
| `ACTIVATE_SLOT(slotId)` | Playing phase. With a selection, propose a move. Without one, an occupied slot selects its occupant. An empty slot prompts the player to choose a product first. | A committed move advances the revision. Selection and empty-slot prompts leave it unchanged. |
| `MOVE_PRODUCT(productId, slotId)` | Playing phase. Valid product and destination. A pointer proposal also needs its saved `orderId` and revision to match. | Advance on commit. Announce the destination and any displaced product. |
| `RETURN_SELECTED` | Playing phase with a selected product currently on the tray. Move it to `null`. | Advance on commit. Focus the product’s rack control. |
| `CLEAR_SELECTION` | Playing phase. Clear the selected product if present. | Revision unchanged. Used by Escape after higher-priority UI dismissal. |
| `UNDO` | Playing phase with history. Restore last locations and pop history. Clear selection. | Advance. Announce restored board and updated balance. |
| `RESET_ORDER` | Playing phase. Return products to the rack, clear selection/history and close the hint panel. Keep current recorded moves and hint level. | Advance. Focus the order heading. Existing results stay intact. |
| `REVEAL_HINT(level)` | Playing phase. First open reveals principle. Explicit **Show solution** advances to level 2. Reopening shows the highest revealed level for that order. | Revision unchanged. The hint discloses content without moving a piece. |
| `DISPATCH` | Playing phase. Recompute eligibility from the live board. Append one order result and enter `dispatched` in the same transaction. | Advance. Lock all board mutations, set confirmation and focus the next-step button. |
| `ADVANCE` | `dispatched` phase. Move to a fresh round or to `results` if this was the last. | Advance. Clear pending gestures and hint visibility. Focus the new heading. |
| `PLAY_AGAIN` | `results` phase. Create a new session at Order 1. | Advance page revision while clearing all round and session records. Focus the Order 1 heading. |

### Placement transaction

The engine locates the destination occupant from the starting locations and builds a new location vector. Only after validation does it commit that vector, push the old vector to undo history, add one to the placement count and clear selection. The old vector is retained as an immutable snapshot. Undo restores the entire vector so there is no second operation that can fail while restoring a displaced piece.

| Source and destination | Result |
|---|---|
| Rack or tray → empty slot | Set the moved product’s location to that slot. |
| Tray → occupied slot | Put the moved product in the destination and put its former occupant in the vacated source slot. |
| Rack → occupied slot | Put the moved product in the destination and set the former occupant’s location to `null`. |
| Loaded product → rack via return action | Set the product’s location to `null`. |
| Same slot, rack product returned to rack, invalid or stale target | Preserve locations, selection, history and placement count. A canceled drag restores its origin focus when that control still exists. |

For example, placing item A from the rack onto B’s occupied slot records one action, moves A to the slot and returns B to the rack. Undo puts A back in the rack and restores B to the original slot, while the action counter stays at one. Reset empties the current board and clears undo history. Earlier results survive, and current action and hint counters are carried through. The shortest run is 11 recorded actions, because each of the `3 + 3 + 5` products must enter the tray.

## 4. Input, feedback and responsive rendering

### Tap, click and keyboard

Native buttons drive tap, click, Enter and Space through a delegated `click` handler. The app avoids a second custom activation handler for Enter and Space. Buttons have stable semantic keys for rack products, slots and actions. Occupied slot labels contain the slot position, product name and weight. Empty slots are navigable targets. The view retains focused elements within an order by updating them in place where practical and assigns explicit focus to the destination after a placement, the rack after a return, and the correct heading or button during transitions. A persistent polite live region reports committed moves and state changes. The visible status updates immediately using the same derived board. [Live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions)

| Condition | Visible status and control state |
|---|---|
| Empty board | **Load 3 products** or **Load 5 products**. Dispatch disabled. |
| Partially loaded and level | **Level. 2 products to load.** Dispatch disabled. |
| Partially loaded and tilted | **Left side is heavier. 1 product to load.** Use right as appropriate and handle plural wording. Dispatch disabled. |
| Fully loaded and tilted | **Left side is heavier. Move a product to level the tray.** Dispatch disabled. |
| Fully loaded and level | **Balanced. Ready to dispatch.** Dispatch enabled immediately. |
| Dispatched | Show **Order dispatched**, lock board actions and show **Next order** or **View results**. |

Escape closes the visible hint and returns focus to its trigger. When no hint is open, Escape cancels an active drag or clears selection. A move announcement combines the relevant transaction and balance, such as **Tea moved to Far Left. Juice returned to rack. Left side is heavier.** The starter message explains tap placement while highlighting compatible destinations after selection.

### Drag handling and input parity

1. Accept the primary pointer on a draggable product origin. Save the source, `pointerId`, start coordinates, existing selection and board revision. Leave ordinary pointer activation available while movement stays below a small threshold, initially 8 CSS pixels.
2. After crossing the threshold, capture the pointer and show a lightweight preview. Track current client coordinates with at most one preview paint per animation frame. Keep `touch-action: none` limited to draggable regions where custom touch dragging needs it. Empty tray targets, surrounding surfaces and the rest of the page retain natural scrolling. The tap and keyboard paths remain available.
3. On release, use `document.elementFromPoint(clientX, clientY)` and find the containing slot in the current tray. The capture target can still be the origin, so evaluate the point against the current transformed slot. The preview has `pointer-events: none`. Capture the destination and gesture context, clean up the active pointer, then submit `MOVE_PRODUCT` if the saved context still matches.
4. Clear the active reference before releasing capture so a subsequent `lostpointercapture` has no second effect. Use the same cleanup on `pointercancel`, Escape, window blur and layout interruption or board change. A canceled gesture keeps the board and score. Return focus to the origin when the cancellation leaves the player on the same board and that control still exists.
5. Prevent a recognized drag’s pointer-generated follow-up click from becoming a second action. Scope suppression to the source interaction and the immediately following compatible pointer click. Clear it on the next unrelated pointer gesture or expiration. Native keyboard activation and a fresh independent tap continue to work. Browser tests explicitly cover a drag followed immediately by a tap and a keyboard activation.

When native pointer drag is unavailable, the tap and keyboard routes still reach the shared move transaction. Touch and mouse drags use the same transaction when available. [Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) · [Touch gesture handling](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action) · [Viewport hit testing](https://developer.mozilla.org/en-US/docs/Web/API/Document/elementFromPoint)

### Layout, theme and motion

The page order is heading/progress, feedback, tray, rack and actions. In Order 1, equal-arm slots share columns in two rows. The later boards space slots by arm distance. For the six-slot board at 320 CSS pixels, six 44-pixel controls, four 4-pixel gaps and a 12-pixel pivot gap occupy 292 pixels before outer padding. This leaves 28 pixels for margins in the initial layout budget. Verify actual rendered target size, label fit and tilted bounds across breakpoints. Allow vertical scrolling at short heights and landscape. Keep focus rings clear of clipping and reflow the rack and footer independently of the tray.

The tray and its interactive slots rotate around the same CSS origin. Labels, selection outlines, slot occupancy and direction text communicate the state without color alone. For reduced motion, keep the direction indicator and state text and suppress the tray and dispatch transitions. Use a local CSS skin and original artwork. Product names, weights and focus targets remain ordinary HTML elements under missing images. Audio is optional polish, with a muted starting state if implemented. [Reduced-motion media query](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

### Round content and hint binding

| Order | Product weights and signed arms | Reference assignment by weight | Valid full boards |
|---|---|---|---:|
| 1 · Split the load | `3, 2, 5` · `−1, −1, +1, +1` | 3 and 2 to independent left slots, 5 to a right slot. Side totals 5. | 8 / 24 |
| 2 · Use the lever | `1, 2, 4` · `−2, −1, +1, +2` | 1 → −2, 2 → −1, 4 → +1. Side totals 4. | 2 / 24 |
| 3 · Full dispatch | `1, 2, 3, 4, 5` · `−3, −2, −1, +1, +2, +3` | 1 → −3, 2 → −2, 3 → +2, 4 → −1, 5 → +1. Side totals 11. | 34 / 720 |

Order 2 displays the planned **Farther slots pull more** cue. Principle hints explain equal weights on an equal-arm board, leverage on Order 2 and equal turning totals on Order 3. The solution hint highlights or lists a verified slot assignment built from the current order data. Revealing the solution consumes no actions and places no products. The hint panel is an inline disclosure with an explicit close action, `aria-expanded` and a focusable **Show solution** button. Results show the recorded action count and whether a hint was used for each order. Replay resets the disclosures, board, counters, results, pending gestures and order index.

## 5. Feature-to-implementation traceability

Every portfolio requirement below names its production owner, acceptance condition and verification IDs. A passing rule test establishes logic. A passing browser or device test establishes that a player can reach the same behavior through the normal controls. The release record should name the tested commit, environment and outcome for each applicable row.

| ID | Planned feature | Implementation owner and path | Acceptance condition | Verification |
|---|---|---|---|---|
| **F01** | Guided entry into play | `index.html` → `app.boot` → `tutorial.js` → `view.render` | A fresh visit shows the guide. Completing practice opens a clean Order 1 of 3. Reopening the guide can suspend and restore a live order. | B01, D01 |
| **F02** | Three progressively different orders | `orders.js`, `deriveBoard`, `ADVANCE` | Each board has the authored weights, distances, order and slot layout. The reference solutions and independent solution counts agree. | U01, B01, P01 |
| **F03** | Recognize and select a product | `view` labels and selection → `SELECT_PRODUCT` or `ACTIVATE_SLOT` | Rack and loaded products can both be selected. Focus stays visible. Selecting the same product or Escape clears selection. | U02, B02, A01 |
| **F04** | Tap and click placement | `app` delegated activation → `ACTIVATE_SLOT` → move transaction | A rack or loaded product moves to an empty slot. Inventory remains complete. Exactly one action is recorded. | U03, B01, D01 |
| **F05** | Drag with device-independent outcome | `drag` → guarded `MOVE_PRODUCT` → same move transaction | Release snaps to the visible rotated slot. The resulting state matches tap. Invalid release, capture loss and the next legitimate tap behave independently. | U03, B03, D01 |
| **F06** | Keyboard placement | Native buttons → same activation route | Keyboard alone can select, place, swap, return, undo, use hints, dispatch and replay. Escape and focus work at each transition. | B02, A01 |
| **F07** | Tray-to-tray swap | `game` move transaction with occupied destination | Both locations exchange atomically and exactly one action is counted. | U03, B04 |
| **F08** | Rack-to-tray replacement | `game` move transaction with occupied destination | The old occupant reappears in its own rack position. Status reports both outcomes. | U03, B04, A02 |
| **F09** | Return and cancel | `RETURN_SELECTED`, `drag` cancellation, `CLEAR_SELECTION` | Returning unloads one item and counts once. An invalid, canceled or same-slot drag leaves the board, count and history intact. | U03, B03, B04 |
| **F10** | Undo | `undoBoards`, `UNDO`, `view` recovery controls | One undo restores both locations after swap or displacement. Repeated undo stops at the first board. Recorded effort stays unchanged. | U04, B04 |
| **F11** | Reset an order | `RESET_ORDER`, controller cleanup and focus | The current board and undo history clear. Previous order results, current action count and hint usage remain. | U04, B04 |
| **F12** | Accurate tray and directional feedback | `deriveBoard` → visual status and CSS angle | Sign matches the heavy side. Visual tilt is bounded. Empty, partial and complete boards receive the correct message. | U01, B05, A02 |
| **F13** | Clearly explain leverage | Order 2 authored cue, slot labels, principle hint | A player can identify near and far positions and explain what moving a piece farther does. | U01, B05, P01 |
| **F14** | Two levels of hints | `orders.js`, `REVEAL_HINT`, `view` disclosure | First open gives the rule. **Show solution** gives a legal arrangement. Reopening retains the highest reveal. Using a hint leaves the board and count unchanged. | U05, B06, A01 |
| **F15** | Reject incomplete or unbalanced dispatch | `deriveBoard` → disabled control and live `DISPATCH` guard | A level partial board and a full unbalanced board cannot dispatch. A complete, exact-zero board can dispatch. | U01, U06, B05 |
| **F16** | Record and lock successful dispatch | `DISPATCH` snapshot → confirmation view | Two activations, a held key or delayed pointer release cannot add a second record or alter the locked board. Focus moves to the next action. | U06, B07, A01 |
| **F17** | Advance at the player’s pace | `ADVANCE` → next round or results | Confirmation remains until activated. Repeated activation cannot skip a round. The new board starts empty and the earlier result remains. | U06, B01, B07 |
| **F18** | Results, action count and replay | `round.placementActions`, result snapshots, `PLAY_AGAIN` | Results show three order records and correct hint/move status. The clean run is 11 actions. Replay restores the initial experience with fresh counters. | U04, U07, B01 |
| **F19** | Semantics, feedback and reduced motion | Native controls, persistent live region, CSS preference | Buttons and slot names are meaningful. State can be understood without color, sound or motion. Focus and announcements follow moves and transitions. | A01, A02, B08, D01 |
| **F20** | Touch targets and responsive layout | `styles.css`, slot geometry and indexed control order | All controls are reachable at 320, 375 and 430 CSS pixels, on desktop and after orientation changes. Slot hit areas stay aligned while tilted. | B03, B08, D01 |
| **F21** | One reusable themed skin | Local assets, theme mapping, weight/label fallback | Substituting a pack image or product label leaves puzzles and hint assignments equivalent. Missing art leaves the product playable. | U08, B09 |
| **F22** | Static packaging, reload and recovery | HTML startup status, relative paths, docs and host root | The extracted ZIP and published URL open to Order 1 under HTTP. Refresh restarts. An interrupted required asset load gives a visible recovery path. The game makes no blocking request during play. | B09, D02 |

Campaign reporting, voucher issuance, timed play, order packs and additional skins remain future extensions from the design plan. Their extension boundaries are the authored order data, the theme mapping and post-commit outcome events. The portfolio engine does not need integration code to support those boundaries.

## 6. Verification design and evidence

### Unit and content checks

`npm test` runs rules tests and content checks without a server. Assert both values and transitions. Check rejected commands keep their original session and that successful commands leave snapshots unchanged. The independent enumeration oracle uses the signed sum directly while production `deriveBoard` computes separate left and right totals. This catches sign or inclusion mistakes shared by example-only tests.

| Check | Required assertions |
|---|---|
| **U01 · Definitions and balance** | Product and slot IDs are unique, arm values and labels agree, and each solution fixture uses legal distinct slots. Enumerate all placements, compare readiness against an independent signed sum, and verify mirrored boards have opposite directional imbalance and equal eligibility. Empty and incomplete zero-sum boards are ineligible. |
| **U02 · Selection** | Select rack or tray products by valid ID, toggle selection, activate an occupied slot and clear selection with the shared command. An empty-slot activation without a selection changes no game state. |
| **U03 · Move transactions** | Place, move, swap, displace and return. For each successful move, assert exact changed locations, conserved inventory, one action and one pre-move snapshot. Same-slot, rack-to-rack and invalid IDs change nothing. |
| **U04 · Undo, reset and action accounting** | Restore the exact pre-move board after a swap and a displacement. Undo down to the first board. Reset clears current layout and history and retains current counters and earlier results. Confirm the 11-move reference run without hints or returns. |
| **U05 · Hints** | Level advances only on explicit reveal, stays unchanged on reopening and reset, and clears for a new order. It never edits board positions or placement count. |
| **U06 · Dispatch and advance guards** | Reject incomplete and unbalanced boards. Accept every full valid arrangement. Repeat dispatch, deliver a move into a locked confirmation and repeat advance. Assert one result and ordered progression. |
| **U07 · Results and fresh run** | Earlier snapshots survive moves on later orders. Final advance shows all three records. Replay opens a clean Order 1 with zero counters, no selection and no results. |
| **U08 · Data isolation** | Changes to a theme fixture cannot change order math or identification. Reject missing hint IDs, colliding slots, wrong signed arms, bad weights and invalid solution assignments during content validation. |

### Browser, accessibility and release checks

Use the ordinary URL and controls in browser checks. Browser automation can repeat the health and input paths. Use physical phones for touch behavior, including actual tap-after-drag behavior and orientation changes. Record emulation separately. In the initial implementation, rule tests can run on every change and the browser scenarios can run against the served release candidate before sign-off.

| Check | Procedure and expected evidence |
|---|---|
| **B01 · Full main journey** | Start with a fresh visit. Finish the guided practice, then solve all three orders using the UI. Check the confirmation between orders, verify 11 actions for the known clean path, inspect results and replay. Capture the browser, viewport and commit. |
| **B02 · Input parity and keyboard** | Load the same order through click/tap and native Enter/Space. Compare the occupied slots and action count. Complete a full keyboard-only run using hints and recovery controls. |
| **B03 · Pointer edge cases** | Drag to a moving tilted target. Drop outside. Cancel with Escape and a synthetic cancel test. Lose capture, rotate the device mid-gesture, and release after reset. Drag and immediately tap a second product. Then test keyboard activation. Each intended action fires once. |
| **B04 · Recovery through the UI** | Swap two loaded products, undo, displace one with a rack product, undo, then return an item. Confirm move totals and board restoration. Reset Order 2 and verify the Order 1 record and current counters survive. |
| **B05 · Readiness and hints in context** | Exercise empty, partial-level, partial-tilted, complete-tilted and ready boards. Check status, button state, sign and slot labels. Attempt to dispatch invalid boards through ordinary controls. |
| **B06 · Hint disclosure** | Open principle, reveal solution, close with Escape, reopen and reset. Verify focus, highest reveal and that no piece moved. Compare the shown solution to what the player can place. |
| **B07 · Repeated and stale input** | Repeatedly activate dispatch and advance. Attempt a drag release after order advance or a new run with reused product IDs. Confirm stale input never edits the new board and a double activation never creates a second result. |
| **B08 · Viewport and motion** | Test 320, 375 and 430 CSS pixels, desktop, landscape, browser zoom, reduced motion and muted play. Check touch target measurements, clipping, labels, scroll outside controls and state updates without animation. |
| **B09 · Recovery and assets** | Serve extracted ZIP and hosted root. Block a product image to check the fallback. Simulate a required module or data failure. Verify visible recovery text, successful refresh after restoration and correct relative URLs. Inspect console and requests during a complete successful run. |
| **A01 · Focus and keyboard accessibility** | Inspect accessible names, selection and expanded state, visible focus, focus after move/return/dispatch/advance/replay and Escape behavior. Complete the game keyboard-only with no trap. |
| **A02 · Status and assistive feedback** | Use at least one screen reader, for example VoiceOver or NVDA. Confirm move, balance and dispatch announcements, check contrast and color-independent feedback, and verify rapid pointer movement does not create announcement spam. |
| **D01 · Browser and physical device matrix** | Run the main journey on desktop Chrome and Firefox. Cover iOS Safari and Android Chrome on physical devices where available, with drag, an orientation change and playback at a narrow width. Log physical device, OS, browser and any verification gap. |
| **D02 · Distribution** | Open the actual root URL and hard refresh. Start the extracted source on a local HTTP server. Both distributions play through and replay with the advertised entry path and included assets. |
| **P01 · First-time usability** | Observe five first-time portrait users. Target at least four valid first placements within 10 seconds, four users explaining leverage after Order 2 and four completions using the available hints. Record practiced completion against the 30–45 second target separately. Iterate on the first observed point of confusion. |

### Checks completed during architecture design

I ran a separate reference model against the proposed rules. It enumerated full and partial boards, compared turning totals against a signed-sum check, checked reflected variants, and exercised each item-to-slot action and return. For changed boards it checked displacement, uniqueness, conserved inventory and preservation of the pre-move snapshot. These results validate the specification’s arithmetic and transition shape. The browser implementation and its regression suite have yet to be built and run.

| Order | All legal starting boards | Full boards | Eligible boards | Boards below full load that read level | Candidate move/return checks |
|---|---:|---:|---:|---:|---:|
| 1 | 73 | 24 | 8 | 1 | 1,095 |
| 2 | 73 | 24 | 2 | 5 | 1,095 |
| 3 | 4,051 | 720 | 34 | 109 | 141,785 |
| **Total** | **4,197** | **768** | **44** | **115** | **143,975** |

The counts include the empty board for each order and candidate actions that intentionally do nothing. The 115 incomplete level boards demonstrate why eligibility must depend on both load completeness and balance. Reference-model checks cover the authored boards and local moves. Browser behavior, recovery and human usability need the independent scenarios above.

## 7. Failure handling and quality gates

| Failure or edge case | Expected behavior | Evidence to retain |
|---|---|---|
| Required module or invalid content at startup | Keep the initial shell visible. Report a readable game-load error with reload guidance. Leave game actions unavailable until initialization succeeds. | B09 console and screenshots |
| Art unavailable | Render the same control with readable weight, product label and a simple local fallback. | B09 result |
| Asset path works locally and breaks on hosting | Deploy the actual root with all files and relative references. Check the hosted URL and extracted ZIP independently. | D02 URLs or local entry paths and date |
| Empty or level partial board accidentally looks finished | Keep loaded count and dispatch eligibility visible together. Derive the control and engine guard from the same readiness formula. | U01 and B05 |
| Pointer release arrives after reset or advance | Cancel the active gesture, compare revision and order ID, and ignore the outdated proposal. | B03 and B07 |
| Rapid move leaves a preview or status behind | Clear the active pointer once and render from the committed state. Coalesce only presentation updates. Preserve the order of valid commands. | B03 and D01 |
| Dispatch animation is interrupted | Keep the recorded successful result and next-step control available. Confirmation and progression are driven by phase. | B07 and B08 |
| Player repeatedly stalls on Order 2 | Observe whether labels, empty slots or the leverage concept are unclear. Improve the cue or adjust the board data, rerun content enumeration, and repeat first-time testing. | P01 observations and revised U01 counts |
| Small viewport makes the tray hard to use | Verify actual target rectangles after rotation. Reduce surrounding padding or reflow the board while keeping lever-arm distances distinguishable. | B08 measurements and D01 device checks |

Start the game with local, lightweight assets. Product graphics can load after structural controls are usable. Measure initial transferred page assets and successful first interaction on a real mobile session, and record the device and connection conditions. Prefer simple transform transitions, a bounded preview and stable DOM keys. A failed product image, reduced-motion preference or interrupted animation should never prevent gameplay. Session data is local and ephemeral. Optional campaign extensions require their own performance, privacy and eligibility assessment when their contracts are known.

### Implementation sequence and definition of done

| Stage | Implement and verify | Exit criterion |
|---|---|---|
| **1. Core and first order** | Build content validation, `createSession`, `deriveBoard`, one move transaction, semantic tap controls and Order 1 dispatch. Run U01–U03 for the slice. | A clean first order is playable at phone width, and the model and status agree after every placement. |
| **2. Full session and recovery** | Add the remaining orders, recovery, hint levels, confirmation, results and replay. Complete all unit checks and the main journey. | A player can discover and finish all three orders. Verified reference results, action totals and counters agree. |
| **3. Browser interaction and visual finish** | Add drag, stable focus, announcements, theme art, animation and the responsive layout. Run B02–B09, A01–A02 and the available D01 matrix. | The same game is reachable through touch, mouse and keyboard. Browser and device evidence covers UI-dependent failure cases. |
| **4. Tuning and distribution** | Run the usability exercise, fix observed friction, rerun the affected checks, and package and verify the static bundle and hosted root. | Every F01–F22 row has evidence against the release candidate or an explicitly recorded verification gap. Publish the tested build, source package and README. |

Maintain a release record with the candidate commit, date, test ID, result, browser/device where applicable and a short observation or log. A gameplay blocker, duplicate result, missing keyboard path, lost product, unsolvable order or inaccessible entry blocks release. A device that could only be emulated is listed as such. This keeps claims about quality tied to reproducible evidence and makes it clear what still needs checking before submission.

### Browser implementation notes

The playable implementation separates visual packaging from the weight and arm data using CSS and built-in label fallbacks. There are no runtime image, font or package downloads. For a confirmed touch tap on a board control, the pointer adapter forwards one activation through that button's click path and scopes suppression to the companion native click. This preserves immediate tap after drag in the emulated mobile regression while mouse and keyboard use their normal activation path. Capture stays on the original hit-tested element, including a product label nested inside its button. This avoids treating an implicit touch capture handoff as gesture cancellation.

### Interactive practice

The controller shows the guide, practice board, completion screen or scored session. The practice board is a separate session that uses the same rules, board view and input adapters. Each authored step specifies the expected action. The controller validates the action before applying it, marks the next control after each success and announces the next instruction. A wrong action produces a coaching prompt without changing the board. On completion, the controller creates a new scored session or restores the suspended session. Reopening the written guide during practice preserves the current lesson.
