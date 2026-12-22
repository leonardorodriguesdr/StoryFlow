import Foundation
import SwiftData

enum BillingPeriod: String, CaseIterable, Hashable, Identifiable {
    case single = "Única"
    case monthly = "Mensal"

    var id: String { rawValue }
}

enum EventReminder: Int, CaseIterable, Hashable, Identifiable, Sendable {
    case atEvent = 1
    case oneDayBefore = 2
    case oneWeekBefore = 4

    var id: Int { rawValue }
}

@Model
final class Category {
    @Attribute(.unique) var id: UUID
    var name: String
    var dotColorHex: String
    var backgroundColorHex: String
    var textColorHex: String
    var sortOrder: Int

    @Relationship(deleteRule: .cascade, inverse: \Plan.category)
    var plans: [Plan] = []

    init(
        id: UUID = UUID(),
        name: String,
        dotColorHex: String,
        backgroundColorHex: String,
        textColorHex: String,
        sortOrder: Int
    ) {
        self.id = id
        self.name = name
        self.dotColorHex = dotColorHex
        self.backgroundColorHex = backgroundColorHex
        self.textColorHex = textColorHex
        self.sortOrder = sortOrder
    }
}

@Model
final class Plan {
    @Attribute(.unique) var id: UUID
    var name: String
    var priceInCents: Int?
    var billingPeriodRawValue: String
    var subtitle: String
    var includedItems: [String]
    var sortOrder: Int
    var category: Category?

    var billingPeriod: BillingPeriod? {
        BillingPeriod(rawValue: billingPeriodRawValue)
    }

    init(
        id: UUID = UUID(),
        name: String,
        priceInCents: Int?,
        billingPeriod: BillingPeriod,
        subtitle: String,
        includedItems: [String],
        sortOrder: Int,
        category: Category
    ) {
        self.id = id
        self.name = name
        self.priceInCents = priceInCents
        billingPeriodRawValue = billingPeriod.rawValue
        self.subtitle = subtitle
        self.includedItems = includedItems
        self.sortOrder = sortOrder
        self.category = category
    }
}

@Model
final class Partner {
    @Attribute(.unique) var id: UUID
    var name: String
    var segment: String
    var lastCaptureAt: Date?
    var nextCaptureAt: Date?
    var monthlyPlan: Plan?

    var initials: String {
        name
            .split { $0.isWhitespace }
            .prefix(2)
            .compactMap(\.first)
            .map(String.init)
            .joined()
            .uppercased()
    }

    init(
        id: UUID = UUID(),
        name: String,
        segment: String,
        lastCaptureAt: Date? = nil,
        nextCaptureAt: Date? = nil,
        monthlyPlan: Plan? = nil
    ) {
        self.id = id
        self.name = name
        self.segment = segment
        self.lastCaptureAt = lastCaptureAt
        self.nextCaptureAt = nextCaptureAt
        self.monthlyPlan = monthlyPlan
    }
}

@Model
final class Event {
    @Attribute(.unique) var id: UUID
    var title: String
    var clientName: String
    var startsAt: Date
    var endsAt: Date?
    var location: String
    var contractRelativePath: String?
    var contractFileName: String?
    var contractFileSize: Int64?
    var reminderMask: Int
    var plan: Plan?
    var partner: Partner?

    init(
        id: UUID = UUID(),
        title: String,
        clientName: String,
        startsAt: Date,
        endsAt: Date? = nil,
        location: String,
        contractRelativePath: String? = nil,
        contractFileName: String? = nil,
        contractFileSize: Int64? = nil,
        reminderMask: Int = EventReminder.atEvent.rawValue | EventReminder.oneDayBefore.rawValue,
        plan: Plan,
        partner: Partner? = nil
    ) {
        self.id = id
        self.title = title
        self.clientName = clientName
        self.startsAt = startsAt
        self.endsAt = endsAt
        self.location = location
        self.contractRelativePath = contractRelativePath
        self.contractFileName = contractFileName
        self.contractFileSize = contractFileSize
        self.reminderMask = reminderMask
        self.plan = plan
        self.partner = partner
    }
}

@Model
final class AppPreferences {
    @Attribute(.unique) var id: UUID
    var eventConditions: String

    init(id: UUID = UUID(), eventConditions: String) {
        self.id = id
        self.eventConditions = eventConditions
    }
}
