import { Platform, Alert } from "react-native";
import { ExerciseData, WorkoutData } from "./storage";
import { EXERCISE_LABELS, Exercise } from "./repCounter";

// Types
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

// Dynamic import for HealthKit (iOS only)
let HealthKit: typeof import("@kingstinct/react-native-healthkit") | null = null;
let healthKitLoadError: Error | null = null;

// Defer the import to avoid crash on load
const loadHealthKit = () => {
  if (Platform.OS !== "ios") {
    console.log("HealthKit: Not iOS, skipping");
    return null;
  }
  if (HealthKit) return HealthKit;
  if (healthKitLoadError) return null;

  console.log("HealthKit: Attempting to load module...");
  try {
    HealthKit = require("@kingstinct/react-native-healthkit");
    console.log("HealthKit: Module loaded successfully", Object.keys(HealthKit || {}));
    return HealthKit;
  } catch (e) {
    healthKitLoadError = e as Error;
    console.error("HealthKit: Failed to load module:", e);
    return null;
  }
};

export function isHealthKitAvailable(): boolean {
  const hk = loadHealthKit();
  return Platform.OS === "ios" && hk !== null;
}

export async function requestHealthKitAuthorization(): Promise<HealthKitAuthStatus> {
  const hk = loadHealthKit();
  if (!hk) {
    return {
      isAvailable: false,
      isAuthorized: false,
      error: healthKitLoadError?.message || "HealthKit is only available on iOS devices",
    };
  }

  try {
    console.log("HealthKit: Available methods:", Object.keys(hk));

    // Check if isHealthDataAvailable exists
    if (typeof hk.isHealthDataAvailable !== 'function') {
      console.log("HealthKit: isHealthDataAvailable is not a function, trying sync version");
      // Try the sync version
      const isAvailable = hk.isHealthDataAvailable?.() ?? true;
      console.log("HealthKit: isAvailable =", isAvailable);
    } else {
      const isAvailable = await hk.isHealthDataAvailable();
      console.log("HealthKit: isAvailable (async) =", isAvailable);
      if (!isAvailable) {
        return {
          isAvailable: false,
          isAuthorized: false,
          error: "HealthKit is not available on this device",
        };
      }
    }

    console.log("HealthKit: Requesting authorization...");
    // Request authorization for workout writing
    // API uses toShare (write) and toRead (read)
    await hk.requestAuthorization({
      toRead: [],
      toShare: ["HKQuantityTypeIdentifierActiveEnergyBurned", "HKWorkoutTypeIdentifier"],
    });
    console.log("HealthKit: Authorization granted");

    return {
      isAvailable: true,
      isAuthorized: true,
    };
  } catch (error) {
    console.error("HealthKit authorization error:", error);
    return {
      isAvailable: true,
      isAuthorized: false,
      error: error instanceof Error ? error.message : "Authorization failed",
    };
  }
}

export async function checkHealthKitAuthStatus(): Promise<HealthKitAuthStatus> {
  const hk = loadHealthKit();
  if (!hk) {
    return {
      isAvailable: false,
      isAuthorized: false,
    };
  }

  try {
    const isAvailable = await hk.isHealthDataAvailable();
    return {
      isAvailable,
      isAuthorized: isAvailable, // We'll assume authorized if available since we can't easily check write auth
    };
  } catch (error) {
    return {
      isAvailable: true,
      isAuthorized: false,
      error: error instanceof Error ? error.message : "Failed to check status",
    };
  }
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
  const hk = loadHealthKit();
  if (!hk) {
    return {
      success: false,
      error: "HealthKit is only available on iOS devices",
    };
  }

  const totalSets = workoutData.exercises.reduce((total, ex) => total + ex.sets.length, 0);
  const exerciseSummary = generateExerciseSummary(workoutData.exercises);

  const startDate = new Date(workoutData.startTime);
  const endDate = new Date(workoutData.endTime || Date.now());

  try {
    // Prepare quantity samples (e.g., active energy burned)
    const quantities: Array<{
      quantityType: string;
      unit: string;
      quantity: number;
      startDate: Date;
      endDate: Date;
    }> = [];

    if (activeEnergyBurned && activeEnergyBurned > 0) {
      quantities.push({
        quantityType: "HKQuantityTypeIdentifierActiveEnergyBurned" as const,
        unit: "kcal",
        quantity: activeEnergyBurned,
        startDate,
        endDate,
      });
    }

    // Save the workout (traditionalStrengthTraining = 50)
    const workout = await hk.saveWorkoutSample(
      50, // WorkoutActivityType.traditionalStrengthTraining
      quantities,
      startDate,
      endDate,
      activeEnergyBurned ? { energyBurned: activeEnergyBurned } : undefined,
      {
        "com.calibrex.totalSets": String(totalSets),
        "com.calibrex.totalReps": String(workoutData.totalReps),
        "com.calibrex.exerciseSummary": exerciseSummary,
        HKWorkoutBrandName: "Calibrex",
      }
    );

    console.log("Workout saved to HealthKit:", workout.uuid);
    return {
      success: true,
      workoutUUID: workout.uuid,
    };
  } catch (error) {
    console.log("Error saving workout to HealthKit:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save workout",
    };
  }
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
