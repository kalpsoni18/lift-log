import WidgetKit
import SwiftUI

// MARK: - Data written by the app (WidgetBridgePlugin)

struct LLData: Decodable {
    struct Last: Decodable { let name: String; let date: String; let volume: Int; let exercises: Int }
    struct Sess: Decodable { let date: String; let name: String }
    let planName: String?
    let weekTarget: Int
    let schedule: [String: String]
    let sessions: [Sess]
    let last: Last?
    let cardioWeekMin: Int?
    let cardioDates: [String]?
    let streak: Int?
    let bestStreak: Int?
}

enum LLStore {
    /// AltStore/SideStore rename the App Group when they re-sign. They list the real ID under
    /// ALTAppGroups, sometimes only in the main app's Info.plist, so check the widget, then the app.
    static var groups: [String] {
        var out: [String] = []
        if let g = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] { out += g }
        let appURL = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
        if let app = Bundle(url: appURL), let g = app.object(forInfoDictionaryKey: "ALTAppGroups") as? [String] { out += g }
        out.append("group.com.kalpsoni.liftlog.v2")
        var seen = Set<String>()
        return out.filter { seen.insert($0).inserted }
    }
    static func load() -> LLData? {
        for g in groups {
            if let s = UserDefaults(suiteName: g)?.string(forKey: "liftlog.widget"),
               let d = s.data(using: .utf8),
               let decoded = try? JSONDecoder().decode(LLData.self, from: d) {
                return decoded
            }
        }
        return nil
    }
}

// MARK: - Derived numbers

struct Summary {
    let todayName: String?
    let doneToday: Bool
    let cardioToday: Bool
    let cardioWeekMin: Int
    let streak: Int
    let weekCount: Int
    let weekTarget: Int
    let last: LLData.Last?
    let lastLabel: String?

    static func grouped(_ n: Int) -> String {
        let f = NumberFormatter()
        f.numberStyle = .decimal
        return f.string(from: NSNumber(value: n)) ?? String(n)
    }

    static func iso(_ d: Date) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: d)
    }

    init(data: LLData?, now: Date) {
        var cal = Calendar(identifier: .gregorian)
        cal.firstWeekday = 2
        let today = Summary.iso(now)
        let weekday = cal.component(.weekday, from: now) - 1 // 0 = Sunday
        todayName = data?.schedule[String(weekday)]
        let sessions = data?.sessions ?? []
        doneToday = sessions.contains { $0.date == today }
        cardioToday = (data?.cardioDates ?? []).contains(today)
        cardioWeekMin = data?.cardioWeekMin ?? 0
        streak = data?.streak ?? 0
        let start = cal.dateInterval(of: .weekOfYear, for: now)?.start ?? now
        let startISO = Summary.iso(start)
        weekCount = Set(sessions.filter { $0.date >= startISO && $0.date <= today }.map { $0.date + $0.name }).count
        weekTarget = max(data?.weekTarget ?? 5, 1)
        last = data?.last
        if let l = data?.last {
            let f = DateFormatter()
            f.locale = Locale(identifier: "en_US_POSIX")
            f.dateFormat = "yyyy-MM-dd"
            if let d = f.date(from: l.date) {
                let days = cal.dateComponents([.day], from: cal.startOfDay(for: d), to: cal.startOfDay(for: now)).day ?? 0
                lastLabel = days == 0 ? "Today" : days == 1 ? "Yesterday" : "\(days) days ago"
            } else { lastLabel = l.date }
        } else { lastLabel = nil }
    }
}

// MARK: - Timeline

struct LLEntry: TimelineEntry { let date: Date; let data: LLData? }

struct LLProvider: TimelineProvider {
    func placeholder(in context: Context) -> LLEntry { LLEntry(date: Date(), data: nil) }
    func getSnapshot(in context: Context, completion: @escaping (LLEntry) -> Void) {
        completion(LLEntry(date: Date(), data: LLStore.load()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<LLEntry>) -> Void) {
        let now = Date()
        let cal = Calendar.current
        let midnight = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: now) ?? now)
        let data = LLStore.load()
        completion(Timeline(entries: [LLEntry(date: now, data: data), LLEntry(date: midnight, data: data)], policy: .after(midnight)))
    }
}

// MARK: - Views

let llBlue = Color(red: 0.12, green: 0.37, blue: 0.75)
let llGreen = Color(red: 0.12, green: 0.54, blue: 0.30)

struct WeekBar: View {
    let count: Int
    let target: Int
    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<target, id: \.self) { i in
                Capsule().fill(i < count ? (count >= target ? llGreen : llBlue) : Color.secondary.opacity(0.25))
                    .frame(height: 6)
            }
        }
    }
}

struct TodayBlock: View {
    let s: Summary
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("TODAY").font(.system(size: 11, weight: .bold)).foregroundColor(.secondary)
            Text(s.todayName ?? "Rest day")
                .font(.system(size: 20, weight: .heavy))
                .lineLimit(2).minimumScaleFactor(0.7)
            if s.doneToday {
                Label("Done", systemImage: "checkmark.circle.fill")
                    .font(.system(size: 12, weight: .bold)).foregroundColor(llGreen)
            } else if s.cardioToday {
                Label("Cardio done", systemImage: "heart.circle.fill")
                    .font(.system(size: 12, weight: .bold)).foregroundColor(llGreen)
            }
            Spacer(minLength: 2)
            HStack(spacing: 4) {
                Text("\(s.weekCount)/\(s.weekTarget) this week").font(.system(size: 12, weight: .semibold))
                Spacer(minLength: 2)
                if s.streak > 0 {
                    Image(systemName: "flame.fill").font(.system(size: 11)).foregroundColor(.orange)
                    Text("\(s.streak)").font(.system(size: 12, weight: .bold))
                }
            }
            WeekBar(count: s.weekCount, target: s.weekTarget)
        }
    }
}

struct LiftLogWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: LLEntry
    var body: some View {
        let s = Summary(data: entry.data, now: entry.date)
        Group {
            if family == .systemMedium {
                HStack(alignment: .top, spacing: 14) {
                    TodayBlock(s: s).frame(maxWidth: .infinity, alignment: .leading)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("LAST WORKOUT").font(.system(size: 11, weight: .bold)).foregroundColor(.secondary)
                        if let l = s.last {
                            Text(l.name).font(.system(size: 16, weight: .bold)).lineLimit(2).minimumScaleFactor(0.8)
                            Text(s.lastLabel ?? "").font(.system(size: 12)).foregroundColor(.secondary)
                            Spacer(minLength: 2)
                            Text("\(l.exercises) exercises").font(.system(size: 12, weight: .semibold))
                            Text("\(Summary.grouped(l.volume)) lb volume").font(.system(size: 12)).foregroundColor(.secondary)
                            if s.cardioWeekMin > 0 {
                                Text("Cardio: \(s.cardioWeekMin) min this week").font(.system(size: 12, weight: .semibold)).foregroundColor(llGreen)
                            }
                        } else {
                            Text("Nothing logged yet").font(.system(size: 13)).foregroundColor(.secondary)
                            Spacer()
                        }
                    }.frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                TodayBlock(s: s)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .widgetBackground()
    }
}

extension View {
    @ViewBuilder func widgetBackground() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            self.containerBackground(for: .widget) { Color(UIColor.systemBackground) }
        } else {
            self.padding().background(Color(UIColor.systemBackground))
        }
    }
}

@main
struct LiftLogWidget: Widget {
    let kind = "LiftLogWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: LLProvider()) { entry in
            LiftLogWidgetView(entry: entry)
        }
        .configurationDisplayName("Lift Log")
        .description("Today's workout and this week's sessions.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
