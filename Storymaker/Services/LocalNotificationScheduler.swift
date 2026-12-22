import Foundation
import UserNotifications

struct NotificationScheduleResult {
    let isAuthorized: Bool
    let scheduledCount: Int
    let skippedPastCount: Int
}

enum LocalNotificationScheduler {
    static func schedule(
        eventID: UUID,
        title: String,
        location: String,
        categoryName: String,
        planName: String,
        hasContract: Bool,
        startsAt: Date,
        reminders: [EventReminder]
    ) async throws -> NotificationScheduleResult {
        guard !reminders.isEmpty else {
            return NotificationScheduleResult(
                isAuthorized: true,
                scheduledCount: 0,
                skippedPastCount: 0
            )
        }

        let center = UNUserNotificationCenter.current()
        let authorized = try await center.requestAuthorization(
            options: [.alert, .sound, .badge]
        )
        guard authorized else {
            return NotificationScheduleResult(
                isAuthorized: false,
                scheduledCount: 0,
                skippedPastCount: 0
            )
        }

        let calendar = Calendar.current
        var scheduledCount = 0
        var skippedPastCount = 0

        for reminder in reminders {
            guard let notificationDate = calendar.date(
                byAdding: .day,
                value: -daysBefore(reminder),
                to: startsAt
            ) else {
                throw NotificationSchedulerError.couldNotCalculateDate
            }

            guard notificationDate > .now else {
                skippedPastCount += 1
                continue
            }

            let content = UNMutableNotificationContent()
            content.title = notificationTitle(
                eventTitle: title,
                eventDate: startsAt,
                notificationDate: notificationDate,
                calendar: calendar
            )
            let contractText = hasContract
                ? "Contrato anexado."
                : "Ainda sem contrato anexado."
            let planDescription = categoryName == "Conteúdo mensal"
                ? "Plano mensal \(planName)"
                : "\(categoryName) \(planName)"
            content.body = "\(location) · \(planDescription). \(contractText)"
            content.sound = .default

            let components = calendar.dateComponents(
                [.year, .month, .day, .hour, .minute],
                from: notificationDate
            )
            let trigger = UNCalendarNotificationTrigger(
                dateMatching: components,
                repeats: false
            )
            let request = UNNotificationRequest(
                identifier: "\(eventID.uuidString).\(reminder.rawValue)",
                content: content,
                trigger: trigger
            )
            try await center.add(request)
            scheduledCount += 1
        }

        return NotificationScheduleResult(
            isAuthorized: true,
            scheduledCount: scheduledCount,
            skippedPastCount: skippedPastCount
        )
    }

    private static func daysBefore(_ reminder: EventReminder) -> Int {
        switch reminder {
        case .atEvent:
            return 0
        case .oneDayBefore:
            return 1
        case .oneWeekBefore:
            return 7
        }
    }

    private enum NotificationSchedulerError: Error, LocalizedError {
        case couldNotCalculateDate

        var errorDescription: String? {
            return "Não foi possível calcular o horário de um dos avisos."
        }
    }

    private static func notificationTitle(
        eventTitle: String,
        eventDate: Date,
        notificationDate: Date,
        calendar: Calendar
    ) -> String {
        let daysUntilEvent = max(
            0,
            calendar.dateComponents(
                [.day],
                from: calendar.startOfDay(for: notificationDate),
                to: calendar.startOfDay(for: eventDate)
            ).day ?? 0
        )
        let dayText: String
        switch daysUntilEvent {
        case 0:
            dayText = "Hoje"
        case 1:
            dayText = "Amanhã"
        default:
            dayText = "Em \(daysUntilEvent) dias"
        }

        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "HH'h'"
        return "\(dayText) às \(formatter.string(from: eventDate)) · \(eventTitle)"
    }
}
