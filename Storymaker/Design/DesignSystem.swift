import SwiftUI

enum AppColors {
    static let background = Color(hex: "#F6F4EF")
    static let card = Color.white
    static let primaryText = Color(hex: "#17171A")
    static let secondaryText = Color(hex: "#5E5E66")
    static let accent = Color(hex: "#C9402B")
    static let notificationBackground = Color(hex: "#1C1C1E")
    static let notificationCard = Color(hex: "#2C2C34")
}

enum AppTypography {
    static func font(
        _ size: CGFloat,
        relativeTo textStyle: Font.TextStyle = .body,
        weight: Font.Weight = .regular
    ) -> Font {
        .custom("DMSans9pt-Regular", size: size, relativeTo: textStyle, weight: weight)
    }
}

enum AppFormatting {
    static func currency(cents: Int?) -> String {
        guard let cents else { return "Sob orçamento" }

        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.numberStyle = .currency
        formatter.minimumFractionDigits = cents.isMultiple(of: 100) ? 0 : 2
        formatter.maximumFractionDigits = 2

        return formatter.string(from: NSNumber(value: Double(cents) / 100))
            ?? "R$ —"
    }

    static func time(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "HH'h'"
        return formatter.string(from: date)
    }
}

extension Color {
    init(hex: String) {
        var value: UInt64 = 0
        let scanner = Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")))

        guard scanner.scanHexInt64(&value), scanner.isAtEnd else {
            self = .clear
            return
        }

        switch hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")).count {
        case 6:
            self.init(
                .sRGB,
                red: Double((value >> 16) & 0xFF) / 255,
                green: Double((value >> 8) & 0xFF) / 255,
                blue: Double(value & 0xFF) / 255,
                opacity: 1
            )
        default:
            self = .clear
        }
    }
}
