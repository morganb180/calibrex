import SwiftUI

struct HealthKitSettingsView: View {
    @AppStorage("healthKitSyncEnabled") private var healthKitSyncEnabled = false
    @State private var showingAlert = false
    @State private var alertMessage = ""
    
    var body: some View {
        Form {
            Section {
                Toggle("Sync Workouts to Apple Health", isOn: Binding(
                    get: { healthKitSyncEnabled },
                    set: { newValue in
                        if newValue {
                            requestHealthKitAccess()
                        } else {
                            healthKitSyncEnabled = false
                        }
                    }
                ))
            } header: {
                Text("Apple Health")
            } footer: {
                Text("When enabled, completed strength training workouts will be saved to Apple Health with your workout details.")
            }
        }
        .navigationTitle("Health Settings")
        .alert("Apple Health", isPresented: $showingAlert) {
            Button("OK", role: .cancel) { }
        } message: {
            Text(alertMessage)
        }
    }
    
    private func requestHealthKitAccess() {
        guard HealthKitManager.shared.isHealthKitAvailable else {
            alertMessage = "Apple Health is not available on this device."
            showingAlert = true
            return
        }
        
        HealthKitManager.shared.requestAuthorization { success, error in
            if success {
                healthKitSyncEnabled = true
            } else {
                healthKitSyncEnabled = false
                alertMessage = error?.localizedDescription ?? "Unable to access Apple Health. Please enable access in Settings."
                showingAlert = true
            }
        }
    }
}

extension View {
    func saveWorkoutToHealthKitIfEnabled(
        startDate: Date,
        endDate: Date,
        totalSets: Int,
        totalReps: Int,
        exerciseSummary: String,
        activeEnergyBurned: Double? = nil
    ) {
        let isEnabled = UserDefaults.standard.bool(forKey: "healthKitSyncEnabled")
        
        guard isEnabled else { return }
        
        HealthKitManager.shared.saveStrengthWorkout(
            startDate: startDate,
            endDate: endDate,
            totalSets: totalSets,
            totalReps: totalReps,
            exerciseSummary: exerciseSummary,
            activeEnergyBurned: activeEnergyBurned
        ) { success, workout, error in
            if success {
                print("Workout saved to Apple Health: \(workout?.uuid.uuidString ?? "unknown")")
            } else {
                print("Failed to save workout: \(error?.localizedDescription ?? "unknown error")")
            }
        }
    }
}
