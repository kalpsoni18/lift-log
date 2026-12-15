import ExpoModulesCore
import WidgetKit
import UserNotifications

/// Hands a small JSON summary from the app to the home-screen widget through the shared App Group.
public class WidgetBridgeModule: Module {
  /// AltStore/SideStore rename App Groups when they re-sign and list the real ID under ALTAppGroups.
  static var groupIds: [String] {
    var out = (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String]) ?? []
    out.append("group.com.kalpsoni.liftlog.v2")
    var seen = Set<String>()
    return out.filter { seen.insert($0).inserted }
  }

  public func definition() -> ModuleDefinition {
    Name("WidgetBridge")

    // Local notification only: needs no entitlement, so it works with a free Apple ID.
    AsyncFunction("morningReminder") { (hour: Int, promise: Promise) in
      let center = UNUserNotificationCenter.current()
      center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
        guard granted else { return promise.resolve(false) }
        let content = UNMutableNotificationContent()
        content.title = "Rest day today?"
        content.body = "Open Lift Log to mark it, so your streak stays right."
        content.sound = .default
        let trigger = UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: hour, minute: 0), repeats: true)
        center.add(UNNotificationRequest(identifier: "liftlog.morning", content: content, trigger: trigger)) { error in
          promise.resolve(error == nil)
        }
      }
    }

    AsyncFunction("update") { (json: String) -> [String] in
      var written: [String] = []
      for id in WidgetBridgeModule.groupIds {
        if let defaults = UserDefaults(suiteName: id),
           FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) != nil {
          defaults.set(json, forKey: "liftlog.widget")
          written.append(id)
        }
      }
      WidgetCenter.shared.reloadAllTimelines()
      if written.isEmpty {
        throw Exception(name: "NoAppGroup", description: "No App Group available (tried \(WidgetBridgeModule.groupIds.joined(separator: ", ")))")
      }
      return written
    }
  }
}
