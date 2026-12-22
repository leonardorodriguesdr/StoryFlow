import Foundation
import SwiftData
import SwiftUI

struct PlanFormView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext

    let plan: Plan?
    let categories: [Category]

    @State private var name: String
    @State private var priceText: String
    @State private var billingPeriod: BillingPeriod
    @State private var subtitle: String
    @State private var itemsText: String
    @State private var categoryID: UUID?
    @State private var errorMessage: String?

    init(plan: Plan?, categories: [Category], preferredCategoryID: UUID?) {
        self.plan = plan
        self.categories = categories
        _name = State(initialValue: plan?.name ?? "")
        _priceText = State(initialValue: Self.priceText(for: plan?.priceInCents))
        _billingPeriod = State(initialValue: plan?.billingPeriod ?? .single)
        _subtitle = State(initialValue: plan?.subtitle ?? "")
        _itemsText = State(initialValue: plan?.includedItems.joined(separator: "\n") ?? "")
        _categoryID = State(
            initialValue: plan?.category?.id ?? preferredCategoryID ?? categories.first?.id
        )
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    fieldCard("Nome") {
                        TextField("Ex.: Clássico", text: $name)
                            .font(AppTypography.font(16, relativeTo: .body))
                            .accessibilityLabel("Nome do plano")
                    }

                    fieldCard("Categoria") {
                        Picker("Categoria", selection: $categoryID) {
                            ForEach(categories) { category in
                                Text(category.name).tag(Optional(category.id))
                            }
                        }
                        .tint(AppColors.accent)
                    }

                    fieldCard("Preço") {
                        HStack {
                            Text("R$")
                                .foregroundStyle(AppColors.secondaryText)
                            TextField("Deixe vazio para sob orçamento", text: $priceText)
                                .keyboardType(.decimalPad)
                                .font(AppTypography.font(16, relativeTo: .body))
                                .accessibilityLabel("Preço em reais")
                        }
                    }

                    fieldCard("Tipo de cobrança") {
                        Picker("Tipo de cobrança", selection: $billingPeriod) {
                            ForEach(BillingPeriod.allCases) { period in
                                Text(period.rawValue).tag(period)
                            }
                        }
                        .pickerStyle(.segmented)
                    }

                    fieldCard("Subtítulo") {
                        TextField("Descrição breve do plano", text: $subtitle, axis: .vertical)
                            .lineLimit(2...4)
                            .font(AppTypography.font(16, relativeTo: .body))
                            .accessibilityLabel("Subtítulo do plano")
                    }

                    fieldCard("O que está incluso") {
                        TextEditor(text: $itemsText)
                            .font(AppTypography.font(15, relativeTo: .body))
                            .frame(minHeight: 120)
                            .scrollContentBackground(.hidden)
                            .accessibilityLabel("Itens incluídos, um por linha")
                    }
                }
                .padding(20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .navigationTitle(plan == nil ? "Novo plano" : "Editar plano")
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

    private var canSave: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && categoryID != nil
            && (priceText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                || parsedPriceInCents != nil)
    }

    private var parsedPriceInCents: Int? {
        let value = priceText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return nil }

        let normalized: String
        if value.contains(",") {
            normalized = value
                .replacingOccurrences(of: ".", with: "")
                .replacingOccurrences(of: ",", with: ".")
        } else {
            normalized = value
        }

        guard let decimal = Decimal(
            string: normalized,
            locale: Locale(identifier: "en_US_POSIX")
        ), decimal >= 0 else {
            return nil
        }

        var amountInCents = decimal * 100
        var rounded = Decimal()
        NSDecimalRound(&rounded, &amountInCents, 0, .plain)
        return NSDecimalNumber(decimal: rounded).intValue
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
        VStack(alignment: .leading, spacing: 8) {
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
        guard
            let categoryID,
            let category = categories.first(where: { $0.id == categoryID }),
            canSave
        else {
            errorMessage = "Preencha o nome e selecione uma categoria."
            return
        }

        let includedItems = itemsText
            .components(separatedBy: .newlines)
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }

        if let plan {
            plan.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
            plan.priceInCents = parsedPriceInCents
            plan.billingPeriodRawValue = billingPeriod.rawValue
            plan.subtitle = subtitle.trimmingCharacters(in: .whitespacesAndNewlines)
            plan.includedItems = includedItems
            plan.category = category
        } else {
            let order = category.plans.map(\.sortOrder).max().map { $0 + 1 } ?? 0
            modelContext.insert(
                Plan(
                    name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                    priceInCents: parsedPriceInCents,
                    billingPeriod: billingPeriod,
                    subtitle: subtitle.trimmingCharacters(in: .whitespacesAndNewlines),
                    includedItems: includedItems,
                    sortOrder: order,
                    category: category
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

    private static func priceText(for cents: Int?) -> String {
        guard let cents else { return "" }
        let reais = cents / 100
        let centavos = cents % 100
        return centavos == 0 ? "\(reais)" : "\(reais),\(String(format: "%02d", centavos))"
    }
}

struct CategoryFormView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext

    let category: Category?
    let categories: [Category]

    @State private var name: String
    @State private var selectedPaletteID: String
    @State private var errorMessage: String?

    init(category: Category?, categories: [Category]) {
        self.category = category
        self.categories = categories
        _name = State(initialValue: category?.name ?? "")
        let initialPalette = CategoryPalette.options.first {
            $0.dotHex == category?.dotColorHex
        } ?? CategoryPalette.options[0]
        _selectedPaletteID = State(initialValue: initialPalette.id)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Nome da categoria")
                            .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        TextField("Ex.: Ensaios", text: $name)
                            .font(AppTypography.font(16, relativeTo: .body))
                            .padding(14)
                            .background(AppColors.card, in: RoundedRectangle(cornerRadius: 14))
                            .accessibilityLabel("Nome da categoria")
                        if hasDuplicateName {
                            Text("Já existe uma categoria com esse nome.")
                                .font(AppTypography.font(13, relativeTo: .subheadline))
                                .foregroundStyle(AppColors.accent)
                        }
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("Cor")
                            .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        ForEach(CategoryPalette.options) { palette in
                            Button {
                                selectedPaletteID = palette.id
                            } label: {
                                HStack(spacing: 10) {
                                    Circle()
                                        .fill(Color(hex: palette.dotHex))
                                        .frame(width: 12, height: 12)
                                    Text(palette.name)
                                        .font(AppTypography.font(14, relativeTo: .subheadline))
                                        .foregroundStyle(AppColors.primaryText)
                                    Spacer()
                                    if selectedPaletteID == palette.id {
                                        Image(systemName: "checkmark")
                                            .foregroundStyle(AppColors.accent)
                                    }
                                }
                                .frame(minHeight: 44)
                                .padding(.horizontal, 12)
                                .background(AppColors.card, in: RoundedRectangle(cornerRadius: 12))
                            }
                            .accessibilityLabel("Cor \(palette.name)")
                            .accessibilityAddTraits(selectedPaletteID == palette.id ? .isSelected : [])
                        }
                    }

                    if let palette = selectedPalette {
                        Text(name.isEmpty ? "Prévia da categoria" : name)
                            .font(AppTypography.font(13, relativeTo: .subheadline, weight: .semibold))
                            .foregroundStyle(Color(hex: palette.textHex))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Color(hex: palette.backgroundHex), in: Capsule())
                    }
                }
                .padding(20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .navigationTitle(category == nil ? "Nova categoria" : "Editar categoria")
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

    private var selectedPalette: CategoryPalette? {
        CategoryPalette.options.first { $0.id == selectedPaletteID }
    }

    private var canSave: Bool {
        !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && selectedPalette != nil
            && !hasDuplicateName
    }

    private var hasDuplicateName: Bool {
        let value = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return false }
        return categories.contains {
            $0.id != category?.id
                && $0.name.localizedCaseInsensitiveCompare(value) == .orderedSame
        }
    }

    private var hasError: Binding<Bool> {
        Binding(
            get: { errorMessage != nil },
            set: { if !$0 { errorMessage = nil } }
        )
    }

    private func save() {
        guard let palette = selectedPalette, canSave else {
            errorMessage = hasDuplicateName
                ? "Já existe uma categoria com esse nome."
                : "Informe um nome e escolha uma cor."
            return
        }

        let trimmedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        if let category {
            category.name = trimmedName
            category.dotColorHex = palette.dotHex
            category.backgroundColorHex = palette.backgroundHex
            category.textColorHex = palette.textHex
        } else {
            let order = categories.map(\.sortOrder).max().map { $0 + 1 } ?? 0
            modelContext.insert(
                Category(
                    name: trimmedName,
                    dotColorHex: palette.dotHex,
                    backgroundColorHex: palette.backgroundHex,
                    textColorHex: palette.textHex,
                    sortOrder: order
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

private struct EventConditionsFormView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @Query private var preferences: [AppPreferences]

    @State private var conditions = ""
    @State private var errorMessage: String?

    var body: some View {
        NavigationStack {
            TextEditor(text: $conditions)
                .font(AppTypography.font(16, relativeTo: .body))
                .padding(12)
                .scrollContentBackground(.hidden)
                .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
                .padding(20)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .background(AppColors.background.ignoresSafeArea())
                .navigationTitle("Condições dos eventos")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancelar") { dismiss() }
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Salvar", action: save)
                    }
                }
                .onAppear {
                    conditions = preferences.first?.eventConditions ?? SeedData.eventConditions
                }
                .alert("Não foi possível salvar", isPresented: hasError) {
                    Button("OK", role: .cancel) {}
                } message: {
                    Text(errorMessage ?? "")
                }
        }
    }

    private var hasError: Binding<Bool> {
        Binding(
            get: { errorMessage != nil },
            set: { if !$0 { errorMessage = nil } }
        )
    }

    private func save() {
        let value = conditions.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else {
            errorMessage = "Informe as condições dos eventos."
            return
        }

        let preference = preferences.first ?? AppPreferences(eventConditions: value)
        preference.eventConditions = value
        if preferences.isEmpty {
            modelContext.insert(preference)
        }

        do {
            try modelContext.save()
            dismiss()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

private struct CategoryPalette: Identifiable {
    let id: String
    let name: String
    let dotHex: String
    let backgroundHex: String
    let textHex: String

    static let options = [
        CategoryPalette(id: "15-anos", name: "15 anos", dotHex: "#D63C7E", backgroundHex: "#FBE0EC", textHex: "#8A1F4B"),
        CategoryPalette(id: "aniversario", name: "Aniversário", dotHex: "#1F8FA6", backgroundHex: "#D9F0F5", textHex: "#0E5565"),
        CategoryPalette(id: "casamento", name: "Casamento", dotHex: "#5B5F6B", backgroundHex: "#E6E7EB", textHex: "#34363E"),
        CategoryPalette(id: "extras-casamento", name: "Extras casamento", dotHex: "#6B4FBB", backgroundHex: "#E8E1F8", textHex: "#46308A"),
        CategoryPalette(id: "conteudo-mensal", name: "Conteúdo mensal", dotHex: "#0F8A7E", backgroundHex: "#D5F0EC", textHex: "#0A5F56"),
        CategoryPalette(id: "avulsos", name: "Avulsos", dotHex: "#C27A12", backgroundHex: "#FBEBCF", textHex: "#7A4A05")
    ]
}
