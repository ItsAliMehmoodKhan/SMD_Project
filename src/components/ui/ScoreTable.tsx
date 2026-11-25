/** Table of points per player, used after each round and on the history detail screen. */
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';

import { ELIMINATION_LIMIT } from '@/engine/constants';
import { colors, radius } from '@/theme/colors';

export interface ScoreRow {
  key: string;
  name: string;
  cardsLeft?: number;
  points?: number;
  total: number;
  tag?: { text: string; color: string };
  highlight?: boolean;
}

export function ScoreTable({ rows, showCards = true }: { rows: ScoreRow[]; showCards?: boolean }) {
  const showPoints = rows.some((r) => r.points !== undefined);
  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.head]}>
        <Text style={[styles.cell, styles.name, styles.headText]}>Player</Text>
        {showCards && <Text style={[styles.cell, styles.headText]}>Cards</Text>}
        {showPoints && <Text style={[styles.cell, styles.headText]}>+Pts</Text>}
        <Text style={[styles.cell, styles.headText]}>Total</Text>
      </View>
      {rows.map((r, i) => (
        <Animated.View
          key={r.key}
          entering={FadeInRight.delay(70 * i)}
          style={[styles.row, r.highlight && styles.highlight]}>
          <View style={[styles.cell, styles.name, styles.nameWrap]}>
            <Text numberOfLines={1} style={styles.nameText}>
              {r.name}
            </Text>
            {r.tag && <Text style={[styles.tag, { backgroundColor: r.tag.color }]}>{r.tag.text}</Text>}
          </View>
          {showCards && <Text style={[styles.cell, styles.val]}>{r.cardsLeft ?? '-'}</Text>}
          {showPoints && <Text style={[styles.cell, styles.val]}>{r.points === undefined ? '-' : `+${r.points}`}</Text>}
          <Text style={[styles.cell, styles.val, styles.total, r.total >= ELIMINATION_LIMIT && { color: colors.danger }]}>
            {r.total}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 10, backgroundColor: colors.surface },
  head: { backgroundColor: colors.surfaceAlt },
  highlight: { backgroundColor: '#23305F' },
  headText: { color: colors.textDim, fontWeight: '800', fontSize: 12 },
  cell: { width: 52, textAlign: 'right' },
  name: { flex: 1, width: undefined, textAlign: 'left' },
  nameWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameText: { color: colors.text, fontWeight: '700', fontSize: 14, flexShrink: 1 },
  tag: { color: '#14102E', fontSize: 10, fontWeight: '900', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5, overflow: 'hidden' },
  val: { color: colors.text, fontSize: 14, fontVariant: ['tabular-nums'] },
  total: { fontWeight: '900' },
});
