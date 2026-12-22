import SwiftData
import SwiftUI

struct PlansOverviewView: View {
    @Query(sort: \Category.sortOrder, order: .forward) private var categories: [Category]
    @Query(sort: \Plan.sortOrder, order: .forward) private var plans: [Plan]
    @Query private var preferences: [AppPreferences]

    @State private var selectedCategoryID: UUID?
    @State private var activeSheet: PlansSheet?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header
                    categoryFilters

                    if visiblePlans.isEmpty {
                        ContentUnavailableView(
                            "Nenhum plano nesta categoria",
                            systemImage: "square.grid.2x2",
                            description: Text("Adicione um plano para começar.")
                        )
                        .padding(.vertical, 8)
                    } else {
                        ForEach(visibleCategories) { category in
                            let categoryPlans = visiblePlans.filter {
                                $0.category?.id == category.id
                            }
                            if !categoryPlans.isEmpty {
                                VStack(alignment: .leading, spacing: 10) {
                                    Text(category.name)
                                        .font(AppTypography.font(18, relativeTo: .title3, weight: .semibold))
                                        .foregroundStyle(Color(hex: category.textColorHex))

                                    ForEach(categoryPlans) { plan in
                                        PlanSummaryCard(plan: plan, category: category) {
                                            activeSheet = .plan(plan, preferredCategoryID: nil)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    conditionsCard
                }
                .padding(20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
            .sheet(item: $activeSheet) { sheet in
                switch sheet {
                case .plan(let plan, let preferredCategoryID):
                    PlanFormView(
                        plan: plan,
                        categories: categories,
                        preferredCategoryID: preferredCategoryID
                    )
                case .category(let category):
                    CategoryFormView(category: category, categories: categories)
                case .conditions:
                    EventConditionsFormView()
                }
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("O que você oferece")
                    .font(AppTypography.font(14, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
                Text("Planos")
                    .font(AppTypography.font(28, relativeTo: .largeTitle, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)
            }

            HStack(spacing: 10) {
                Button {
                    activeSheet = .plan(nil, preferredCategoryID: selectedCategoryID)
                } label: {
                    Label("Novo plano", systemImage: "plus")
                        .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        .frame(minHeight: 44)
                        .padding(.horizontal, 14)
                        .foregroundStyle(.white)
                        .background(AppColors.accent, in: Capsule())
                }
                .disabled(categories.isEmpty)

                Button {
                    activeSheet = .category(nil)
                } label: {
                    Text("+ Categoria")
                        .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        .frame(minHeight: 44)
                        .padding(.horizontal, 14)
                        .foregroundStyle(AppColors.accent)
                        .background(AppColors.card, in: Capsule())
                }
            }
        }
    }

    private var categoryFilters: some View {
        VStack(alignment: .leading, spacing: 8) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    filterChip("Todas", selected: selectedCategoryID == nil) {
                        selectedCategoryID = nil
                    }

                    ForEach(categories) { category in
                        filterChip(
                            category.name,
                            selected: selectedCategoryID == category.id
                        ) {
                            selectedCategoryID = category.id
                        }
                    }

                    if let category = selectedCategory {
                        Button {
                            activeSheet = .category(category)
                        } label: {
                            Image(systemName: "pencil")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(AppColors.primaryText)
                                .frame(width: 44, height: 44)
                                .background(AppColors.card, in: Circle())
                        }
                        .accessibilityLabel("Editar categoria \(category.name)")
                    }
                }
            }

            if categories.isEmpty {
                Text("Crie uma categoria para adicionar planos.")
                    .font(AppTypography.font(13, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
            }
        }
    }

    private var conditionsCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("Condições dos eventos")
                    .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                Spacer()
                Button {
                    activeSheet = .conditions
                } label: {
                    Image(systemName: "pencil")
                        .frame(width: 44, height: 44)
                        .foregroundStyle(AppColors.primaryText)
                }
                .accessibilityLabel("Editar condições dos eventos")
            }

            Text(preferences.first?.eventConditions ?? SeedData.eventConditions)
                .font(AppTypography.font(14, relativeTo: .body))
                .foregroundStyle(AppColors.secondaryText)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var selectedCategory: Category? {
        categories.first { $0.id == selectedCategoryID }
    }

    private var visibleCategories: [Category] {
        guard let selectedCategoryID else { return categories }
        return categories.filter { $0.id == selectedCategoryID }
    }

    private var visiblePlans: [Plan] {
        guard let selectedCategoryID else { return plans }
        return plans.filter { $0.category?.id == selectedCategoryID }
    }

    private func filterChip(
        _ title: String,
        selected: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Text(title)
                .font(AppTypography.font(13, relativeTo: .subheadline, weight: .medium))
                .foregroundStyle(selected ? .white : AppColors.primaryText)
                .padding(.horizontal, 14)
                .frame(minHeight: 44)
                .background(
                    selected ? AppColors.accent : AppColors.card,
                    in: Capsule()
                )
        }
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

private enum PlansSheet: Identifiable {
    case plan(Plan?, preferredCategoryID: UUID?)
    case category(Category?)
    case conditions

    var id: String {
        switch self {
        case .plan(let plan, _):
            return plan.map { "plan-\($0.id)" } ?? "new-plan"
        case .category(let category):
            return category.map { "category-\($0.id)" } ?? "new-category"
        case .conditions:
            return "conditions"
        }
    }
}

private struct PlanSummaryCard: View {
    let plan: Plan
    let category: Category
    let onEdit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(alignment: .firstTextBaseline) {
                Text(plan.name)
                    .font(AppTypography.font(17, relativeTo: .headline, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)
                Spacer(minLength: 8)
                Text(price)
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .multilineTextAlignment(.trailing)
            }

            Text(plan.subtitle)
                .font(AppTypography.font(14, relativeTo: .subheadline))
                .foregroundStyle(AppColors.secondaryText)
                .fixedSize(horizontal: false, vertical: true)

            Text(category.name)
                .font(AppTypography.font(11, relativeTo: .caption, weight: .semibold))
                .foregroundStyle(Color(hex: category.textColorHex))
                .padding(.horizontal, 9)
                .padding(.vertical, 5)
                .background(Color(hex: category.backgroundColorHex), in: Capsule())

            ForEach(Array(plan.includedItems.enumerated()), id: \.offset) { _, item in
                Label(item, systemImage: "checkmark")
                    .font(AppTypography.font(13, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.primaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Button("Editar", systemImage: "pencil", action: onEdit)
                .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                .frame(minHeight: 44)
                .foregroundStyle(AppColors.accent)
        }
        .padding(15)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var price: String {
        let amount = AppFormatting.currency(cents: plan.priceInCents)
        return plan.billingPeriod == .monthly ? "\(amount)/mês" : amount
    }
}
