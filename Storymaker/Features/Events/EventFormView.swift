import PhotosUI
import SwiftData
import SwiftUI
import UniformTypeIdentifiers
import UIKit

struct EventFormView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext

    @Query(sort: \Category.sortOrder, order: .forward) private var categories: [Category]
    @Query(sort: \Plan.sortOrder, order: .forward) private var plans: [Plan]
    @Query(sort: \Partner.name) private var partners: [Partner]

    @State private var title = ""
    @State private var clientName = ""
    @State private var location = ""
    @State private var eventDate = Date.now
    @State private var startTime = Self.defaultStartTime
    @State private var endTime = Self.defaultEndTime
    @State private var selectedCategoryID: UUID?
    @State private var selectedPlanID: UUID?
    @State private var selectedPartnerID: UUID?
    @State private var selectedReminders: Set<EventReminder> = [.atEvent, .oneDayBefore]
    @State private var attachment: ContractAttachment?
    @State private var selectedPhotoItem: PhotosPickerItem?
    @State private var activeSheet: EventSheet?
    @State private var showingAttachmentOptions = false
    @State private var showingFileImporter = false
    @State private var showingPhotoPicker = false
    @State private var isSaving = false
    @State private var showingAlert = false
    @State private var shouldDismissAfterAlert = false
    @State private var alertTitle = "Não foi possível concluir"
    @State private var alertMessage = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    eventDetails
                    categoryPicker
                    planPicker
                    contractSection
                    remindersSection
                }
                .padding(20)
                .padding(.bottom, 20)
            }
            .background(AppColors.background.ignoresSafeArea())
            .safeAreaInset(edge: .bottom, spacing: 0) {
                saveButton
            }
            .navigationTitle("Novo evento")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar", action: cancel)
                        .frame(minHeight: 44)
                }
            }
            .onAppear(perform: selectInitialPlan)
            .onChange(of: selectedCategoryID) { _, newCategoryID in
                selectedPlanID = plansForCategory(newCategoryID).first?.id
            }
            .onChange(of: clientName) { _, newName in
                if selectedPartner?.name != newName {
                    selectedPartnerID = nil
                }
            }
            .onChange(of: selectedPhotoItem) { _, item in
                guard let item else { return }
                Task { await importPhoto(item) }
            }
            .fileImporter(
                isPresented: $showingFileImporter,
                allowedContentTypes: [.pdf, .image],
                allowsMultipleSelection: false,
                onCompletion: importFile
            )
            .photosPicker(
                isPresented: $showingPhotoPicker,
                selection: $selectedPhotoItem,
                matching: .images
            )
            .confirmationDialog(
                "Anexar contrato",
                isPresented: $showingAttachmentOptions,
                titleVisibility: .visible
            ) {
                Button("Escolher arquivo") { showingFileImporter = true }
                Button("Escolher foto") { showingPhotoPicker = true }
                if UIImagePickerController.isSourceTypeAvailable(.camera) {
                    Button("Tirar foto") { activeSheet = .camera }
                }
                Button("Cancelar", role: .cancel) {}
            }
            .sheet(item: $activeSheet) { sheet in
                switch sheet {
                case .partnerPicker:
                    PartnerPickerView { partner in
                        selectedPartnerID = partner.id
                        clientName = partner.name
                    }
                case .camera:
                    CameraPicker(
                        onImage: saveCameraImage,
                        onError: presentError
                    )
                    .ignoresSafeArea()
                }
            }
            .interactiveDismissDisabled()
            .alert(alertTitle, isPresented: $showingAlert) {
                Button("OK", role: .cancel) {
                    if shouldDismissAfterAlert {
                        dismiss()
                    }
                }
            } message: {
                Text(alertMessage)
            }
        }
    }

    private var eventDetails: some View {
        VStack(alignment: .leading, spacing: 16) {
            field("Título") {
                TextField("Ex.: Aniversário da Júlia", text: $title)
                    .accessibilityLabel("Título do evento")
            }

            VStack(alignment: .leading, spacing: 8) {
                Text("Cliente")
                    .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                TextField("Nome do cliente", text: $clientName)
                    .accessibilityLabel("Cliente")
                Button("Escolher entre os parceiros", systemImage: "person.2") {
                    activeSheet = .partnerPicker
                }
                .font(AppTypography.font(13, relativeTo: .subheadline, weight: .medium))
                .frame(minHeight: 44)
                .foregroundStyle(AppColors.accent)
            }

            field("Data") {
                DatePicker(
                    "Data",
                    selection: $eventDate,
                    displayedComponents: .date
                )
                .datePickerStyle(.compact)
                .labelsHidden()
                .accessibilityLabel("Data do evento")
            }

            HStack(alignment: .top, spacing: 12) {
                field("Início") {
                    DatePicker(
                        "Horário de início",
                        selection: $startTime,
                        displayedComponents: .hourAndMinute
                    )
                    .datePickerStyle(.compact)
                    .labelsHidden()
                    .accessibilityLabel("Horário de início")
                }

                field("Término") {
                    DatePicker(
                        "Horário de término",
                        selection: $endTime,
                        displayedComponents: .hourAndMinute
                    )
                    .datePickerStyle(.compact)
                    .labelsHidden()
                    .accessibilityLabel("Horário de término")
                }
            }

            field("Local") {
                TextField("Local do evento", text: $location)
                    .accessibilityLabel("Local")
            }

            if startDateTime != nil, endDateTime != nil, !hasValidTimeRange {
                Text("O horário de término precisa ser depois do início.")
                    .font(AppTypography.font(13, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.accent)
            }
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var categoryPicker: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Categoria")
                .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(categories) { category in
                        let selected = selectedCategoryID == category.id
                        Button {
                            selectedCategoryID = category.id
                        } label: {
                            Text(category.name)
                                .font(AppTypography.font(13, relativeTo: .subheadline, weight: .medium))
                                .foregroundStyle(
                                    selected
                                        ? Color(hex: category.textColorHex)
                                        : AppColors.primaryText
                                )
                                .padding(.horizontal, 12)
                                .frame(minHeight: 44)
                                .background(
                                    selected
                                        ? Color(hex: category.backgroundColorHex)
                                        : AppColors.background,
                                    in: Capsule()
                                )
                        }
                        .accessibilityAddTraits(selected ? .isSelected : [])
                    }
                }
            }
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var planPicker: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Plano contratado")
                .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)

            if availablePlans.isEmpty {
                Text("Não há planos nesta categoria. Adicione um plano na aba Planos.")
                    .font(AppTypography.font(14, relativeTo: .subheadline))
                    .foregroundStyle(AppColors.secondaryText)
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(availablePlans) { plan in
                            Button {
                                selectedPlanID = plan.id
                            } label: {
                                Text(plan.name)
                                    .font(AppTypography.font(13, relativeTo: .subheadline, weight: .medium))
                                    .foregroundStyle(
                                        selectedPlanID == plan.id
                                            ? .white
                                            : AppColors.primaryText
                                    )
                                    .padding(.horizontal, 14)
                                    .frame(minHeight: 44)
                                    .background(
                                        selectedPlanID == plan.id
                                            ? AppColors.accent
                                            : AppColors.background,
                                        in: Capsule()
                                    )
                            }
                            .accessibilityAddTraits(selectedPlanID == plan.id ? .isSelected : [])
                        }
                    }
                }

                if let selectedPlan {
                    planDetails(selectedPlan)
                }
            }
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var contractSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Contrato")
                .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)

            if let attachment {
                HStack(spacing: 10) {
                    Image(systemName: "doc.text")
                        .foregroundStyle(AppColors.accent)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(attachment.fileName)
                            .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                            .foregroundStyle(AppColors.primaryText)
                            .lineLimit(2)
                        Text("\(ByteCountFormatter.string(fromByteCount: attachment.fileSize, countStyle: .file)) · anexado ao evento")
                            .font(AppTypography.font(12, relativeTo: .caption))
                            .foregroundStyle(AppColors.secondaryText)
                    }
                    Spacer(minLength: 4)
                    Button(role: .destructive, action: removeAttachment) {
                        Image(systemName: "trash")
                            .frame(width: 44, height: 44)
                    }
                    .accessibilityLabel("Remover contrato")
                }
                .padding(12)
                .background(AppColors.background, in: RoundedRectangle(cornerRadius: 14))
            } else {
                Button {
                    showingAttachmentOptions = true
                } label: {
                    Label("Anexar contrato", systemImage: "paperclip")
                        .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                        .foregroundStyle(AppColors.accent)
                        .frame(maxWidth: .infinity, minHeight: 52)
                        .overlay {
                            RoundedRectangle(cornerRadius: 14)
                                .strokeBorder(
                                    AppColors.accent,
                                    style: StrokeStyle(lineWidth: 1.5, dash: [6, 4])
                                )
                        }
                }
            }
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var remindersSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label("Avisar no celular", systemImage: "bell.badge")
                .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(EventReminder.allCases) { reminder in
                        let selected = selectedReminders.contains(reminder)
                        Button {
                            if selected {
                                selectedReminders.remove(reminder)
                            } else {
                                selectedReminders.insert(reminder)
                            }
                        } label: {
                            Text(reminderTitle(reminder))
                                .font(AppTypography.font(12, relativeTo: .caption, weight: .medium))
                                .foregroundStyle(selected ? .white : AppColors.primaryText)
                                .padding(.horizontal, 10)
                                .frame(minHeight: 44)
                                .background(
                                    selected ? AppColors.accent : AppColors.background,
                                    in: Capsule()
                                )
                        }
                        .accessibilityAddTraits(selected ? .isSelected : [])
                        .accessibilityLabel(reminderTitle(reminder))
                    }
                }
            }

            Text("Os avisos serão agendados como notificações locais.")
                .font(AppTypography.font(13, relativeTo: .subheadline))
                .foregroundStyle(AppColors.secondaryText)
        }
        .padding(16)
        .background(AppColors.card, in: RoundedRectangle(cornerRadius: 18))
    }

    private var saveButton: some View {
        Button(action: saveEvent) {
            HStack(spacing: 8) {
                if isSaving {
                    ProgressView().tint(.white)
                }
                Text(isSaving ? "Salvando..." : "Salvar evento")
                    .font(AppTypography.font(16, relativeTo: .headline, weight: .semibold))
            }
            .frame(maxWidth: .infinity, minHeight: 52)
            .foregroundStyle(.white)
            .background(AppColors.accent, in: Capsule())
        }
        .disabled(!canSave || isSaving)
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
        .background(AppColors.background)
    }

    private var selectedPartner: Partner? {
        partners.first { $0.id == selectedPartnerID }
    }

    private var selectedPlan: Plan? {
        availablePlans.first { $0.id == selectedPlanID }
    }

    private var availablePlans: [Plan] {
        plansForCategory(selectedCategoryID)
    }

    private var startDateTime: Date? {
        dateTime(on: eventDate, usingTimeFrom: startTime)
    }

    private var endDateTime: Date? {
        dateTime(on: eventDate, usingTimeFrom: endTime)
    }

    private var hasValidTimeRange: Bool {
        guard let startDateTime, let endDateTime else { return false }
        return endDateTime > startDateTime
    }

    private var canSave: Bool {
        !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !clientName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && !location.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && selectedPlan != nil
            && hasValidTimeRange
    }

    private func field<Content: View>(
        _ label: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(label)
                .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                .foregroundStyle(AppColors.primaryText)
            content()
                .font(AppTypography.font(15, relativeTo: .body))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func planDetails(_ plan: Plan) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack {
                Text(plan.name)
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .semibold))
                Spacer()
                Text(planPrice(plan))
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .semibold))
            }
            Text(plan.subtitle)
                .font(AppTypography.font(13, relativeTo: .subheadline))
                .foregroundStyle(AppColors.secondaryText)
        }
        .foregroundStyle(AppColors.primaryText)
        .padding(13)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            selectedCategory.map { Color(hex: $0.backgroundColorHex) } ?? AppColors.background,
            in: RoundedRectangle(cornerRadius: 14)
        )
    }

    private var selectedCategory: Category? {
        categories.first { $0.id == selectedCategoryID }
    }

    private func plansForCategory(_ id: UUID?) -> [Plan] {
        guard let id else { return [] }
        return plans
            .filter { $0.category?.id == id }
            .sorted { $0.sortOrder < $1.sortOrder }
    }

    private func dateTime(on date: Date, usingTimeFrom time: Date) -> Date? {
        let calendar = Calendar.current
        let timeComponents = calendar.dateComponents([.hour, .minute], from: time)
        var components = calendar.dateComponents([.year, .month, .day], from: date)
        components.hour = timeComponents.hour
        components.minute = timeComponents.minute
        components.second = 0
        return calendar.date(from: components)
    }

    private func selectInitialPlan() {
        guard selectedCategoryID == nil, let category = categories.first else { return }
        selectedCategoryID = category.id
        selectedPlanID = plansForCategory(category.id).first?.id
    }

    private func planPrice(_ plan: Plan) -> String {
        let price = AppFormatting.currency(cents: plan.priceInCents)
        return plan.billingPeriod == .monthly ? "\(price)/mês" : price
    }

    private func reminderTitle(_ reminder: EventReminder) -> String {
        switch reminder {
        case .atEvent:
            return "No horário"
        case .oneDayBefore:
            return "1 dia antes"
        case .oneWeekBefore:
            return "1 semana antes"
        }
    }

    private func importFile(_ result: Result<[URL], Error>) {
        switch result {
        case .success(let urls):
            guard let sourceURL = urls.first else { return }
            let hasAccess = sourceURL.startAccessingSecurityScopedResource()
            defer {
                if hasAccess {
                    sourceURL.stopAccessingSecurityScopedResource()
                }
            }
            do {
                adopt(try ContractFileStore.importFile(from: sourceURL))
            } catch {
                presentError(error.localizedDescription)
            }
        case .failure(let error):
            if (error as? CocoaError)?.code != .userCancelled {
                presentError(error.localizedDescription)
            }
        }
    }

    private func importPhoto(_ item: PhotosPickerItem) async {
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else {
                throw AttachmentImportError.imageDataUnavailable
            }
            guard let image = UIImage(data: data),
                  let jpegData = image.jpegData(compressionQuality: 0.9) else {
                throw AttachmentImportError.imageConversionFailed
            }
            adopt(try ContractFileStore.saveImage(jpegData))
        } catch {
            presentError(error.localizedDescription)
        }
        selectedPhotoItem = nil
    }

    private func saveCameraImage(_ data: Data) {
        do {
            adopt(try ContractFileStore.saveImage(data))
        } catch {
            presentError(error.localizedDescription)
        }
    }

    private func adopt(_ newAttachment: ContractAttachment) {
        guard let existing = attachment else {
            attachment = newAttachment
            return
        }

        do {
            try ContractFileStore.remove(relativePath: existing.relativePath)
            attachment = newAttachment
        } catch {
            let removalError = error
            do {
                try ContractFileStore.remove(relativePath: newAttachment.relativePath)
                presentError("Não foi possível substituir o contrato atual: \(removalError.localizedDescription)")
            } catch {
                presentError(
                    "Não foi possível substituir o contrato atual: \(removalError.localizedDescription). "
                        + "Também não foi possível remover o novo arquivo: \(error.localizedDescription)"
                )
            }
        }
    }

    private func removeAttachment() {
        guard let attachment else { return }
        do {
            try ContractFileStore.remove(relativePath: attachment.relativePath)
            self.attachment = nil
        } catch {
            presentError(error.localizedDescription)
        }
    }

    private func cancel() {
        if let attachment {
            do {
                try ContractFileStore.remove(relativePath: attachment.relativePath)
            } catch {
                presentError(error.localizedDescription)
                return
            }
        }
        dismiss()
    }

    private func saveEvent() {
        guard canSave,
              let selectedPlan,
              let categoryName = selectedPlan.category?.name,
              let startDateTime,
              let endDateTime else {
            presentError("Preencha os campos obrigatórios e confira os horários.")
            return
        }

        let reminders = Array(selectedReminders)
        let reminderMask = reminders.reduce(0) { $0 | $1.rawValue }
        let event = Event(
            title: title.trimmingCharacters(in: .whitespacesAndNewlines),
            clientName: clientName.trimmingCharacters(in: .whitespacesAndNewlines),
            startsAt: startDateTime,
            endsAt: endDateTime,
            location: location.trimmingCharacters(in: .whitespacesAndNewlines),
            contractRelativePath: attachment?.relativePath,
            contractFileName: attachment?.fileName,
            contractFileSize: attachment?.fileSize,
            reminderMask: reminderMask,
            plan: selectedPlan,
            partner: selectedPartner
        )
        modelContext.insert(event)

        do {
            try modelContext.save()
        } catch {
            modelContext.delete(event)
            presentError(error.localizedDescription)
            return
        }

        guard !reminders.isEmpty else {
            dismiss()
            return
        }

        isSaving = true
        let eventID = event.id
        let eventTitle = event.title
        let eventLocation = event.location
        let planCategoryName = categoryName
        let planName = selectedPlan.name
        let hasContract = attachment != nil

        Task {
            do {
                let result = try await LocalNotificationScheduler.schedule(
                    eventID: eventID,
                    title: eventTitle,
                    location: eventLocation,
                    categoryName: planCategoryName,
                    planName: planName,
                    hasContract: hasContract,
                    startsAt: startDateTime,
                    reminders: reminders
                )
                isSaving = false

                if !result.isAuthorized {
                    presentSavedEventNotice(
                        "O evento foi salvo, mas as notificações não foram autorizadas. "
                            + "Ative os avisos do Storymaker nos Ajustes do iPhone."
                    )
                } else if result.skippedPastCount > 0 {
                    presentSavedEventNotice(
                        "O evento foi salvo. \(result.skippedPastCount) aviso(s) não foram agendados "
                            + "porque o horário já passou."
                    )
                } else {
                    dismiss()
                }
            } catch {
                isSaving = false
                presentSavedEventNotice(
                    "O evento foi salvo, mas não foi possível agendar as notificações: "
                        + error.localizedDescription
                )
            }
        }
    }

    private func presentError(_ message: String) {
        alertTitle = "Não foi possível concluir"
        alertMessage = message
        shouldDismissAfterAlert = false
        showingAlert = true
    }

    private func presentSavedEventNotice(_ message: String) {
        alertTitle = "Evento salvo"
        alertMessage = message
        shouldDismissAfterAlert = true
        showingAlert = true
    }

    private static var defaultStartTime: Date {
        Calendar.current.date(
            bySettingHour: 15,
            minute: 0,
            second: 0,
            of: .now
        ) ?? .now
    }

    private static var defaultEndTime: Date {
        Calendar.current.date(
            bySettingHour: 22,
            minute: 0,
            second: 0,
            of: .now
        ) ?? .now.addingTimeInterval(7 * 60 * 60)
    }
}

private enum EventSheet: String, Identifiable {
    case partnerPicker
    case camera

    var id: String { rawValue }
}

private enum AttachmentImportError: Error, LocalizedError {
    case imageDataUnavailable
    case imageConversionFailed

    var errorDescription: String? {
        switch self {
        case .imageDataUnavailable:
            return "Não foi possível ler a foto escolhida."
        case .imageConversionFailed:
            return "Não foi possível preparar a foto para anexar."
        }
    }
}
