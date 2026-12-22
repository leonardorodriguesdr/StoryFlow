import SwiftData
import SwiftUI

struct CalendarGrid: View {
    let month: Date
    let events: [Event]

    private let columns = Array(repeating: GridItem(.flexible(), spacing: 2), count: 7)
    private let weekdays = ["D", "S", "T", "Q", "Q", "S", "S"]

    var body: some View {
        VStack(spacing: 10) {
            LazyVGrid(columns: columns, spacing: 5) {
                ForEach(Array(weekdays.enumerated()), id: \.offset) { index, day in
                    Text(day)
                        .font(AppTypography.font(12, relativeTo: .caption, weight: .semibold))
                        .foregroundStyle(AppColors.secondaryText)
                        .frame(maxWidth: .infinity, minHeight: 28)
                        .accessibilityLabel(weekdayNames[index])
                }

                ForEach(days) { day in
                    CalendarDayCell(day: day)
                }
            }
        }
    }

    private var days: [CalendarDay] {
        let calendar = AgendaCalendar.calendar
        let components = calendar.dateComponents([.year, .month], from: month)

        guard
            let firstDay = calendar.date(from: components),
            let dayRange = calendar.range(of: .day, in: .month, for: firstDay)
        else {
            return []
        }

        let weekdayOffset = (
            calendar.component(.weekday, from: firstDay) - calendar.firstWeekday + 7
        ) % 7
        let today = calendar.startOfDay(for: .now)
        var result = (0..<weekdayOffset).map { index in
            CalendarDay(id: "blank-\(index)", date: nil, isToday: false, colorHexes: [])
        }

        for dayNumber in dayRange {
            guard let date = calendar.date(byAdding: .day, value: dayNumber - 1, to: firstDay) else {
                continue
            }

            var colorHexes: [String] = []
            for event in events where calendar.isDate(event.startsAt, inSameDayAs: date) {
                if let colorHex = event.plan?.category?.dotColorHex,
                   !colorHexes.contains(colorHex) {
                    colorHexes.append(colorHex)
                }
            }

            result.append(
                CalendarDay(
                    id: "day-\(dayNumber)",
                    date: date,
                    isToday: calendar.isDate(date, inSameDayAs: today),
                    colorHexes: colorHexes
                )
            )
        }

        while result.count % 7 != 0 {
            result.append(
                CalendarDay(
                    id: "blank-\(result.count)",
                    date: nil,
                    isToday: false,
                    colorHexes: []
                )
            )
        }
        return result
    }

    private var weekdayNames: [String] {
        ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"]
    }
}

private struct CalendarDay: Identifiable {
    let id: String
    let date: Date?
    let isToday: Bool
    let colorHexes: [String]
}

private struct CalendarDayCell: View {
    let day: CalendarDay

    var body: some View {
        Group {
            if let date = day.date {
                VStack(spacing: 3) {
                    Text("\(AgendaCalendar.calendar.component(.day, from: date))")
                        .font(AppTypography.font(14, relativeTo: .body, weight: day.isToday ? .bold : .regular))
                        .foregroundStyle(day.isToday ? .white : AppColors.primaryText)
                        .frame(width: 34, height: 34)
                        .background {
                            if day.isToday {
                                Circle().fill(AppColors.accent)
                            }
                        }

                    HStack(spacing: 3) {
                        ForEach(Array(day.colorHexes.prefix(3).enumerated()), id: \.offset) { _, hex in
                            Circle()
                                .fill(Color(hex: hex))
                                .frame(width: 4, height: 4)
                        }
                    }
                    .frame(height: 5)
                }
                .frame(maxWidth: .infinity, minHeight: 44)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(accessibilityText(for: date))
            } else {
                Color.clear
                    .frame(maxWidth: .infinity, minHeight: 44)
                    .accessibilityHidden(true)
            }
        }
    }

    private func accessibilityText(for date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "EEEE, d 'de' MMMM"
        let label = formatter.string(from: date)
        let count = day.colorHexes.count
        guard count > 0 else { return label }
        return "\(label), \(count) \(count == 1 ? "categoria de evento" : "categorias de evento")"
    }
}

enum AgendaCalendar {
    static var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.locale = Locale(identifier: "pt_BR")
        calendar.firstWeekday = 1
        return calendar
    }

    static func startOfMonth(containing date: Date) -> Date {
        let calendar = calendar
        let components = calendar.dateComponents([.year, .month], from: date)
        return calendar.date(from: components) ?? calendar.startOfDay(for: date)
    }

    static func title(for date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.calendar = calendar
        formatter.dateFormat = "LLLL yyyy"
        return formatter.string(from: date).capitalized(with: formatter.locale)
    }
}
