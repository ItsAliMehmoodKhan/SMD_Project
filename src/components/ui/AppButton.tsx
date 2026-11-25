/** Button with a springy press animation (Reanimated). */
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, radius } from '@/theme/colors';
import { haptic } from '@/utils/haptics';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: string;
  disabled?: boolean;
  small?: boolean;
  style?: ViewStyle;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function AppButton({ title, onPress, variant = 'primary', icon, disabled, small, style }: Props) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPressIn={() => scale.set(withSpring(0.94, { damping: 15, stiffness: 400 }))}
      onPressOut={() => scale.set(withSpring(1, { damping: 12, stiffness: 300 }))}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={[styles.base, small && styles.small, variantStyle[variant], disabled && styles.disabled, animStyle, style]}>
      <Text style={[styles.text, small && styles.smallText, { color: textColor[variant] }]}>
        {icon ? `${icon}  ` : ''}
        {title}
      </Text>
    </AnimatedPressable>
  );
}

const variantStyle: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  secondary: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  ghost: { backgroundColor: 'transparent', borderColor: colors.border },
  danger: { backgroundColor: colors.danger, borderColor: '#C93A55' },
};

const textColor: Record<Variant, string> = {
  primary: '#22160A',
  secondary: colors.text,
  ghost: colors.textDim,
  danger: '#fff',
};

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: 22,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.md, borderBottomWidth: 3 },
  disabled: { opacity: 0.45 },
  text: { fontSize: 17, fontWeight: '800', letterSpacing: 0.4 },
  smallText: { fontSize: 14 },
});
