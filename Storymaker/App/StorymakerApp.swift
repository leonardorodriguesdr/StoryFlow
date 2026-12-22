import SwiftData
import SwiftUI

@main
struct StorymakerApp: App {
    private let modelContainer: ModelContainer?
    private let startupError: String?

    init() {
        do {
            let schema = Schema([
                Category.self,
                Plan.self,
                Partner.self,
                Event.self,
                AppPreferences.self
            ])
            let configuration = ModelConfiguration(
                schema: schema,
                isStoredInMemoryOnly: false
            )
            let container = try ModelContainer(
                for: schema,
                configurations: [configuration]
            )
            try SeedData.seedIfNeeded(in: container.mainContext)
            modelContainer = container
            startupError = nil
        } catch {
            modelContainer = nil
            startupError = error.localizedDescription
        }
    }

    var body: some Scene {
        WindowGroup {
            if let modelContainer {
                MainTabView()
                    .modelContainer(modelContainer)
            } else {
                StartupErrorView(message: startupError ?? "Erro desconhecido.")
            }
        }
    }
}

private struct StartupErrorView: View {
    let message: String

    var body: some View {
        ContentUnavailableView(
            "Não foi possível iniciar o Storymaker",
            systemImage: "externaldrive.badge.exclamationmark",
            description: Text(message)
        )
        .padding()
    }
}
