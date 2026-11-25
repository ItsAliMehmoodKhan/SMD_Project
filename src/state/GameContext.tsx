/**
 * Holds the game reducer in React and shares it with every screen.
 * Screens read `state` and call the helpers; they never change state directly.
 */
import { createContext, useCallback, useContext, useMemo, useReducer, useState, type ReactNode } from 'react';

import { createInitialState, gameReducer, HUMAN_ID } from '@/engine/reducer';
import type { Action, GameState, Suit } from '@/engine/types';

export type BotSpeed = 'slow' | 'normal' | 'fast';
export const BOT_DELAY: Record<BotSpeed, number> = { slow: 1300, normal: 850, fast: 400 };

interface GameContextValue {
  state: GameState;
  dispatch: (action: Action) => void;
  botSpeed: BotSpeed;
  setBotSpeed: (s: BotSpeed) => void;
  startGame: (humanName: string, botCount: number) => void;
  playCard: (cardId: string) => void;
  draw: () => void;
  acceptPenalty: () => void;
  chooseSuit: (suit: Suit) => void;
  nextRound: () => void;
  restart: () => void;
  quit: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

/** A fresh random seed for shuffling (the reducer itself never calls Math.random). */
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState);
  const [botSpeed, setBotSpeed] = useState<BotSpeed>('normal');

  const startGame = useCallback(
    (humanName: string, botCount: number) => dispatch({ type: 'START_GAME', humanName, botCount, seed: newSeed() }),
    [],
  );
  const playCard = useCallback((cardId: string) => dispatch({ type: 'PLAY_CARD', playerId: HUMAN_ID, cardId }), []);
  const draw = useCallback(() => dispatch({ type: 'DRAW', playerId: HUMAN_ID }), []);
  const acceptPenalty = useCallback(() => dispatch({ type: 'ACCEPT_PENALTY', playerId: HUMAN_ID }), []);
  const chooseSuit = useCallback((suit: Suit) => dispatch({ type: 'CHOOSE_SUIT', playerId: HUMAN_ID, suit }), []);
  const nextRound = useCallback(() => dispatch({ type: 'NEXT_ROUND' }), []);
  const restart = useCallback(() => dispatch({ type: 'RESTART', seed: newSeed() }), []);
  const quit = useCallback(() => dispatch({ type: 'QUIT' }), []);

  const value = useMemo(
    () => ({
      state,
      dispatch,
      botSpeed,
      setBotSpeed,
      startGame,
      playCard,
      draw,
      acceptPenalty,
      chooseSuit,
      nextRound,
      restart,
      quit,
    }),
    [state, botSpeed, startGame, playCard, draw, acceptPenalty, chooseSuit, nextRound, restart, quit],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside <GameProvider>');
  return ctx;
}
