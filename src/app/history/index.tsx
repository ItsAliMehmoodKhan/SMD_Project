/** History of past games (Firebase Firestore when configured, otherwise saved on the device). */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppButton } from '@/components/ui/AppButton';
import { Screen } from '@/components/ui/Screen';
import { isFirebaseConfigured } from '@/services/firebase';
import { listGames, type GameRecord, type HistoryList } from '@/services/historyService';
import { colors, radius } from '@/theme/colors';
import { formatDate } from '@/utils/format';

export default function HistoryScreen() {
  const [data, setData] = useState<HistoryList | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setData(await listGames());
  }, []);

  // Reload every time the screen is opened.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const games = data?.games ?? [];
  const wins = games.filter((g) => g.humanWon).length;

  return (
    <Screen>
      <View style={styles.top}>
        <AppButton title="Home" icon="‹" small variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text style={styles.source}>
          {data?.source === 'cloud' ? '☁ Firebase' : isFirebaseConfigured ? '⚠ Offline: device copy' : '📱 Saved on device'}
        </Text>
      </View>
      <Text style={styles.h1}>Game history</Text>

      {data && games.length > 0 && (
        <View style={styles.stats}>
          <Stat label="Played" value={games.length} />
          <Stat label="Won" value={wins} color={colors.success} />
          <Stat label="Win rate" value={`${Math.round((wins / games.length) * 100)}%`} color={colors.primary} />
        </View>
      )}

      {!data ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={games}
          keyExtractor={(g) => g.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🂠</Text>
              <Text style={styles.emptyText}>No games yet. Finish a game and it will show up here.</Text>
              <AppButton title="Play now" onPress={() => router.replace('/setup')} />
            </View>
          }
          renderItem={({ item, index }) => <GameRow game={item} index={index} />}
        />
      )}
    </Screen>
  );
}

function Stat({ label, value, color = colors.text }: { label: string; value: string | number; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function GameRow({ game, index }: { game: GameRecord; index: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 60).springify()}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/history/[id]', params: { id: game.id } })}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}>
        <View style={[styles.place, { backgroundColor: game.humanWon ? colors.success : colors.surfaceAlt }]}>
          <Text style={[styles.placeText, game.humanWon && { color: '#0B2A16' }]}>#{game.humanPlace}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowTitle}>{game.humanWon ? 'Victory' : `${game.winnerName} won`}</Text>
          <Text style={styles.rowSub}>
            {formatDate(game.createdAt)} · {game.players.length} players · {game.totalRounds} rounds
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.rowScore}>{game.humanScore}</Text>
          <Text style={styles.rowSub}>your pts</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 6 },
  source: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  h1: { color: colors.text, fontSize: 30, fontWeight: '900', paddingHorizontal: 20, marginTop: 8 },
  stats: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 14 },
  stat: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  list: { padding: 16, gap: 10, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  place: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  placeText: { color: colors.text, fontWeight: '900', fontSize: 16 },
  rowTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  rowSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  rowScore: { color: colors.primary, fontWeight: '900', fontSize: 18 },
  empty: { alignItems: 'center', gap: 14, marginTop: 50, paddingHorizontal: 20 },
  emptyIcon: { fontSize: 56, color: colors.textMuted },
  emptyText: { color: colors.textDim, textAlign: 'center', fontSize: 15 },
});
