import { RANKS, SUITS } from './constants';
import type { Card } from './types';

/** Build a standard 52-card deck (no jokers). */
export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rank}${suit}`, suit, rank });
    }
  }
  return deck;
}

/**
 * Small seeded random number generator (mulberry32).
 * Using a seed instead of Math.random keeps the reducer pure and makes games reproducible in tests.
 * Returns a number in [0, 1) and the next seed.
 */
export function nextRandom(seed: number): { value: number; seed: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  const nextSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, seed: nextSeed };
}

/** Fisher–Yates shuffle. Returns a new array and the updated seed. */
export function shuffle<T>(items: T[], seed: number): { result: T[]; seed: number } {
  const result = [...items];
  let s = seed;
  for (let i = result.length - 1; i > 0; i--) {
    const r = nextRandom(s);
    s = r.seed;
    const j = Math.floor(r.value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return { result, seed: s };
}
