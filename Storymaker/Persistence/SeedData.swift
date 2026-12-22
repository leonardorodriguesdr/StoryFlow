import SwiftData

enum SeedData {
    static let eventConditions = """
    Reserva confirmada com contrato assinado e sinal. Reels oficial em até 24h; o restante, por link, em até 5 dias. Pix à vista com 5% de desconto; cartão em até 10x.
    """

    static func seedIfNeeded(in context: ModelContext) throws {
        let existingCategories = try context.fetch(FetchDescriptor<Category>())

        if existingCategories.isEmpty {
            let categories = [
                Category(
                    name: "15 anos",
                    dotColorHex: "#D63C7E",
                    backgroundColorHex: "#FBE0EC",
                    textColorHex: "#8A1F4B",
                    sortOrder: 0
                ),
                Category(
                    name: "Aniversário",
                    dotColorHex: "#1F8FA6",
                    backgroundColorHex: "#D9F0F5",
                    textColorHex: "#0E5565",
                    sortOrder: 1
                ),
                Category(
                    name: "Casamento",
                    dotColorHex: "#5B5F6B",
                    backgroundColorHex: "#E6E7EB",
                    textColorHex: "#34363E",
                    sortOrder: 2
                ),
                Category(
                    name: "Extras casamento",
                    dotColorHex: "#6B4FBB",
                    backgroundColorHex: "#E8E1F8",
                    textColorHex: "#46308A",
                    sortOrder: 3
                ),
                Category(
                    name: "Conteúdo mensal",
                    dotColorHex: "#0F8A7E",
                    backgroundColorHex: "#D5F0EC",
                    textColorHex: "#0A5F56",
                    sortOrder: 4
                ),
                Category(
                    name: "Avulsos",
                    dotColorHex: "#C27A12",
                    backgroundColorHex: "#FBEBCF",
                    textColorHex: "#7A4A05",
                    sortOrder: 5
                )
            ]
            for category in categories {
                context.insert(category)
            }

            let categoriesByName = Dictionary(
                uniqueKeysWithValues: categories.map { ($0.name, $0) }
            )
            let eventItems = [
                "Stories em tempo real + 1 Reels oficial",
                "Entrega de todo o material gravado"
            ]
            let planSeeds: [PlanSeed] = [
                .init(category: "15 anos", name: "Essência", price: 35_000, subtitle: "Principais momentos da festa", items: ["Até 2h de cobertura"] + eventItems),
                .init(category: "15 anos", name: "Clássico", price: 45_000, subtitle: "Cobertura da festa", items: ["Até 4h de cobertura"] + eventItems),
                .init(category: "15 anos", name: "Eternizar", price: 65_000, subtitle: "Making of + festa", items: ["Até 6h de cobertura"] + eventItems),
                .init(category: "Aniversário", name: "Essência", price: 35_000, subtitle: "Principais momentos da festa", items: ["Até 2h de cobertura"] + eventItems),
                .init(category: "Aniversário", name: "Clássico", price: 55_000, subtitle: "Cobertura completa da festa", items: ["Até 4h de cobertura"] + eventItems),
                .init(category: "Casamento", name: "Essência", price: 55_000, subtitle: "Cerimônia + ensaio dos noivos", items: ["Até 2h30 de cobertura"] + eventItems),
                .init(category: "Casamento", name: "Clássico", price: 75_000, subtitle: "Cerimônia e festa", items: ["Até 5h de cobertura"] + eventItems),
                .init(category: "Casamento", name: "Eternizar", price: 95_000, subtitle: "Making of + cerimônia + festa", items: ["Até 8h de cobertura"] + eventItems),
                .init(category: "Extras casamento", name: "Casamento Civil", price: 25_000, subtitle: "Cerimônia civil + registros após a celebração", items: ["Até 2h de cobertura"] + eventItems),
                .init(category: "Extras casamento", name: "Pré-wedding", price: 35_000, subtitle: "Registros espontâneos e bastidores do ensaio", items: ["Até 2h de cobertura"] + eventItems),
                .init(category: "Extras casamento", name: "Chá de Panela/Noivado", price: 35_000, subtitle: "Chá de panela, chá bar ou noivado", items: ["Até 3h de cobertura"] + eventItems),
                .init(category: "Conteúdo mensal", name: "Essência", price: 25_000, period: .monthly, subtitle: "Conteúdos autênticos e de qualidade", items: ["1 diária de captação por mês", "Até 6 Reels editados", "Planejamento dos conteúdos"]),
                .init(category: "Conteúdo mensal", name: "Presença", price: 45_000, period: .monthly, subtitle: "Mais frequência e fortalecimento do posicionamento", items: ["2 diárias de captação por mês", "Até 12 Reels editados", "Planejamento dos conteúdos"]),
                .init(category: "Conteúdo mensal", name: "Destaque", price: 75_000, period: .monthly, subtitle: "Produção contínua e estratégica", items: ["3 diárias de captação por mês", "Até 20 Reels editados", "Planejamento dos conteúdos"]),
                .init(category: "Avulsos", name: "Reels para redes sociais", price: 5_000, subtitle: "Vídeo avulso", items: ["Reel de até 60 segundos"]),
                .init(category: "Avulsos", name: "Tour pelo espaço", price: 10_000, subtitle: "Vídeo avulso", items: ["Apresentação do ambiente"]),
                .init(category: "Avulsos", name: "Vídeo institucional", price: 10_000, subtitle: "Vídeo avulso", items: ["Apresentação da empresa ou do profissional"]),
                .init(category: "Avulsos", name: "Vídeo personalizado", price: nil, subtitle: "Vídeo avulso", items: ["Orçamento conforme o projeto"])
            ]

            for (index, seed) in planSeeds.enumerated() {
                guard let category = categoriesByName[seed.category] else {
                    throw SeedDataError.missingCategory(seed.category)
                }
                context.insert(
                    Plan(
                        name: seed.name,
                        priceInCents: seed.price,
                        billingPeriod: seed.period,
                        subtitle: seed.subtitle,
                        includedItems: seed.items,
                        sortOrder: index,
                        category: category
                    )
                )
            }
        }

        let existingPreferences = try context.fetch(FetchDescriptor<AppPreferences>())
        if existingPreferences.isEmpty {
            context.insert(AppPreferences(eventConditions: eventConditions))
        }

        try context.save()
    }
}

private struct PlanSeed {
    let category: String
    let name: String
    let price: Int?
    let period: BillingPeriod
    let subtitle: String
    let items: [String]

    init(
        category: String,
        name: String,
        price: Int?,
        period: BillingPeriod = .single,
        subtitle: String,
        items: [String]
    ) {
        self.category = category
        self.name = name
        self.price = price
        self.period = period
        self.subtitle = subtitle
        self.items = items
    }
}

private enum SeedDataError: Error, LocalizedError {
    case missingCategory(String)

    var errorDescription: String? {
        switch self {
        case .missingCategory(let name):
            return "A categoria inicial \(name) não foi encontrada."
        }
    }
}
