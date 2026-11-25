/// <reference types="jest" />
import { chooseBotAction } from '../ai';
import { createInitialState, gameReducer, HUMAN_ID } from '../reducer';
import { isNeutralStart, isPlayable } from '../rules';
import { cardPoints, handPoints, scoreRound } from '../scoring';
import type { Card, GameState, Player, Rank, Suit } from '../types';

const c = (rank: Rank, suit: Suit): Card => ({ id: `${rank}${suit}`, rank, suit });

function player(id: string, hand: Card[], score = 0): Player {
  return { id, name: id, isBot: id !== HUMAN_ID, hand, score, eliminated: false, eliminatedInRound: null };
}

/** A hand-built state for testing one situation. */
function table(hands: Card[][], top: Card, extra: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState(),
    gameId: 'test',
    phase: 'playing',
    round: 1,
    players: hands.map((h, i) => player(`p${i}`, h)),
    drawPile: [c('3', 'C'), c('4', 'C'), c('5', 'C'), c('6', 'C'), c('9', 'C'), c('10', 'C'), c('Q', 'C')],
    discardPile: [top],
    ...extra,
  };
}

describe('scoring', () => {
  it('scores cards as in the rules', () => {
    expect(cardPoints(c('7', 'H'))).toBe(100);
    expect(cardPoints(c('A', 'S'))).toBe(100);
    expect(cardPoints(c('2', 'D'))).toBe(30);
    expect(cardPoints(c('8', 'C'))).toBe(30);
    expect(cardPoints(c('J', 'H'))).toBe(30);
    expect(cardPoints(c('A', 'D'))).toBe(20);
    expect(cardPoints(c('K', 'S'))).toBe(10);
    expect(cardPoints(c('7', 'S'))).toBe(5);
    // Example from the rules: A♠ + J♦ + 4♣ = 135
    expect(handPoints([c('A', 'S'), c('J', 'D'), c('4', 'C')])).toBe(135);
  });

  it('never eliminates the round winner, eliminates others at 502+', () => {
    const players = [player('p0', [c('7', 'H')], 450), player('p1', [c('K', 'S')], 495), player('p2', [], 10)];
    const r = scoreRound(players, 'p0');
    expect(r.eliminatedIds).toEqual(['p1']);
    expect(r.gameWinnerId).toBeNull();
  });

  it('ends the game when one player is left', () => {
    const players = [player('p0', [], 100), player('p1', [c('A', 'S')], 480)];
    expect(scoreRound(players, 'p0').gameWinnerId).toBe('p0');
  });
});

describe('rules', () => {
  it('rejects bad starting cards', () => {
    expect(isNeutralStart(c('2', 'S'))).toBe(false);
    expect(isNeutralStart(c('J', 'D'))).toBe(false);
    expect(isNeutralStart(c('A', 'C'))).toBe(false);
    expect(isNeutralStart(c('7', 'H'))).toBe(false);
    expect(isNeutralStart(c('7', 'S'))).toBe(true);
  });

  it('matches by suit or value, and Jacks/7♥ are wild', () => {
    const s = table([[], []], c('9', 'C'));
    expect(isPlayable(c('3', 'C'), s)).toBe(true);
    expect(isPlayable(c('9', 'H'), s)).toBe(true);
    expect(isPlayable(c('4', 'H'), s)).toBe(false);
    expect(isPlayable(c('J', 'H'), s)).toBe(true);
    expect(isPlayable(c('7', 'H'), s)).toBe(true);
  });

  it('only allows the matching card while a penalty is pending', () => {
    const s = table([[], []], c('2', 'C'), { pending: { kind: 'draw2', count: 2 } });
    expect(isPlayable(c('2', 'H'), s)).toBe(true);
    expect(isPlayable(c('J', 'C'), s)).toBe(false);
    expect(isPlayable(c('7', 'H'), s)).toBe(false);
  });
});

describe('reducer', () => {
  it('stacks 2s and the next player draws the total', () => {
    let s = table([[c('2', 'C'), c('K', 'D')], [c('2', 'H'), c('K', 'S')], [c('5', 'D')]], c('9', 'C'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: '2C' });
    expect(s.pending).toEqual({ kind: 'draw2', count: 2 });
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p1', cardId: '2H' });
    expect(s.pending).toEqual({ kind: 'draw2', count: 4 });
    s = gameReducer(s, { type: 'ACCEPT_PENALTY', playerId: 'p2' });
    expect(s.players[2].hand).toHaveLength(5);
    expect(s.currentIndex).toBe(0);
  });

  it('A♠ penalty stays at 5 when passed on with another Ace', () => {
    let s = table([[c('A', 'S'), c('K', 'D')], [c('A', 'H'), c('K', 'S')], [c('5', 'D')]], c('9', 'S'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: 'AS' });
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p1', cardId: 'AH' });
    expect(s.pending).toEqual({ kind: 'ace', count: 5 });
    s = gameReducer(s, { type: 'ACCEPT_PENALTY', playerId: 'p2' });
    expect(s.players[2].hand).toHaveLength(6);
  });

  it('8 skips the next player without drawing', () => {
    let s = table([[c('8', 'C'), c('K', 'D')], [c('K', 'C')], [c('5', 'D')]], c('9', 'C'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: '8C' });
    s = gameReducer(s, { type: 'ACCEPT_PENALTY', playerId: 'p1' });
    expect(s.players[1].hand).toHaveLength(1);
    expect(s.currentIndex).toBe(2);
  });

  it('Jack names a suit that must be followed', () => {
    let s = table([[c('J', 'C'), c('K', 'D')], [c('3', 'C'), c('3', 'D')]], c('9', 'C'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: 'JC' });
    expect(s.phase).toBe('choosingSuit');
    s = gameReducer(s, { type: 'CHOOSE_SUIT', playerId: 'p0', suit: 'D' });
    expect(isPlayable(c('3', 'C'), s)).toBe(false);
    expect(isPlayable(c('3', 'D'), s)).toBe(true);
  });

  it('7♥ ends the round and the winner still scores their hand', () => {
    let s = table([[c('7', 'H'), c('K', 'D')], [c('3', 'C')]], c('9', 'C'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: '7H' });
    expect(s.phase).toBe('roundOver');
    expect(s.players[0].score).toBe(10);
    expect(s.players[1].score).toBe(5);
  });

  it('going out on a 2 forces the next player to draw', () => {
    let s = table([[c('2', 'C')], [c('3', 'D')]], c('9', 'C'));
    s = gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: '2C' });
    expect(s.phase).toBe('roundOver');
    expect(s.history[0].entries[1].cardsLeft).toBe(3);
  });

  it('ignores illegal moves', () => {
    const s = table([[c('4', 'H')], [c('3', 'D')]], c('9', 'C'));
    expect(gameReducer(s, { type: 'PLAY_CARD', playerId: 'p0', cardId: '4H' })).toBe(s);
    expect(gameReducer(s, { type: 'DRAW', playerId: 'p1' })).toBe(s);
  });

  it('bots play complete games to the end without errors', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = gameReducer(createInitialState(), {
        type: 'START_GAME',
        humanName: 'Bot0',
        botCount: 1 + (seed % 5),
        seed,
      });
      s = { ...s, players: s.players.map((p) => ({ ...p, isBot: true })) };
      let steps = 0;
      while (s.phase !== 'gameOver' && steps < 200000) {
        s = s.phase === 'roundOver' ? gameReducer(s, { type: 'NEXT_ROUND' }) : gameReducer(s, chooseBotAction(s));
        steps++;
        // 52 cards must always be accounted for
        const total = s.drawPile.length + s.discardPile.length + s.players.reduce((n, p) => n + p.hand.length, 0);
        expect(total).toBe(52);
      }
      expect(s.phase).toBe('gameOver');
      expect(s.winnerId).not.toBeNull();
    }
  });
});
