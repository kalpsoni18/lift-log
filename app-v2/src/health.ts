import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { HKWorkout } from './healthMap';

type Native = { isAvailable: () => boolean; requestAccess: () => Promise<boolean>; workouts: (sinceMs: number) => Promise<HKWorkout[]> };
const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Native>('HealthBridge') : null;

export const healthSupported = () => !!native && native.isAvailable();

/** Asks iOS for read access to workouts. Throws (with iOS's message) when the app has no HealthKit entitlement. */
export async function connectHealth() {
  if (!native) throw new Error('Apple Health is only on iPhone');
  await native.requestAccess();
}

export const readWorkouts = (sinceMs: number) => (native ? native.workouts(sinceMs) : Promise.resolve([]));
