import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import WorkoutScreen from "@/screens/WorkoutScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import WorkoutSummaryScreen from "@/screens/WorkoutSummaryScreen";
import HistoryScreen from "@/screens/HistoryScreen";
import { WorkoutData } from "@/lib/storage";

export type RootStackParamList = {
  Workout: undefined;
  Settings: undefined;
  WorkoutSummary: { workoutData: WorkoutData };
  History: undefined;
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
          headerTitle: "Workout Complete",
        }}
      />
      <Stack.Screen
        name="History"
        component={HistoryScreen}
        options={{
          presentation: "modal",
          headerTitle: "Workout History",
        }}
      />
    </Stack.Navigator>
  );
}
