import { Platform, Alert } from "react-native";
import { ExerciseData, WorkoutData } from "./storage";
import { EXERCISE_LABELS, Exercise } from "./repCounter";

let AppleHealthKit: any = null;

if (Platform.OS === "ios") {
  try {
    AppleHealthKit = require("react-native-health").default;
  } catch (e) {
    console.log("HealthKit not available");
  }
}

export interface HealthKitAuthStatus {
  isAvailable: boolean;
  isAuthorized: boolean;
  error?: string;
}

export interface SaveWorkoutResult {
  success: boolean;
  workoutUUID?: string;
  error?: string;
}

const HEALTHKIT_PERMISSIONS = {
  permissions: {
    read: [] as string[],
    write: ["Workout", "ActiveEnergyBurned"] as string[],
  },
};

export function isHealthKitAvailable(): boolean {
  return Platform.OS === "ios" && AppleHealthKit !== null;
}

export async function requestHealthKitAuthorization(): Promise<HealthKitAuthStatus> {
  if (!isHealthKitAvailable()) {
    return {
      isAvailable: false,
      isAuthorized: false,
      error: "HealthKit is only available on iOS devices",
    };
  }

  return new Promise((resolve) => {
    AppleHealthKit.initHealthKit(HEALTHKIT_PERMISSIONS, (error: string) => {
      if (error) {
        console.log("HealthKit authorization error:", error);
        resolve({
          isAvailable: true,
          isAuthorized: false,
          error: error,
        });
      } else {
        resolve({
          isAvailable: true,
          isAuthorized: true,
        });
      }
    });
  });
}

export async function checkHealthKitAuthStatus(): Promise<HealthKitAuthStatus> {
  if (!isHealthKitAvailable()) {
    return {
      isAvailable: false,
      isAuthorized: false,
    };
  }

  return new Promise((resolve) => {
    AppleHealthKit.getAuthStatus(HEALTHKIT_PERMISSIONS, (error: string, result: any) => {
      if (error) {
        resolve({
          isAvailable: true,
          isAuthorized: false,
          error: error,
        });
      } else {
        resolve({
          isAvailable: true,
          isAuthorized: result?.permissions?.read?.length > 0 || result?.permissions?.write?.length > 0,
        });
      }
    });
  });
}

function generateExerciseSummary(exercises: ExerciseData[]): string {
  return exercises
    .filter((ex) => ex.sets.length > 0)
    .map((ex) => {
      const label = EXERCISE_LABELS[ex.exercise as Exercise] || ex.exercise;
      const totalReps = ex.sets.reduce((sum, set) => sum + set.reps, 0);
      return `${label}: ${totalReps} reps`;
    })
    .join(", ");
}

export async function saveStrengthWorkout(
  workoutData: WorkoutData,
  activeEnergyBurned?: number
): Promise<SaveWorkoutResult> {
  if (!isHealthKitAvailable()) {
    return {
      success: false,
      error: "HealthKit is only available on iOS devices",
    };
  }

  const totalSets = workoutData.exercises.reduce((total, ex) => total + ex.sets.length, 0);
  const exerciseSummary = generateExerciseSummary(workoutData.exercises);

  const startDate = new Date(workoutData.startTime).toISOString();
  const endDate = new Date(workoutData.endTime || Date.now()).toISOString();

  const workoutOptions: any = {
    type: "TraditionalStrengthTraining",
    startDate: startDate,
    endDate: endDate,
    metadata: {
      "com.calibrex.totalSets": String(totalSets),
      "com.calibrex.totalReps": String(workoutData.totalReps),
      "com.calibrex.exerciseSummary": exerciseSummary,
      "HKWorkoutBrandName": "Calibrex",
    },
  };

  if (activeEnergyBurned && activeEnergyBurned > 0) {
    workoutOptions.energyBurned = activeEnergyBurned;
    workoutOptions.energyBurnedUnit = "calorie";
  }

  return new Promise((resolve) => {
    AppleHealthKit.saveWorkout(workoutOptions, (error: string, result: string) => {
      if (error) {
        console.log("Error saving workout to HealthKit:", error);
        resolve({
          success: false,
          error: error,
        });
      } else {
        console.log("Workout saved to HealthKit:", result);
        resolve({
          success: true,
          workoutUUID: result,
        });
      }
    });
  });
}

export function showHealthKitError(error: string): void {
  let userMessage = "Unable to save workout to Apple Health.";

  if (error.includes("not authorized") || error.includes("permission")) {
    userMessage = "Please enable Apple Health access in Settings to sync your workouts.";
  } else if (error.includes("not available")) {
    userMessage = "Apple Health is not available on this device.";
  }

  Alert.alert("Apple Health", userMessage, [{ text: "OK" }]);
}

export function showHealthKitSuccess(): void {
  Alert.alert("Workout Saved", "Your workout has been saved to Apple Health.", [{ text: "OK" }]);
}
