import ExpoModulesCore
import HealthKit

/// Read-only access to Apple Health workouts. Needs the HealthKit entitlement, which free Apple IDs
/// (AltStore) can't get: without it requestAccess() throws and the app says so.
public class HealthBridgeModule: Module {
  private let store = HKHealthStore()

  private static func label(_ t: HKWorkoutActivityType) -> String {
    switch t {
    case .running: return "Run"
    case .walking: return "Walk"
    case .cycling: return "Bike"
    case .rowing: return "Rower"
    case .stairClimbing, .stairs: return "StairMaster"
    case .dance, .socialDance, .cardioDance: return "Dance"
    case .pickleball: return "Pickleball"
    case .traditionalStrengthTraining, .functionalStrengthTraining: return "Strength"
    default: return "Other"
    }
  }

  public func definition() -> ModuleDefinition {
    Name("HealthBridge")

    Function("isAvailable") { () -> Bool in HKHealthStore.isHealthDataAvailable() }

    AsyncFunction("requestAccess") { () async throws -> Bool in
      guard HKHealthStore.isHealthDataAvailable() else {
        throw Exception(name: "Unavailable", description: "Health data is not available on this device")
      }
      try await self.store.requestAuthorization(toShare: [], read: [HKObjectType.workoutType()])
      return true
    }

    AsyncFunction("workouts") { (sinceMs: Double) async throws -> [[String: Any]] in
      let predicate = HKQuery.predicateForSamples(withStart: Date(timeIntervalSince1970: sinceMs / 1000), end: nil, options: .strictStartDate)
      let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)
      let samples: [HKSample] = try await withCheckedThrowingContinuation { cont in
        let q = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: predicate, limit: 500, sortDescriptors: [sort]) { _, res, err in
          if let err = err { cont.resume(throwing: err) } else { cont.resume(returning: res ?? []) }
        }
        self.store.execute(q)
      }
      let iso = ISO8601DateFormatter()
      return samples.compactMap { s -> [String: Any]? in
        guard let w = s as? HKWorkout else { return nil }
        return [
          "id": w.uuid.uuidString,
          "start": iso.string(from: w.startDate),
          "end": iso.string(from: w.endDate),
          "type": HealthBridgeModule.label(w.workoutActivityType),
          "minutes": w.duration / 60,
          "kcal": w.totalEnergyBurned?.doubleValue(for: .kilocalorie()) ?? 0,
          "km": (w.totalDistance?.doubleValue(for: .meter()) ?? 0) / 1000,
          "source": w.sourceRevision.source.name,
        ]
      }
    }
  }
}
