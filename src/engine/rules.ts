import type { Card, GameState, Player } from './types';

export const isSevenOfHearts = (c: Card) => c.rank === '7' && c.suit === 'H';
export const isAceOfSpades = (c: Card) => c.rank === 'A' && c.suit === 'S';
export const isJack = (c: Card) => c.rank === 'J';

/** A wild card can be played on anything when no penalty is pending. */
export const isWild = (c: Card) => isJack(c) || isSevenOfHearts(c);

/** Cards with an effect on the game (used for badges in the UI and by the bot). */
export function isSpecial(c: Card): boolean {
  return c.rank === '2' || c.rank === '8' || c.rank === 'J' || isAceOfSpades(c) || isSevenOfHearts(c);
}

/**
 * The round must start on a neutral card.
 * A 2, a Jack, any Ace or the 7 of Hearts goes back under the deck.
 */
export function isNeutralStart(c: Card): boolean {
  return !(c.rank === '2' || c.rank === 'J' || c.rank === 'A' || isSevenOfHearts(c));
}

export function topCard(state: GameState): Card {
  return state.discardPile[state.discardPile.length - 1];
}

/** Is it legal to play this card right now? */
export function isPlayable(card: Card, state: GameState): boolean {
  // Penalties come first: only the matching card type can answer them.
  switch (state.pending.kind) {
    case 'draw2':
      return card.rank === '2';
    case 'ace':
      return card.rank === 'A';
    case 'skip':
      return card.rank === '8';
  }

  // Wild cards go on anything.
  if (isWild(card)) return true;

  // After a Jack, the named suit must be followed.
  if (state.declaredSuit) return card.suit === state.declaredSuit;

  const top = topCard(state);
  return card.suit === top.suit || card.rank === top.rank;
}

export function getPlayableCards(player: Player, state: GameState): Card[] {
  return player.hand.filter((c) => isPlayable(c, state));
}

/** Index of the next player who is still in the game (play always moves the same way). */
export function nextActiveIndex(players: Player[], from: number): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    if (!players[i].eliminated) return i;
  }
  return from;
}

export function activePlayers(players: Player[]): Player[] {
  return players.filter((p) => !p.eliminated);
}
