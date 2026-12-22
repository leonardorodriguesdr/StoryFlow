import SwiftData
import SwiftUI

struct PartnersOverviewView: View {
    @Query(sort: \Partner.name) private var partners: [Partner]
    @Query(sort: \Plan.sortOrder, order: .forward) private var plans: [Plan]

    @State private var partnerToEdit: Partner?
    @State private var showingPartnerForm = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header

                    if partners.isEmpty {
                        ContentUnavailableView(
                            "Nenhum parceiro cadastrado",
                            systemImage: "person.2",
                            description: Text("Seus parceiros aparecerão aqui e poderão ser escolhidos ao criar um evento.")
                        )
                        .padding(.vertical, 22)
                    } else {
                        LazyVStack(spacing: 10) {
                            ForEach(partners) { partner in
                                PartnerCard(partner: partner) {
                                    partnerToEdit = partner
                                    showingPartnerForm = true
                                }
                            }
                        }

                        Text("Seus parceiros aparecem como opção ao criar um evento.")
                            .font(AppTypography.font(13, relativeTo: .subheadline))
                            .foregroundStyle(AppColors.secondaryText)
                            .padding(.top, 4)
                    }
                }
                .padding(20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
            .sheet(isPresented: $showingPartnerForm) {
                PartnerFormView(partner: partnerToEdit, plans: plans)
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Clientes recorrentes")
                    .font(AppTypography.font(14, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
                Text("Parceiros")
                    .font(AppTypography.font(28, relativeTo: .largeTitle, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)
            }

            Spacer()

            Button {
                partnerToEdit = nil
                showingPartnerForm = true
            } label: {
                Label("Parceiro", systemImage: "plus")
                    .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                    .frame(minHeight: 44)
                    .padding(.horizontal, 12)
                    .foregroundStyle(.white)
                    .background(AppColors.accent, in: Capsule())
            }
        }
    }
}

private struct PartnerCard: View {
    let partner: Partner
    let onEdit: () -> Void

    var body: some View {
        HStack(spacing: 12) {
            Text(partner.initials)
                .font(AppTypography.font(14, relativeTo: .headline, weight: .bold))
                .foregroundStyle(AppColors.accent)
                .frame(width: 44, height: 44)
                .background(AppColors.background, in: Circle())
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 4) {
                Text(partner.name)
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .fixedSize(horizontal: false, vertical: true)
                Text("\(partner.segment) · \(captureDescription)")
                    .font(AppTypography.font(12, relativeTo: .caption))
                    .foregroundStyle(AppColors.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Spacer(minLength: 4)

            VStack(alignment: .trailing, spacing: 3) {
                Text(partner.monthlyPlan?.name ?? "Sem plano mensal")
                    .font(AppTypography.font(12, relativeTo: .caption, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .multilineTextAlignment(.trailing)
                Text(monthlyPrice)
                    .font(AppTypography.font(11, relativeTo: .caption))
                    .foregroundStyle(AppColors.secondaryText)
                    .multilineTextAlignment(.trailing)
            }

            Button(action: onEdit) {
                Image(systemName: "pencil")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .frame(width: 44, height: 44)
            }
            .accessibilityLabel("Editar parceiro \(partner.name)")
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var captureDescription: String {
        if let next = partner.nextCaptureAt {
            return "próxima captação \(shortDate(next))"
        }
        if let last = partner.lastCaptureAt {
            return "última captação \(shortDate(last))"
        }
        return "captação não informada"
    }

    private var monthlyPrice: String {
        guard let plan = partner.monthlyPlan else { return "—" }
        return "\(AppFormatting.currency(cents: plan.priceInCents))/mês"
    }

    private func shortDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "d MMM"
        return formatter.string(from: date)
    }
}
