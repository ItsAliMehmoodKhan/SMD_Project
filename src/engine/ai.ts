/**
 * Rule-based bot. It returns the same Actions a human would dispatch,
 * so the bot always follows the rules in reducer.ts.
 */
import { SUITS } from './constants';
import { getPlayableCards, isAceOfSpades, isJack, isSevenOfHearts, nextActiveIndex } from './rules';
import { cardPoints, handPoints } from './scoring';
import type { Action, Card, GameState, Suit } from './types';

/** The suit the bot holds the most of (ignoring Jacks). */
export function bestSuit(hand: Card[]): Suit {
  const counts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
  for (const c of hand) if (!isJack(c)) counts[c.suit] += cardPoints(c) + 10;
  return SUITS.reduce((best, s) => (counts[s] > counts[best] ? s : best), SUITS[0]);
}

const isAttack = (c: Card) => c.rank === '2' || c.rank === '8' || isAceOfSpades(c);

export function chooseBotAction(state: GameState): Action {
  const me = state.players[state.currentIndex];
  const playerId = me.id;

  if (state.phase === 'choosingSuit') {
    return { type: 'CHOOSE_SUIT', playerId, suit: bestSuit(me.hand) };
  }

  const playable = getPlayableCards(me, state);

  // A penalty is waiting: answer it if possible, otherwise accept it.
  if (state.pending.kind !== 'none') {
    if (playable.length === 0) return { type: 'ACCEPT_PENALTY', playerId };
    // Pass the penalty on with the answering card worth the most points (gets rid of points).
    const pick = [...playable].sort((a, b) => cardPoints(b) - cardPoints(a))[0];
    return { type: 'PLAY_CARD', playerId, cardId: pick.id };
  }

  if (playable.length === 0) return { type: 'DRAW', playerId };

  const opponents = state.players.filter((p) => !p.eliminated && p.id !== playerId);
  const minOpponentCards = Math.min(...opponents.map((p) => p.hand.length));
  const next = state.players[nextActiveIndex(state.players, state.currentIndex)];

  // 7♥: play it when someone is close to going out, or when my remaining hand is cheap.
  const seven = playable.find(isSevenOfHearts);
  if (seven) {
    const restPoints = handPoints(me.hand) - 100;
    if (me.hand.length === 1 || minOpponentCards <= 2 || restPoints <= 40) {
      return { type: 'PLAY_CARD', playerId, cardId: seven.id };
    }
  }

  const normal = playable.filter((c) => !isJack(c) && !isSevenOfHearts(c));

  // Attack the next player when they are close to going out.
  if (next.hand.length <= 3) {
    const attack = normal.filter(isAttack).sort((a, b) => cardPoints(b) - cardPoints(a))[0];
    if (attack) return { type: 'PLAY_CARD', playerId, cardId: attack.id };
  }

  if (normal.length > 0) {
    // Dump the most points first; on a tie prefer the suit I hold more of.
    const suitCount = (s: Suit) => me.hand.filter((c) => c.suit === s).length;
    const pick = [...normal].sort(
      (a, b) => cardPoints(b) - cardPoints(a) || suitCount(b.suit) - suitCount(a.suit),
    )[0];
    return { type: 'PLAY_CARD', playerId, cardId: pick.id };
  }

  // Only wild cards are playable: use a Jack before the 7♥.
  const jack = playable.find(isJack);
  if (jack) return { type: 'PLAY_CARD', playerId, cardId: jack.id };
  if (seven) return { type: 'PLAY_CARD', playerId, cardId: seven.id };

  return { type: 'DRAW', playerId };
}
