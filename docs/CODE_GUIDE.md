# 502 Rush — Code Guide

This guide explains what every file in the project does, what each component is responsible for,
which component runs which **animation**, and which file handles which piece of **game logic**.

- App: **502 Rush**, a React Native (Expo SDK 58) version of the 502 card game.
- Language: TypeScript (strict mode).
- Navigation: Expo Router (file-based routes in `src/app/`).
- Animations: `react-native-reanimated` 4, `lottie-react-native`, plus `expo-haptics` for vibration.
- History (bonus): Firebase Firestore + AsyncStorage (on-device copy).

---

## Contents

1. [Big picture: how the app is layered](#1-big-picture-how-the-app-is-layered)
2. [What happens when you tap a card (data flow)](#2-what-happens-when-you-tap-a-card-data-flow)
3. [Folder map](#3-folder-map)
4. [Engine files (`src/engine/`) — the game rules](#4-engine-files-srcengine--the-game-rules)
5. [State files (`src/state/`) — React glue](#5-state-files-srcstate--react-glue)
6. [Services (`src/services/`) — Firebase and storage](#6-services-srcservices--firebase-and-storage)
7. [Screens (`src/app/`)](#7-screens-srcapp)
8. [Components (`src/components/`)](#8-components-srccomponents)
9. [Theme and utils](#9-theme-and-utils)
10. [Config and project files](#10-config-and-project-files)
11. [Animation map: which component animates what](#11-animation-map-which-component-animates-what)
12. [Logic map: which file handles which rule](#12-logic-map-which-file-handles-which-rule)
13. [Tests](#13-tests)
14. [Quick viva answers](#14-quick-viva-answers)

---

## 1. Big picture: how the app is layered

The app is split into layers. Each layer only talks to the one below it.

```
┌──────────────────────────────────────────────────────────────┐
│  SCREENS  (src/app)          Home, Setup, Game, History       │  what the user sees
├──────────────────────────────────────────────────────────────┤
│  COMPONENTS (src/components) Cards, table, modals, buttons    │  reusable UI + animations
├──────────────────────────────────────────────────────────────┤
│  STATE (src/state)           GameContext, useBotTurns,        │  connects React to the engine
│                              useSaveGameOnFinish              │
├──────────────────────────────────────────────────────────────┤
│  ENGINE (src/engine)         reducer, rules, scoring, ai      │  ALL game rules, no React
├──────────────────────────────────────────────────────────────┤
│  SERVICES (src/services)     Firebase, AsyncStorage           │  saving / loading history
└──────────────────────────────────────────────────────────────┘
```

The key idea: **the engine is pure TypeScript with no React in it.**
Screens never change the game state directly. They send an *action* (for example
`{ type: 'PLAY_CARD', cardId: '7H' }`) and the engine's reducer returns the new state.
Because of this:

- The rules live in one place (`reducer.ts` + `rules.ts` + `scoring.ts`).
- The rules can be unit-tested without a phone (`npm test`).
- Bots cannot cheat: they send the same actions as the human, and the reducer checks them.
- Illegal moves are simply ignored (the reducer returns the old state unchanged).

---

## 2. What happens when you tap a card (data flow)

```
You tap a card in <Hand>
   │
   ├─ card is NOT playable → PlayingCard.shake() animation + haptic.error()   (nothing else changes)
   │
   └─ card IS playable
        │
        ▼
  game.tsx  onPlay → haptic.play() → playCard(card.id)          (from useGame())
        │
        ▼
  GameContext  dispatch({ type: 'PLAY_CARD', playerId: 'p0', cardId })
        │
        ▼
  reducer.ts  gameReducer(state, action)
     1. checks phase, whose turn, card in hand, isPlayable()   (rules.ts)
     2. clones state, moves card to the discard pile
     3. applies the card effect (2 → +2, A♠ → +5, 8 → skip, J → choose suit, 7♥ → end round)
     4. if the hand is empty or 7♥ was played → endRound() → scoreRound()  (scoring.ts)
     5. otherwise advanceTurn() to the next active player
     6. emit() records lastEvent (used for banners, haptics, animations)
        │
        ▼
  React re-renders with the new state
     • CenterPiles: new top card ZOOMS onto the discard pile
     • Hand: remaining cards slide together (LinearTransition)
     • StatusBanner: new text slides in
     • OpponentSeat: turn ring starts pulsing on the next player
        │
        ▼
  useBotTurns sees it is a bot's turn → waits 400–1300 ms → dispatch(chooseBotAction(state))   (ai.ts)
     … and the loop repeats until it is your turn again.
        │
        ▼
  When phase becomes 'gameOver' → useSaveGameOnFinish → historyService.saveGame()
     → AsyncStorage (always) + Firestore (if keys are set)
```

---

## 3. Folder map

```
mobile/
├── app.json                 Expo app config (name, icon, package id, plugins)
├── eas.json                 EAS cloud build profiles (preview = APK)
├── package.json             Dependencies (animation libraries are listed here) and scripts
├── tsconfig.json            TypeScript config, "@/..." import alias → src/
├── eslint.config.js         Lint rules (expo config)
├── .env.example             Template for the Firebase keys
├── README.md                How to run, Firebase setup, rules summary
├── docs/
│   ├── ARCHITECTURE.md      Design document (rules spec, layers, plan)
│   └── CODE_GUIDE.md        This file
├── assets/
│   ├── images/              App icon, splash, Android adaptive icon
│   └── lottie/confetti.json Win animation (Lottie JSON, made for this app)
└── src/
    ├── app/                 SCREENS (every file is a route)
    │   ├── _layout.tsx
    │   ├── index.tsx        "/"          Home
    │   ├── setup.tsx        "/setup"     New game settings
    │   ├── game.tsx         "/game"      The card table
    │   └── history/
    │       ├── index.tsx    "/history"   List of finished games
    │       └── [id].tsx     "/history/:id" One game's details
    ├── engine/              GAME RULES (pure TypeScript)
    │   ├── types.ts  constants.ts  deck.ts  rules.ts  scoring.ts  reducer.ts  ai.ts
    │   └── __tests__/engine.test.ts
    ├── state/               REACT GLUE
    │   ├── GameContext.tsx  useBotTurns.ts  useSaveGameOnFinish.ts
    ├── services/            STORAGE
    │   ├── firebase.ts  historyService.ts  deviceId.ts
    ├── components/
    │   ├── cards/   PlayingCard.tsx  CardBack.tsx  Hand.tsx
    │   ├── table/   OpponentSeat.tsx  CenterPiles.tsx  StatusBanner.tsx
    │   ├── modals/  GameModal.tsx  SuitPickerModal.tsx  RoundSummaryModal.tsx
    │   │            GameOverModal.tsx  ConfirmModal.tsx
    │   └── ui/      AppButton.tsx  Screen.tsx  ScoreTable.tsx
    │                Celebration.tsx  Celebration.web.tsx
    ├── theme/colors.ts
    └── utils/   haptics.ts  format.ts
```

---

## 4. Engine files (`src/engine/`) — the game rules

None of these files import React. They can run in Node (that is how the tests run).

### 4.1 `types.ts` — the data shapes

Defines every type the game uses.

| Type | Meaning |
|---|---|
| `Suit` | `'S' \| 'H' \| 'D' \| 'C'` (Spades, Hearts, Diamonds, Clubs) |
| `Rank` | `'A'`, `'2'` … `'10'`, `'J'`, `'Q'`, `'K'` |
| `Card` | `{ id, suit, rank }`, e.g. `{ id: '7H', suit: 'H', rank: '7' }` |
| `Player` | `id`, `name`, `isBot`, `hand: Card[]`, running `score`, `eliminated`, `eliminatedInRound` |
| `Pending` | A penalty waiting for the current player: `none`, `draw2 {count}` (stacked 2s), `ace {count: 5}`, `skip` |
| `Phase` | `setup` → `playing` ⇄ `choosingSuit` → `roundOver` → … → `gameOver` |
| `WinType` | How a round was won: `emptyHand` or `sevenOfHearts` |
| `RoundEntry` / `RoundResult` | One player's line in a round summary / the whole round's result |
| `GameEvent` | The last thing that happened (`play`, `draw`, `penaltyDraw`, `skipped`, `roundEnd`, …). Has an increasing `id` so the UI can react to every event, even two identical ones in a row |
| `GameState` | Everything about the game: players, `drawPile`, `discardPile` (last element = top card), `currentIndex`, `declaredSuit`, `pending`, `round`, `history`, `winnerId`, `seed`, `lastEvent`, `log` |
| `Action` | Everything a player can do: `START_GAME`, `PLAY_CARD`, `CHOOSE_SUIT`, `DRAW`, `ACCEPT_PENALTY`, `NEXT_ROUND`, `RESTART`, `QUIT` |

### 4.2 `constants.ts` — fixed numbers

- `HAND_SIZE = 7` cards dealt per player.
- `ELIMINATION_LIMIT = 502` points.
- `MIN_BOTS = 1`, `MAX_BOTS = 5` (so 2–6 players).
- `TWO_PENALTY = 2`, `ACE_PENALTY = 5`.
- `SUIT_SYMBOL` (♠♥♦♣), `SUIT_NAME`, `BOT_NAMES` (Nova, Blaze, Orbit, Pixel, Echo).

### 4.3 `deck.ts` — cards and shuffling

- `createDeck()` builds the 52 cards (no jokers).
- `nextRandom(seed)` is a small seeded random number generator (mulberry32).
  The reducer must be *pure* (same input → same output), so it cannot call `Math.random()`.
  Instead the seed is stored in the state and moved forward each time.
- `shuffle(items, seed)` is a Fisher–Yates shuffle that returns the shuffled array **and** the new seed.

### 4.4 `rules.ts` — "can this card be played?"

| Function | What it does |
|---|---|
| `isSevenOfHearts`, `isAceOfSpades`, `isJack` | Card checks |
| `isWild(card)` | Jack or 7♥ — can go on anything when no penalty is pending |
| `isSpecial(card)` | 2, 8, J, A♠, 7♥ — cards with an effect |
| `isNeutralStart(card)` | The first face-up card of a round may **not** be a 2, J, any Ace, or 7♥ |
| `topCard(state)` | Last card of the discard pile |
| `isPlayable(card, state)` | **The main rule check** (see below) |
| `getPlayableCards(player, state)` | All legal cards in a hand |
| `nextActiveIndex(players, from)` | Next seat that is not eliminated (play always goes the same direction) |
| `activePlayers(players)` | Players still in the game |

`isPlayable` decides in this order:

1. If a **2-penalty** is pending → only a 2 can be played.
2. If an **Ace penalty** is pending → only an Ace can be played.
3. If a **skip** (8) is pending → only an 8 can be played.
4. A **wild** card (J or 7♥) can always be played.
5. If a Jack named a suit → the card must be that suit.
6. Otherwise → same suit **or** same rank as the top card.

### 4.5 `scoring.ts` — points, elimination, winner

- `cardPoints(card)`: points for a card left in hand
  - 7♥ and A♠ = **100**
  - 2, 8, J = **30**
  - other Aces = **20**
  - 10, Q, K = **10**
  - everything else = **5**
- `handPoints(hand)`: sum of a hand.
- `scoreRound(players, winnerId)`: run at the end of every round.
  1. Every active player adds the points of the cards still in their hand.
  2. Anyone at 502 or more is eliminated, **except the round winner**.
  3. If only one player is left, they win the game.
  4. If *every* active player went over 502, the lowest total wins (tie-break).
- `finalStandings(players, winnerId)`: ranking for the Game Over screen and history —
  winner first, then whoever lasted more rounds, then lower score.
- `pickStarterIndex(...)`: who starts the next round — the player who scored the fewest points
  in the last round; on a tie, the round winner.

### 4.6 `reducer.ts` — every state change (the heart of the game)

`gameReducer(state, action)` is the **only** function that creates new game states.
It always works on a **clone** (`clone()`), so the old state is never changed (React needs this).

Helpers inside the file:

| Helper | Job |
|---|---|
| `createInitialState()` | Empty state in the `setup` phase |
| `cardLabel(card)` | Text like `"7♥"` for messages |
| `clone(state)` | Copies players, hands, piles, history, log |
| `emit(state, type, message)` | Sets `lastEvent` and adds a line to the move log (max 8) |
| `drawCards(state, player, n)` | Draws `n` cards. If the draw pile is empty, shuffles every discard **except the top card** into a new draw pile |
| `advanceTurn(state)` | Moves `currentIndex` to the next active player |
| `startRound(state, starter)` | Shuffle, deal 7 to each active player, turn up a neutral start card (bad cards are put under the deck), set phase to `playing` |
| `endRound(state, winnerId, winType)` | Calls `scoreRound`, updates totals and eliminations, saves the round to `history`, sets phase to `roundOver` or `gameOver` |
| `makePlayers`, `newGame` | Build the human (`p0`) + bots and start round 1 (you start round 1) |

What each action does:

| Action | Logic |
|---|---|
| `START_GAME` | New game with your name, bot count, and a random seed |
| `RESTART` | New game with the **same** name and number of bots, all scores back to 0 |
| `QUIT` | Back to the empty `setup` state |
| `NEXT_ROUND` | Only in `roundOver`: round + 1, choose the starter, deal again |
| `PLAY_CARD` | Checks phase, turn, card in hand and `isPlayable`. Then: **7♥** → round ends at once. **Empty hand** → round ends (if the last card was a 2 or an Ace penalty, the next player still draws it). **2** → `draw2` grows by 2 (2, 4, 6 …). **A♠** (or an Ace on an Ace penalty) → `ace` 5 (never grows). **8** → `skip`. **J** → phase `choosingSuit`, same player stays. Otherwise → next player |
| `CHOOSE_SUIT` | Only after a Jack: store `declaredSuit`, back to `playing`, next player |
| `DRAW` | Only when nothing is pending: draw 1 card, turn passes |
| `ACCEPT_PENALTY` | Take the pending penalty: draw the 2-stack or 5 for an Ace, or lose the turn for a skip. Penalty is cleared, turn passes |

### 4.7 `ai.ts` — how bots decide

`chooseBotAction(state)` returns a normal `Action`, so bots follow exactly the same rules as you.

1. **Choosing a suit after a Jack** → `bestSuit(hand)`: the suit it holds the most (weighted by points), ignoring Jacks.
2. **Penalty pending** → if it can answer (2 on 2, Ace on Ace, 8 on 8) it plays the answering card worth the most points; otherwise it accepts the penalty.
3. **No playable card** → draw.
4. **7♥** → played if it is the last card, if an opponent has ≤ 2 cards, or if the rest of its hand is cheap (≤ 40 points). Otherwise it keeps it for later.
5. **Attack** → if the next player has ≤ 3 cards, play a 2, 8 or A♠ to slow them down.
6. **Normal play** → dump the playable card worth the most points; on a tie, the suit it has more of.
7. **Only wild cards left** → Jack first, 7♥ last.

---

## 5. State files (`src/state/`) — React glue

### 5.1 `GameContext.tsx`

- Holds the game with `useReducer(gameReducer, …)` and shares it with every screen through React Context.
- Holds the **bot speed** setting: `slow` 1300 ms, `normal` 850 ms, `fast` 400 ms (`BOT_DELAY`).
- Gives screens easy helpers so they don't build actions by hand:
  `startGame`, `playCard`, `draw`, `acceptPenalty`, `chooseSuit`, `nextRound`, `restart`, `quit`.
- `newSeed()` is the only place `Math.random()` is used — it creates the seed for a new game.
- `useGame()` is the hook screens call to read `state` and the helpers.

### 5.2 `useBotTurns.ts`

- Runs inside the Game screen.
- When it is a bot's turn (`playing` or `choosingSuit`), it waits the bot delay, then
  dispatches `chooseBotAction(state)`.
- Every new state cancels the old timer (`clearTimeout`), so a bot can never move twice.
- It is **paused** while a Restart/Quit confirmation is open.

### 5.3 `useSaveGameOnFinish.ts`

- When the phase becomes `gameOver`, it saves the game **once** (a `useRef` remembers the `gameId` it already saved).
- Returns the save status shown on the Game Over screen: `saving`, `cloud`, `local`, or `failed`.

---

## 6. Services (`src/services/`) — Firebase and storage

### 6.1 `firebase.ts`

- Reads the Firebase keys from `EXPO_PUBLIC_FIREBASE_*` environment variables (`.env`).
- If keys are missing → `db = null` and `isFirebaseConfigured = false`; the app keeps history on the device only.
- Uses `initializeFirestore(app, { experimentalForceLongPolling: true })` because long polling is more reliable on React Native.

### 6.2 `deviceId.ts`

- Creates a random id once and stores it in AsyncStorage (`device-id:v1`).
- Used to link saved games to this phone without an account/login.

### 6.3 `historyService.ts`

| Function | Job |
|---|---|
| `toRecord(state, deviceId)` | Turns the finished `GameState` into a plain `GameRecord`: date, winner, your place and score, every player's final score, and every round's table |
| `saveGame(state)` | Always saves on the device (AsyncStorage, newest 50). If Firebase is set up, also writes to Firestore collection **`games`** with id `deviceId_gameId`. Never throws |
| `listGames()` | Reads local games; if Firebase is set up, also fetches `where('deviceId', '==', myId)`, merges both by id (no duplicates), sorts newest first. If the cloud fails, shows the device copy |
| `getGame(id)` | One game for the detail screen (device first, then Firestore) |

---

## 7. Screens (`src/app/`)

Every file in `src/app/` is a screen (Expo Router).

### 7.1 `_layout.tsx` — root navigator

- Wraps the whole app in `<GameProvider>` so all screens share one game.
- A `Stack` navigator with no headers. Screen transition animations: **fade** by default,
  **slide_from_right** for Setup and History. Swipe-back is disabled on the Game screen
  (so you can't leave a game by accident).
- Light status bar on the dark background.

### 7.2 `index.tsx` — Home

- Three **floating cards** (A♠, 7♥, J♦) that bob up and down and tilt — the `FloatingCard` component.
- Logo "502 RUSH" and buttons slide in (`FadeInDown`).
- Buttons: **Continue game** (only if a game is in progress), **New game** → `/setup`, **Game history** → `/history`.

### 7.3 `setup.tsx` — New game

- Your name (max 14 characters, default "Player").
- Number of opponents 1–5 (round chips). The bot name pills animate in as you change the number.
- Bot speed: Relaxed / Normal / Quick.
- **Deal the cards** → `startGame(name, bots)` then `router.replace('/game')`.
- Each section slides in with a small delay (`FadeInDown.delay(...)`).

### 7.4 `game.tsx` — the table (main screen)

This screen **only renders and dispatches**; it has no rules of its own.

Parts of the screen, top to bottom:

1. **Header** — round number, "Out at 502", **Restart** and **Quit** buttons (each asks for confirmation).
2. **Opponents** — one `OpponentSeat` per bot.
3. **Centre** — `CenterPiles` (draw pile + discard pile), `StatusBanner` with the instruction, and the last event message.
4. **You** — your name, card count, score, an animated **score bar** (`ScoreBar`), your `Hand`, and action buttons:
   - "Draw N cards" when a 2/Ace penalty is pending,
   - "Accept skip" when skipped and you hold an 8,
   - "Draw a card" on a normal turn.
5. **Modals** — `SuitPickerModal`, `RoundSummaryModal`, `GameOverModal`, two `ConfirmModal`s.

Logic that lives in this screen (UI behaviour only):

| Piece | What it does |
|---|---|
| `bannerFor(state, human)` | Picks the banner text and colour: whose turn, what penalty you face, whether you can answer it, which suit was named, or "No playable card. Draw one" |
| `ScoreBar` | Green → yellow → red bar that grows toward 502 |
| `useBotTurns(...)` | Drives the bots (60 ms delay in fast-forward) |
| `useSaveGameOnFinish(state)` | Saves history at game over |
| Auto-skip effect | If you are skipped and hold no 8, there is nothing to choose, so the skip is accepted after 1.2 s |
| Fast-forward | After you are eliminated, a button lets bots play quickly and skips the round summaries |
| Haptics effect | Watches `lastEvent`: warning when you take a penalty, heavy on round end, success/error on game end, light tap on deal |
| `<Redirect href="/" />` | If no game exists (e.g. app reopened on /game), go home |

### 7.5 `history/index.tsx` — History list

- Loads games with `listGames()` **every time the screen opens** (`useFocusEffect`), and on pull-to-refresh.
- Shows where data came from: "☁ Firebase", "📱 Saved on device", or "⚠ Offline: device copy".
- Stats row: games played, games won, win rate.
- A `FlatList` of `GameRow`s (place badge, "Victory" or "X won", date, players, rounds, your points). Rows slide in one after another.
- Empty state with a "Play now" button.

### 7.6 `history/[id].tsx` — One game's details

- Reads the `id` from the URL (`useLocalSearchParams`) and loads it with `getGame(id)`.
- Shows the final standings (`ScoreTable`) and a card per round (newest first) with each round's score table.
- Handles loading (spinner) and "This game could not be found".

---

## 8. Components (`src/components/`)

### 8.1 Cards

#### `PlayingCard.tsx`
A face-up card drawn with our own design (no images).
- **Shows:** rank + suit in the top-left corner, a big suit symbol in the centre, red for ♥♦ and dark for ♠♣.
- **Special badge** (`specialBadge`): `WIN` on 7♥, `+5` on A♠, `+2` on 2s, `SKIP` on 8s, `WILD` on Jacks.
- **Props:** `card`, `width`, `playable` (cyan border + glow + lifted), `dimmed` (dark shade when it's your turn but the card is illegal), `onPress`.
- **Animations:**
  - *Lift*: playable cards spring 10 px up (`withSpring` on `translateY`).
  - *Press*: the card lifts another 6 px while your finger is on it.
  - *Shake*: `shake()` (exposed with `forwardRef` + `useImperativeHandle`) wiggles the card left-right with `withSequence` of `withTiming` — used when you tap an illegal card.
- `CARD_RATIO = 1.42` (height = width × 1.42) is shared with the other card components.

#### `CardBack.tsx`
A face-down card: purple gradient (`expo-linear-gradient`) with a "502" logo. Used for the draw pile and the little fans of cards on opponent seats. No animation of its own.

#### `Hand.tsx`
Your hand at the bottom of the screen.
- **Sorts** cards by suit then rank so they are easy to read (display only — the engine order is unchanged).
- **Overlaps** cards to fit the screen width; if there are too many (at least 30 px of each card stays visible) the row scrolls sideways.
- Decides for each card if it is `playable` (calls the `isPlayable` prop, which uses the engine) and on tap either calls `onPlay` or shakes the card and calls `onIllegal`.
- **Animations:**
  - *Deal/draw*: each card enters with `FadeInDown` + spring, delayed 45 ms per card, so a new hand looks dealt one by one.
  - *Re-arrange*: `LinearTransition.springify()` slides the other cards smoothly when a card is played or drawn.

### 8.2 Table

#### `OpponentSeat.tsx`
One bot at the top of the table.
- **Shows:** coloured avatar with the initial, a card-count badge, the name, a small fan of card backs (up to 5), and the score (red when ≥ 75 % of 502). When eliminated: faded with "OUT".
- **Animations:**
  - *Turn ring*: a ring around the avatar pulses (opacity + scale, `withRepeat(withTiming)`) while it is that bot's turn; `cancelAnimation` stops it when the turn ends.
  - *Count pop*: the card-count badge springs to 1.35× and back every time the number of cards changes (`withSequence(withSpring, withSpring)`).

#### `CenterPiles.tsx`
The middle of the table.
- **Draw pile** (left): stacked `CardBack`s, cyan border and "Tap to draw" when you may draw, otherwise "N left". Dashed outline when empty.
- **Discard pile** (right): the top card and the card under it, each turned a small fixed angle (`tilt(id)`) so the pile looks natural.
- **Declared suit chip**: after a Jack, shows e.g. "♥ Hearts" under the pile.
- **Animations:**
  - *Card lands*: the new top card enters with `ZoomIn.springify()` (it is keyed by card id, so every new card replays the animation).
  - *Suit chip*: `ZoomIn` when a suit is named.

#### `StatusBanner.tsx`
The one-line instruction in the middle ("Your turn: match 9♣ by suit or value", "Draw 4 cards", …).
- Four tones: `turn` (cyan), `danger` (red, for penalties), `info`, `muted` (bots' turns).
- **Animation:** keyed by its text, so every new message slides in with `FadeInUp`.

### 8.3 Modals

#### `GameModal.tsx`
The shared pop-up shell used by every other modal.
- Dark overlay + rounded panel with title, subtitle, scrollable body and a footer for buttons.
- Can show an `overlay` behind the panel (used for the confetti).
- **Animations:** overlay `FadeIn` (200 ms) and panel `ZoomIn.springify()`. The built-in RN modal animation is turned off (`animationType="none"`) so Reanimated controls it.

#### `SuitPickerModal.tsx`
Appears after **you** play a Jack.
- 2×2 grid of the four suits, each showing how many cards of that suit you hold (to help you choose).
- Tapping one calls `chooseSuit(suit)`.
- **Animation:** the four suit tiles slide in one after another (`FadeInDown.delay(80 * i)`), and scale to 0.95 while pressed.

#### `RoundSummaryModal.tsx`
Appears at the end of every round.
- Title "Round N over" and how it was won ("played the 7♥" or "emptied their hand").
- `ScoreTable` sorted by total: cards left, points added this round, new total, `WIN` / `OUT` tags.
- Lists who was eliminated. If **you** were eliminated, the button says "Watch the rest".
- Button **Next round** → `nextRound()`.

#### `GameOverModal.tsx`
Appears when the game ends.
- "🏆 You win!" or "X wins" + your final place.
- Final standings (`finalStandings`) with `WINNER` and `OUT R#` tags.
- Save status line ("☁ Saved to Firebase history" / "✓ Saved to history on this device").
- Buttons: **Play again** (`restart`), **Game history**, **Home** (`quit`).
- **Animation:** when you win, `<Celebration />` (Lottie confetti) plays behind the panel.

#### `ConfirmModal.tsx`
Simple yes/cancel dialog for **Restart** and **Quit**, built on `GameModal` so it looks the same on Android, iOS and web (unlike `Alert`).

### 8.4 UI

#### `AppButton.tsx`
The app's button. Variants: `primary` (amber), `secondary`, `ghost`, `danger`; optional icon and `small` size.
- **Animation:** springs down to 0.94× while pressed and back to 1× on release (`withSpring` on `scale`).
- Every press also gives a light haptic tick (`haptic.tap()`).

#### `Screen.tsx`
Page wrapper used by every screen: dark indigo gradient background + safe-area padding (keeps content away from the notch and navigation bar).

#### `ScoreTable.tsx`
Reusable points table (round summary, game over, history detail).
- Columns: Player, Cards (optional), +Pts (only if any row has points), Total (red at 502+).
- Highlights your row; shows coloured tags (WIN, OUT, WINNER).
- **Animation:** rows slide in from the right one by one (`FadeInRight.delay(70 * i)`).

#### `Celebration.tsx` (Android / iOS)
Full-screen **Lottie** confetti (`lottie-react-native`) using `assets/lottie/confetti.json`. Plays once (`autoPlay`, `loop={false}`), does not block touches.

#### `Celebration.web.tsx` (web only)
Expo automatically uses this file on web instead of `Celebration.tsx`. A small Reanimated burst of suit symbols (`ZoomIn` with staggered delays, `FadeOut`).

---

## 9. Theme and utils

| File | Job |
|---|---|
| `src/theme/colors.ts` | The "Midnight Arcade" palette (dark indigo table, amber primary, cyan accent, red danger), `seatColors` (one colour per seat for avatars/rings), `radius` and `spacing` sizes |
| `src/utils/haptics.ts` | Safe wrappers around `expo-haptics`: `tap`, `play`, `heavy`, `warning`, `error`, `success`. They do nothing on web and never throw |
| `src/utils/format.ts` | `formatDate(ms)` → "25 Nov 2026, 14:05" for the history screens |

---

## 10. Config and project files

| File | Job |
|---|---|
| `package.json` | Dependencies and scripts. **Animation libraries:** `react-native-reanimated`, `react-native-worklets` (Reanimated's engine), `lottie-react-native`; feedback: `expo-haptics`; gradients: `expo-linear-gradient`. Scripts: `start`, `android`, `web`, `lint`, `test`, `typecheck` |
| `app.json` | App name "502 Rush", Android package `com.rush502.game`, portrait, dark UI, icons and splash, plugins (`expo-router`, `expo-splash-screen`), React Compiler and typed routes turned on, EAS project id |
| `eas.json` | Cloud build profiles: `preview` builds an installable **APK**, `production` builds an app bundle for the Play Store |
| `tsconfig.json` | Strict TypeScript; `@/…` means `src/…` |
| `eslint.config.js` | Expo lint rules (`npm run lint`) |
| `.env.example` | The six `EXPO_PUBLIC_FIREBASE_*` keys to copy into `.env` |
| `.gitignore` | Keeps `node_modules`, `.env`, signing keys and generated `android/` / `ios/` folders out of git |
| `assets/lottie/confetti.json` | The Lottie confetti animation file |
| `assets/images/*` | App icon, Android adaptive icon layers, splash icon, favicon |
| `docs/ARCHITECTURE.md` | The design document written before coding |
| `README.md` | How to run, Firebase setup and Firestore rules, folder summary |
| `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.vscode/` | Editor/assistant settings from the Expo template; not used by the app at runtime |

---

## 11. Animation map: which component animates what

| What you see | Component / file | Library and API |
|---|---|---|
| Cards dealt into your hand one by one | `components/cards/Hand.tsx` | Reanimated `FadeInDown.delay().springify()` (layout animation) |
| Other cards slide together after a play/draw | `components/cards/Hand.tsx` | Reanimated `LinearTransition.springify()` |
| Playable cards lift up and glow | `components/cards/PlayingCard.tsx` | Reanimated `useSharedValue` + `useAnimatedStyle` + `withSpring` |
| Card lifts while you press it | `components/cards/PlayingCard.tsx` | Reanimated shared value `pressLift` + `withSpring` |
| Illegal card shakes | `components/cards/PlayingCard.tsx` (`shake()`) | Reanimated `withSequence` of `withTiming` |
| Played card zooms onto the discard pile | `components/table/CenterPiles.tsx` | Reanimated `ZoomIn.springify()` |
| Named suit chip pops in | `components/table/CenterPiles.tsx` | Reanimated `ZoomIn` |
| Pulsing ring on the bot whose turn it is | `components/table/OpponentSeat.tsx` | Reanimated `withRepeat(withTiming)`, `cancelAnimation` |
| Bot card counter pops when it changes | `components/table/OpponentSeat.tsx` | Reanimated `withSequence(withSpring, withSpring)` |
| Instruction banner slides in on change | `components/table/StatusBanner.tsx` | Reanimated `FadeInUp` |
| Last-move text fades in | `app/game.tsx` | Reanimated `FadeIn` on `Animated.Text` |
| Score bar grows toward 502 | `app/game.tsx` (`ScoreBar`) | Reanimated `useAnimatedStyle` + `withTiming` on width |
| Pop-ups fade and spring in | `components/modals/GameModal.tsx` | Reanimated `FadeIn` + `ZoomIn.springify()` |
| Suit tiles slide in one by one | `components/modals/SuitPickerModal.tsx` | Reanimated `FadeInDown.delay()` |
| Score table rows slide in | `components/ui/ScoreTable.tsx` | Reanimated `FadeInRight.delay()` |
| Buttons squash when pressed | `components/ui/AppButton.tsx` | Reanimated `withSpring` on `scale` |
| Confetti when you win | `components/ui/Celebration.tsx` | **Lottie** (`lottie-react-native`) + `assets/lottie/confetti.json` |
| Confetti on web | `components/ui/Celebration.web.tsx` | Reanimated `ZoomIn` + `FadeOut` |
| Floating cards on the Home screen | `app/index.tsx` (`FloatingCard`) | Reanimated `withRepeat(withTiming, Easing.sin)` |
| Home title/buttons, Setup sections, bot pills slide in | `app/index.tsx`, `app/setup.tsx` | Reanimated `FadeInDown.delay().springify()` |
| History rows and round cards slide in | `app/history/index.tsx`, `app/history/[id].tsx` | Reanimated `FadeInDown.delay()` |
| Screen transitions (fade / slide from right) | `app/_layout.tsx` | Expo Router Stack `animation` option (react-native-screens) |
| Vibration on penalty, round end, game end, deal, taps | `app/game.tsx`, `components/ui/AppButton.tsx`, `setup.tsx` via `utils/haptics.ts` | `expo-haptics` |

---

## 12. Logic map: which file handles which rule

| Game rule / behaviour | Where it is handled |
|---|---|
| 52-card deck, shuffling | `engine/deck.ts` (`createDeck`, `shuffle`) |
| Deal 7 cards each | `engine/reducer.ts` → `startRound` (`HAND_SIZE` from `constants.ts`) |
| Start card can't be 2, J, Ace or 7♥ (goes under the deck) | `engine/rules.ts` `isNeutralStart` + `reducer.ts` `startRound` |
| Who starts round 1 (you) and later rounds (fewest points) | `reducer.ts` `newGame`; `scoring.ts` `pickStarterIndex` |
| Match by suit or value | `engine/rules.ts` `isPlayable` |
| Jack is wild, player names a suit | `rules.ts` `isWild`; `reducer.ts` `PLAY_CARD` → `choosingSuit`, `CHOOSE_SUIT`; UI `SuitPickerModal`; bot `ai.ts` `bestSuit` |
| 2 = next draws 2, stackable (2, 4, 6…) | `reducer.ts` `PLAY_CARD` (`draw2` count + 2), `ACCEPT_PENALTY`; `rules.ts` only 2s answer |
| A♠ = next draws 5, pass on with any Ace, stays 5 | `reducer.ts` `PLAY_CARD` (`ace` 5), `ACCEPT_PENALTY`; `rules.ts` only Aces answer |
| 8 = skip, can be passed on with another 8 | `reducer.ts` (`skip`), `rules.ts`; auto-accept when you hold no 8: `app/game.tsx` |
| 7♥ = play any time (no penalty pending) and win the round at once | `rules.ts` `isWild`; `reducer.ts` `PLAY_CARD` → `endRound(..., 'sevenOfHearts')` |
| Going out on a 2 / A♠ still makes the next player draw | `reducer.ts` `PLAY_CARD` (empty hand branch) |
| No playable card → draw one | `reducer.ts` `DRAW`; UI button and draw-pile tap in `game.tsx` / `CenterPiles.tsx` |
| Empty draw pile → reshuffle discards (keep top card) | `reducer.ts` `drawCards` |
| Card points (100 / 30 / 20 / 10 / 5) | `engine/scoring.ts` `cardPoints` |
| Eliminated at 502 (round winner is safe) | `scoring.ts` `scoreRound`; applied in `reducer.ts` `endRound` |
| Last player left wins; tie-break if everyone is over 502 | `scoring.ts` `scoreRound` |
| Final ranking | `scoring.ts` `finalStandings` |
| Illegal moves ignored | `reducer.ts` (returns old state); UI shake in `Hand.tsx` / `PlayingCard.tsx` |
| Bot decisions | `engine/ai.ts` `chooseBotAction` |
| Bot timing / speed | `state/useBotTurns.ts`, `BOT_DELAY` in `state/GameContext.tsx` |
| Restart (same players, scores to 0) | `reducer.ts` `RESTART`; confirm dialog in `game.tsx`; "Play again" in `GameOverModal` |
| Quit to menu | `reducer.ts` `QUIT`; confirm dialog in `game.tsx` |
| Game end detection | `reducer.ts` `endRound` sets `phase = 'gameOver'` |
| What the instruction banner says | `app/game.tsx` `bannerFor` |
| Save finished game | `state/useSaveGameOnFinish.ts` → `services/historyService.ts` `saveGame` |
| Firestore connection | `services/firebase.ts` |
| History list / detail | `services/historyService.ts` `listGames`, `getGame`; screens in `app/history/` |

---

## 13. Tests

File: `src/engine/__tests__/engine.test.ts` — run with `npm test`.

| Test | Checks |
|---|---|
| scores cards as in the rules | Every point value |
| never eliminates the round winner, eliminates others at 502+ | Elimination rule |
| ends the game when one player is left | Game end |
| rejects bad starting cards | 2, J, A, 7♥ can't start |
| matches by suit or value, and Jacks/7♥ are wild | Basic play rule |
| only allows the matching card while a penalty is pending | Penalty answers |
| stacks 2s and the next player draws the total | 2-stacking |
| A♠ penalty stays at 5 when passed on with another Ace | Ace passing |
| 8 skips the next player without drawing | Skip |
| Jack names a suit that must be followed | Jack |
| 7♥ ends the round and the winner still scores their hand | 7♥ |
| going out on a 2 forces the next player to draw | Last-card penalty |
| ignores illegal moves | Reducer safety |
| bots play complete games to the end without errors | 40 full bot-only games; checks all 52 cards always exist and every game ends |

Other checks: `npm run typecheck` (TypeScript), `npm run lint` (ESLint), `npx expo-doctor`.

---

## 14. Quick viva answers

- **Where are the rules?** In `src/engine/` — mainly `reducer.ts` (what happens), `rules.ts` (what is legal), `scoring.ts` (points and elimination).
- **Why a reducer?** All changes go through one pure function, so the game is predictable, easy to test, and bots can't break the rules.
- **Why a seed instead of `Math.random()`?** A reducer must be pure; storing the seed in the state makes shuffles repeatable (useful for tests).
- **How do bots play?** `useBotTurns` waits a short delay and dispatches `chooseBotAction(state)` from `ai.ts` — the same actions a human uses.
- **Which animation libraries?** `react-native-reanimated` (all card, table, modal and button animations), `lottie-react-native` (win confetti), plus `expo-haptics` for vibration.
- **How is the game end handled?** `scoreRound` finds the winner → `endRound` sets `gameOver` → `GameOverModal` shows results → `useSaveGameOnFinish` saves history → Play again / Home.
- **How does Firebase work here?** `historyService.saveGame` writes a `GameRecord` to the Firestore `games` collection (and AsyncStorage). The History screen reads it back with `listGames`.
- **What if there is no internet / no Firebase keys?** Games are still saved on the device and the History screen shows the device copy.
