/** Home screen: animated logo, New game, Continue, History. */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { PlayingCard } from '@/components/cards/PlayingCard';
import { AppButton } from '@/components/ui/AppButton';
import { Screen } from '@/components/ui/Screen';
import type { Card } from '@/engine/types';
import { useGame } from '@/state/GameContext';
import { colors } from '@/theme/colors';

const HERO: Card[] = [
  { id: 'AS', rank: 'A', suit: 'S' },
  { id: '7H', rank: '7', suit: 'H' },
  { id: 'JD', rank: 'J', suit: 'D' },
];

function FloatingCard({ card, index }: { card: Card; index: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 1800 + index * 250, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [t, index]);

  const base = (index - 1) * 18;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (index - 1) * 62 },
      { translateY: -t.get() * 10 + Math.abs(index - 1) * 14 },
      { rotate: `${base + (t.get() - 0.5) * 6}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.heroCard, style, { zIndex: index === 1 ? 2 : 1 }]}>
      <PlayingCard card={card} width={92} />
    </Animated.View>
  );
}

export default function HomeScreen() {
  const { state } = useGame();
  const inProgress = state.phase !== 'setup' && state.phase !== 'gameOver';

  return (
    <Screen style={styles.container}>
      <View style={styles.hero}>
        {HERO.map((c, i) => (
          <FloatingCard key={c.id} card={c} index={i} />
        ))}
      </View>

      <Animated.View entering={FadeInDown.delay(150).springify()} style={styles.titleWrap}>
        <Text style={styles.title}>502</Text>
        <Text style={styles.tagline}>RUSH</Text>
        <Text style={styles.sub}>Shed your cards. Stay under 502. Outlast the bots.</Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(300).springify()} style={styles.buttons}>
        {inProgress && <AppButton title="Continue game" icon="▶" onPress={() => router.push('/game')} />}
        <AppButton
          title="New game"
          icon="✦"
          variant={inProgress ? 'secondary' : 'primary'}
          onPress={() => router.push('/setup')}
        />
        <AppButton title="Game history" icon="☰" variant="secondary" onPress={() => router.push('/history')} />
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  hero: { height: 180, width: '100%', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heroCard: { position: 'absolute' },
  titleWrap: { alignItems: 'center', marginBottom: 36 },
  title: {
    color: colors.primary,
    fontSize: 88,
    fontWeight: '900',
    letterSpacing: 4,
    textShadowColor: '#FFB54788',
    textShadowRadius: 24,
    textShadowOffset: { width: 0, height: 0 },
  },
  tagline: { color: colors.accent, fontSize: 22, fontWeight: '900', letterSpacing: 14, marginTop: -12 },
  sub: { color: colors.textDim, fontSize: 15, marginTop: 14, textAlign: 'center' },
  buttons: { width: '100%', maxWidth: 360, gap: 12 },
});
