/** Final results with confetti when you win, plus Play Again / History / Home. */
import { StyleSheet, Text } from 'react-native';

import { HUMAN_ID } from '@/engine/reducer';
import { finalStandings } from '@/engine/scoring';
import type { GameState } from '@/engine/types';
import type { SaveResult } from '@/services/historyService';
import { colors } from '@/theme/colors';

import { AppButton } from '../ui/AppButton';
import { Celebration } from '../ui/Celebration';
import { ScoreTable } from '../ui/ScoreTable';
import { GameModal } from './GameModal';

interface Props {
  visible: boolean;
  state: GameState;
  saveStatus: SaveResult | 'saving' | null;
  onPlayAgain: () => void;
  onHistory: () => void;
  onHome: () => void;
}

const saveText: Record<string, string> = {
  saving: 'Saving to history…',
  cloud: '☁ Saved to Firebase history',
  local: '✓ Saved to history on this device',
  failed: 'Could not save this game',
};

export function GameOverModal({ visible, state, saveStatus, onPlayAgain, onHistory, onHome }: Props) {
  const standings = finalStandings(state.players, state.winnerId);
  const winner = standings[0];
  const youWon = state.winnerId === HUMAN_ID;
  const place = standings.findIndex((p) => p.id === HUMAN_ID) + 1;

  return (
    <GameModal
      visible={visible}
      overlay={youWon ? <Celebration /> : null}
      title={youWon ? '🏆 You win!' : `${winner?.name} wins`}
      subtitle={youWon ? `Last player under 502 after ${state.history.length} rounds` : `You finished #${place} of ${standings.length}`}
      footer={
        <>
          <AppButton title="Play again" icon="↻" onPress={onPlayAgain} />
          <AppButton title="Game history" variant="secondary" onPress={onHistory} />
          <AppButton title="Home" variant="ghost" onPress={onHome} />
        </>
      }>
      <ScoreTable
        showCards={false}
        rows={standings.map((p, i) => ({
          key: p.id,
          name: `${i + 1}. ${p.name}`,
          total: p.score,
          highlight: p.id === HUMAN_ID,
          tag:
            i === 0
              ? { text: 'WINNER', color: colors.primary }
              : p.eliminatedInRound
                ? { text: `OUT R${p.eliminatedInRound}`, color: colors.danger }
                : undefined,
        }))}
      />
      {saveStatus && <Text style={styles.save}>{saveText[saveStatus]}</Text>}
    </GameModal>
  );
}

const styles = StyleSheet.create({
  save: { color: colors.textDim, textAlign: 'center', marginTop: 12, fontSize: 13 },
});
