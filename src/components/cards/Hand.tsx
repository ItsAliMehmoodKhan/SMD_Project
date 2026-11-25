/**
 * The human player's hand. Cards overlap to fit the screen; if there are too many
 * the row scrolls sideways. New cards slide in (deal/draw animation).
 */
import { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import type { Card } from '@/engine/types';

import { CARD_RATIO, PlayingCard, type PlayingCardHandle } from './PlayingCard';

interface Props {
  cards: Card[];
  availableWidth: number;
  cardWidth: number;
  isPlayable: (c: Card) => boolean;
  interactive: boolean;
  onPlay: (c: Card) => void;
  onIllegal: (c: Card) => void;
}

const MIN_VISIBLE = 30; // smallest visible slice of an overlapped card

/** Keep the same order as the engine but group by suit for easier reading. */
const SUIT_ORDER = { S: 0, H: 1, C: 2, D: 3 } as const;
const RANK_ORDER = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const sortHand = (cards: Card[]) =>
  [...cards].sort((a, b) => SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit] || RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));

export function Hand({ cards, availableWidth, cardWidth, isPlayable, interactive, onPlay, onIllegal }: Props) {
  const refs = useRef<Record<string, PlayingCardHandle | null>>({});
  const sorted = sortHand(cards);
  const n = sorted.length;

  // How far each card is shifted to the right of the previous one.
  const fitStep = n > 1 ? (availableWidth - cardWidth) / (n - 1) : cardWidth;
  const step = Math.max(MIN_VISIBLE, Math.min(cardWidth + 6, fitStep));
  const contentWidth = cardWidth + step * Math.max(0, n - 1);
  const scrolls = contentWidth > availableWidth;

  return (
    <ScrollView
      horizontal
      scrollEnabled={scrolls}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[
        styles.row,
        { minWidth: availableWidth, height: cardWidth * CARD_RATIO + 22, justifyContent: scrolls ? 'flex-start' : 'center' },
      ]}>
      <View style={{ width: contentWidth, height: cardWidth * CARD_RATIO + 12 }}>
        {sorted.map((card, i) => {
          const playable = interactive && isPlayable(card);
          return (
            <Animated.View
              key={card.id}
              entering={FadeInDown.delay(Math.min(i, 10) * 45).springify().damping(14)}
              layout={LinearTransition.springify().damping(16)}
              style={[styles.slot, { left: i * step, zIndex: i }]}>
              <PlayingCard
                ref={(r) => {
                  refs.current[card.id] = r;
                }}
                card={card}
                width={cardWidth}
                playable={playable}
                dimmed={interactive && !playable}
                onPress={() => {
                  if (!interactive) return;
                  if (playable) onPlay(card);
                  else {
                    refs.current[card.id]?.shake();
                    onIllegal(card);
                  }
                }}
              />
            </Animated.View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'flex-end', paddingHorizontal: 8 },
  slot: { position: 'absolute', top: 12 },
});
