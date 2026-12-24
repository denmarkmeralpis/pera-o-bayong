# 🎄 Pera o Bayong? Family Christmas Edition

A game show for the family Christmas party, played on your local network. A laptop runs the game.
The TV or projector shows the stage (`/display`). The host runs every step from a phone (`/host`).
It needs no internet and no accounts. One server can run **several separate games** at the same time,
each with its own host, PIN and TV.

Each contestant picks one of several woven **bayongs** with a hidden prize inside. The host keeps
raising a cash offer. The contestant must choose **PERA** (take the cash) or **BAYONG** (keep the
mystery prize). Then the bayong is opened on stage with a full reveal.

---

## 1. Requirements

- **Node.js 22** (or 20.19+), tested on Node 22. Download it from <https://nodejs.org> if `node -v` fails.
- One computer for the TV (a laptop with HDMI is ideal).
- A phone on the **same Wi-Fi** for the host (optional: the laptop alone works with keyboard shortcuts).

## 2. Install (once)

```bash
cd pera-o-bayong
npm install
```

After `npm install` the game needs no internet. All fonts, images and sounds are included.

## 3. Run it

```bash
npm run dev
```

This one command starts the whole game (server, real-time sync and screens). The terminal shows:

```
🎄  PERA O BAYONG?  — Family Christmas Edition
📺  TV / Projector display:  http://192.168.1.54:3000/display/K7QM
📱  Host controller:         http://192.168.1.54:3000/host/K7QM
🎟️  Game code:               K7QM
🔑  Host PIN:                1225
➕  Create or join a game:   http://192.168.1.54:3000
```

It also shows a **QR code** for the host page.

1. On the TV computer, open the **display** link in Chrome or Edge. Click the screen once to turn on sound and fullscreen.
2. On your phone, scan the QR code (or type the host link) and enter the PIN. **The default PIN is `1225`.**
3. Press **Start / Next contestant** on the phone. That's it.

The title screen also shows the host QR code until a host phone connects.
While there is only one game, the short links `/display` and `/host` open it too.

### Several games at once

Each game has a 4-character **code** (like `K7QM`) and its own PIN, TV screen, prizes, settings, history and budget.
Nothing is shared between games.

- **Create a game:** open the home page (`http://<your-ip>:3000`) on any device, enter a family name and a PIN, and
  press **Create game**. That device becomes the host. Anyone who can open the page can create a game.
- **Connect its TV:** open the home page on the TV computer, type the code and press **TV**.
- **Add another host phone:** scan the QR code in the game's Settings, or type the code and press **Host**. It needs that game's PIN.
- **Delete a game:** Settings → Reset → **Delete this game**. This removes its prizes, history and uploads for good.

The host always sees the code at the top of the controller. The home page doesn't list other games.

> The server is made for a home or party network. Don't put it on the open internet: anyone could create games there.

### For the party: production mode (faster and smoother)

```bash
npm run party      # = npm run build && npm start
```

`npm start` serves the optimized build. Run `npm run build` again after any code change.

### Useful environment variables

| Variable      | Default        | What it does                                                                 |
| ------------- | -------------- | ---------------------------------------------------------------------------- |
| `PORT`        | `3000`         | Port to listen on. If it is busy, the next free port is used automatically.  |
| `HOST_PIN`    | `1225`         | PIN of the **first** game, created when there are no saved games (4–8 digits). Other games get their PIN when they are created. |
| `MAX_GAMES`   | `50`           | How many games the server can hold.                                          |
| `PUBLIC_HOST` | auto-detected  | Force the IP/hostname shown in links and QR codes (e.g. `192.168.0.10`).      |
| `DATA_DIR`    | `./data`       | Where the saved games and uploaded files are kept.                           |

Example: `PORT=8080 HOST_PIN=2468 npm run dev`

---

## 4. How a round goes

| Step              | TV shows                                                        | Host does                                    |
| ----------------- | --------------------------------------------------------------- | -------------------------------------------- |
| **Title**         | “PERA O BAYONG?”, family name, event title                      | —                                            |
| **Intro**         | “ANG SUSUNOD NA SUSUBOK NG KANYANG SWERTE…” then the name       | *Next contestant*, types the name            |
| **Pili** (choose) | Numbered bayongs, “ALING BAYONG ANG PIPILIIN MO?”               | Taps a number to point, then **Lock**        |
| **Alok** (offers) | Animated ₱ counter, PERA vs BAYONG panels, countdown            | +₱50 / +₱100 / +₱500, custom offer, open another bayong, *Huling Alok*, timer |
| **Desisyon**      | “PERA? SIGURADO KA NA BA?” then the PERA! / BAYONG! stamp        | PERA or BAYONG, then **Confirm**             |
| **Reveal**        | Dark stage, spotlight, shaking bayong, golden light, 3-2-1, prize, reaction | **Reveal**, then *Reveal all*         |
| **Resulta**       | Contestant, chosen bayong, final offer, decision, contents, prize won | **Next contestant**                    |

**Undo** (top right on the phone, or Ctrl/⌘+Z) steps back through any mistake, including a confirmed decision.

### Fairness and secrecy

- Prizes go into the bayongs **when a contestant's round starts**. They never change after that, whatever the decision.
- Only the server and a logged-in host know what is in an unopened bayong. The TV gets a prize's details only at the moment it opens, even during transitions. You can check this with `npm run smoke`, which audits every display update.
- On the phone, **Lihim na laman** (secret contents) shows the hidden prizes privately. It hides itself again after 45 seconds.

---

## 5. Prizes (🎁 Premyo tab)

- Comes with 11 sample prizes, from **Cash Jackpot ₱2,000** down to **Yakap ni Lola ₱0** and **Merry Christmas Lang**.
- Add, edit, delete or switch prizes on/off. Each prize has a name, value, picture (upload from the phone camera or gallery), category (Jackpot · Cash · Regular · Funny · Consolation) and an optional reveal message.
- **Bayong count:** 3 to 10.
- **Assignment:** random (with an optional *guarantee a big prize* switch) or **manual** (pick exactly what goes in each bayong).
- *Restore sample prizes* brings the originals back.

## 6. Record and budget (📒 Talaan tab)

Game history for every finished round, with cash paid out for PERA and prize value given for BAYONG.
It also shows total spent and **remaining budget** (set the budget in Settings).

## 7. Settings (⚙️ tab)

Event title and family name, countdown length, party budget, sound volume, **custom sound uploads**
(replace any sound effect with your own mp3/wav, and test it on the phone or the TV), host PIN, and
the game code with its QR codes. The **Reset** card has *Reset current round* (same contestant, prizes drawn again),
*Reset entire game* (clears the round, history and budget tracking, and keeps prizes and settings) and
*Delete this game* (removes the whole game).

## 8. Running it from the laptop only (keyboard shortcuts)

The host phone is optional. On the TV page, press **?** and enter the PIN once. That laptop then
becomes an operator and these keys work (they also work on the host page with a keyboard):

| Key                       | Action                                                   |
| ------------------------- | -------------------------------------------------------- |
| Space / Enter             | Next step (bayongs → lock → offers → reveal → results)   |
| N                         | New / next contestant                                    |
| 1–9, 0                    | Point at a bayong (0 = #10)                              |
| Shift + 1–9, 0            | Open another bayong during offers                        |
| ↑ / ↓                     | Offer ±₱100 (Shift ±₱500, Alt ±₱50)                      |
| O                         | Type a custom offer                                      |
| H                         | Toggle *Huling Alok* (final offer)                       |
| P / B                     | Contestant picks PERA / BAYONG                           |
| Y / Esc                   | Confirm / cancel the decision                            |
| T / Shift+T               | Start-pause / reset countdown                            |
| V                         | Reveal the chosen bayong (again = skip the animation)    |
| A                         | Reveal all bayongs                                       |
| R                         | Show results                                             |
| C · D · J · W · K · L     | Confetti · Drumroll · Applause · Wah-wah · Shake · Lights |
| Ctrl/⌘+Z or U             | Undo                                                     |
| F                         | Fullscreen                                               |

---

## 9. Saving, refreshes and disconnects

- Each game is saved to its own file, `data/games/<CODE>.json`, after each change: settings, prizes, the current round, history and budget.
  If the laptop sleeps, the browser refreshes or the server restarts, the game continues exactly where it stopped.
- Phones and the TV reconnect automatically. The TV shows a small badge while reconnecting.
- Uploaded pictures and sounds are kept in `data/uploads/`.
- To start over, use *Reset entire game* in Settings. For default prizes and settings too, create a new game.
- **Updating from a version with a single game:** your saved game is moved over on the first start and gets a code. The old
  file is kept as `data/state.json.bak`. Use the new links, and enter the PIN once more on each device.

## 10. Troubleshooting

| Problem | Fix |
| --- | --- |
| Phone can't open the host link | Phone and laptop must be on the same Wi-Fi (not guest Wi-Fi). Allow Node.js through the firewall when the OS asks (Windows: *Allow access* on private networks; macOS: *Allow incoming connections*). |
| Wrong IP shown (VPN, several adapters) | Look at “Other addresses” in the terminal, or set `PUBLIC_HOST=<your-ip>`. |
| No sound on the TV | Click the TV page once (browsers block sound until you interact). Check the volume in Settings. |
| “Too many wrong PINs” | Wait the few seconds/minutes shown. The PIN is printed in the terminal. |
| Forgot a PIN | Restart the server: the terminal lists every game with its PIN. It is also in `data/games/<CODE>.json` under `settings.pin`. |
| “Walang ganitong laro” (no such game) | The code is wrong or the game was deleted. Check the code at the top of the host's controller. |
| Port already in use | The server picks the next free port automatically. Use the links printed in the terminal. |

## 11. For developers

```bash
npm run dev        # dev server with hot reload (Express + Socket.IO + Vite on one port)
npm run typecheck  # TypeScript check
npm run build      # production build into dist/
npm start          # serve the production build
npm run smoke      # end-to-end test against a running server (uses its own temporary games)
                   # option: GAME_URL=http://localhost:3000
```

**Stack:** React 19 + TypeScript, Vite, Tailwind CSS v4, Framer Motion, Express 5, Socket.IO 4,
JSON-file persistence. Sounds are synthesized with the Web Audio API. All artwork (bayongs, parols,
prize pictures) is original SVG.

```
server/      Express + Socket.IO server, game list, game engine (state machine, timers, undo), persistence, LAN/QR
shared/      Types and constants shared by server and browser (sample prizes, reactions, timings)
src/display/ TV screen: stage, scenes (Welcome, Intro, Board, Reveal, Results), effects
src/host/    Phone controller: Laro / Premyo / Talaan / Settings tabs
src/landing/ Home page: create or join a game
src/lib/     Socket connection, sound engine, keyboard shortcuts
public/      Prize illustrations and favicon
data/        Saved games + uploads (created at runtime)
```

Maligayang Pasko! 🎁
