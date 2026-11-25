/** A bot's seat: avatar, name, card count, score and a pulsing ring when it is their turn. */
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ELIMINATION_LIMIT } from '@/engine/constants';
import type { Player } from '@/engine/types';
import { colors, radius } from '@/theme/colors';

import { CardBack } from '../cards/CardBack';

interface Props {
  player: Player;
  color: string;
  isTurn: boolean;
  width: number;
}

export function OpponentSeat({ player, color, isTurn, width }: Props) {
  const pulse = useSharedValue(0);
  const bump = useSharedValue(1);
  const count = player.hand.length;

  useEffect(() => {
    if (isTurn) pulse.set(withRepeat(withTiming(1, { duration: 700 }), -1, true));
    else {
      cancelAnimation(pulse);
      pulse.set(withTiming(0, { duration: 200 }));
    }
  }, [isTurn, pulse]);

  // Pop the card counter whenever the number of cards changes.
  useEffect(() => {
    bump.set(withSequence(withSpring(1.35, { damping: 6 }), withSpring(1)));
  }, [count, bump]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.35 + pulse.get() * 0.65,
    transform: [{ scale: 1 + pulse.get() * 0.08 }],
  }));
  const countStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.get() }] }));

  const danger = player.score >= ELIMINATION_LIMIT * 0.75;
  const fan = Math.min(count, 5);

  return (
    <View style={[styles.seat, { width }, player.eliminated && styles.out]}>
      <View style={styles.avatarWrap}>
        <Animated.View style={[styles.ring, { borderColor: isTurn ? color : 'transparent' }, ringStyle]} />
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.initial}>{player.name[0]}</Text>
        </View>
        {!player.eliminated && (
          <Animated.View style={[styles.countBadge, countStyle]}>
            <Text style={styles.countText}>{count}</Text>
          </Animated.View>
        )}
      </View>
      <Text numberOfLines={1} style={[styles.name, isTurn && { color }]}>
        {player.name}
      </Text>
      {player.eliminated ? (
        <Text style={styles.outText}>OUT</Text>
      ) : (
        <>
          <View style={styles.fan}>
            {Array.from({ length: fan }).map((_, i) => (
              <CardBack key={i} width={16} style={{ marginLeft: i === 0 ? 0 : -9, transform: [{ rotate: `${(i - (fan - 1) / 2) * 8}deg` }] }} />
            ))}
          </View>
          <Text style={[styles.score, danger && { color: colors.danger }]}>{player.score} pts</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seat: {
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: radius.md,
  },
  out: { opacity: 0.4 },
  avatarWrap: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 3 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#1B1440', fontWeight: '900', fontSize: 18 },
  countBadge: {
    position: 'absolute',
    right: -12,
    top: -2,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countText: { color: colors.text, fontWeight: '800', fontSize: 12 },
  name: { color: colors.text, fontWeight: '700', fontSize: 13, marginTop: 4, maxWidth: '100%' },
  fan: { flexDirection: 'row', height: 26, alignItems: 'center', marginTop: 2 },
  score: { color: colors.textDim, fontSize: 11, fontWeight: '600' },
  outText: { color: colors.danger, fontWeight: '900', fontSize: 12, marginTop: 6 },
});
