# 502 Card Game — Mobile App Architecture (React Native / Expo)

> Source game: **502** from https://502-game.vercel.app/ (rules page: `/rules`, FAQ: `/faq`).
> Mode for the mobile app: **You vs 1–5 AI bots** (offline, single device). Voice/chat/guide screens are out of scope.
> Bonus: game history saved to **Firebase Firestore** + History screen.

---

## 1. Why 502 (and not Rang)

| | 502 | Rang |
|---|---|---|
| Players | 2–6, works with bots | Exactly 4, two teams |
| Mechanics | Match suit/value, special cards, penalty points | Bidding, hidden trump, tricks |
| AI difficulty | Simple rule-based bot is enough | Needs bidding + partner logic |
| Win condition | Last player under 502 | Team trick totals |

502 has fully written rules on the site, a clear state machine, and a bot that is easy to write and explain. That is what you want with a week to go before the demo.

---

## 2. Game rules → implementation spec

This is the contract the engine must satisfy. Each rule here maps to a function in `src/engine/`.

### 2.1 Setup
- Standard 52-card deck, no jokers. Deal **7 cards** to each active (not eliminated) player.
- Flip the top card to start the discard pile. If it is a **2, Jack, any Ace or 7♥**, put it at the **bottom** of the deck and flip again, until the card is neutral.
  *(The rules don't list the 8 as a bad starting card, so a starting 8 is treated as neutral and has no skip effect.)*
- **Starter:** round 1 → the human (seat 0). Later rounds → the player with the **fewest points in the last round** (on a tie, the round winner).
- Play always goes the same direction (there is no reverse card).

### 2.2 A normal turn (nothing pending): do exactly one
1. **Play** one card that matches the top card by **suit or rank**, or
2. **Draw** one card. The turn ends at once, even if you held a playable card or drew one.

If a Jack set a suit, the next card must be that **suit**, a **Jack**, or the **7♥**.

### 2.3 Special cards
| Card | Effect | Can it be answered? |
|---|---|---|
| **Jack** (any) | Wild. Can go on any card. The player names a suit. | Next player plays that suit, another Jack, or 7♥, or draws |
| **7♥** | Wild. **Ends the round now**; the player who played it wins | No |
| **2** (any) | Next player draws 2 | Yes, with another 2. The penalty grows by 2 each time (2→4→6…) |
| **A♠** | Next player draws 5 | Yes, with any other Ace. The penalty **stays at 5** |
| **8** (any) | Next player is skipped | Yes, with another 8, which skips the player after them. Otherwise they lose the turn and **draw nothing** |
| A♥ / A♦ / A♣ | No effect alone | Their only use is passing on an A♠ penalty |

**Penalties come first:** while a 2, A♠ or skip penalty is pending, the player may **only** answer with the matching card type (2 / Ace / 8) or accept the penalty. A Jack or the 7♥ **cannot** cancel a penalty.

### 2.4 Round end
- The round ends when a player **plays their last card**, or **plays the 7♥** at any time.
- If someone goes out on a **2 or A♠**, the next player **must draw the penalty** before scoring and cannot answer it.
- If the draw pile is empty, shuffle the discard pile (all but the top card) into a new draw pile.

### 2.5 Scoring (cards left in hand)
| Card | Points |
|---|---|
| 7♥, A♠ | 100 |
| 2, 8, Jack | 30 |
| A♥, A♦, A♣ | 20 |
| 10, Q, K | 10 |
| 3, 4, 5, 6, 9, other 7s | 5 |

A player who empties their hand scores 0. A 7♥ winner **still counts** the cards in their hand.

### 2.6 Elimination and winning
- Scores carry over between rounds. After scoring, anyone at **≥ 502 is eliminated**. Several players can go out in the same round.
- The **round winner is never eliminated in that round**. They are checked again after the next round.
- The game ends when **one player is left**, and that player wins.
- Tie-break: if every remaining player would cross 502, the **lowest total wins**.

---

## 3. Tech stack (this is what goes in `package.json`)

| Concern | Choice | Why |
|---|---|---|
| Framework | **Expo SDK (latest)** + TypeScript | Runs in Expo Go, easy demo |
| Navigation | **expo-router** | File-based routes that are easy to explain |
| State | **`useReducer` + React Context** | No extra library; the game is one pure reducer |
| Animation | **react-native-reanimated** (card deal, fly-to-pile, flip, shake on an illegal move) + **lottie-react-native** (win confetti, elimination) | The examiner will look for these in `package.json` |
| Feedback | **expo-haptics** | A vibration on penalties and wins |
| Fonts/UI | `expo-font`, `@expo/vector-icons`, `expo-linear-gradient` | Your own visual identity |
| Local storage | `@react-native-async-storage/async-storage` | Device ID and an offline copy of history |
| Backend (bonus) | **firebase** (JS SDK, Firestore) | Works in Expo Go with no native build |
| Tests | `jest-expo` + `@testing-library/react-native` | Unit tests for the rules engine |

> The brief says "use this website for animation integration" but doesn't name the site. If your instructor meant a specific site (for example LottieFiles, or a Reanimated or Moti example site), use that library and keep it in `package.json`. The architecture stays the same; only `src/components/anim/` changes.

Setup commands:

```bash
npx create-expo-app@latest five-oh-two --template tabs
```

```bash
npx expo install react-native-reanimated lottie-react-native expo-haptics expo-linear-gradient @react-native-async-storage/async-storage
```

```bash
npm install firebase
```

---

## 4. High-level architecture

```
┌──────────────────────────────────────────────────────────────┐
│                       UI LAYER (app/, components/)           │
│  Screens: Home · Setup · Game · History · HistoryDetail       │
│  Components: PlayingCard, Hand, Piles, OpponentSeat, Modals   │
│  Animations: Reanimated + Lottie                              │
└──────────────▲───────────────────────────┬───────────────────┘
               │ state (read-only)         │ dispatch(action)
┌──────────────┴───────────────────────────▼───────────────────┐
│                 STATE LAYER (src/state/)                      │
│  GameProvider (useReducer)  ·  useBotTurns (drives the AI)    │
│  useSaveGameOnFinish (calls historyService when it's over)    │
└──────────────▲───────────────────────────┬───────────────────┘
               │ pure functions            │
┌──────────────┴───────────────────────────▼───────────────────┐
│            ENGINE LAYER (src/engine/)  — NO React imports     │
│  types · constants · deck · rules · scoring · reducer · ai    │
│  100% deterministic, unit-tested                              │
└──────────────────────────────────────────────────────────────┘
               │
┌──────────────▼───────────────────────────────────────────────┐
│            SERVICES (src/services/)                           │
│  firebase.ts · historyService.ts · deviceId.ts                │
└──────────────────────────────────────────────────────────────┘
```

**The key design rule:** the engine is plain TypeScript with no React in it. The UI only does two things: it **renders state** and it **dispatches actions**. The bots go through the same `dispatch` as the human, so bots can't cheat and the rules live in one place. This is the main point to make in your viva.

---

## 5. Folder structure

```
SMD_Project/
├── app/                              # expo-router screens
│   ├── _layout.tsx                   # Root stack, fonts, GameProvider, StatusBar
│   ├── index.tsx                     # Home: Play, History
│   ├── setup.tsx                     # Your name, number of bots (1–5), bot speed
│   ├── game.tsx                      # Game table (main screen)
│   └── history/
│       ├── index.tsx                 # List of past games (Firestore)
│       └── [id].tsx                  # One game: per-round score table
│
├── src/
│   ├── engine/                       # PURE GAME LOGIC
│   │   ├── types.ts                  # Card, Player, GameState, Action, Pending
│   │   ├── constants.ts              # SUITS, RANKS, HAND_SIZE=7, LIMIT=502, POINTS
│   │   ├── deck.ts                   # createDeck, shuffle, drawCards (with reshuffle)
│   │   ├── rules.ts                  # isPlayable, getPlayableCards, isNeutralStart
│   │   ├── scoring.ts                # cardPoints, handPoints, scoreRound, eliminations
│   │   ├── reducer.ts                # gameReducer(state, action) → new state
│   │   ├── ai.ts                     # chooseBotAction(state, playerId) → Action
│   │   └── __tests__/
│   │       ├── rules.test.ts
│   │       ├── reducer.test.ts
│   │       └── scoring.test.ts
│   │
│   ├── state/
│   │   ├── GameContext.tsx           # <GameProvider>, useGame() hook
│   │   ├── useBotTurns.ts            # Runs bot moves after a delay
│   │   └── useSaveGameOnFinish.ts    # Saves to Firebase when phase === 'gameOver'
│   │
│   ├── components/
│   │   ├── cards/
│   │   │   ├── PlayingCard.tsx       # Face-up card (custom design), playable glow
│   │   │   ├── CardBack.tsx          # Face-down card
│   │   │   └── Hand.tsx              # Fanned, horizontally scrollable hand
│   │   ├── table/
│   │   │   ├── DiscardPile.tsx       # Top card + animated arrival
│   │   │   ├── DrawPile.tsx          # Tap to draw, shows the count
│   │   │   ├── OpponentSeat.tsx      # Bot avatar, card count, score, turn ring
│   │   │   ├── StatusBanner.tsx      # "Draw 4 or play a 2", "Skipped!", named suit
│   │   │   └── ActionBar.tsx         # Draw / Accept penalty buttons
│   │   ├── modals/
│   │   │   ├── SuitPickerModal.tsx   # Shown after you play a Jack
│   │   │   ├── RoundSummaryModal.tsx # Points per player, who's out, Next Round
│   │   │   └── GameOverModal.tsx     # Winner + Lottie, Play Again / Home
│   │   ├── anim/
│   │   │   ├── useCardFly.ts         # Reanimated: hand → pile
│   │   │   └── Confetti.tsx          # Lottie wrapper
│   │   └── ui/
│   │       ├── AppButton.tsx
│   │       └── Screen.tsx            # Safe area + background gradient
│   │
│   ├── services/
│   │   ├── firebase.ts               # initializeApp + getFirestore
│   │   ├── historyService.ts         # saveGame(), listGames(), getGame()
│   │   └── deviceId.ts               # UUID kept in AsyncStorage
│   │
│   └── theme/
│       ├── colors.ts
│       └── typography.ts
│
├── assets/
│   ├── lottie/  (win.json, eliminated.json)
│   └── fonts/
├── .env                              # EXPO_PUBLIC_FIREBASE_* (DON'T commit)
├── .env.example                      # Committed template
├── app.json
├── package.json
├── tsconfig.json
└── README.md                         # How to run, screenshots, video link
```

---

## 6. Core data model (`src/engine/types.ts`)

```ts
export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 'A'|'2'|'3'|'4'|'5'|'6'|'7'|'8'|'9'|'10'|'J'|'Q'|'K';

export interface Card { id: string; suit: Suit; rank: Rank }   // id e.g. "7H"

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  hand: Card[];
  score: number;          // running total
  eliminated: boolean;
  eliminatedInRound?: number;
}

export type Pending =
  | { kind: 'none' }
  | { kind: 'draw2'; count: number }   // 2, 4, 6, ...
  | { kind: 'ace';   count: 5 }        // always 5
  | { kind: 'skip' };

export type Phase =
  | 'playing'
  | 'choosingSuit'   // a Jack was just played by currentPlayer
  | 'roundOver'
  | 'gameOver';

export interface RoundResult {
  round: number;
  winnerId: string;
  winType: 'emptyHand' | 'sevenOfHearts';
  points: Record<string, number>;      // points added this round
  totals: Record<string, number>;
  eliminatedIds: string[];
}

export interface GameState {
  phase: Phase;
  players: Player[];
  drawPile: Card[];
  discardPile: Card[];       // last element = top card
  currentIndex: number;      // index into players
  declaredSuit: Suit | null; // set by a Jack, cleared by the next non-Jack play
  pending: Pending;
  round: number;
  history: RoundResult[];
  winnerId: string | null;   // whole-game winner
  lastEvent: string;         // drives StatusBanner + animations
}

export type Action =
  | { type: 'START_GAME'; humanName: string; botCount: number }
  | { type: 'PLAY_CARD'; playerId: string; cardId: string }
  | { type: 'CHOOSE_SUIT'; playerId: string; suit: Suit }
  | { type: 'DRAW'; playerId: string }            // normal draw of 1
  | { type: 'ACCEPT_PENALTY'; playerId: string }  // take the 2/Ace cards or the skip
  | { type: 'NEXT_ROUND' }
  | { type: 'RESTART' };
```

---

## 7. Engine logic

### 7.1 `rules.ts` — `isPlayable(card, state)`

```ts
const top = last(state.discardPile);
switch (state.pending.kind) {
  case 'draw2': return card.rank === '2';
  case 'ace':   return card.rank === 'A';
  case 'skip':  return card.rank === '8';
}
// nothing pending
if (card.rank === 'J' || isSevenOfHearts(card)) return true;   // wilds
if (state.declaredSuit) return card.suit === state.declaredSuit;
return card.suit === top.suit || card.rank === top.rank;
```

### 7.2 `reducer.ts` — `PLAY_CARD` step by step

```
1. Guard: right player? phase === 'playing'? isPlayable? If not, return state unchanged.
2. Move the card from hand to discardPile. declaredSuit = null.
3. If card is 7♥             → endRound(winner = player, 'sevenOfHearts')
4. If the hand is now empty:
     if card is 2  → the next player draws (pending.count + 2), no answer allowed
     if card is A♠ → the next player draws 5, no answer allowed
     → endRound(winner = player, 'emptyHand')
5. Apply the card's effect:
     '2'           → pending = draw2(count + 2)   (count starts at 0)
     A♠            → pending = ace(5)
     other Ace while pending ace → pending stays ace(5)  (passes it on)
     '8'           → pending = skip
     'J'           → phase = 'choosingSuit'; return (the turn doesn't advance yet)
     anything else → pending = none
6. currentIndex = nextActivePlayer(currentIndex)
```

The other actions:
- **`CHOOSE_SUIT`**: sets `declaredSuit`, `phase = 'playing'`, and advances the turn.
- **`DRAW`** (only when `pending.kind === 'none'`): `drawCards(1)` with a reshuffle if the pile is empty, then advance.
- **`ACCEPT_PENALTY`**: for draw2 or ace, draw `count` cards; for skip, draw nothing. Then `pending = none` and advance.
- **`NEXT_ROUND`**: redeal to active players, pick a neutral start card, set the starter to the player with the lowest points last round, `round++`.
- **`RESTART`**: return to the initial state, or replay with the same players.

### 7.3 `scoring.ts` — `endRound(state, winnerId, winType)`

```
for each active player: pts = handPoints(hand); score += pts
eliminated = players where score >= 502 AND id !== winnerId
remaining  = active players − eliminated
if remaining.length <= 1 → phase='gameOver', winnerId = remaining[0] (or the lowest total if none)
else                     → phase='roundOver'
push RoundResult to history
```

### 7.4 `deck.ts` — `drawCards(state, n)`
Draw one card at a time. If `drawPile` is empty, take every discard except the top card, shuffle them into a new draw pile, and continue. If both piles are empty, stop early. Never crash.

### 7.5 `ai.ts` — rule-based bot

```
if pending:
    if I hold a matching answer (2 / Ace / 8) → play it
    else → ACCEPT_PENALTY
else:
    playable = getPlayableCards()
    if none → DRAW
    if I hold 7♥ and (any opponent has ≤ 2 cards OR my handPoints ≥ 60) → play 7♥
    prefer: attack cards (2, A♠, 8) when the next player has few cards
          > highest-point normal card (dump points)
          > Jack last (keep it as an escape)
    for a Jack, CHOOSE_SUIT = the suit I hold the most of
```

`useBotTurns.ts`: when `players[currentIndex].isBot` and the phase is `playing` or `choosingSuit`, it waits 600–900 ms with `setTimeout`, then calls `dispatch(chooseBotAction(state, id))`. It clears the timer when the component unmounts or the state changes, which prevents double moves.

---

## 8. Game flow (state machine)

```
  Home ──► Setup ──START_GAME──► [playing] ◄─────────────┐
                                  │   │                  │
                  PLAY_CARD (Jack)│   │PLAY/DRAW/ACCEPT  │CHOOSE_SUIT
                                  ▼   └──► next player ──┘
                           [choosingSuit] ─────────────┘
                                  │
         last card / 7♥ played    ▼
                             [roundOver] ──NEXT_ROUND──► [playing]
                                  │
               ≤ 1 player left    ▼
                             [gameOver] ──RESTART──► Setup / [playing]
                                  │
                                  └──► saveGame() → Firestore
```

---

## 9. Screens and UX (design it yourself, don't copy the site)

| Screen | Contents |
|---|---|
| **Home** | Logo, animated card fan (Reanimated), **Play**, **History** |
| **Setup** | Name input, bot count stepper (1–5), bot speed (Slow/Normal/Fast), Start |
| **Game** | Opponents along the top (avatar, card count, score, turn ring) · centre: draw pile + discard pile + suit badge · `StatusBanner` · your hand at the bottom (playable cards lift and glow, others dimmed) · `ActionBar` (Draw / Accept penalty) · menu ⋮ → **Restart**, Quit |
| **Round summary** (modal) | Table: name, cards left, +points, total, an "OUT" tag · Next Round |
| **Game over** (modal) | Lottie confetti if you win (or a "you were eliminated" animation) · final standings · **Play Again** · Home · History |
| **History** | FlatList of past games: date, winner, your place, rounds, your final score. Pull to refresh, empty state, error state |
| **History detail** | Round-by-round score table for one game |

**Animations to show in the demo:**
1. Deal animation at the start of each round (staggered cards flying from the deck).
2. The played card flies from the hand to the discard pile (`withTiming`/`withSpring`).
3. Penalty draw: cards slide into the target's seat, the banner pulses, plus haptics.
4. A shake on an illegal tap (`withSequence`).
5. Lottie confetti on a win.

**Responsiveness:** size cards from `useWindowDimensions()` (card width ≈ `min(width / 7, 80)`), use `SafeAreaView`, and let the hand scroll horizontally once it has more than about 8 cards. Lock to portrait in `app.json`.

---

## 10. Firebase (bonus)

### 10.1 Firestore schema
```
games (collection)
 └── {autoId}
      deviceId:   string          // from AsyncStorage (identifies this phone)
      playerName: string
      createdAt:  Timestamp       // serverTimestamp()
      totalRounds: number
      winnerName: string
      humanWon:   boolean
      humanPlace: number          // 1 = winner
      players: [ { name, isBot, finalScore, eliminatedInRound|null } ]
      rounds:  [ { round, winnerName, winType, points: {name: pts}, totals: {name: total} } ]
```

### 10.2 Services
```ts
// firebase.ts
const app = initializeApp({ apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY, ... });
export const db = getFirestore(app);

// historyService.ts
saveGame(state)      → addDoc(collection(db,'games'), mapStateToDoc(state))
listGames(deviceId)  → query(collection(db,'games'), where('deviceId','==',id), orderBy('createdAt','desc'), limit(50))
getGame(id)          → getDoc(doc(db,'games',id))
```
- The `where` + `orderBy` query needs a **composite index**. The first time it runs, Firestore logs a link that creates the index in one click.
- **Wrap every call in try/catch.** If Firebase fails (no internet, wrong key), the game must still work and the History screen shows an error message instead of crashing. This matters because the brief gives no marks if the app crashes.
- Optionally, save an offline copy to AsyncStorage too, so history still shows without internet.

### 10.3 Security rules (minimum)
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /games/{id} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasAll(['deviceId','createdAt','players','rounds'])
                    && request.resource.data.players.size() <= 6;
      allow update, delete: if false;
    }
  }
}
```

---

## 11. One-week build plan (demo on Dec 1 / Dec 3)

| Day | Work | Done when |
|---|---|---|
| **1** (Nov 24–25) | Create the Expo project, folders, `types`, `constants`, `deck`, `rules`, `scoring`, plus unit tests | `npm test` passes the rule tests |
| **2** | `reducer.ts` (all actions) + `ai.ts`; simulate a full bot-only game in a test | A 6-bot game runs to `gameOver` with no errors |
| **3** | `GameContext`, `useBotTurns`, a plain Game screen (no animation yet) | You can play a full game against bots |
| **4** | Visual design: cards, table, modals, Home/Setup screens, theme | It looks like your own app |
| **5** | Reanimated + Lottie + haptics, Restart/Replay, edge cases | All the animations listed in §9 work |
| **6** | Firebase: save on game over, History list and detail screens | Past games show up after an app restart |
| **7** | Test on a real phone, screenshots, screen recording, README, push to GitHub, fill in the rubric | All submission items are ready |

---

## 12. Edge cases to test (rubric: "handles game-ending conditions")

- [ ] The start card is a 2/J/A/7♥, so it gets put back and another is flipped
- [ ] A chain of 2s: 2 → 4 → 6, and whoever can't answer draws the full count
- [ ] A♠ passed on with another Ace, and the penalty stays at 5
- [ ] 8 answered with an 8, so the skip moves on; otherwise the turn is lost and no card is drawn
- [ ] A Jack or 7♥ is **not** playable while a penalty is pending
- [ ] After a Jack, only the named suit, a Jack or 7♥ can be played
- [ ] 7♥ ends the round, and the winner still scores the cards left in hand but is not eliminated
- [ ] Going out on a 2 or A♠, the next player draws and can't answer
- [ ] The draw pile runs out and the discard pile is reshuffled
- [ ] Two players eliminated in the same round
- [ ] The human is eliminated: show "you're out" and let the bots finish (or offer to skip to the result)
- [ ] Restart in the middle of a game, and Play Again after game over
- [ ] Firebase offline: no crash

---

## 13. Viva cheat-sheet: one line per file

- `engine/types.ts`: the shape of every piece of game data.
- `engine/rules.ts`: decides whether a card can legally be played right now.
- `engine/reducer.ts`: the only place the game state changes; every move is an action.
- `engine/scoring.ts`: card points, round totals, elimination at 502, choosing the winner.
- `engine/ai.ts`: the bot's decision; it returns the same actions a human dispatches.
- `state/GameContext.tsx`: holds the reducer in React and shares it with the screens.
- `state/useBotTurns.ts`: watches whose turn it is and triggers bot moves after a delay.
- `services/historyService.ts`: reads and writes finished games in Firestore.
- `app/*.tsx`: screens that only render state and dispatch actions.
