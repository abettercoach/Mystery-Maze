# Mystery Maze — Web Version — Product Spec

**Version:** 0.2  
**Last updated:** 2026-02-16  
**Status:** Locked for Option A MVP; Option C planned for later

---

## 1. Overview

### 1.1 Purpose

Port the terminal-based Mystery Maze game to the web so it can be:

- Played in a browser and shared over Zoom (e.g. screen share).
- Used in a workshop where **one participant at a time** is the active player; the rest of the audience watches.

### 1.2 Core Loop (unchanged from Python)

1. Player is on a grid of **shrouded** tiles (fog of war).
2. Player presses a **direction** (arrow keys) to attempt a step.
3. **Success:** destination is path → player moves, tile is revealed, success feedback.
4. **Failure:** destination is wall (or out of bounds) → player stays, tile is revealed, failure feedback.
5. **Win:** player reaches the exit tile → celebration, then option to play again or hand off.

---

## 2. Scope

### 2.1 In scope (MVP)

- **Single-page web app:** vanilla HTML, CSS, and JavaScript (no framework required).
- **Maze generation:** recursive backtracking (same algorithm as Python); configurable odd width/height; entry bottom-right, exit top-left.
- **Gameplay:** arrow-key movement; visual and audio feedback for success/failure; celebration on win.
- **Timer:** elapsed time (seconds) displayed; optional **countdown time limit** (configurable, e.g. 60s or 90s).
- **Scoreboard / history:** list of recent games (e.g. time, win/lose, moves) with an easy way to clear it (e.g. “Clear history”).
- **Audience / turn-taking:** mechanism so only one person is “active player” at a time (see §5).
- **Deployment:** suitable for **Render** (static site or small backend); WebSockets only if needed for turn-taking.

### 2.2 Out of scope (for later)

- Multiple simultaneous players in one maze.
- User accounts, login, or persistence across devices.
- Mobile-specific UI (touch controls); desktop-first for workshop/Zoom.

---

## 3. Game Design

### 3.1 Maze

- **Algorithm:** Recursive backtracking (reference: same as Python; e.g. [Invent with Python — Recursion Ch.11](https://inventwithpython.com/recursion/chapter11.html)).
- **Grid:** Odd width and height (min 3); outer border is walls except entry and exit.
- **Default size:** 7×7 (algorithm requires odd dimensions; “6×6” requested, so 7×7 is the smallest valid grid).
- **Entry:** bottom-right tile `(width - 2, height - 1)`.
- **Exit:** top-left tile `(1, 0)`.
- **Tiles:** Each cell is either **path** or **wall**; each has **revealed** or **shrouded**. Entry and exit start revealed.

### 3.2 Movement and feedback

- **Input:** Arrow keys (Up / Down / Left / Right). Optional: on-screen buttons for accessibility.
- **Step:** From current cell, compute destination. If out of bounds → fail. Else reveal destination tile; if path → success and move; if wall → fail and stay.
- **Visual feedback:** Brief, clear indication of success (e.g. green highlight / check) vs failure (e.g. red highlight / X) on the attempted tile or direction.
- **Audio feedback:**
  - **Success:** Random from set (e.g. YES01, YES02, YES03 — or equivalent web-friendly assets).
  - **Failure:** Random from set (e.g. NO02, NO04, NO05).
  - **Win:** Single celebration track (CELEBRATE.wav; WAV is supported in modern browsers).

### 3.3 Timer and time limit

- **When timer starts:** Neither elapsed nor countdown starts when the user presses “Start” / “Play again.” Both start on the **first move** (first arrow-key step).
- **Elapsed timer:** Once started, runs until game ends; displayed as seconds (e.g. “0.00 s” or “12.34 s”).
- **Countdown (optional):** If enabled, a time limit (e.g. 60 s) counts down from when the first move is made.
- **When countdown hits zero (soft “time’s up”):**
  - Game stays on screen; no game over or forced end.
  - Timer keeps running (elapsed time continues).
  - Moves are still allowed; player can keep playing.
  - **Visuals change** to signify we’re past time (e.g. different tint, border, or “Overtime” label) so the audience sees the run is “past time” but play continues.

### 3.4 Scoreboard / history

- **Content (per game):** Player name (optional free text), finish time, win/lose, move count, and **percent of board revealed** at game end.
- **Percent revealed:** `(revealed_tiles / total_tiles) * 100`; gives a sense of exploration vs efficiency.
- **Clear:** One action (e.g. “Clear history” button) clears the list. Storage: `localStorage` (per-browser, no account).
- **Capacity:** Last N games (e.g. 5–10); TBD in implementation.

---

## 4. Visual and UX Design

### 4.1 Aesthetic

- **Direction:** 8-bit inspired, but **softer colors** (not harsh neon) for mainstream appeal.
- **Audience:** Non-coders; clear, readable, minimal cognitive load.

### 4.2 Tile representation

- **Shrouded:** One style (e.g. uniform fog/mist color or pattern).
- **Revealed wall:** Distinct from path (e.g. solid or textured).
- **Revealed path:** Clearly walkable; entry/exit can be subtly distinguished (e.g. “S”/“E” or color tint).
- **Player:** Clearly visible (e.g. icon or character) on current cell.
- **Step feedback:** Short-lived success (e.g. green) / failure (e.g. red) state on the attempted cell or direction.

### 4.3 Layout

- Maze centered or prominently placed; timer and scoreboard in a consistent spot (e.g. above or beside maze).
- Intro and “game over / you won” screens: short copy, single primary action (e.g. “Start” / “Play again” / “Next player”).

### 4.4 Intro and copy

- **Intro:** See §7 (decisions) for chosen style. Options elaborated there.
- Win screen: e.g. “You made it in X.XX seconds” + “Play again” / “Next player”.

---

## 5. Audience / Turn-Taking (Architecture)

**Goal:** One active player at a time; others watch (e.g. via Zoom screen share). Need a way to designate who plays and optionally hand off.

### 5.1 Option A — Single link, host controls (simplest)

- **One URL** for everyone (e.g. `https://mystery-maze.onrender.com`).
- **No backend state:** Each browser runs its own game. Host shares their screen; only the person whose browser is shared is “the player.”
- **Turn-taking:** Done outside the app: host stops screen share, next person shares their screen (or host opens the link in a private/incognito window and shares that). No WebSockets, no server state.
- **Pros:** Easiest to build and deploy (static site on Render). No auth, no sessions.
- **Cons:** Turn-taking is manual and depends on Zoom/screen-share discipline.

### 5.2 Option B — “Player link” vs “Audience link”

- **Audience link:** View-only (or minimal UI): shows the same maze and player position in real time but no input. Read-only.
- **Player link:** Only one session at a time has “control”; that session’s moves are broadcast to all audience views.
- **Requires:** Backend (e.g. Node on Render) + WebSockets (or long polling). Server holds “current maze + position” and “current player session id.” When a new “player” joins, they could take over (or queue).
- **Pros:** True single shared game; audience always sees the same view.
- **Cons:** More complex; need to define “how does the next person become player” (e.g. “Request control” button, host approval, or time-based handoff).

### 5.3 Option C — PIN / room code

- **Host** creates a “room” (e.g. gets a 4–6 digit code). **Audience** goes to same URL and enters the code → they see the shared game. **Host** (or first person to claim it) is the only one who can control; control can be passed (e.g. “Pass control” button visible only to current player or host).
- **Requires:** Backend + WebSockets + simple room state.
- **Pros:** One shared game, clear “room” metaphor, good for workshops.
- **Cons:** More work than Option A; similar complexity to B.

**Phasing (decided):**
- **Phase 1 (ship first):** **Option A** — single link, screen-share turn-taking. Get this working and deployed.
- **Phase 2 (later):** **Option C** — PIN/room code, shared view, in-app “pass control.” Not in MVP.

---

## 6. Technical Stack and Deployment

### 6.1 Stack

- **Frontend:** Vanilla HTML, CSS, JavaScript (no React/Vue/etc. for MVP).
- **Assets:** Use existing WAV files (YES01–03, NO02/04/05, CELEBRATE). Modern browsers support WAV; we’ll ship WAV first. If we need broader support later, we can add converted MP3/OGG in the repo (e.g. via a small script or ffmpeg); no need for you to convert on your end unless you prefer to.
- **Backend (if needed for §5):** Small Node (or Python) server on Render; WebSockets (e.g. `ws` in Node) only if implementing Option B or C.

### 6.2 Deployment

- **Static only (Option A):** Deploy as static site on **Render** (or Netlify/Vercel). No environment variables required for basic play.
- **With backend (Option B/C):** Deploy static frontend + WebSocket server on Render; one Render service, or static + separate WebSocket service.

### 6.3 Browser support

- Modern evergreen browsers (Chrome, Firefox, Safari, Edge). No IE. Assume desktop for workshop.

---

## 7. Decisions and clarifications

### 7.1 Locked decisions

| Topic | Decision |
|-------|----------|
| **Time limit** | Soft “time’s up”: game stays, timer keeps going, moves still allowed; visuals change to show “past time.” Timer/countdown start on **first move**, not on “Start” / “Play again.” |
| **Default maze size** | 7×7 (odd dimensions required; “6×6” → 7×7). |
| **Scoreboard** | Store: player name (optional), time, win/lose, move count, **percent of board revealed**. |
| **Turn-taking** | Ship Option A first; implement Option C in a later phase. |
| **Audio** | Use existing WAV files; ship WAV (browsers support it). Conversion to MP3/OGG can be done in-repo if needed; you don’t need to convert on your end. |

### 7.2 Intro screens — choice

**Chosen:** **Option 2 — Single intro + Start button.**

- One screen with a short blurb (e.g. 1–2 sentences) and a single “Start” or “Enter the maze” button.
- One click and the maze appears; no multi-step story.
- Faster to first move; simpler for a general audience.

### 7.3 “Next player” button — elaboration

- **In Phase 1 (Option A):** “Next player” means: **reset the game in this same tab** (new maze, timer at 0, ready for the next person). The “next player” is whoever is now at the keyboard or sharing their screen — turn-taking is done via Zoom/screen share, not inside the app. No server, no “pass control.”

- **In Phase 2 (Option C):** When we add rooms, “Next player” can also mean **“Pass control”** — release control so another person in the same room (viewing the same game) can become the active player in their browser. For MVP we only implement the simple reset; “Pass control” comes with Option C.

---

## 8. File and Module Outline (to be refined)

Rough structure for the web app:

```
mystery_maze_web/
├── index.html          # Single page; optional intro, game view, scoreboard
├── css/
│   └── style.css       # 8-bit inspired, soft palette; tile and layout
├── js/
│   ├── maze.js         # Grid, recursive backtracking, tile state
│   ├── game.js         # Game loop, input, win/lose, timer
│   ├── audio.js        # Load and play success / failure / celebrate
│   └── ui.js           # DOM updates, intro, scoreboard, modals
├── audio/              # Existing WAVs (YES01–03, NO02/04/05, CELEBRATE); add MP3/OGG only if needed
│   ├── YES01.wav, ...
│   └── CELEBRATE.wav
├── SPEC.md             # This file
└── README.md           # How to run locally, deploy on Render
```

---

## 9. Success Criteria (MVP)

- [ ] Playable in browser with arrow keys; movement and feedback match Python behavior.
- [ ] Maze generated with same recursive-backtracking logic; entry/exit correct; default 7×7.
- [ ] Visual and audio feedback for success, failure, and win.
- [ ] Timer and countdown start on first move only; soft “time’s up” with overtime visuals; elapsed timer visible.
- [ ] Scoreboard: player name, time, win/lose, move count, percent revealed; clearable (e.g. “Clear history”).
- [ ] Deployable on Render as static site (Option A).
- [ ] One-at-a-time play via Option A (single link + screen share); “Next player” resets game in same tab.

---

*End of spec. Open: intro style (§7.2). Once chosen, ready for implementation.*
