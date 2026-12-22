import SwiftUI
import UIKit

struct CameraPicker: UIViewControllerRepresentable {
    @Environment(\.dismiss) private var dismiss

    let onImage: (Data) -> Void
    let onError: (String) -> Void

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        picker.cameraCaptureMode = .photo
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(
            onImage: onImage,
            onError: onError,
            dismiss: { dismiss() }
        )
    }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let onImage: (Data) -> Void
        let onError: (String) -> Void
        let dismiss: () -> Void

        init(
            onImage: @escaping (Data) -> Void,
            onError: @escaping (String) -> Void,
            dismiss: @escaping () -> Void
        ) {
            self.onImage = onImage
            self.onError = onError
            self.dismiss = dismiss
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            dismiss()
        }

        func imagePickerController(
            _ picker: UIImagePickerController,
            didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
        ) {
            guard let image = info[.originalImage] as? UIImage else {
                onError("A câmera não retornou uma imagem.")
                dismiss()
                return
            }
            guard let data = image.jpegData(compressionQuality: 0.9) else {
                onError("Não foi possível preparar a foto para anexar.")
                dismiss()
                return
            }

            onImage(data)
            dismiss()
        }
    }
}
