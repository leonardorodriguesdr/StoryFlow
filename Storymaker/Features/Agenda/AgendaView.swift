import SwiftData
import SwiftUI

struct AgendaView: View {
    @Query(sort: \Event.startsAt, order: .forward) private var events: [Event]
    @Query(sort: \Category.sortOrder, order: .forward) private var categories: [Category]
    @State private var displayedMonth = AgendaCalendar.startOfMonth(containing: .now)
    @State private var showingNotificationExample = false
    @State private var showingNewEvent = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    header
                    calendarCard
                    categoryLegend
                    upcomingEventsSection
                }
                .padding(.horizontal, 20)
                .padding(.top, 16)
                .padding(.bottom, 24)
            }
            .background(AppColors.background.ignoresSafeArea())
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(isPresented: $showingNotificationExample) {
                NotificationExampleView()
            }
            .sheet(isPresented: $showingNewEvent) {
                EventFormView()
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 3) {
                Text("Sua rotina em um só lugar")
                    .font(AppTypography.font(14, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
                Text("Agenda")
                    .font(AppTypography.font(28, relativeTo: .largeTitle, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)
            }

            Spacer()

            Button {
                showingNotificationExample = true
            } label: {
                Image(systemName: "bell")
                    .font(.system(size: 19, weight: .medium))
                    .foregroundStyle(AppColors.primaryText)
                    .frame(width: 44, height: 44)
                    .background(AppColors.card, in: Circle())
            }
            .accessibilityLabel("Ver exemplo de notificação")
            .accessibilityHint("Abre uma prévia dos avisos no celular")
        }
    }

    private var calendarCard: some View {
        VStack(spacing: 12) {
            HStack {
                Text(AgendaCalendar.title(for: displayedMonth))
                    .font(AppTypography.font(18, relativeTo: .title3, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)

                Spacer()

                monthButton(symbol: "chevron.left", label: "Mês anterior", offset: -1)
                monthButton(symbol: "chevron.right", label: "Próximo mês", offset: 1)
            }

            CalendarGrid(month: displayedMonth, events: events)
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var categoryLegend: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 14) {
                ForEach(categories) { category in
                    HStack(spacing: 6) {
                        Circle()
                            .fill(Color(hex: category.dotColorHex))
                            .frame(width: 7, height: 7)
                        Text(category.name)
                            .font(AppTypography.font(12, relativeTo: .caption))
                            .foregroundStyle(AppColors.secondaryText)
                            .fixedSize()
                    }
                }
            }
            .padding(.vertical, 2)
        }
        .accessibilityLabel("Legenda das categorias")
    }

    private var upcomingEventsSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(alignment: .center) {
                Text("Próximos eventos")
                    .font(AppTypography.font(20, relativeTo: .title2, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)

                Spacer()

                Button {
                    showingNewEvent = true
                } label: {
                    Label("Novo evento", systemImage: "plus")
                        .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        .frame(minHeight: 44)
                        .padding(.horizontal, 12)
                        .foregroundStyle(.white)
                        .background(AppColors.accent, in: Capsule())
                }
            }

            if upcomingEvents.isEmpty {
                ContentUnavailableView(
                    "Nenhum evento próximo",
                    systemImage: "calendar",
                    description: Text("Seus eventos salvos aparecerão aqui.")
                )
                .padding(.vertical, 8)
            } else {
                LazyVStack(spacing: 10) {
                    ForEach(upcomingEvents) { event in
                        EventSummaryRow(event: event)
                    }
                }
            }
        }
    }

    private var upcomingEvents: [Event] {
        events.filter { ($0.endsAt ?? $0.startsAt) >= .now }
    }

    private func monthButton(symbol: String, label: String, offset: Int) -> some View {
        Button {
            if let nextMonth = AgendaCalendar.calendar.date(
                byAdding: .month,
                value: offset,
                to: displayedMonth
            ) {
                displayedMonth = AgendaCalendar.startOfMonth(containing: nextMonth)
            }
        } label: {
            Image(systemName: symbol)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)
                .frame(width: 44, height: 44)
                .background(AppColors.background, in: Circle())
        }
        .accessibilityLabel(label)
    }
}

private struct EventSummaryRow: View {
    let event: Event

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(spacing: 2) {
                Text(dayNumber)
                    .font(AppTypography.font(18, relativeTo: .title3, weight: .bold))
                    .foregroundStyle(AppColors.primaryText)
                Text(isToday ? "HOJE" : weekday)
                    .font(AppTypography.font(10, relativeTo: .caption2, weight: .semibold))
                    .foregroundStyle(isToday ? AppColors.accent : AppColors.secondaryText)
            }
            .frame(width: 42)
            .accessibilityElement(children: .combine)

            VStack(alignment: .leading, spacing: 5) {
                Text(event.title)
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .fixedSize(horizontal: false, vertical: true)

                Text("\(timeRange) · \(event.location)")
                    .font(AppTypography.font(13, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)

                HStack(spacing: 8) {
                    if let plan = event.plan, let category = plan.category {
                        Text(plan.name)
                            .font(AppTypography.font(11, relativeTo: .caption, weight: .semibold))
                            .foregroundStyle(Color(hex: category.textColorHex))
                            .padding(.horizontal, 9)
                            .padding(.vertical, 5)
                            .background(
                                Color(hex: category.backgroundColorHex),
                                in: Capsule()
                            )
                    }

                    if event.contractRelativePath != nil {
                        Label("Contrato", systemImage: "paperclip")
                            .font(AppTypography.font(11, relativeTo: .caption))
                            .foregroundStyle(AppColors.secondaryText)
                    } else {
                        Text("Sem contrato")
                            .font(AppTypography.font(11, relativeTo: .caption))
                            .foregroundStyle(AppColors.secondaryText)
                    }
                }
                .padding(.top, 2)
            }

            Spacer(minLength: 0)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 16))
    }

    private var dayNumber: String {
        String(Calendar.current.component(.day, from: event.startsAt))
    }

    private var weekday: String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "pt_BR")
        formatter.dateFormat = "EEE"
        return formatter.string(from: event.startsAt).uppercased()
    }

    private var isToday: Bool {
        Calendar.current.isDateInToday(event.startsAt)
    }

    private var timeRange: String {
        guard let end = event.endsAt else {
            return AppFormatting.time(event.startsAt)
        }
        return "\(AppFormatting.time(event.startsAt)) às \(AppFormatting.time(end))"
    }
}
