import Foundation
import Capacitor
import WidgetKit

/// Hands a small JSON summary from the web app to the home-screen widget through the shared App Group.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    /// AltStore/SideStore rename App Groups when they re-sign and list the real ID under ALTAppGroups.
    static var groupIds: [String] {
        var out = (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String]) ?? []
        out.append("group.com.kalpsoni.liftlog")
        var seen = Set<String>()
        return out.filter { seen.insert($0).inserted }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json is required")
            return
        }
        var written: [String] = []
        for id in WidgetBridgePlugin.groupIds {
            if let defaults = UserDefaults(suiteName: id),
               FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) != nil {
                defaults.set(json, forKey: "liftlog.widget")
                written.append(id)
            }
        }
        WidgetCenter.shared.reloadAllTimelines()
        if written.isEmpty {
            call.reject("No App Group available (tried \(WidgetBridgePlugin.groupIds.joined(separator: ", ")))")
        } else {
            call.resolve(["groups": written])
        }
    }
}
