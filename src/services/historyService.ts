/**
 * Saves finished games and reads them back for the History screen.
 * Every game is saved on the device (AsyncStorage) AND, when Firebase is configured,
 * in the Firestore collection "games". Errors never crash the app.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';

import { HUMAN_ID } from '@/engine/reducer';
import { finalStandings } from '@/engine/scoring';
import type { GameState, WinType } from '@/engine/types';

import { getDeviceId } from './deviceId';
import { db } from './firebase';

export interface GameRecord {
  id: string;
  deviceId: string;
  playerName: string;
  createdAt: number; // milliseconds since 1970
  totalRounds: number;
  winnerName: string;
  humanWon: boolean;
  humanPlace: number; // 1 = winner
  humanScore: number;
  players: { name: string; isBot: boolean; finalScore: number; eliminatedInRound: number | null; place: number }[];
  rounds: {
    round: number;
    winnerName: string;
    winType: WinType;
    entries: { name: string; cardsLeft: number; points: number; total: number; eliminated: boolean }[];
  }[];
}

export type SaveResult = 'cloud' | 'local' | 'failed';

const LOCAL_KEY = 'game-history:v1';
const COLLECTION = 'games';
const MAX_LOCAL = 50;

/** Turn the finished game state into a plain record that Firestore can store. */
export function toRecord(state: GameState, deviceId: string): GameRecord {
  const standings = finalStandings(state.players, state.winnerId);
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? '?';
  const human = state.players.find((p) => p.id === HUMAN_ID)!;

  return {
    id: `${deviceId}_${state.gameId}`,
    deviceId,
    playerName: human.name,
    createdAt: Date.now(),
    totalRounds: state.history.length,
    winnerName: state.winnerId ? nameOf(state.winnerId) : '?',
    humanWon: state.winnerId === HUMAN_ID,
    humanPlace: standings.findIndex((p) => p.id === HUMAN_ID) + 1,
    humanScore: human.score,
    players: standings.map((p, i) => ({
      name: p.name,
      isBot: p.isBot,
      finalScore: p.score,
      eliminatedInRound: p.eliminatedInRound,
      place: i + 1,
    })),
    rounds: state.history.map((r) => ({
      round: r.round,
      winnerName: nameOf(r.winnerId),
      winType: r.winType,
      entries: r.entries.map((e) => ({
        name: e.name,
        cardsLeft: e.cardsLeft,
        points: e.points,
        total: e.total,
        eliminated: e.eliminated,
      })),
    })),
  };
}

async function readLocal(): Promise<GameRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as GameRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal(records: GameRecord[]) {
  try {
    await AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(records.slice(0, MAX_LOCAL)));
  } catch {
    // ignore: history is a bonus feature
  }
}

export async function saveGame(state: GameState): Promise<SaveResult> {
  try {
    const record = toRecord(state, await getDeviceId());
    const local = await readLocal();
    await writeLocal([record, ...local.filter((r) => r.id !== record.id)]);

    if (!db) return 'local';
    try {
      // The same id is used locally and in the cloud, so the two lists can be merged without duplicates.
      await setDoc(doc(db, COLLECTION, record.id), record);
      return 'cloud';
    } catch (e) {
      console.warn('Cloud save failed, kept on device', e);
      return 'local';
    }
  } catch (e) {
    console.warn('Saving history failed', e);
    return 'failed';
  }
}

export interface HistoryList {
  games: GameRecord[];
  source: 'cloud' | 'local';
  cloudError: boolean;
}

/** All games played on this device, newest first. */
export async function listGames(): Promise<HistoryList> {
  const local = await readLocal();
  if (!db) return { games: local, source: 'local', cloudError: false };

  try {
    const deviceId = await getDeviceId();
    // Only a `where` filter (no orderBy), so no composite index is needed. Sorted below.
    const snap = await getDocs(query(collection(db, COLLECTION), where('deviceId', '==', deviceId)));
    const byId = new Map<string, GameRecord>();
    for (const r of local) byId.set(r.id, r);
    snap.forEach((d) => byId.set(d.id, d.data() as GameRecord));
    const games = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
    return { games, source: 'cloud', cloudError: false };
  } catch (e) {
    console.warn('Cloud history failed, showing device history', e);
    return { games: local, source: 'local', cloudError: true };
  }
}

export async function getGame(id: string): Promise<GameRecord | null> {
  const local = (await readLocal()).find((r) => r.id === id);
  if (local) return local;
  if (!db) return null;
  try {
    const d = await getDoc(doc(db, COLLECTION, id));
    return d.exists() ? (d.data() as GameRecord) : null;
  } catch {
    return null;
  }
}
