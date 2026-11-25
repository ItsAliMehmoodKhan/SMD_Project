import { ELIMINATION_LIMIT } from './constants';
import { isAceOfSpades, isSevenOfHearts } from './rules';
import type { Card, Player, RoundEntry } from './types';

/**
 * Penalty points for one card left in hand.
 * 7♥ and A♠ = 100 · 2, 8, J = 30 · other Aces = 20 · 10, Q, K = 10 · everything else = 5
 */
export function cardPoints(card: Card): number {
  if (isSevenOfHearts(card) || isAceOfSpades(card)) return 100;
  if (card.rank === '2' || card.rank === '8' || card.rank === 'J') return 30;
  if (card.rank === 'A') return 20;
  if (card.rank === '10' || card.rank === 'Q' || card.rank === 'K') return 10;
  return 5;
}

export function handPoints(hand: Card[]): number {
  return hand.reduce((sum, c) => sum + cardPoints(c), 0);
}

export interface RoundScoring {
  entries: RoundEntry[];
  /** Players eliminated this round. */
  eliminatedIds: string[];
  /** Set when the game is over. */
  gameWinnerId: string | null;
}

/**
 * Score a finished round.
 * - Every active player adds the points of the cards still in hand.
 * - Anyone at 502 or more is eliminated, EXCEPT the round winner.
 * - If one player is left, they win. If every active player is at 502+,
 *   the lowest total wins (tie-break).
 * Returns new totals without changing the input players.
 */
export function scoreRound(players: Player[], winnerId: string): RoundScoring {
  const active = players.filter((p) => !p.eliminated);

  const totals = new Map<string, number>();
  const added = new Map<string, number>();
  for (const p of active) {
    const pts = handPoints(p.hand);
    added.set(p.id, pts);
    totals.set(p.id, p.score + pts);
  }

  const over = (id: string) => (totals.get(id) ?? 0) >= ELIMINATION_LIMIT;
  let gameWinnerId: string | null = null;
  let eliminatedIds: string[];

  if (active.every((p) => over(p.id))) {
    // Tie-break: everyone crossed 502, the lowest total wins.
    const best = [...active].sort((a, b) => totals.get(a.id)! - totals.get(b.id)!)[0];
    gameWinnerId = best.id;
    eliminatedIds = active.filter((p) => p.id !== best.id).map((p) => p.id);
  } else {
    eliminatedIds = active.filter((p) => over(p.id) && p.id !== winnerId).map((p) => p.id);
    const remaining = active.filter((p) => !eliminatedIds.includes(p.id));
    if (remaining.length <= 1) gameWinnerId = remaining[0]?.id ?? winnerId;
  }

  const entries: RoundEntry[] = active.map((p) => ({
    playerId: p.id,
    name: p.name,
    cardsLeft: p.hand.length,
    points: added.get(p.id)!,
    total: totals.get(p.id)!,
    eliminated: eliminatedIds.includes(p.id),
  }));

  return { entries, eliminatedIds, gameWinnerId };
}

/**
 * Final ranking: the game winner first, then players who lasted longer,
 * then lower totals. Used by the Game Over screen and the saved history.
 */
export function finalStandings(players: Player[], winnerId: string | null): Player[] {
  const lasted = (p: Player) => (p.eliminatedInRound === null ? Infinity : p.eliminatedInRound);
  return [...players].sort((a, b) => {
    if (a.id === winnerId) return -1;
    if (b.id === winnerId) return 1;
    return lasted(b) - lasted(a) || a.score - b.score;
  });
}

/**
 * Who starts the next round: the player with the fewest points in the last round.
 * On a tie, the round winner goes first; otherwise the earliest seat.
 */
export function pickStarterIndex(players: Player[], entries: RoundEntry[], roundWinnerId: string): number {
  const alive = entries.filter((e) => !e.eliminated);
  const min = Math.min(...alive.map((e) => e.points));
  const tied = alive.filter((e) => e.points === min);
  const chosen = tied.find((e) => e.playerId === roundWinnerId) ?? tied[0];
  return players.findIndex((p) => p.id === chosen.playerId);
}
