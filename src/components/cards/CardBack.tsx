/** Face-down card with the app's own pattern. */
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme/colors';

import { CARD_RATIO } from './PlayingCard';

export function CardBack({ width, style }: { width: number; style?: ViewStyle }) {
  const height = width * CARD_RATIO;
  return (
    <View style={[styles.shadow, { width, height, borderRadius: width * 0.14 }, style]}>
      <LinearGradient
        colors={[colors.backA, colors.backB]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.fill, { borderRadius: width * 0.14 }]}>
        <View style={[styles.inner, { borderRadius: width * 0.1 }]}>
          {width >= 40 && <Text style={[styles.logo, { fontSize: width * 0.26 }]}>502</Text>}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
    borderWidth: 1.5,
    borderColor: '#C9BFFF55',
    overflow: 'hidden',
  },
  fill: { flex: 1, padding: 4 },
  inner: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#FFFFFF40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { color: colors.primary, fontWeight: '900', letterSpacing: 1 },
});
