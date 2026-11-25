/**
 * Plays the bots' turns. When it is a bot's turn, wait a short delay (so the human can follow),
 * then ask the AI for an action and dispatch it like a human move.
 */
import { useEffect } from 'react';

import { chooseBotAction } from '@/engine/ai';
import type { Action, GameState } from '@/engine/types';

export function useBotTurns(state: GameState, dispatch: (a: Action) => void, delayMs: number, paused = false) {
  useEffect(() => {
    if (paused) return;
    if (state.phase !== 'playing' && state.phase !== 'choosingSuit') return;
    const current = state.players[state.currentIndex];
    if (!current?.isBot) return;

    const timer = setTimeout(() => dispatch(chooseBotAction(state)), delayMs);
    return () => clearTimeout(timer); // a new state cancels the old timer, so a bot never moves twice
  }, [state, dispatch, delayMs, paused]);
}
