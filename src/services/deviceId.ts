/**
 * A random id stored on this phone. It links saved games to this device
 * without asking the player to create an account.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'device-id:v1';
let cached: string | null = null;

export async function getDeviceId(): Promise<string> {
  if (cached) return cached;
  try {
    const stored = await AsyncStorage.getItem(KEY);
    if (stored) return (cached = stored);
  } catch {
    // storage unavailable: fall through and use a session id
  }
  const id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  cached = id;
  try {
    await AsyncStorage.setItem(KEY, id);
  } catch {
    // ignore
  }
  return id;
}
