/**
 * Face-up card with our own design: rank + suit corners, a big centre suit,
 * and a coloured badge on special cards (+2, +5, SKIP, WILD, WIN).
 * Playable cards lift up; tapping an unplayable card shakes it.
 */
import { forwardRef, useImperativeHandle } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { SUIT_SYMBOL } from '@/engine/constants';
import { isAceOfSpades, isSevenOfHearts } from '@/engine/rules';
import type { Card } from '@/engine/types';
import { colors } from '@/theme/colors';

export const CARD_RATIO = 1.42;

export interface PlayingCardHandle {
  shake: () => void;
}

interface Props {
  card: Card;
  width: number;
  playable?: boolean;
  dimmed?: boolean;
  onPress?: () => void;
}

export function specialBadge(card: Card): { label: string; color: string } | null {
  if (isSevenOfHearts(card)) return { label: 'WIN', color: '#E0314B' };
  if (isAceOfSpades(card)) return { label: '+5', color: '#7B3FF2' };
  if (card.rank === '2') return { label: '+2', color: '#F28C28' };
  if (card.rank === '8') return { label: 'SKIP', color: '#0E9FB3' };
  if (card.rank === 'J') return { label: 'WILD', color: '#1F9D55' };
  return null;
}

export const PlayingCard = forwardRef<PlayingCardHandle, Props>(function PlayingCard(
  { card, width, playable, dimmed, onPress },
  ref,
) {
  const height = width * CARD_RATIO;
  const red = card.suit === 'H' || card.suit === 'D';
  const ink = red ? colors.red : colors.black;
  const badge = specialBadge(card);

  const shakeX = useSharedValue(0);
  const pressLift = useSharedValue(0);

  useImperativeHandle(ref, () => ({
    shake: () => {
      shakeX.set(
        withSequence(
          withTiming(-8, { duration: 50 }),
          withTiming(8, { duration: 50 }),
          withTiming(-6, { duration: 50 }),
          withTiming(6, { duration: 50 }),
          withTiming(0, { duration: 50 }),
        ),
      );
    },
  }));

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shakeX.get() },
      { translateY: withSpring((playable ? -10 : 0) + pressLift.get(), { damping: 14, stiffness: 220 }) },
    ],
  }));

  const corner = Math.max(11, width * 0.22);

  const body = (
    <Animated.View
      style={[
        styles.card,
        {
          width,
          height,
          borderRadius: width * 0.14,
          borderColor: playable ? colors.accent : colors.cardBorder,
          borderWidth: playable ? 2.5 : 1,
        },
        playable && styles.glow,
        animStyle,
      ]}>
      <View style={styles.cornerTL}>
        <Text style={[styles.rank, { color: ink, fontSize: corner }]}>{card.rank}</Text>
        <Text style={[styles.suitSmall, { color: ink, fontSize: corner * 0.85 }]}>{SUIT_SYMBOL[card.suit]}</Text>
      </View>
      <Text style={[styles.center, { color: ink, fontSize: width * 0.5 }]}>{SUIT_SYMBOL[card.suit]}</Text>
      {badge && (
        <View style={[styles.badge, { backgroundColor: badge.color, borderRadius: width * 0.08 }]}>
          <Text style={[styles.badgeText, { fontSize: Math.max(8, width * 0.14) }]}>{badge.label}</Text>
        </View>
      )}
      {/* Solid shade instead of opacity, so overlapped cards don't show through */}
      {dimmed && <View pointerEvents="none" style={[styles.shade, { borderRadius: width * 0.14 }]} />}
    </Animated.View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.rank} of ${card.suit}${playable ? ', playable' : ''}`}
      onPress={onPress}
      onPressIn={() => pressLift.set(-6)}
      onPressOut={() => pressLift.set(0)}
      hitSlop={4}>
      {body}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardFace,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  glow: { shadowColor: colors.accent, shadowOpacity: 0.8, shadowRadius: 10, elevation: 10 },
  cornerTL: { position: 'absolute', top: 4, left: 6, alignItems: 'center' },
  rank: { fontWeight: '900', lineHeight: undefined },
  suitSmall: { marginTop: -3, fontWeight: '700' },
  center: { fontWeight: '700', marginTop: 4 },
  badge: { position: 'absolute', bottom: 5, right: 5, paddingHorizontal: 4, paddingVertical: 1 },
  badgeText: { color: '#fff', fontWeight: '900', letterSpacing: 0.3 },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14, 16, 40, 0.5)' },
});
