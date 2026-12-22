import { PARTNER_CATEGORY_ID, type AppData, type Category } from './model'

const LOCAL_STORAGE_KEY = 'storymaker.web.v1'
const DATABASE_NAME = 'storymaker-local-files'
const DATABASE_VERSION = 1
const CONTRACT_STORE = 'contracts'

export interface LegacyDataLoad {
  data: AppData | null
  found: boolean
  warning: string | null
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const isAppData = (value: unknown): value is AppData => {
  if (!isRecord(value)) return false
  const categoriesValid = Array.isArray(value.categories) && value.categories.every((item) =>
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.dotColorHex === 'string' &&
    typeof item.backgroundColorHex === 'string' &&
    typeof item.textColorHex === 'string' &&
    typeof item.sortOrder === 'number',
  )
  const plansValid = Array.isArray(value.plans) && value.plans.every((item) =>
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.categoryId === 'string' &&
    typeof item.name === 'string' &&
    (typeof item.priceInCents === 'number' || item.priceInCents === null) &&
    (item.billingPeriod === 'Única' || item.billingPeriod === 'Mensal') &&
    typeof item.subtitle === 'string' &&
    isStringArray(item.includedItems) &&
    typeof item.sortOrder === 'number',
  )
  const partnersValid = Array.isArray(value.partners) && value.partners.every((item) =>
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.segment === 'string' &&
    typeof item.serviceExchange === 'string',
  )
  const eventsValid = Array.isArray(value.events) && value.events.every((item) => {
    if (!isRecord(item)) return false
    const contractValid = item.contract === undefined || (
      isRecord(item.contract) &&
      typeof item.contract.id === 'string' &&
      typeof item.contract.fileName === 'string' &&
      typeof item.contract.fileSize === 'number' &&
      (item.contract.contractName === undefined || typeof item.contract.contractName === 'string') &&
      (item.contract.signedAt === undefined || typeof item.contract.signedAt === 'string') &&
      (item.contract.status === undefined || ['active', 'pending', 'ended'].includes(String(item.contract.status))) &&
      (item.contract.paymentMethod === undefined || ['unrecorded', 'deposit', 'full', 'installments'].includes(String(item.contract.paymentMethod)))
    )
    return typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.clientName === 'string' &&
      typeof item.partnerId === 'string' &&
      typeof item.startsAt === 'string' &&
      typeof item.endsAt === 'string' &&
      typeof item.location === 'string' &&
      contractValid &&
      Array.isArray(item.reminders) &&
      item.reminders.every((reminder) => ['atEvent', 'oneDayBefore', 'oneWeekBefore'].includes(String(reminder))) &&
      typeof item.planId === 'string' &&
      (item.categoryId === undefined || typeof item.categoryId === 'string')
  })
  return categoriesValid &&
    plansValid &&
    partnersValid &&
    eventsValid &&
    typeof value.eventConditions === 'string' &&
    (value.theme === 'light' || value.theme === 'dark')
}

const addPartnerCategory = (data: AppData): AppData => {
  if (data.categories.some((category) => category.id === PARTNER_CATEGORY_ID)) return data
  const category: Category = {
    id: PARTNER_CATEGORY_ID,
    name: 'Parceiros',
    dotColorHex: '#4F7A5A',
    backgroundColorHex: '#E2EFE4',
    textColorHex: '#31573B',
    sortOrder: data.categories.length,
  }
  return { ...data, categories: [...data.categories, category] }
}

const migrateAppData = (value: unknown): AppData | null => {
  if (!isRecord(value) || !Array.isArray(value.partners)) return null
  const normalized = {
    ...value,
    theme: value.theme === 'dark' ? 'dark' : 'light',
  }
  if (isAppData(normalized)) return addPartnerCategory(normalized)

  const partners = value.partners
  if (!partners.every((item) =>
    isRecord(item) &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.segment === 'string',
  )) return null

  const migrated = {
    ...normalized,
    partners: partners.map((item) => ({
      id: item.id,
      name: item.name,
      segment: item.segment,
      serviceExchange: typeof item.serviceExchange === 'string' ? item.serviceExchange : '',
    })),
  }
  return isAppData(migrated) ? addPartnerCategory(migrated) : null
}

export const parseAppData = (value: unknown): AppData | null =>
  migrateAppData(value)

export const loadLegacyAppData = (): LegacyDataLoad => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (saved === null) return { data: null, found: false, warning: null }

    const parsed: unknown = JSON.parse(saved)
    const data = migrateAppData(parsed)
    if (!data) throw new Error('O formato dos dados locais não é válido.')

    return { data, found: true, warning: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao ler os dados locais.'
    return {
      data: null,
      found: true,
      warning: `Não foi possível ler os dados antigos deste navegador: ${message}`,
    }
  }
}

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Este navegador não oferece armazenamento local de arquivos.'))
      return
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(CONTRACT_STORE)) {
        request.result.createObjectStore(CONTRACT_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento de contratos.'))
  })

export const readLegacyContractFile = async (id: string): Promise<Blob> => {
  const database = await openDatabase()
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const request = database.transaction(CONTRACT_STORE, 'readonly').objectStore(CONTRACT_STORE).get(id)
      request.onsuccess = () => {
        if (request.result instanceof Blob) resolve(request.result)
        else reject(new Error('O arquivo do contrato não foi encontrado neste navegador.'))
      }
      request.onerror = () => reject(request.error ?? new Error('Não foi possível ler o contrato.'))
    })
  } finally {
    database.close()
  }
}

export const clearLegacyAppStorage = async (): Promise<void> => {
  localStorage.removeItem(LOCAL_STORAGE_KEY)
  if (!('indexedDB' in window)) return

  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(CONTRACT_STORE, 'readwrite')
      transaction.objectStore(CONTRACT_STORE).clear()
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível limpar os arquivos antigos do navegador.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('A limpeza dos arquivos antigos foi cancelada.'))
    })
  } finally {
    database.close()
  }
}
