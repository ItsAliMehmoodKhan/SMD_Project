/**
 * All data types used by the 502 game engine.
 * The engine is plain TypeScript (no React), so it can be unit-tested on its own.
 */

export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank =
  | 'A' | '2' | '3' | '4' | '5' | '6' | '7'
  | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  /** Unique id such as "7H" or "10S". */
  id: string;
  suit: Suit;
  rank: Rank;
}

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  hand: Card[];
  /** Running total of penalty points across rounds. */
  score: number;
  eliminated: boolean;
  eliminatedInRound: number | null;
}

/** A penalty waiting for the current player. */
export type Pending =
  | { kind: 'none' }
  | { kind: 'draw2'; count: number } // chain of 2s: 2, 4, 6 ...
  | { kind: 'ace'; count: 5 }        // Ace of Spades: always 5
  | { kind: 'skip' };                // an 8 was played

export type Phase =
  | 'setup'        // no game yet
  | 'playing'      // normal turns
  | 'choosingSuit' // current player just played a Jack and must name a suit
  | 'roundOver'    // round finished, waiting for "Next round"
  | 'gameOver';    // one player left (or tie-break)

export type WinType = 'emptyHand' | 'sevenOfHearts';

export interface RoundEntry {
  playerId: string;
  name: string;
  cardsLeft: number;
  points: number; // points added this round
  total: number;  // running total after this round
  eliminated: boolean; // eliminated in THIS round
}

export interface RoundResult {
  round: number;
  winnerId: string;
  winType: WinType;
  entries: RoundEntry[];
}

/** Last thing that happened; the UI uses it for banners, haptics and animations. */
export type GameEventType =
  | 'deal'
  | 'play'
  | 'draw'
  | 'penaltyDraw'
  | 'skipped'
  | 'suitChosen'
  | 'reshuffle'
  | 'roundEnd'
  | 'gameEnd';

export interface GameEvent {
  id: number; // increases every event, so the UI can react to each one
  type: GameEventType;
  playerId?: string;
  card?: Card;
  count?: number;
  suit?: Suit;
  message: string;
}

export interface GameState {
  gameId: string;
  phase: Phase;
  players: Player[];
  /** Face-down pile. The LAST element is the top card. */
  drawPile: Card[];
  /** Face-up pile. The LAST element is the top card. */
  discardPile: Card[];
  currentIndex: number;
  /** Suit named by a Jack; cleared by the next non-Jack play. */
  declaredSuit: Suit | null;
  pending: Pending;
  round: number;
  history: RoundResult[];
  winnerId: string | null;
  /** Seed for the random number generator, so the reducer stays pure. */
  seed: number;
  lastEvent: GameEvent | null;
  /** Short log of recent moves shown on the table. */
  log: string[];
}

export type Action =
  | { type: 'START_GAME'; humanName: string; botCount: number; seed: number }
  | { type: 'PLAY_CARD'; playerId: string; cardId: string }
  | { type: 'CHOOSE_SUIT'; playerId: string; suit: Suit }
  | { type: 'DRAW'; playerId: string }
  | { type: 'ACCEPT_PENALTY'; playerId: string }
  | { type: 'NEXT_ROUND' }
  | { type: 'RESTART'; seed: number }
  | { type: 'QUIT' };
