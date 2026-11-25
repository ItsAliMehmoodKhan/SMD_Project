/**
 * Centre of the table: draw pile (tap to draw) and discard pile.
 * The newly played card zooms and spins onto the discard pile.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { SUIT_NAME, SUIT_SYMBOL } from '@/engine/constants';
import type { Card, Suit } from '@/engine/types';
import { colors, radius } from '@/theme/colors';

import { CardBack } from '../cards/CardBack';
import { PlayingCard } from '../cards/PlayingCard';

interface Props {
  topCard: Card;
  underCard?: Card;
  drawCount: number;
  declaredSuit: Suit | null;
  canDraw: boolean;
  onDraw: () => void;
  cardWidth: number;
}

/** Same card always lands at the same small angle, so the pile looks natural. */
const tilt = (id: string) => ((id.charCodeAt(0) * 7 + id.length * 13) % 15) - 7;

export function CenterPiles({ topCard, underCard, drawCount, declaredSuit, canDraw, onDraw, cardWidth }: Props) {
  const red = declaredSuit === 'H' || declaredSuit === 'D';
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Draw pile, ${drawCount} cards`}
        onPress={canDraw ? onDraw : undefined}
        style={styles.pile}>
        <View>
          {drawCount > 1 && <CardBack width={cardWidth} style={styles.stackShadow} />}
          {drawCount > 0 ? (
            <CardBack width={cardWidth} style={canDraw ? styles.drawable : undefined} />
          ) : (
            <View style={[styles.empty, { width: cardWidth, height: cardWidth * 1.42 }]} />
          )}
        </View>
        <Text style={[styles.label, canDraw && { color: colors.accent }]}>{canDraw ? 'Tap to draw' : `${drawCount} left`}</Text>
      </Pressable>

      <View style={styles.pile}>
        <View style={{ width: cardWidth, height: cardWidth * 1.42 }}>
          {underCard && (
            <View style={[styles.abs, { transform: [{ rotate: `${tilt(underCard.id)}deg` }] }]}>
              <PlayingCard card={underCard} width={cardWidth} />
            </View>
          )}
          <Animated.View
            key={topCard.id}
            entering={ZoomIn.springify().damping(12)}
            style={[styles.abs, { transform: [{ rotate: `${tilt(topCard.id)}deg` }] }]}>
            <PlayingCard card={topCard} width={cardWidth} />
          </Animated.View>
        </View>
        {declaredSuit ? (
          <Animated.View key={declaredSuit} entering={ZoomIn} style={styles.suitChip}>
            <Text style={[styles.suitChipText, { color: red ? colors.red : colors.black }]}>
              {SUIT_SYMBOL[declaredSuit]} {SUIT_NAME[declaredSuit]}
            </Text>
          </Animated.View>
        ) : (
          <Text style={styles.label}>Discard</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 36 },
  pile: { alignItems: 'center', gap: 10 },
  abs: { position: 'absolute', top: 0, left: 0 },
  stackShadow: { position: 'absolute', top: 4, left: 4 },
  drawable: { borderColor: colors.accent, borderWidth: 2.5 },
  empty: { borderRadius: 10, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.border },
  label: { color: colors.textDim, fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  suitChip: {
    backgroundColor: colors.cardFace,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  suitChipText: { fontWeight: '900', fontSize: 13 },
});
