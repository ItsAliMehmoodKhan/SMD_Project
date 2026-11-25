/** Web fallback for the Lottie confetti: a small Reanimated burst of suit symbols. */
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';

const BITS = ['♠', '♥', '♦', '♣', '★', '♥', '♦', '★'];

export function Celebration() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {BITS.map((b, i) => (
        <Animated.View
          key={i}
          entering={ZoomIn.delay(i * 90).springify()}
          exiting={FadeOut}
          style={[styles.bit, { left: `${8 + i * 11}%`, top: `${10 + ((i * 37) % 30)}%` }]}>
          <Text style={[styles.text, { color: i % 2 ? '#FFB547' : '#5CE1E6' }]}>{b}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bit: { position: 'absolute' },
  text: { fontSize: 34, fontWeight: '900' },
});
