import AsyncStorage from "@react-native-async-storage/async-storage";
import { Exercise } from "./repCounter";

const KEYS = {
  DISPLAY_NAME: "calibrex_display_name",
  AVATAR_INDEX: "calibrex_avatar_index",
  HAPTIC_ENABLED: "calibrex_haptic_enabled",
  SELECTED_EXERCISE: "calibrex_selected_exercise",
  SET_COUNT: "calibrex_set_count",
  HEALTH_SYNC_ENABLED: "calibrex_health_sync_enabled",
};

export interface SetData {
  reps: number;
  duration: number;
  timestamp: number;
}

export interface ExerciseData {
  exercise: Exercise;
  sets: SetData[];
}

export interface WorkoutData {
  startTime: number;
  endTime?: number;
  exercises: ExerciseData[];
  totalReps: number;
  totalDuration: number;
}

export async function getDisplayName(): Promise<string> {
  try {
    const value = await AsyncStorage.getItem(KEYS.DISPLAY_NAME);
    return value || "Athlete";
  } catch {
    return "Athlete";
  }
}

export async function setDisplayName(name: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.DISPLAY_NAME, name);
  } catch (error) {
    console.error("Error saving display name:", error);
  }
}

export async function getAvatarIndex(): Promise<number> {
  try {
    const value = await AsyncStorage.getItem(KEYS.AVATAR_INDEX);
    return value ? parseInt(value, 10) : 0;
  } catch {
    return 0;
  }
}

export async function setAvatarIndex(index: number): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.AVATAR_INDEX, index.toString());
  } catch (error) {
    console.error("Error saving avatar index:", error);
  }
}

export async function getHapticEnabled(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(KEYS.HAPTIC_ENABLED);
    return value !== "false";
  } catch {
    return true;
  }
}

export async function setHapticEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.HAPTIC_ENABLED, enabled.toString());
  } catch (error) {
    console.error("Error saving haptic setting:", error);
  }
}

export async function getSelectedExercise(): Promise<Exercise> {
  try {
    const value = await AsyncStorage.getItem(KEYS.SELECTED_EXERCISE);
    if (value && ["auto", "curl", "bench", "squat", "row", "shoulder"].includes(value)) {
      return value as Exercise;
    }
    return "auto";
  } catch {
    return "auto";
  }
}

export async function setSelectedExercise(exercise: Exercise): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SELECTED_EXERCISE, exercise);
  } catch (error) {
    console.error("Error saving exercise:", error);
  }
}

export async function getSetCount(): Promise<number> {
  try {
    const value = await AsyncStorage.getItem(KEYS.SET_COUNT);
    return value ? parseInt(value, 10) : 0;
  } catch {
    return 0;
  }
}

export async function incrementSetCount(): Promise<number> {
  try {
    const current = await getSetCount();
    const newCount = current + 1;
    await AsyncStorage.setItem(KEYS.SET_COUNT, newCount.toString());
    return newCount;
  } catch {
    return 1;
  }
}

export async function resetSetCount(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.SET_COUNT, "0");
  } catch (error) {
    console.error("Error resetting set count:", error);
  }
}

export async function getHealthSyncEnabled(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(KEYS.HEALTH_SYNC_ENABLED);
    return value === "true";
  } catch {
    return false;
  }
}

export async function setHealthSyncEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.HEALTH_SYNC_ENABLED, enabled.toString());
  } catch (error) {
    console.error("Error saving health sync setting:", error);
  }
}
