/**
 * The game table. It only RENDERS the state and DISPATCHES actions;
 * every rule lives in src/engine. Bots are driven by useBotTurns.
 */
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Hand } from '@/components/cards/Hand';
import { ConfirmModal } from '@/components/modals/ConfirmModal';
import { GameOverModal } from '@/components/modals/GameOverModal';
import { RoundSummaryModal } from '@/components/modals/RoundSummaryModal';
import { SuitPickerModal } from '@/components/modals/SuitPickerModal';
import { CenterPiles } from '@/components/table/CenterPiles';
import { OpponentSeat } from '@/components/table/OpponentSeat';
import { StatusBanner, type BannerTone } from '@/components/table/StatusBanner';
import { AppButton } from '@/components/ui/AppButton';
import { Screen } from '@/components/ui/Screen';
import { ELIMINATION_LIMIT, SUIT_NAME } from '@/engine/constants';
import { cardLabel, HUMAN_ID } from '@/engine/reducer';
import { getPlayableCards, isPlayable, topCard } from '@/engine/rules';
import type { GameState, Player } from '@/engine/types';
import { BOT_DELAY, useGame } from '@/state/GameContext';
import { useBotTurns } from '@/state/useBotTurns';
import { useSaveGameOnFinish } from '@/state/useSaveGameOnFinish';
import { colors, radius, seatColors } from '@/theme/colors';
import { haptic } from '@/utils/haptics';

/** Text + colour for the banner, based on whose turn it is and what is pending. */
function bannerFor(state: GameState, human: Player): { text: string; tone: BannerTone } {
  const current = state.players[state.currentIndex];
  if (state.phase === 'roundOver') return { text: 'Round over', tone: 'info' };
  if (state.phase === 'gameOver') return { text: 'Game over', tone: 'info' };
  if (human.eliminated) return { text: `You're out. Watching ${current.name}…`, tone: 'muted' };

  if (current.id !== HUMAN_ID) {
    if (state.phase === 'choosingSuit') return { text: `${current.name} is naming a suit…`, tone: 'muted' };
    return { text: `${current.name} is thinking…`, tone: 'muted' };
  }
  if (state.phase === 'choosingSuit') return { text: 'Name a suit', tone: 'turn' };

  const has = (rank: string) => human.hand.some((c) => c.rank === rank);
  switch (state.pending.kind) {
    case 'draw2':
      return has('2')
        ? { text: `Play a 2 to pass on +${state.pending.count + 2}, or draw ${state.pending.count}`, tone: 'danger' }
        : { text: `No 2 to answer. Draw ${state.pending.count} cards`, tone: 'danger' };
    case 'ace':
      return has('A')
        ? { text: 'Play an Ace to pass the +5 on, or draw 5', tone: 'danger' }
        : { text: 'Ace of Spades! Draw 5 cards', tone: 'danger' };
    case 'skip':
      return has('8')
        ? { text: 'Play an 8 to pass the skip on, or accept it', tone: 'danger' }
        : { text: "You're skipped by an 8!", tone: 'danger' };
  }
  if (getPlayableCards(human, state).length === 0) return { text: 'No playable card. Draw one', tone: 'turn' };
  if (state.declaredSuit) return { text: `Your turn: play ${SUIT_NAME[state.declaredSuit]}, a Jack or 7♥`, tone: 'turn' };
  return { text: `Your turn: match ${cardLabel(topCard(state))} by suit or value`, tone: 'turn' };
}

function ScoreBar({ score }: { score: number }) {
  const pct = Math.min(1, score / ELIMINATION_LIMIT);
  const style = useAnimatedStyle(() => ({ width: withTiming(`${pct * 100}%`, { duration: 600 }) }));
  const color = pct > 0.8 ? colors.danger : pct > 0.5 ? colors.warning : colors.success;
  return (
    <View style={styles.barTrack}>
      <Animated.View style={[styles.barFill, { backgroundColor: color }, style]} />
    </View>
  );
}

export default function GameScreen() {
  const { state, dispatch, botSpeed, playCard, draw, acceptPenalty, chooseSuit, nextRound, restart, quit } = useGame();
  const { width } = useWindowDimensions();
  const [confirm, setConfirm] = useState<null | 'restart' | 'quit'>(null);
  const [fastForward, setFastForward] = useState(false);

  const human = state.players.find((p) => p.id === HUMAN_ID);
  const current = state.players[state.currentIndex];
  const humanTurn = state.phase === 'playing' && current?.id === HUMAN_ID;
  const humanOut = !!human?.eliminated;

  useBotTurns(state, dispatch, fastForward ? 60 : BOT_DELAY[botSpeed], confirm !== null);
  const saveStatus = useSaveGameOnFinish(state);

  // Skipped and holding no 8: there is nothing to decide, so accept the skip automatically.
  useEffect(() => {
    if (!humanTurn || state.pending.kind !== 'skip' || human?.hand.some((c) => c.rank === '8')) return;
    const t = setTimeout(acceptPenalty, 1200);
    return () => clearTimeout(t);
  }, [humanTurn, state.pending.kind, human, acceptPenalty]);

  // After you are eliminated, fast-forward also skips the round summaries.
  useEffect(() => {
    if (!(humanOut && fastForward && state.phase === 'roundOver')) return;
    const t = setTimeout(nextRound, 500);
    return () => clearTimeout(t);
  }, [humanOut, fastForward, state.phase, nextRound]);

  // Vibration feedback for important events.
  const eventId = state.lastEvent?.id;
  useEffect(() => {
    const e = state.lastEvent;
    if (!e) return;
    if ((e.type === 'penaltyDraw' || e.type === 'skipped') && e.playerId === HUMAN_ID) haptic.warning();
    else if (e.type === 'roundEnd') haptic.heavy();
    else if (e.type === 'gameEnd') (state.winnerId === HUMAN_ID ? haptic.success : haptic.error)();
    else if (e.type === 'deal') haptic.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  if (state.phase === 'setup' || !human) return <Redirect href="/" />;

  const opponents = state.players.filter((p) => p.id !== HUMAN_ID);
  const seatWidth = Math.min(86, (width - 16) / opponents.length);
  const pileCard = Math.min(88, width * 0.22);
  const handCard = Math.min(80, Math.max(56, width / 5.6));
  const banner = bannerFor(state, human);
  const top = topCard(state);
  const under = state.discardPile[state.discardPile.length - 2];
  const pending = state.pending.kind !== 'none';
  const lastRound = state.history[state.history.length - 1];

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.round}>ROUND {state.round}</Text>
          <Text style={styles.limit}>Out at {ELIMINATION_LIMIT}</Text>
        </View>
        <View style={styles.headerBtns}>
          <AppButton title="Restart" icon="↻" small variant="secondary" onPress={() => setConfirm('restart')} />
          <AppButton title="Quit" small variant="ghost" onPress={() => setConfirm('quit')} />
        </View>
      </View>

      {/* Opponents */}
      <View style={styles.opponents}>
        {opponents.map((p) => (
          <OpponentSeat
            key={p.id}
            player={p}
            width={seatWidth}
            color={seatColors[state.players.indexOf(p) % seatColors.length]}
            isTurn={current?.id === p.id && (state.phase === 'playing' || state.phase === 'choosingSuit')}
          />
        ))}
      </View>

      {/* Centre */}
      <View style={styles.center}>
        <CenterPiles
          topCard={top}
          underCard={under}
          drawCount={state.drawPile.length}
          declaredSuit={state.declaredSuit}
          canDraw={humanTurn && !pending}
          onDraw={draw}
          cardWidth={pileCard}
        />
        <View style={styles.bannerArea}>
          <StatusBanner text={banner.text} tone={banner.tone} />
          {state.lastEvent && (
            <Animated.Text key={state.lastEvent.id} entering={FadeIn} style={styles.event} numberOfLines={1}>
              {state.lastEvent.message}
            </Animated.Text>
          )}
        </View>
      </View>

      {/* You */}
      <View style={[styles.me, humanTurn && styles.meActive]}>
        <View style={styles.meRow}>
          <View style={[styles.meDot, { backgroundColor: seatColors[0] }]} />
          <Text style={styles.meName} numberOfLines={1}>
            {human.name}
          </Text>
          <Text style={styles.meInfo}>
            {human.hand.length} {human.hand.length === 1 ? 'card' : 'cards'} · {human.score}/{ELIMINATION_LIMIT}
          </Text>
        </View>
        <ScoreBar score={human.score} />

        {humanOut ? (
          <View style={styles.outBox}>
            <Text style={styles.outText}>You were eliminated in round {human.eliminatedInRound}.</Text>
            <AppButton
              title={fastForward ? 'Normal speed' : 'Fast-forward to result'}
              icon="⏩"
              small
              variant="secondary"
              onPress={() => setFastForward((f) => !f)}
            />
          </View>
        ) : (
          <>
            <Hand
              cards={human.hand}
              availableWidth={width - 16}
              cardWidth={handCard}
              interactive={humanTurn}
              isPlayable={(c) => isPlayable(c, state)}
              onPlay={(c) => {
                haptic.play();
                playCard(c.id);
              }}
              onIllegal={() => haptic.error()}
            />
            <View style={styles.actions}>
              {humanTurn && (state.pending.kind === 'draw2' || state.pending.kind === 'ace') && (
                <AppButton title={`Draw ${state.pending.count} cards`} variant="danger" onPress={acceptPenalty} style={styles.flex} />
              )}
              {humanTurn && state.pending.kind === 'skip' && human.hand.some((c) => c.rank === '8') && (
                <AppButton title="Accept skip" variant="danger" onPress={acceptPenalty} style={styles.flex} />
              )}
              {humanTurn && !pending && <AppButton title="Draw a card" icon="＋" variant="secondary" onPress={draw} style={styles.flex} />}
              {!humanTurn && <View style={styles.actionsPlaceholder} />}
            </View>
          </>
        )}
      </View>

      {/* Modals */}
      <SuitPickerModal visible={state.phase === 'choosingSuit' && current?.id === HUMAN_ID} hand={human.hand} onPick={chooseSuit} />
      <RoundSummaryModal visible={state.phase === 'roundOver' && !(humanOut && fastForward)} result={lastRound} onNext={nextRound} />
      <GameOverModal
        visible={state.phase === 'gameOver'}
        state={state}
        saveStatus={saveStatus}
        onPlayAgain={() => {
          setFastForward(false);
          restart();
        }}
        onHistory={() => router.replace('/history')}
        onHome={() => {
          quit();
          router.replace('/');
        }}
      />
      <ConfirmModal
        visible={confirm === 'restart'}
        title="Restart game?"
        message="All scores go back to 0 and new cards are dealt."
        confirmText="Restart"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          setFastForward(false);
          restart();
        }}
      />
      <ConfirmModal
        visible={confirm === 'quit'}
        title="Quit to menu?"
        message="This game will be lost and will not be saved to history."
        confirmText="Quit"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          quit();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  round: { color: colors.primary, fontWeight: '900', fontSize: 16, letterSpacing: 2 },
  limit: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  headerBtns: { flexDirection: 'row', gap: 8 },
  opponents: { flexDirection: 'row', justifyContent: 'center', paddingHorizontal: 8, marginTop: 8 },
  center: { flex: 1, justifyContent: 'center', gap: 18 },
  bannerArea: { alignItems: 'center', gap: 6, minHeight: 64 },
  event: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  me: {
    backgroundColor: '#12153A',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1.5,
    borderColor: colors.border,
    paddingTop: 10,
    paddingBottom: 8,
  },
  meActive: { borderColor: colors.accent },
  meRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  meDot: { width: 12, height: 12, borderRadius: 6 },
  meName: { color: colors.text, fontWeight: '900', fontSize: 16, flexShrink: 1 },
  meInfo: { color: colors.textDim, fontWeight: '700', fontSize: 13, marginLeft: 'auto' },
  barTrack: { height: 6, backgroundColor: colors.surfaceAlt, borderRadius: 3, marginHorizontal: 16, marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  actions: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, minHeight: 52 },
  actionsPlaceholder: { height: 52 },
  flex: { flex: 1 },
  outBox: { alignItems: 'center', padding: 20, gap: 12 },
  outText: { color: colors.danger, fontWeight: '800', fontSize: 15 },
});
