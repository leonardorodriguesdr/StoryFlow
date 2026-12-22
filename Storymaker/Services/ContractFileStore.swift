import Foundation

struct ContractAttachment {
    let relativePath: String
    let fileName: String
    let fileSize: Int64
}

enum ContractFileStore {
    static func importFile(from sourceURL: URL) throws -> ContractAttachment {
        let sourceAttributes = try FileManager.default.attributesOfItem(
            atPath: sourceURL.path
        )
        guard let fileSize = sourceAttributes[.size] as? NSNumber else {
            throw ContractFileStoreError.fileSizeUnavailable
        }

        let fileExtension = sourceURL.pathExtension.lowercased()
        guard !fileExtension.isEmpty else {
            throw ContractFileStoreError.fileExtensionMissing
        }

        return try saveFile(
            fileName: sourceURL.lastPathComponent,
            fileExtension: fileExtension,
            fileSize: fileSize.int64Value
        ) { destinationURL in
            try FileManager.default.copyItem(at: sourceURL, to: destinationURL)
        }
    }

    static func saveImage(_ data: Data) throws -> ContractAttachment {
        try saveFile(
            fileName: "Contrato.jpg",
            fileExtension: "jpg",
            fileSize: Int64(data.count)
        ) { destinationURL in
            try data.write(to: destinationURL, options: .atomic)
        }
    }

    static func remove(relativePath: String) throws {
        let components = relativePath.split(separator: "/")
        guard
            components.count == 2,
            components[0] == "Contracts",
            components[1] != ".",
            components[1] != ".."
        else {
            throw ContractFileStoreError.invalidRelativePath
        }

        let fileURL = try applicationSupportDirectory()
            .appendingPathComponent(String(components[0]), isDirectory: true)
            .appendingPathComponent(String(components[1]), isDirectory: false)
        try FileManager.default.removeItem(at: fileURL)
    }

    private static func saveFile(
        fileName: String,
        fileExtension: String,
        fileSize: Int64,
        write: (URL) throws -> Void
    ) throws -> ContractAttachment {
        let directory = try applicationSupportDirectory()
            .appendingPathComponent("Contracts", isDirectory: true)
        try FileManager.default.createDirectory(
            at: directory,
            withIntermediateDirectories: true
        )

        let storedName = "\(UUID().uuidString).\(fileExtension)"
        let destinationURL = directory.appendingPathComponent(storedName)
        try write(destinationURL)

        return ContractAttachment(
            relativePath: "Contracts/\(storedName)",
            fileName: fileName,
            fileSize: fileSize
        )
    }

    private static func applicationSupportDirectory() throws -> URL {
        guard let directory = FileManager.default.urls(
            for: .applicationSupportDirectory,
            in: .userDomainMask
        ).first else {
            throw ContractFileStoreError.applicationSupportUnavailable
        }
        return directory
    }
}

private enum ContractFileStoreError: Error, LocalizedError {
    case applicationSupportUnavailable
    case fileExtensionMissing
    case fileSizeUnavailable
    case invalidRelativePath

    var errorDescription: String? {
        switch self {
        case .applicationSupportUnavailable:
            return "Não foi possível acessar o armazenamento local do app."
        case .fileExtensionMissing:
            return "O arquivo selecionado não tem uma extensão reconhecida."
        case .fileSizeUnavailable:
            return "Não foi possível identificar o tamanho do arquivo."
        case .invalidRelativePath:
            return "O caminho local do contrato é inválido."
        }
    }
}
