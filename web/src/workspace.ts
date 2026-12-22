import type { AppData } from './model'
import type { Json } from './database.types'
import { getSupabaseClient } from './supabase'
import { parseAppData, readLegacyContractFile } from './storage'

const CONTRACTS_BUCKET = 'storyflow-contracts'
const AVATAR_MAX_SIZE = 5 * 1024 * 1024
const AVATAR_CONTENT_TYPES = new Set(['image/avif', 'image/jpeg', 'image/png', 'image/webp'])

function userAvatarPath(userId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) {
    throw new Error('O identificador da conta é inválido.')
  }
  return `${userId}/profile/avatar`
}

function contractPath(userId: string, contractId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(contractId)) {
    throw new Error('O identificador do contrato é inválido.')
  }
  return `${userId}/${contractId}`
}

function operationError(action: string, code?: string): Error {
  return new Error(`${action}${code ? ` (código ${code})` : ''}`)
}

function serializeWorkspace(data: AppData): Json {
  return JSON.parse(JSON.stringify(data)) as Json
}

export async function loadUserWorkspace(userId: string): Promise<AppData | null> {
  const client = await getSupabaseClient()
  const { data, error } = await client
    .from('user_app_data')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw operationError('Não foi possível carregar os dados da sua conta.', error.code)
  if (!data) return null

  const workspace = parseAppData(data.data)
  if (!workspace) throw new Error('Os dados da conta têm um formato inválido e não foram alterados.')
  return workspace
}

export async function saveUserWorkspace(userId: string, data: AppData): Promise<void> {
  const client = await getSupabaseClient()
  const { error } = await client
    .from('user_app_data')
    .upsert({
      user_id: userId,
      data: serializeWorkspace(data),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
  if (error) throw operationError('Não foi possível salvar os dados na sua conta.', error.code)
}

async function uploadContract(
  userId: string,
  contractId: string,
  file: Blob,
  fileName: string,
): Promise<void> {
  const client = await getSupabaseClient()
  const contentType = file.type || (fileName.toLocaleLowerCase('pt-BR').endsWith('.pdf')
    ? 'application/pdf'
    : 'application/octet-stream')
  const { error } = await client.storage
    .from(CONTRACTS_BUCKET)
    .upload(contractPath(userId, contractId), file, {
      contentType,
      upsert: false,
    })
  if (error) throw operationError('Não foi possível guardar o contrato na sua conta.', error.name)
}

export async function saveUserContract(userId: string, file: File): Promise<string> {
  const contractId = crypto.randomUUID()
  await uploadContract(userId, contractId, file, file.name)
  return contractId
}

export async function readUserContract(userId: string, contractId: string): Promise<Blob> {
  const client = await getSupabaseClient()
  const { data, error } = await client.storage
    .from(CONTRACTS_BUCKET)
    .download(contractPath(userId, contractId))
  if (error) throw operationError('Não foi possível abrir o contrato da sua conta.', error.name)
  return data
}

export async function deleteUserContracts(userId: string, contractIds: string[]): Promise<void> {
  if (contractIds.length === 0) return
  const client = await getSupabaseClient()
  const paths = contractIds.map((id) => contractPath(userId, id))
  const { error } = await client.storage.from(CONTRACTS_BUCKET).remove(paths)
  if (error) throw operationError('Não foi possível remover um contrato da sua conta.', error.name)
}

export async function saveUserAvatar(userId: string, file: File): Promise<string> {
  if (!AVATAR_CONTENT_TYPES.has(file.type)) {
    throw new Error('Escolha uma imagem PNG, JPEG, WebP ou AVIF.')
  }
  if (file.size > AVATAR_MAX_SIZE) {
    throw new Error('A foto de perfil deve ter no máximo 5 MB.')
  }

  const path = userAvatarPath(userId)
  const client = await getSupabaseClient()
  const { error } = await client.storage
    .from(CONTRACTS_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    })
  if (error) throw operationError('Não foi possível salvar a foto de perfil.', error.name)
  return path
}

export async function readUserAvatar(userId: string): Promise<Blob> {
  const client = await getSupabaseClient()
  const { data, error } = await client.storage
    .from(CONTRACTS_BUCKET)
    .download(userAvatarPath(userId))
  if (error) throw operationError('Não foi possível carregar a foto de perfil.', error.name)
  return data
}

export async function copyLegacyContracts(
  userId: string,
  data: AppData,
): Promise<{ data: AppData; uploadedContractIds: string[] }> {
  const contracts = new Map<string, string>()
  const uploadedContractIds: string[] = []
  const contractFiles = new Map(
    data.events.flatMap((event) => event.contract
      ? [[event.contract.id, event.contract.fileName] as const]
      : []),
  )

  try {
    for (const [oldId, fileName] of contractFiles) {
      const file = await readLegacyContractFile(oldId)
      const newId = crypto.randomUUID()
      await uploadContract(userId, newId, file, fileName)
      contracts.set(oldId, newId)
      uploadedContractIds.push(newId)
    }
  } catch (error) {
    try {
      await deleteUserContracts(userId, uploadedContractIds)
    } catch (cleanupError) {
      const detail = cleanupError instanceof Error ? cleanupError.message : 'erro desconhecido'
      throw new Error(`A importação falhou e não foi possível limpar os contratos temporários: ${detail}`)
    }
    throw error
  }

  return {
    data: {
      ...data,
      events: data.events.map((event) => event.contract
        ? {
          ...event,
          contract: {
            ...event.contract,
            id: contracts.get(event.contract.id) ?? event.contract.id,
          },
        }
        : event),
    },
    uploadedContractIds,
  }
}
