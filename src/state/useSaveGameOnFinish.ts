/** Saves the game to history exactly once, when it reaches game over. */
import { useEffect, useRef, useState } from 'react';

import type { GameState } from '@/engine/types';
import { saveGame, type SaveResult } from '@/services/historyService';

export function useSaveGameOnFinish(state: GameState): SaveResult | 'saving' | null {
  const savedFor = useRef<string | null>(null);
  const [result, setResult] = useState<{ gameId: string; status: SaveResult } | null>(null);

  useEffect(() => {
    if (state.phase !== 'gameOver' || savedFor.current === state.gameId) return;
    savedFor.current = state.gameId;
    const gameId = state.gameId;
    saveGame(state).then((status) => setResult({ gameId, status }));
  }, [state]);

  if (state.phase !== 'gameOver') return null;
  return result?.gameId === state.gameId ? result.status : 'saving';
}
