import type { Rank, Suit } from './types';

export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** Cards dealt to each player at the start of a round. */
export const HAND_SIZE = 7;

/** Reaching this total eliminates a player. */
export const ELIMINATION_LIMIT = 502;

export const MIN_BOTS = 1;
export const MAX_BOTS = 5;

/** Penalty sizes. */
export const TWO_PENALTY = 2;
export const ACE_PENALTY = 5;

export const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const SUIT_NAME: Record<Suit, string> = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };

export const BOT_NAMES = ['Nova', 'Blaze', 'Orbit', 'Pixel', 'Echo'];
