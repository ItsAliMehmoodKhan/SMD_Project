/** Shown after every round: points added, totals, and who was eliminated. */
import { StyleSheet, Text } from 'react-native';

import { ELIMINATION_LIMIT } from '@/engine/constants';
import { HUMAN_ID } from '@/engine/reducer';
import type { RoundResult } from '@/engine/types';
import { colors } from '@/theme/colors';

import { AppButton } from '../ui/AppButton';
import { ScoreTable } from '../ui/ScoreTable';
import { GameModal } from './GameModal';

interface Props {
  visible: boolean;
  result: RoundResult | undefined;
  onNext: () => void;
}

export function RoundSummaryModal({ visible, result, onNext }: Props) {
  if (!result) return null;
  const winner = result.entries.find((e) => e.playerId === result.winnerId);
  const out = result.entries.filter((e) => e.eliminated);
  const humanOut = out.some((e) => e.playerId === HUMAN_ID);

  return (
    <GameModal
      visible={visible}
      title={`Round ${result.round} over`}
      subtitle={
        result.winType === 'sevenOfHearts'
          ? `${winner?.name} played the 7♥ and wins the round!`
          : `${winner?.name} emptied their hand!`
      }
      footer={<AppButton title={humanOut ? 'Watch the rest' : 'Next round'} icon="▶" onPress={onNext} />}>
      <ScoreTable
        rows={[...result.entries]
          .sort((a, b) => a.total - b.total)
          .map((e) => ({
            key: e.playerId,
            name: e.name,
            cardsLeft: e.cardsLeft,
            points: e.points,
            total: e.total,
            highlight: e.playerId === HUMAN_ID,
            tag: e.eliminated
              ? { text: 'OUT', color: colors.danger }
              : e.playerId === result.winnerId
                ? { text: 'WIN', color: colors.success }
                : undefined,
          }))}
      />
      {out.length > 0 && (
        <Text style={styles.note}>
          {out.map((e) => e.name).join(', ')} reached {ELIMINATION_LIMIT} and {out.length > 1 ? 'are' : 'is'} eliminated.
        </Text>
      )}
      {humanOut && <Text style={[styles.note, { color: colors.danger }]}>You are out, but the bots will finish the game.</Text>}
    </GameModal>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.textDim, textAlign: 'center', marginTop: 12, fontSize: 13 },
});
