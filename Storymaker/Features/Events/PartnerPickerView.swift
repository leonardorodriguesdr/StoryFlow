import SwiftData
import SwiftUI

struct PartnerPickerView: View {
    @Environment(\.dismiss) private var dismiss
    @Query(sort: \Partner.name) private var partners: [Partner]

    let onSelect: (Partner) -> Void

    var body: some View {
        NavigationStack {
            Group {
                if partners.isEmpty {
                    ContentUnavailableView(
                        "Nenhum parceiro cadastrado",
                        systemImage: "person.2",
                        description: Text("Cadastre parceiros na aba Parceiros.")
                    )
                } else {
                    List(partners) { partner in
                        Button {
                            onSelect(partner)
                            dismiss()
                        } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(partner.name)
                                    .font(AppTypography.font(16, relativeTo: .body, weight: .semibold))
                                    .foregroundStyle(AppColors.primaryText)
                                Text(partner.segment)
                                    .font(AppTypography.font(13, relativeTo: .subheadline))
                                    .foregroundStyle(AppColors.secondaryText)
                            }
                            .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                            .contentShape(Rectangle())
                        }
                        .listRowBackground(AppColors.card)
                    }
                    .scrollContentBackground(.hidden)
                }
            }
            .background(AppColors.background.ignoresSafeArea())
            .navigationTitle("Escolher parceiro")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") { dismiss() }
                }
            }
        }
    }
}
