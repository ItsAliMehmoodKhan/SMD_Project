/** One saved game: final standings and the score table of every round. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppButton } from '@/components/ui/AppButton';
import { Screen } from '@/components/ui/Screen';
import { ScoreTable } from '@/components/ui/ScoreTable';
import { getGame, type GameRecord } from '@/services/historyService';
import { colors, radius } from '@/theme/colors';
import { formatDate } from '@/utils/format';

export default function HistoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [game, setGame] = useState<GameRecord | null | undefined>(undefined);

  useEffect(() => {
    getGame(String(id)).then(setGame);
  }, [id]);

  return (
    <Screen>
      <View style={styles.top}>
        <AppButton title="Back" icon="‹" small variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/history'))} />
      </View>

      {game === undefined && <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />}
      {game === null && <Text style={styles.missing}>This game could not be found.</Text>}
      {game && (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.h1}>{game.humanWon ? '🏆 Victory' : `${game.winnerName} won`}</Text>
          <Text style={styles.sub}>
            {formatDate(game.createdAt)} · {game.totalRounds} rounds · you finished #{game.humanPlace}
          </Text>

          <Text style={styles.section}>Final standings</Text>
          <ScoreTable
            showCards={false}
            rows={game.players.map((p) => ({
              key: p.name,
              name: `${p.place}. ${p.name}`,
              total: p.finalScore,
              highlight: !p.isBot,
              tag:
                p.place === 1
                  ? { text: 'WINNER', color: colors.primary }
                  : p.eliminatedInRound
                    ? { text: `OUT R${p.eliminatedInRound}`, color: colors.danger }
                    : undefined,
            }))}
          />

          <Text style={styles.section}>Rounds</Text>
          {[...game.rounds].reverse().map((r, i) => (
            <Animated.View key={r.round} entering={FadeInDown.delay(Math.min(i, 6) * 60)} style={styles.roundCard}>
              <Text style={styles.roundTitle}>
                Round {r.round} · {r.winnerName} {r.winType === 'sevenOfHearts' ? 'played 7♥' : 'went out'}
              </Text>
              <ScoreTable
                rows={r.entries.map((e) => ({
                  key: e.name,
                  name: e.name,
                  cardsLeft: e.cardsLeft,
                  points: e.points,
                  total: e.total,
                  tag: e.eliminated ? { text: 'OUT', color: colors.danger } : e.name === r.winnerName ? { text: 'WIN', color: colors.success } : undefined,
                }))}
              />
            </Animated.View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 6 },
  content: { padding: 16, paddingBottom: 40, gap: 10 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900' },
  sub: { color: colors.textDim, fontSize: 13 },
  section: { color: colors.textDim, fontWeight: '800', letterSpacing: 1, marginTop: 14, textTransform: 'uppercase', fontSize: 13 },
  roundCard: { backgroundColor: '#14173D', borderRadius: radius.lg, padding: 10, gap: 8 },
  roundTitle: { color: colors.text, fontWeight: '800' },
  missing: { color: colors.textDim, textAlign: 'center', marginTop: 40 },
});
