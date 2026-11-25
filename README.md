# 502 Rush (React Native / Expo)

A mobile version of the **502** shedding card game (rules from https://502-game.vercel.app/rules).
You play against 1–5 computer opponents. The last player under 502 points wins.

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android/iOS), or press `a` for an Android emulator or `w` for web.

Other commands:

```bash
npm test            # rules engine unit tests (Jest)
npm run typecheck   # TypeScript
npm run lint        # ESLint
```

## Firebase history (bonus)

1. Create a Firebase project, add a **Web app**, and create a **Firestore** database.
2. Copy `.env.example` to `.env` and paste the web app config values.
3. Restart `npx expo start`.

Finished games are saved to the Firestore collection `games`. They are also always saved on the device,
so the History screen still works offline or without Firebase keys.

Suggested Firestore rules:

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

## Project structure

A detailed explanation of every file, component, animation and rule is in [docs/CODE_GUIDE.md](docs/CODE_GUIDE.md).

```
src/
  app/                 Screens (Expo Router)
    _layout.tsx        Stack navigator + GameProvider
    index.tsx          Home
    setup.tsx          Name, number of bots, bot speed
    game.tsx           Game table
    history/index.tsx  List of past games
    history/[id].tsx   Round-by-round detail
  engine/              Pure game logic (no React), unit-tested
    types.ts           Card, Player, GameState, Action
    constants.ts       Hand size 7, limit 502, suits, ranks
    deck.ts            Deck, seeded shuffle
    rules.ts           Which card can be played now
    scoring.ts         Card points, elimination, standings
    reducer.ts         Every state change (play, draw, penalties, rounds)
    ai.ts              Bot decisions
  state/               React glue
    GameContext.tsx    useReducer + helper actions
    useBotTurns.ts     Runs bot moves after a delay
    useSaveGameOnFinish.ts  Saves history at game over
  services/            Firebase + AsyncStorage
  components/          Cards, table, modals, UI
  theme/ utils/
assets/lottie/confetti.json  Win animation (Lottie)
```

## Animation libraries (see package.json)

- `react-native-reanimated`: dealing cards into the hand, played card zooming onto the pile, shake on an illegal card,
  pulsing turn ring, card count pop, button press springs, floating home cards, animated score bar, modal entrances.
- `lottie-react-native`: confetti when you win (`assets/lottie/confetti.json`).
- `expo-haptics`: vibration on penalties, round end and game end.
