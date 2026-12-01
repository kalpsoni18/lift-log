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
    static var groupId: String {
        (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String])?.first ?? "group.com.kalpsoni.liftlog"
    }

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json is required")
            return
        }
        guard let defaults = UserDefaults(suiteName: WidgetBridgePlugin.groupId) else {
            call.reject("App Group is not available")
            return
        }
        defaults.set(json, forKey: "liftlog.widget")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
