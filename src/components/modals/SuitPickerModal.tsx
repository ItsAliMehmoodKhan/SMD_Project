/** After playing a Jack the player names the suit the next player must follow. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { SUIT_NAME, SUIT_SYMBOL, SUITS } from '@/engine/constants';
import type { Card, Suit } from '@/engine/types';
import { colors, radius } from '@/theme/colors';

import { GameModal } from './GameModal';

export function SuitPickerModal({ visible, hand, onPick }: { visible: boolean; hand: Card[]; onPick: (s: Suit) => void }) {
  const count = (s: Suit) => hand.filter((c) => c.suit === s && c.rank !== 'J').length;
  return (
    <GameModal visible={visible} title="Name a suit" subtitle="The next player must follow it (or play a Jack / 7♥)">
      <View style={styles.grid}>
        {SUITS.map((s, i) => {
          const red = s === 'H' || s === 'D';
          return (
            <Animated.View key={s} entering={FadeInDown.delay(80 * i).springify()} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={SUIT_NAME[s]}
                onPress={() => onPick(s)}
                style={({ pressed }) => [styles.suit, pressed && { transform: [{ scale: 0.95 }] }]}>
                <Text style={[styles.symbol, { color: red ? colors.red : colors.black }]}>{SUIT_SYMBOL[s]}</Text>
                <Text style={styles.name}>{SUIT_NAME[s]}</Text>
                <Text style={styles.count}>you hold {count(s)}</Text>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </GameModal>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  cell: { width: '48%' },
  suit: {
    backgroundColor: colors.cardFace,
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
  },
  symbol: { fontSize: 44, fontWeight: '700' },
  name: { color: colors.black, fontWeight: '800', fontSize: 15 },
  count: { color: '#6B6F8A', fontSize: 12, marginTop: 2 },
});
