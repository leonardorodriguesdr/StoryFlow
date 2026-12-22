import SwiftData
import SwiftUI

struct PartnerFormView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext

    let partner: Partner?
    let plans: [Plan]

    @State private var name: String
    @State private var segment: String
    @State private var monthlyPlanID: UUID?
    @State private var hasLastCapture: Bool
    @State private var lastCaptureAt: Date
    @State private var hasNextCapture: Bool
    @State private var nextCaptureAt: Date
    @State private var errorMessage: String?

    init(partner: Partner?, plans: [Plan]) {
        self.partner = partner
        self.plans = plans
        _name = State(initialValue: partner?.name ?? "")
        _segment = State(initialValue: partner?.segment ?? "")
        _monthlyPlanID = State(initialValue: partner?.monthlyPlan?.id)
        _hasLastCapture = State(initialValue: partner?.lastCaptureAt != nil)
        _lastCaptureAt = State(initialValue: partner?.lastCaptureAt ?? .now)
        _hasNextCapture = State(initialValue: partner?.nextCaptureAt != nil)
        _nextCaptureAt = State(initialValue: partner?.nextCaptureAt ?? .now)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    fieldCard("Nome") {
                        TextField("Nome do cliente ou empresa", text: $name)
                            .font(AppTypography.font(16, relativeTo: .body))
                            .accessibilityLabel("Nome do parceiro")
                    }

                    fieldCard("Segmento") {
                        TextField("Ex.: Moda feminina", text: $segment)
                            .font(AppTypography.font(16, relativeTo: .body))
                            .accessibilityLabel("Segmento do parceiro")
                    }

                    fieldCard("Plano de conteúdo mensal") {
                        Picker("Plano de conteúdo mensal", selection: $monthlyPlanID) {
                            Text("Sem plano mensal").tag(UUID?.none)
                            ForEach(monthlyPlans) { plan in
                                Text("\(plan.name) · \(AppFormatting.currency(cents: plan.priceInCents))/mês")
                                    .tag(Optional(plan.id))
                            }
                        }
                        .tint(AppColors.accent)
                    }

                    fieldCard("Captações") {
                        Toggle("Informar última captação", isOn: $hasLastCapture)
                            .font(AppTypography.font(14, relativeTo: .subheadline))
                        if hasLastCapture {
                            DatePicker(
                                "Última captação",
                                selection: $lastCaptureAt,
                                displayedComponents: .date
                            )
                            .datePickerStyle(.compact)
                        }

                        Toggle("Informar próxima captação", isOn: $hasNextCapture)
                            .font(AppTypography.font(14, relativeTo: .subheadline))
                        if hasNextCapture {
                            DatePicker(
                                "Próxima captação",
                                selection: $nextCaptureAt,
                                displayedComponents: .date
                            )
                            .datePickerStyle(.compact)
                        }
                    }
                }
                .padding(20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .navigationTitle(partner == nil ? "Novo parceiro" : "Editar parceiro")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Salvar", action: save)
                        .disabled(!canSave)
                }
            }
            .alert("Não foi possível salvar", isPresented: hasError) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(errorMessage ?? "")
            }
        }
    }

    private var monthlyPlans: [Plan] {
        plans.filter { $0.billingPeriod == .monthly }
    }

    private var canSave: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !segment.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private var hasError: Binding<Bool> {
        Binding(
            get: { errorMessage != nil },
            set: { if !$0 { errorMessage = nil } }
        )
    }

    private func fieldCard<Content: View>(
        _ title: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 9) {
            Text(title)
                .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)
            content()
        }
        .padding(15)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private func save() {
        guard canSave else {
            errorMessage = "Informe o nome e o segmento do parceiro."
            return
        }

        let selectedPlan = monthlyPlans.first { $0.id == monthlyPlanID }
        if let partner {
            partner.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
            partner.segment = segment.trimmingCharacters(in: .whitespacesAndNewlines)
            partner.monthlyPlan = selectedPlan
            partner.lastCaptureAt = hasLastCapture ? lastCaptureAt : nil
            partner.nextCaptureAt = hasNextCapture ? nextCaptureAt : nil
        } else {
            modelContext.insert(
                Partner(
                    name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                    segment: segment.trimmingCharacters(in: .whitespacesAndNewlines),
                    lastCaptureAt: hasLastCapture ? lastCaptureAt : nil,
                    nextCaptureAt: hasNextCapture ? nextCaptureAt : nil,
                    monthlyPlan: selectedPlan
                )
            )
        }

        do {
            try modelContext.save()
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}
