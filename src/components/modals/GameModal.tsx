/** Shared modal shell: dark overlay + a panel that springs in. */
import type { ReactNode } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { colors, radius } from '@/theme/colors';

interface Props {
  visible: boolean;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  onRequestClose?: () => void;
  overlay?: ReactNode;
}

export function GameModal({ visible, title, subtitle, children, footer, onRequestClose, overlay }: Props) {
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onRequestClose}>
      {visible && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.overlay}>
          {overlay}
          <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.panel}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 4 }} bounces={false}>
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </Animated.View>
        </Animated.View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  panel: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 20,
  },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: colors.textDim, fontSize: 14, textAlign: 'center', marginTop: 4 },
  body: { marginTop: 14, flexGrow: 0 },
  footer: { marginTop: 16, gap: 10 },
});
