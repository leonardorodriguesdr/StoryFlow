import SwiftUI

struct MainTabView: View {
    var body: some View {
        TabView {
            AgendaView()
                .tabItem {
                    Label("Agenda", systemImage: "calendar")
                }

            PlansOverviewView()
                .tabItem {
                    Label("Planos", systemImage: "square.grid.2x2")
                }

            PartnersOverviewView()
                .tabItem {
                    Label("Parceiros", systemImage: "person.2")
                }
        }
        .tint(AppColors.accent)
        .environment(\.locale, Locale(identifier: "pt_BR"))
        .preferredColorScheme(.light)
    }
}
