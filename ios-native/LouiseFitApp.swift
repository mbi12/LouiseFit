import SwiftUI

@main
struct LouiseFitApp: App {
    @StateObject private var store = TrackStore()
    var body: some Scene {
        WindowGroup { MainTabView().environmentObject(store).preferredColorScheme(.light) }
    }
}

struct MainTabView: View {
    @State private var tab = 0
    var body: some View {
        TabView(selection: $tab) {
            HomeView().tabItem { Label("Home", systemImage: "house.fill") }.tag(0)
            StudyView().tabItem { Label("Study", systemImage: "book.closed.fill") }.tag(1)
            SportsView().tabItem { Label("Sports", systemImage: "figure.run") }.tag(2)
            ProgressViewScreen().tabItem { Label("Progress", systemImage: "chart.xyaxis.line") }.tag(3)
            ProfileView().tabItem { Label("Profile", systemImage: "person.crop.circle") }.tag(4)
        }.tint(Color.berry)
    }
}

extension Color {
    static let berry = Color(red: 162/255, green: 31/255, blue: 100/255)
    static let lavender = Color(red: 112/255, green: 67/255, blue: 194/255)
    static let blush = Color(red: 252/255, green: 228/255, blue: 243/255)
    static let canvas = Color(red: 1, green: 247/255, blue: 249/255)
    static let coral = Color(red: 150/255, green: 58/255, blue: 21/255)
}

struct AppScreen<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content
    var body: some View { NavigationStack { ScrollView { VStack(alignment: .leading, spacing: 18) { content }.padding(20) }.background(Color.canvas.ignoresSafeArea()).navigationTitle(title).navigationBarTitleDisplayMode(.large) } }
}

struct SoftCard<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View { VStack(alignment: .leading, spacing: 12) { content }.padding(18).frame(maxWidth: .infinity, alignment: .leading).background(.white, in: RoundedRectangle(cornerRadius: 22)).overlay(RoundedRectangle(cornerRadius: 22).stroke(Color.berry.opacity(0.06))).shadow(color: Color.berry.opacity(0.06), radius: 12, y: 5) }
}

struct TrackEntry: Identifiable, Codable {
    var id = UUID()
    var title: String
    var category: String
    var minutes: Int = 0
    var sets: Int = 0
    var reps: Int = 0
    var date = Date()
}

@MainActor final class TrackStore: ObservableObject {
    @Published var entries: [TrackEntry] = [] { didSet { save() } }
    @Published var goalMinutes = 120
    private let key = "louisefit_entries_v1"
    private let legacyKey = "lumatrack_entries_v1"
    init() {
        let defaults = UserDefaults.standard
        // The app was renamed from LumaTrack, so carry over anything saved under the old key.
        let isMigrating = defaults.data(forKey: key) == nil
        let source = defaults.data(forKey: key) ?? defaults.data(forKey: legacyKey)
        if let data = source, let saved = try? JSONDecoder().decode([TrackEntry].self, from: data) {
            entries = saved
            if isMigrating { save() }
        }
    }
    func addStudy(_ title: String, minutes: Int) { entries.insert(TrackEntry(title: title, category: "Study", minutes: minutes), at: 0) }
    func addWorkout(_ title: String, sets: Int, reps: Int) { entries.insert(TrackEntry(title: title, category: "Workout", sets: sets, reps: reps), at: 0) }
    func save() { if let data = try? JSONEncoder().encode(entries) { UserDefaults.standard.set(data, forKey: key) } }
    var studyMinutes: Int { entries.filter{$0.category == "Study"}.reduce(0){$0 + $1.minutes} }
    var workouts: Int { entries.filter{$0.category == "Workout"}.count }
}

struct HomeView: View {
    @EnvironmentObject var store: TrackStore
    var body: some View { AppScreen(title: "LouiseFit") {
        VStack(alignment: .leading, spacing: 5) { Text("A little progress, every day ✨").font(.title3.bold()); Text("Your study and training space").foregroundStyle(.secondary) }
        SoftCard { HStack { VStack(alignment: .leading) { Text("STUDY TIME").font(.caption.bold()).foregroundStyle(Color.lavender); Text("\(store.studyMinutes) min").font(.largeTitle.bold()); Text("Keep your focus blooming").foregroundStyle(.secondary) }; Spacer(); Image(systemName: "book.fill").font(.system(size: 35)).foregroundStyle(Color.lavender) } }
        SoftCard { HStack { VStack(alignment: .leading) { Text("WORKOUTS").font(.caption.bold()).foregroundStyle(Color.berry); Text("\(store.workouts)").font(.largeTitle.bold()); Text("Sessions logged").foregroundStyle(.secondary) }; Spacer(); Image(systemName: "figure.run").font(.system(size: 35)).foregroundStyle(Color.berry) } }
        SoftCard { Text("Recent activity").font(.headline); if store.entries.isEmpty { Text("Your activity will appear here when you log a study session or workout.").foregroundStyle(.secondary) } else { ForEach(store.entries.prefix(4)) { e in HStack { Image(systemName: e.category == "Study" ? "book.closed" : "figure.run").foregroundStyle(e.category == "Study" ? Color.lavender : Color.berry); VStack(alignment: .leading) { Text(e.title).font(.subheadline.bold()); Text(e.category + " • " + e.date.formatted(date: .abbreviated, time: .shortened)).font(.caption).foregroundStyle(.secondary) }; Spacer(); Text(e.category == "Study" ? "\(e.minutes)m" : "\(e.sets)×\(e.reps)").font(.caption.bold()) } } } }
    } }
}

struct StudyView: View {
    @EnvironmentObject var store: TrackStore
    @State private var subject = "Mathematics"
    @State private var minutes = 25
    @State private var showingAdd = false
    var body: some View { AppScreen(title: "Study") {
        SoftCard { Label("Focus session", systemImage: "timer").font(.headline).foregroundStyle(Color.lavender); Text("Choose a subject and log the time you studied.").foregroundStyle(.secondary); Picker("Subject", selection: $subject) { ForEach(["Mathematics","Science","English","History","Other"], id: \.self) { Text($0) } }.pickerStyle(.menu); Stepper("Duration: \(minutes) minutes", value: $minutes, in: 5...240, step: 5); Button { store.addStudy(subject, minutes: minutes) } label: { Label("Save study session", systemImage: "checkmark.circle.fill").frame(maxWidth: .infinity) }.buttonStyle(.borderedProminent).tint(.lavender) }
        SoftCard { Text("Study history").font(.headline); let sessions = store.entries.filter{$0.category == "Study"}; if sessions.isEmpty { Text("No sessions yet. Your first one starts here!").foregroundStyle(.secondary) }; ForEach(sessions) { e in HStack { Text(e.title); Spacer(); Text("\(e.minutes) min").foregroundStyle(Color.lavender).bold() } } }
    } }
}

struct SportsView: View {
    @EnvironmentObject var store: TrackStore
    @State private var activity = "Strength training"
    @State private var sets = 3
    @State private var reps = 12
    var body: some View { AppScreen(title: "Sports") {
        SoftCard { Label("Log a workout", systemImage: "figure.strengthtraining.traditional").font(.headline).foregroundStyle(Color.berry); Picker("Activity", selection: $activity) { ForEach(["Strength training","Running","Walking","Yoga","Dance","Other"], id: \.self) { Text($0) } }.pickerStyle(.menu); Stepper("Sets / rounds: \(sets)", value: $sets, in: 1...20); Stepper("Reps / count: \(reps)", value: $reps, in: 1...100); Button { store.addWorkout(activity, sets: sets, reps: reps) } label: { Label("Save workout", systemImage: "checkmark.circle.fill").frame(maxWidth: .infinity) }.buttonStyle(.borderedProminent).tint(.berry) }
        SoftCard { Text("Workout history").font(.headline); let sessions = store.entries.filter{$0.category == "Workout"}; if sessions.isEmpty { Text("Your workouts will show up here.").foregroundStyle(.secondary) }; ForEach(sessions) { e in HStack { VStack(alignment: .leading) { Text(e.title).bold(); Text(e.date.formatted(date: .abbreviated, time: .shortened)).font(.caption).foregroundStyle(.secondary) }; Spacer(); Text("\(e.sets) sets × \(e.reps)").foregroundStyle(Color.berry).bold() } } }
    } }
}

struct ProgressViewScreen: View {
    @EnvironmentObject var store: TrackStore
    var body: some View { AppScreen(title: "Progress") {
        SoftCard { Text("Your progress").font(.headline); Text("Small steps add up 🌷").foregroundStyle(.secondary); HStack { metric("Study minutes", "\(store.studyMinutes)", Color.lavender); Spacer(); metric("Workouts", "\(store.workouts)", Color.berry) } }
        SoftCard { Text("Study goal").font(.headline); Text("\(store.studyMinutes) / \(store.goalMinutes) minutes"); ProgressView(value: min(Double(store.studyMinutes), Double(store.goalMinutes)), total: Double(store.goalMinutes)).tint(Color.lavender); Text("Progress is calculated from your saved sessions.").font(.caption).foregroundStyle(.secondary) }
        SoftCard { Text("Activity summary").font(.headline); Text("Total logged activities: \(store.entries.count)"); Text("This first version saves your logs on this device. Weekly charts and reminders can be added in the next build.").font(.caption).foregroundStyle(.secondary) }
    } }
    func metric(_ title: String, _ value: String, _ color: Color) -> some View { VStack(alignment: .leading) { Text(title).font(.caption).foregroundStyle(.secondary); Text(value).font(.largeTitle.bold()).foregroundStyle(color) } }
}

struct ProfileView: View {
    @EnvironmentObject var store: TrackStore
    var body: some View { AppScreen(title: "Profile") {
        SoftCard { HStack { Image(systemName: "person.crop.circle.fill").font(.system(size: 55)).foregroundStyle(Color.berry); VStack(alignment: .leading) { Text("Your LouiseFit space").font(.headline); Text("Study • Move • Grow").foregroundStyle(.secondary) } } }
        SoftCard { Text("Personal study goal").font(.headline); Stepper("Daily goal: \(store.goalMinutes) minutes", value: $store.goalMinutes, in: 15...600, step: 15); Text("Your goal is used on the Progress screen.").font(.caption).foregroundStyle(.secondary) }
        SoftCard { Label("Private on this device", systemImage: "lock.fill"); Text("Your activity entries are stored locally using iOS app preferences. This starter version has no account or cloud sync yet.").font(.caption).foregroundStyle(.secondary) }
    } }
}
