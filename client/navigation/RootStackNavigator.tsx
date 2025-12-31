import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import WorkoutScreen from "@/screens/WorkoutScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import WorkoutSummaryScreen from "@/screens/WorkoutSummaryScreen";

export type WorkoutSummaryData = {
  totalReps: number;
  setNumber: number;
  duration: number;
  exerciseName: string;
};

export type RootStackParamList = {
  Workout: undefined;
  Settings: undefined;
  WorkoutSummary: WorkoutSummaryData;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const screenOptions = useScreenOptions();

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="Workout"
        component={WorkoutScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          presentation: "modal",
          headerTitle: "Settings",
        }}
      />
      <Stack.Screen
        name="WorkoutSummary"
        component={WorkoutSummaryScreen}
        options={{
          presentation: "modal",
          headerTitle: "Set Complete",
        }}
      />
    </Stack.Navigator>
  );
}
