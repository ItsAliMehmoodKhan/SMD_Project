/** New game setup: your name, number of bots (1–5) and bot speed. */
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppButton } from '@/components/ui/AppButton';
import { Screen } from '@/components/ui/Screen';
import { BOT_NAMES, MAX_BOTS, MIN_BOTS } from '@/engine/constants';
import { useGame, type BotSpeed } from '@/state/GameContext';
import { colors, radius, seatColors } from '@/theme/colors';
import { haptic } from '@/utils/haptics';

const SPEEDS: { key: BotSpeed; label: string }[] = [
  { key: 'slow', label: 'Relaxed' },
  { key: 'normal', label: 'Normal' },
  { key: 'fast', label: 'Quick' },
];

export default function SetupScreen() {
  const { startGame, botSpeed, setBotSpeed, state } = useGame();
  const [name, setName] = useState(state.players.find((p) => !p.isBot)?.name ?? '');
  const [bots, setBots] = useState(3);

  const start = () => {
    startGame(name.trim() || 'Player', bots);
    router.replace('/game');
  };

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <AppButton title="Back" icon="‹" small variant="ghost" onPress={() => router.back()} />
          </View>
          <Text style={styles.h1}>New game</Text>

          <Animated.View entering={FadeInDown.delay(50).springify()} style={styles.section}>
            <Text style={styles.label}>Your name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter your name"
              placeholderTextColor={colors.textMuted}
              maxLength={14}
              style={styles.input}
              returnKeyType="done"
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).springify()} style={styles.section}>
            <Text style={styles.label}>Opponents</Text>
            <View style={styles.chips}>
              {Array.from({ length: MAX_BOTS - MIN_BOTS + 1 }, (_, i) => i + MIN_BOTS).map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={`${n} ${n === 1 ? 'bot' : 'bots'}`}
                  onPress={() => {
                    haptic.tap();
                    setBots(n);
                  }}
                  style={[styles.chip, bots === n && styles.chipOn]}>
                  <Text style={[styles.chipText, bots === n && styles.chipTextOn]}>{n}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.botRow}>
              {BOT_NAMES.slice(0, bots).map((b, i) => (
                <Animated.View key={b} entering={FadeInDown.springify()} style={styles.botPill}>
                  <View style={[styles.dot, { backgroundColor: seatColors[i + 1] }]} />
                  <Text style={styles.botName}>{b}</Text>
                </Animated.View>
              ))}
            </View>
            <Text style={styles.hint}>{bots + 1} players at the table</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(190).springify()} style={styles.section}>
            <Text style={styles.label}>Bot speed</Text>
            <View style={styles.segment}>
              {SPEEDS.map((s) => (
                <Pressable
                  key={s.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.label} bot speed`}
                  onPress={() => {
                    haptic.tap();
                    setBotSpeed(s.key);
                  }}
                  style={[styles.segBtn, botSpeed === s.key && styles.segOn]}>
                  <Text style={[styles.segText, botSpeed === s.key && styles.segTextOn]}>{s.label}</Text>
                </Pressable>
              ))}
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(260).springify()} style={{ marginTop: 12 }}>
            <AppButton title="Deal the cards" icon="✦" onPress={start} />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40, maxWidth: 520, width: '100%', alignSelf: 'center' },
  topBar: { flexDirection: 'row', marginBottom: 8 },
  h1: { color: colors.text, fontSize: 32, fontWeight: '900', marginBottom: 18 },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 14,
  },
  label: { color: colors.textDim, fontWeight: '800', fontSize: 13, letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' },
  input: {
    backgroundColor: colors.bgTop,
    color: colors.text,
    fontSize: 17,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chips: { flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.bgTop,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  chipText: { color: colors.text, fontSize: 20, fontWeight: '900' },
  chipTextOn: { color: '#22160A' },
  botRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  botPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  botName: { color: colors.text, fontWeight: '700', fontSize: 13 },
  hint: { color: colors.textMuted, marginTop: 10, fontSize: 12 },
  segment: { flexDirection: 'row', backgroundColor: colors.bgTop, borderRadius: radius.md, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm },
  segOn: { backgroundColor: colors.surfaceAlt },
  segText: { color: colors.textMuted, fontWeight: '800' },
  segTextOn: { color: colors.accent },
});
