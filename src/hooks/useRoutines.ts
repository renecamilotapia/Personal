import { router } from 'expo-router';
import { Alert } from 'react-native';

import { db } from '@/db/client';
import { useLiveData } from '@/db/live';
import i18n from '@/i18n';
import { ROUTINE_TABLES, getRoutineDetail, listRoutines, startWorkoutFromRoutine } from '@/db/repositories/routines';

export function useRoutines() {
  return useLiveData(() => listRoutines(db), ROUTINE_TABLES);
}

export function useRoutineDetail(routineId: string | undefined) {
  return useLiveData(() => (routineId ? getRoutineDetail(db, routineId) : null), ROUTINE_TABLES, routineId);
}

/** Empieza una sesión desde la rutina; si ya hay una en curso, ofrece ir a ella. */
export function startRoutine(routineId: string) {
  const result = startWorkoutFromRoutine(db, routineId);
  if (result.ok) {
    router.push('/workout/active');
    return;
  }
  if (result.reason === 'activeExists') {
    Alert.alert(i18n.t('routines.activeExistsTitle'), i18n.t('routines.activeExistsMessage'), [
      { text: i18n.t('common.cancel'), style: 'cancel' },
      { text: i18n.t('routines.goToActive'), onPress: () => router.push('/workout/active') },
    ]);
  }
}
