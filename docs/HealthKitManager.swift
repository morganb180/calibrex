import HealthKit

class HealthKitManager {
    
    static let shared = HealthKitManager()
    
    private let healthStore = HKHealthStore()
    
    private init() {}
    
    var isHealthKitAvailable: Bool {
        return HKHealthStore.isHealthDataAvailable()
    }
    
    func requestAuthorization(completion: @escaping (Bool, Error?) -> Void) {
        guard isHealthKitAvailable else {
            completion(false, NSError(domain: "HealthKit", code: 1, userInfo: [NSLocalizedDescriptionKey: "HealthKit is not available on this device"]))
            return
        }
        
        let typesToWrite: Set<HKSampleType> = [
            HKObjectType.workoutType(),
            HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)!
        ]
        
        let typesToRead: Set<HKObjectType> = []
        
        healthStore.requestAuthorization(toShare: typesToWrite, read: typesToRead) { success, error in
            DispatchQueue.main.async {
                completion(success, error)
            }
        }
    }
    
    func saveStrengthWorkout(
        startDate: Date,
        endDate: Date,
        totalSets: Int,
        totalReps: Int,
        exerciseSummary: String,
        activeEnergyBurned: Double? = nil,
        completion: @escaping (Bool, HKWorkout?, Error?) -> Void
    ) {
        guard isHealthKitAvailable else {
            completion(false, nil, NSError(domain: "HealthKit", code: 1, userInfo: [NSLocalizedDescriptionKey: "HealthKit is not available"]))
            return
        }
        
        var metadata: [String: Any] = [
            "com.calibrex.totalSets": totalSets,
            "com.calibrex.totalReps": totalReps,
            "com.calibrex.exerciseSummary": exerciseSummary,
            HKMetadataKeyWorkoutBrandName: "Calibrex"
        ]
        
        var energyBurned: HKQuantity? = nil
        if let kcal = activeEnergyBurned, kcal > 0 {
            energyBurned = HKQuantity(unit: .kilocalorie(), doubleValue: kcal)
        }
        
        let workout = HKWorkout(
            activityType: .traditionalStrengthTraining,
            start: startDate,
            end: endDate,
            duration: endDate.timeIntervalSince(startDate),
            totalEnergyBurned: energyBurned,
            totalDistance: nil,
            device: nil,
            metadata: metadata
        )
        
        healthStore.save(workout) { success, error in
            DispatchQueue.main.async {
                if success {
                    if let kcal = activeEnergyBurned, kcal > 0 {
                        self.saveActiveEnergySample(
                            kcal: kcal,
                            startDate: startDate,
                            endDate: endDate,
                            workout: workout
                        ) { energySuccess, energyError in
                            completion(success, workout, error)
                        }
                    } else {
                        completion(success, workout, error)
                    }
                } else {
                    completion(success, nil, error)
                }
            }
        }
    }
    
    private func saveActiveEnergySample(
        kcal: Double,
        startDate: Date,
        endDate: Date,
        workout: HKWorkout,
        completion: @escaping (Bool, Error?) -> Void
    ) {
        guard let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) else {
            completion(false, nil)
            return
        }
        
        let energyQuantity = HKQuantity(unit: .kilocalorie(), doubleValue: kcal)
        let energySample = HKQuantitySample(
            type: energyType,
            quantity: energyQuantity,
            start: startDate,
            end: endDate
        )
        
        healthStore.add([energySample], to: workout) { success, error in
            DispatchQueue.main.async {
                completion(success, error)
            }
        }
    }
    
    func deleteWorkout(_ workout: HKWorkout, completion: @escaping (Bool, Error?) -> Void) {
        healthStore.delete(workout) { success, error in
            DispatchQueue.main.async {
                completion(success, error)
            }
        }
    }
    
    func fetchCalibrexWorkouts(limit: Int = 50, completion: @escaping ([HKWorkout]?, Error?) -> Void) {
        let workoutType = HKObjectType.workoutType()
        
        let predicate = HKQuery.predicateForWorkouts(with: .traditionalStrengthTraining)
        
        let sortDescriptor = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        
        let query = HKSampleQuery(
            sampleType: workoutType,
            predicate: predicate,
            limit: limit,
            sortDescriptors: [sortDescriptor]
        ) { _, samples, error in
            DispatchQueue.main.async {
                if let error = error {
                    completion(nil, error)
                    return
                }
                
                let workouts = samples as? [HKWorkout]
                let calibrexWorkouts = workouts?.filter { workout in
                    if let brandName = workout.metadata?[HKMetadataKeyWorkoutBrandName] as? String {
                        return brandName == "Calibrex"
                    }
                    return false
                }
                
                completion(calibrexWorkouts, nil)
            }
        }
        
        healthStore.execute(query)
    }
}
