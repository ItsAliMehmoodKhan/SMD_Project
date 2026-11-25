/**
 * The 502 game reducer: the ONLY place where game state changes.
 * The UI and the bots both send Actions here. Illegal actions are ignored (state returned unchanged).
 */
import { ACE_PENALTY, BOT_NAMES, HAND_SIZE, SUIT_NAME, SUIT_SYMBOL, TWO_PENALTY } from './constants';
import { createDeck, shuffle } from './deck';
import { isAceOfSpades, isNeutralStart, isPlayable, isSevenOfHearts, nextActiveIndex } from './rules';
import { pickStarterIndex, scoreRound } from './scoring';
import type { Action, Card, GameEvent, GameEventType, GameState, Player, WinType } from './types';

export const HUMAN_ID = 'p0';

export function createInitialState(): GameState {
  return {
    gameId: '',
    phase: 'setup',
    players: [],
    drawPile: [],
    discardPile: [],
    currentIndex: 0,
    declaredSuit: null,
    pending: { kind: 'none' },
    round: 0,
    history: [],
    winnerId: null,
    seed: 1,
    lastEvent: null,
    log: [],
  };
}

export const cardLabel = (c: Card) => `${c.rank}${SUIT_SYMBOL[c.suit]}`;

// ---------------------------------------------------------------------------
// Helpers. They work on a cloned "draft" state, so mutating it is safe.
// ---------------------------------------------------------------------------

/** Copy everything the reducer may change, so the original state is never mutated. */
function clone(state: GameState): GameState {
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    drawPile: [...state.drawPile],
    discardPile: [...state.discardPile],
    history: [...state.history],
    log: [...state.log],
  };
}

function emit(s: GameState, type: GameEventType, message: string, extra: Partial<GameEvent> = {}) {
  s.lastEvent = { id: (s.lastEvent?.id ?? 0) + 1, type, message, ...extra };
  s.log = [message, ...s.log].slice(0, 8);
}

/**
 * Draw n cards for a player. If the draw pile is empty, every discard except the top card
 * is shuffled into a new draw pile. Stops early if both piles are empty.
 */
function drawCards(s: GameState, playerIndex: number, n: number): number {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (s.drawPile.length === 0) {
      if (s.discardPile.length <= 1) break;
      const top = s.discardPile.pop()!;
      const shuffled = shuffle(s.discardPile, s.seed);
      s.drawPile = shuffled.result;
      s.seed = shuffled.seed;
      s.discardPile = [top];
      emit(s, 'reshuffle', 'Discard pile shuffled into a new deck');
    }
    s.players[playerIndex].hand.push(s.drawPile.pop()!);
    drawn++;
  }
  return drawn;
}

function advanceTurn(s: GameState) {
  s.currentIndex = nextActiveIndex(s.players, s.currentIndex);
}

/** Shuffle, deal 7 cards to each active player and turn up a neutral starting card. */
function startRound(s: GameState, starterIndex: number) {
  const shuffled = shuffle(createDeck(), s.seed);
  s.seed = shuffled.seed;
  s.drawPile = shuffled.result;
  s.discardPile = [];

  for (const p of s.players) p.hand = [];
  for (let k = 0; k < HAND_SIZE; k++) {
    for (const p of s.players) {
      if (!p.eliminated) p.hand.push(s.drawPile.pop()!);
    }
  }

  // Bad starting cards go to the bottom of the deck (index 0) until a neutral card turns up.
  let start = s.drawPile.pop()!;
  while (!isNeutralStart(start)) {
    s.drawPile.unshift(start);
    start = s.drawPile.pop()!;
  }
  s.discardPile.push(start);

  s.currentIndex = starterIndex;
  s.declaredSuit = null;
  s.pending = { kind: 'none' };
  s.phase = 'playing';
  emit(s, 'deal', `Round ${s.round}: ${s.players[starterIndex].name} starts`, {
    playerId: s.players[starterIndex].id,
  });
}

function endRound(s: GameState, winnerId: string, winType: WinType): GameState {
  const scoring = scoreRound(s.players, winnerId);

  for (const e of scoring.entries) {
    const p = s.players.find((x) => x.id === e.playerId)!;
    p.score = e.total;
    if (e.eliminated) {
      p.eliminated = true;
      p.eliminatedInRound = s.round;
    }
  }
  s.history.push({ round: s.round, winnerId, winType, entries: scoring.entries });
  s.pending = { kind: 'none' };
  s.declaredSuit = null;

  const winner = s.players.find((p) => p.id === winnerId)!;
  if (scoring.gameWinnerId) {
    s.phase = 'gameOver';
    s.winnerId = scoring.gameWinnerId;
    const champ = s.players.find((p) => p.id === scoring.gameWinnerId)!;
    emit(s, 'gameEnd', `${champ.name} wins the game!`, { playerId: champ.id });
  } else {
    s.phase = 'roundOver';
    emit(
      s,
      'roundEnd',
      winType === 'sevenOfHearts' ? `${winner.name} ends the round with 7♥!` : `${winner.name} went out!`,
      { playerId: winnerId },
    );
  }
  return s;
}

function makePlayers(humanName: string, botCount: number): Player[] {
  const base = { hand: [], score: 0, eliminated: false, eliminatedInRound: null };
  const players: Player[] = [{ id: HUMAN_ID, name: humanName.trim() || 'Player', isBot: false, ...base }];
  for (let i = 0; i < botCount; i++) {
    players.push({ id: `p${i + 1}`, name: BOT_NAMES[i], isBot: true, ...base });
  }
  return players;
}

function newGame(humanName: string, botCount: number, seed: number): GameState {
  const s = createInitialState();
  s.gameId = `g${seed}`;
  s.seed = seed;
  s.players = makePlayers(humanName, botCount);
  s.round = 1;
  startRound(s, 0); // first round: the first player at the table (you) starts
  return s;
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START_GAME':
      return newGame(action.humanName, action.botCount, action.seed);

    case 'RESTART': {
      const human = state.players.find((p) => p.id === HUMAN_ID);
      return newGame(human?.name ?? 'Player',Math.max(1, state.players.length - 1), action.seed);
    }

    case 'QUIT':
      return createInitialState();

    case 'NEXT_ROUND': {
      if (state.phase !== 'roundOver') return state;
      const s = clone(state);
      const last = s.history[s.history.length - 1];
      s.round += 1;
      startRound(s, pickStarterIndex(s.players, last.entries, last.winnerId));
      return s;
    }

    case 'PLAY_CARD': {
      if (state.phase !== 'playing') return state;
      const current = state.players[state.currentIndex];
      if (current.id !== action.playerId) return state;
      const card = current.hand.find((c) => c.id === action.cardId);
      if (!card || !isPlayable(card, state)) return state;

      const s = clone(state);
      const p = s.players[s.currentIndex];
      p.hand = p.hand.filter((c) => c.id !== card.id);
      s.discardPile.push(card);
      s.declaredSuit = null;
      const prevPending = s.pending;
      emit(s, 'play', `${p.name} played ${cardLabel(card)}`, { playerId: p.id, card });

      // 7 of Hearts: the round ends at once with this player as the winner.
      if (isSevenOfHearts(card)) return endRound(s, p.id, 'sevenOfHearts');

      // Went out. A final 2 or Ace penalty must still be drawn by the next player (no answer allowed).
      if (p.hand.length === 0) {
        const next = nextActiveIndex(s.players, s.currentIndex);
        let owed = 0;
        if (card.rank === '2') owed = (prevPending.kind === 'draw2' ? prevPending.count : 0) + TWO_PENALTY;
        else if (isAceOfSpades(card) || (card.rank === 'A' && prevPending.kind === 'ace')) owed = ACE_PENALTY;
        if (owed > 0) {
          const n = drawCards(s, next, owed);
          emit(s, 'penaltyDraw', `${s.players[next].name} draws ${n}`, { playerId: s.players[next].id, count: n });
        }
        return endRound(s, p.id, 'emptyHand');
      }

      // Card effects.
      if (card.rank === '2') {
        const count = (prevPending.kind === 'draw2' ? prevPending.count : 0) + TWO_PENALTY;
        s.pending = { kind: 'draw2', count };
      } else if (isAceOfSpades(card) || (card.rank === 'A' && prevPending.kind === 'ace')) {
        s.pending = { kind: 'ace', count: ACE_PENALTY }; // never grows
      } else if (card.rank === '8') {
        s.pending = { kind: 'skip' };
      } else if (card.rank === 'J') {
        s.pending = { kind: 'none' };
        s.phase = 'choosingSuit'; // same player names a suit; the turn moves on after CHOOSE_SUIT
        return s;
      } else {
        s.pending = { kind: 'none' };
      }

      advanceTurn(s);
      return s;
    }

    case 'CHOOSE_SUIT': {
      if (state.phase !== 'choosingSuit') return state;
      if (state.players[state.currentIndex].id !== action.playerId) return state;
      const s = clone(state);
      s.declaredSuit = action.suit;
      s.phase = 'playing';
      emit(s, 'suitChosen', `${s.players[s.currentIndex].name} names ${SUIT_NAME[action.suit]}`, {
        playerId: action.playerId,
        suit: action.suit,
      });
      advanceTurn(s);
      return s;
    }

    case 'DRAW': {
      // A normal draw is only allowed when nothing is pending.
      if (state.phase !== 'playing' || state.pending.kind !== 'none') return state;
      if (state.players[state.currentIndex].id !== action.playerId) return state;
      const s = clone(state);
      const n = drawCards(s, s.currentIndex, 1);
      emit(s, 'draw', n ? `${s.players[s.currentIndex].name} drew a card` : 'No cards left to draw', {
        playerId: action.playerId,
        count: n,
      });
      advanceTurn(s);
      return s;
    }

    case 'ACCEPT_PENALTY': {
      if (state.phase !== 'playing' || state.pending.kind === 'none') return state;
      if (state.players[state.currentIndex].id !== action.playerId) return state;
      const s = clone(state);
      const name = s.players[s.currentIndex].name;
      const pending = s.pending;
      if (pending.kind === 'skip' || pending.kind === 'none') {
        emit(s, 'skipped', `${name} is skipped`, { playerId: action.playerId });
      } else {
        const n = drawCards(s, s.currentIndex, pending.count);
        emit(s, 'penaltyDraw', `${name} draws ${n}`, { playerId: action.playerId, count: n });
      }
      s.pending = { kind: 'none' };
      advanceTurn(s);
      return s;
    }
  }
}
