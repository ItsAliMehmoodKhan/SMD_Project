/** One line telling the player what is happening / what they must do. Slides in on change. */
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { colors, radius } from '@/theme/colors';

export type BannerTone = 'info' | 'turn' | 'danger' | 'muted';

const toneColor: Record<BannerTone, { bg: string; fg: string }> = {
  info: { bg: colors.surfaceAlt, fg: colors.text },
  turn: { bg: '#1E4B5C', fg: colors.accent },
  danger: { bg: '#5A1E35', fg: '#FFC2CF' },
  muted: { bg: colors.surface, fg: colors.textDim },
};

export function StatusBanner({ text, tone }: { text: string; tone: BannerTone }) {
  const c = toneColor[tone];
  return (
    <Animated.View key={text} entering={FadeInUp.duration(250)} style={[styles.banner, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]} numberOfLines={2}>
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.xl,
    maxWidth: '92%',
  },
  text: { fontWeight: '800', fontSize: 14, textAlign: 'center' },
});
