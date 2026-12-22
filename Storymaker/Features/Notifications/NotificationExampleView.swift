import SwiftUI

struct NotificationExampleView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(alignment: .leading, spacing: 22) {
            VStack(alignment: .leading, spacing: 0) {
                Text("segunda-feira, 21 de dezembro")
                    .font(AppTypography.font(15, relativeTo: .headline, weight: .medium))
                    .foregroundStyle(.white.opacity(0.88))
                Text("09:41")
                    .font(AppTypography.font(64, relativeTo: .largeTitle, weight: .medium))
                    .foregroundStyle(.white)
                    .minimumScaleFactor(0.7)
                    .lineLimit(1)
            }

            VStack(spacing: 10) {
                NotificationCard(
                    age: "agora",
                    title: "Hoje às 15h · Aniversário da Júlia",
                    detail: "Salão Vila Nova · Aniversário Clássico. Contrato anexado, é só abrir."
                )
                NotificationCard(
                    age: "8h",
                    title: "Em 2 dias · Captação Loja Aurora",
                    detail: "Quarta, 23 de dezembro às 10h · Loja Aurora. Plano mensal Presença."
                )
                NotificationCard(
                    age: "ontem",
                    title: "Em 5 dias · Casamento Ana e Pedro",
                    detail: "Sábado, 26 de dezembro às 16h. Ainda sem contrato anexado."
                )
            }

            Spacer(minLength: 20)

            Button {
                dismiss()
            } label: {
                Text("Voltar para a agenda")
                    .font(AppTypography.font(14, relativeTo: .subheadline, weight: .semibold))
                    .foregroundStyle(AppColors.primaryText)
                    .frame(minHeight: 44)
                    .padding(.horizontal, 20)
                    .background(.white, in: Capsule())
            }
            .frame(maxWidth: .infinity)
        }
        .padding(20)
        .padding(.top, 36)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(AppColors.notificationBackground.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
    }
}

private struct NotificationCard: View {
    let age: String
    let title: String
    let detail: String

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "calendar")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 36, height: 36)
                .background(AppColors.accent, in: RoundedRectangle(cornerRadius: 10))

            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("AGENDA STORYMAKER")
                        .font(AppTypography.font(10, relativeTo: .caption, weight: .medium))
                        .foregroundStyle(.white.opacity(0.72))
                    Spacer()
                    Text(age)
                        .font(AppTypography.font(10, relativeTo: .caption))
                        .foregroundStyle(.white.opacity(0.72))
                }

                Text(title)
                    .font(AppTypography.font(13, relativeTo: .subheadline, weight: .bold))
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)

                Text(detail)
                    .font(AppTypography.font(12, relativeTo: .caption))
                    .foregroundStyle(.white.opacity(0.9))
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(AppColors.notificationCard, in: RoundedRectangle(cornerRadius: 18))
    }
}
