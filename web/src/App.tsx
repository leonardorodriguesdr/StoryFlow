import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { CSSProperties } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  createInitialData,
  formatCurrency,
  initialsForName,
  localDateKey,
  PARTNER_CATEGORY_ID,
  type AppData,
  type Category,
  type ContractFile,
  type ContractPaymentMethod,
  type ContractStatus,
  type EventRecord,
  type Partner,
  type Plan,
  type Reminder,
  type Theme,
} from './model'
import {
  clearLegacyAppStorage,
  loadLegacyAppData,
  type LegacyDataLoad,
} from './storage'
import {
  copyLegacyContracts,
  deleteUserContracts,
  loadUserWorkspace,
  readUserAvatar,
  readUserContract,
  saveUserAvatar,
  saveUserContract,
  saveUserWorkspace,
} from './workspace'
import {
  applicationServerKey,
  getVapidPublicKey,
  removePushSubscription,
  savePushSubscription,
  syncPushReminders,
  toPushReminderEvents,
} from './push'
import { getSupabaseClient, isSupabaseConfigured } from './supabase'
import './App.css'

type Tab = 'agenda' | 'planos' | 'parceiros' | 'contratos'
type ContractDetails = Required<Pick<ContractFile, 'contractName' | 'signedAt' | 'status' | 'paymentMethod'>>
type ModalState =
  | { type: 'event' }
  | { type: 'plan'; plan?: Plan }
  | { type: 'category'; category?: Category }
  | { type: 'partner'; partner?: Partner }
  | { type: 'delete-event'; event: EventRecord }
  | { type: 'delete-partner'; partner: Partner }
  | { type: 'conditions' }
  | { type: 'settings' }
  | { type: 'notifications'; returnToSettings?: boolean }
  | null

const reminderOptions: { value: Reminder; label: string }[] = [
  { value: 'atEvent', label: 'No horário' },
  { value: 'oneDayBefore', label: '1 dia antes' },
  { value: 'oneWeekBefore', label: '1 semana antes' },
]

const contractStatusOptions: { value: ContractStatus; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'pending', label: 'Pendente' },
  { value: 'ended', label: 'Encerrado' },
]

const contractPaymentOptions: { value: ContractPaymentMethod; label: string }[] = [
  { value: 'unrecorded', label: 'Não informado' },
  { value: 'deposit', label: 'Sinal pago' },
  { value: 'full', label: 'À vista' },
  { value: 'installments', label: 'Parcelado no cartão' },
]

const weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const maxTimeout = 2_147_000_000
const maxContractSize = 50 * 1024 * 1024

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const shared = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }
  const paths: Record<string, ReactNode> = {
    calendar: <><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17" /><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    users: <><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M16 4.2a3.5 3.5 0 0 1 0 6.6M17 14h.5a4.5 4.5 0 0 1 4.5 4.5V20" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></>,
    moon: <path d="M20.4 15.6A8.5 8.5 0 0 1 8.4 3.6a8.5 8.5 0 1 0 12 12Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    left: <path d="m15 18-6-6 6-6" />,
    right: <path d="m9 18 6-6-6-6" />,
    clip: <><path d="m8 12.5 6.2-6.2a3 3 0 0 1 4.2 4.2l-8.5 8.4a5 5 0 0 1-7.1-7.1l8.5-8.5" /><path d="m7.5 16.5 8.5-8.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    edit: <><path d="m14 5 5 5M4 20l4.2-.8L19 8.4a2.1 2.1 0 0 0-3-3L5.2 16.2 4 20Z" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    upload: <><path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>,
    file: <><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Z" /><path d="M13 3v7h7M8 15h8M8 18h6" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16Z" /></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  }
  return <svg {...shared}>{paths[name] ?? paths.spark}</svg>
}

function categoryStyle(category?: Category): CSSProperties {
  if (!category) return {}
  return {
    '--category-dot': category.dotColorHex,
    '--category-background': category.backgroundColorHex,
    '--category-text': category.textColorHex,
  } as CSSProperties
}

function formatDay(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('pt-BR', options).format(date)
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatTime(date: Date): string {
  return `${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}`
}

function displayNameForSession(session: Session): string {
  const fullName = session.user.user_metadata.full_name
  if (typeof fullName === 'string' && fullName.trim()) return fullName.trim()
  return session.user.email?.split('@')[0]?.trim() || 'criativa'
}

function eventCategoryId(event: EventRecord, data: AppData): string | undefined {
  return data.plans.find((plan) => plan.id === event.planId)?.categoryId ?? event.categoryId
}

function eventCategory(event: EventRecord, data: AppData): Category | undefined {
  const categoryId = eventCategoryId(event, data)
  return data.categories.find((category) => category.id === categoryId)
}

function isPartnerEvent(event: EventRecord, data: AppData): boolean {
  return Boolean(event.partnerId) || eventCategoryId(event, data) === PARTNER_CATEGORY_ID
}

function reminderMessage(event: EventRecord, plan: Plan | undefined, reminder: Reminder): { title: string; body: string } {
  const startsAt = new Date(event.startsAt)
  const when = reminder === 'atEvent'
    ? 'Hoje'
    : reminder === 'oneDayBefore'
      ? 'Amanhã'
      : 'Em uma semana'
  const contract = event.contract ? ' Contrato anexado.' : ''
  return {
    title: `${when} às ${formatTime(startsAt)} · ${event.title}`,
    body: `${event.location || event.clientName} · ${plan?.name ?? 'Permuta de parceiro'}.${contract}`,
  }
}

function scheduleAt(
  target: number,
  notify: () => void,
  timers: number[],
): void {
  const remaining = target - Date.now()
  if (remaining <= 0) return
  const timer = window.setTimeout(() => {
    if (target - Date.now() > 0) scheduleAt(target, notify, timers)
    else notify()
  }, Math.min(remaining, maxTimeout))
  timers.push(timer)
}

function App() {
  const [data, setData] = useState<AppData>(() => createInitialData())
  const dataRef = useRef(data)
  const [activeTab, setActiveTab] = useState<Tab>('agenda')
  const [modal, setModal] = useState<ModalState>(null)
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [notificationPermission, setNotificationPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported',
  )
  const [authSession, setAuthSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(() => !isSupabaseConfigured())
  const [authError, setAuthError] = useState<string | null>(() =>
    isSupabaseConfigured() ? null : 'O serviço de contas ainda não está configurado no Supabase.',
  )
  const [workspaceLoadedKey, setWorkspaceLoadedKey] = useState<string | null>(null)
  const [workspaceLoadRun, setWorkspaceLoadRun] = useState(0)
  const [workspaceError, setWorkspaceError] = useState<string | null>(null)
  const [legacyData, setLegacyData] = useState<LegacyDataLoad | null>(null)
  const [migrationBusy, setMigrationBusy] = useState(false)
  const [migrationError, setMigrationError] = useState<string | null>(null)
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null)
  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [pushStatus, setPushStatus] = useState<'inactive' | 'syncing' | 'ready' | 'error'>('inactive')
  const [pushError, setPushError] = useState<string | null>(null)
  const [pushRefresh, setPushRefresh] = useState(0)
  const [avatar, setAvatar] = useState<{ userId: string; url: string } | null>(null)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [avatarRefresh, setAvatarRefresh] = useState(0)
  const toastTimer = useRef<number | null>(null)
  const pushSyncQueue = useRef<Promise<void>>(Promise.resolve())
  const dataWriteQueue = useRef<Promise<void>>(Promise.resolve())
  const dataWriteRun = useRef(0)
  const pushSyncRun = useRef(0)
  const authSessionRef = useRef<Session | null>(null)
  const workspaceReady = Boolean(
    authSession && workspaceLoadedKey === `${authSession.user.id}:${workspaceLoadRun}`,
  )
  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 3600)
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured()) return

    let active = true
    let unsubscribe: (() => void) | undefined
    void getSupabaseClient().then(async (supabase) => {
      if (!active) return
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (authSessionRef.current?.user.id !== session?.user.id) {
          setAvatar(null)
          setAvatarError(null)
          setPushSubscribed(false)
          setPushStatus('inactive')
          setPushError(null)
          setWorkspaceLoadedKey(null)
          setWorkspaceError(null)
          setLegacyData(null)
          setMigrationError(null)
          setWorkspaceNotice(null)
          setCloudSaveStatus('idle')
          const freshData = createInitialData()
          dataRef.current = freshData
          setData(freshData)
        }
        authSessionRef.current = session
        setAuthSession(session)
        setAuthError(null)
        setAuthReady(true)
      })
      unsubscribe = () => subscription.unsubscribe()
      const { data, error } = await supabase.auth.getSession()
      if (!active) return
      if (error) setAuthError('Não foi possível consultar a sessão da conta.')
      if (authSessionRef.current?.user.id !== data.session?.user.id) {
        setPushSubscribed(false)
        setPushStatus('inactive')
        setPushError(null)
        setWorkspaceLoadedKey(null)
        setWorkspaceError(null)
        setLegacyData(null)
      }
      authSessionRef.current = data.session
      setAuthSession(data.session)
      setAuthReady(true)
    }).catch(() => {
      if (!active) return
      setAuthError('Não foi possível consultar a sessão da conta.')
      setAuthReady(true)
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  const avatarUserId = authSession?.user.id
  const avatarPath = authSession?.user.user_metadata.avatar_path
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null

    if (!avatarUserId || avatarPath !== `${avatarUserId}/profile/avatar`) {
      return () => { active = false }
    }

    void readUserAvatar(avatarUserId).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setAvatar({ userId: avatarUserId, url: objectUrl })
      setAvatarError(null)
    }).catch((error: unknown) => {
      if (!active) return
      setAvatarError(error instanceof Error ? error.message : 'Não foi possível carregar a foto de perfil.')
    })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [avatarUserId, avatarPath, avatarRefresh])

  useEffect(() => {
    const userId = authSession?.user.id
    if (!userId) return

    let active = true

    void (async () => {
      const savedWorkspace = await loadUserWorkspace(userId)
      if (!active) return
      if (savedWorkspace) {
        dataRef.current = savedWorkspace
        setData(savedWorkspace)
        setWorkspaceLoadedKey(`${userId}:${workspaceLoadRun}`)
        setCloudSaveStatus('saved')
        return
      }

      const legacy = loadLegacyAppData()
      if (legacy.found) {
        setLegacyData(legacy)
        return
      }

      const initialData = createInitialData()
      await saveUserWorkspace(userId, initialData)
      if (!active) return
      dataRef.current = initialData
      setData(initialData)
      setWorkspaceLoadedKey(`${userId}:${workspaceLoadRun}`)
      setCloudSaveStatus('saved')
    })().catch((error: unknown) => {
      if (!active) return
      setWorkspaceError(error instanceof Error
        ? error.message
        : 'Não foi possível carregar os dados da conta.')
    })

    return () => {
      active = false
    }
  }, [authSession?.user.id, workspaceLoadRun])

  useEffect(() => {
    if (!authSession) {
      delete document.documentElement.dataset.theme
      return
    }
    document.documentElement.dataset.theme = data.theme
  }, [authSession, data.theme])

  useEffect(() => {
    let active = true
    if (!authSession || !('serviceWorker' in navigator) || !('PushManager' in window)) return

    void (async () => {
      const registration = await navigator.serviceWorker.getRegistration('/')
      const subscription = await registration?.pushManager.getSubscription()
      if (!subscription || !active) return
      await savePushSubscription(authSession.access_token, subscription.toJSON())
      if (active) setPushSubscribed(true)
    })().catch(() => {
      if (active) setPushError('Não foi possível confirmar a assinatura push deste dispositivo.')
    })

    return () => {
      active = false
    }
  }, [authSession])

  useEffect(() => {
    if (!authSession || !workspaceReady || !pushSubscribed) {
      return
    }

    const runId = ++pushSyncRun.current
    const run = pushSyncQueue.current
      .catch(() => undefined)
      .then(() => syncPushReminders(
        authSession.access_token,
        toPushReminderEvents(data.events, data.plans),
      ))
    pushSyncQueue.current = run.then(() => undefined, () => undefined)
    void run.then(() => {
      if (pushSyncRun.current === runId) setPushStatus('ready')
    }).catch((error: unknown) => {
      if (pushSyncRun.current !== runId) return
      const message = error instanceof Error
        ? error.message
        : 'Não foi possível sincronizar os lembretes push.'
      setPushError(message)
      setPushStatus('error')
      showToast(message)
    })

    return () => {
      if (pushSyncRun.current === runId) pushSyncRun.current += 1
    }
  }, [authSession, data.events, data.plans, pushSubscribed, pushRefresh, showToast, workspaceReady])

  useEffect(() => {
    const timers: number[] = []
    if (!workspaceReady || notificationPermission !== 'granted' || (pushSubscribed && pushStatus !== 'error')) return

    for (const event of data.events) {
      const plan = data.plans.find((item) => item.id === event.planId)
      for (const reminder of event.reminders) {
        const offset = reminder === 'atEvent' ? 0 : reminder === 'oneDayBefore' ? 86_400_000 : 604_800_000
        const message = reminderMessage(event, plan, reminder)
        scheduleAt(new Date(event.startsAt).getTime() - offset, () => {
          try {
            new Notification(message.title, { body: message.body, icon: '/storyflow-icon-192.png' })
          } catch (error) {
            const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
            setToast(`Não foi possível mostrar o aviso do navegador: ${detail}`)
          }
        }, timers)
      }
    }
    return () => timers.forEach(window.clearTimeout)
  }, [data.events, data.plans, notificationPermission, pushSubscribed, pushStatus, workspaceReady])

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
  }, [])

  const updateData = (update: (current: AppData) => AppData): Promise<void> => {
    const userId = authSessionRef.current?.user.id
    if (!userId) return Promise.reject(new Error('Entre na sua conta para salvar alterações.'))

    const runId = ++dataWriteRun.current
    setCloudSaveStatus('saving')
    setWorkspaceNotice(null)
    const operation = dataWriteQueue.current.then(async () => {
      if (authSessionRef.current?.user.id !== userId) {
        throw new Error('A conta mudou antes de salvar. Entre novamente e tente outra vez.')
      }
      const previous = dataRef.current
      const next = update(previous)
      await saveUserWorkspace(userId, next)
      if (authSessionRef.current?.user.id !== userId) return

      if (pushSubscribed && (next.events !== previous.events || next.plans !== previous.plans)) {
        setPushStatus('syncing')
        setPushError(null)
      }
      dataRef.current = next
      setData(next)
    })
    dataWriteQueue.current = operation.then(() => undefined, () => undefined)

    return operation.then(() => {
      if (runId === dataWriteRun.current && authSessionRef.current?.user.id === userId) {
        setCloudSaveStatus('saved')
      }
    }).catch((error: unknown) => {
      if (runId === dataWriteRun.current && authSessionRef.current?.user.id === userId) {
        setCloudSaveStatus('error')
      }
      throw error
    })
  }

  const completeWorkspaceSetup = (userId: string, workspace: AppData) => {
    if (authSessionRef.current?.user.id !== userId) return
    dataRef.current = workspace
    setData(workspace)
    setWorkspaceLoadedKey(`${userId}:${workspaceLoadRun}`)
    setLegacyData(null)
    setMigrationError(null)
    setCloudSaveStatus('saved')
  }

  const handleImportLegacyData = async () => {
    const userId = authSessionRef.current?.user.id
    if (!userId || !legacyData?.data) return
    setMigrationBusy(true)
    setMigrationError(null)
    let uploadedContractIds: string[] = []
    try {
      const copied = await copyLegacyContracts(userId, legacyData.data)
      uploadedContractIds = copied.uploadedContractIds
      await saveUserWorkspace(userId, copied.data)
      try {
        await clearLegacyAppStorage()
      } catch {
        setWorkspaceNotice('Os dados foram importados, mas não foi possível remover a cópia antiga deste navegador.')
      }
      completeWorkspaceSetup(userId, copied.data)
      showToast('Seus dados foram transferidos para esta conta.')
    } catch (error) {
      let message = error instanceof Error ? error.message : 'Não foi possível importar os dados antigos.'
      if (uploadedContractIds.length > 0) {
        try {
          await deleteUserContracts(userId, uploadedContractIds)
        } catch (cleanupError) {
          const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : 'erro desconhecido'
          message = `${message} ${cleanupMessage}`
        }
      }
      setMigrationError(message)
    } finally {
      setMigrationBusy(false)
    }
  }

  const handleStartFresh = async () => {
    const userId = authSessionRef.current?.user.id
    if (!userId) return
    setMigrationBusy(true)
    setMigrationError(null)
    const initialData = createInitialData()
    try {
      await saveUserWorkspace(userId, initialData)
      try {
        await clearLegacyAppStorage()
      } catch {
        setWorkspaceNotice('A conta foi criada, mas não foi possível remover os dados antigos deste navegador.')
      }
      completeWorkspaceSetup(userId, initialData)
      showToast('Uma agenda nova foi criada na sua conta.')
    } catch (error) {
      setMigrationError(error instanceof Error
        ? error.message
        : 'Não foi possível iniciar uma agenda nesta conta.')
    } finally {
      setMigrationBusy(false)
    }
  }

  const requestNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported')
      showToast('Este navegador não oferece notificações.')
      return
    }
    try {
      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)
      showToast(
        permission === 'granted'
          ? 'Avisos do navegador ativados.'
          : 'Permissão de avisos não autorizada.',
      )
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
      showToast(`Não foi possível ativar os avisos: ${detail}`)
    }
  }

  const handleEnablePush = async () => {
    if (!authSession) {
      showToast('Entre ou crie uma conta antes de ativar as notificações push.')
      return
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      const message = 'Este navegador não oferece notificações push. Você ainda pode ativar avisos enquanto o app estiver aberto.'
      setPushError(message)
      showToast(message)
      return
    }

    try {
      const permission = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission()
      setNotificationPermission(permission)
      if (permission !== 'granted') {
        const message = permission === 'denied'
          ? 'A permissão foi bloqueada. Altere-a nas configurações do navegador para ativar o push.'
          : 'A permissão de notificações não foi concedida.'
        setPushError(message)
        setPushStatus('error')
        return
      }

      const publicKey = await getVapidPublicKey()
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
        ?? await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey(publicKey),
        })
      await savePushSubscription(authSession.access_token, subscription.toJSON())
      setPushError(null)
      setPushStatus('syncing')
      setPushSubscribed(true)
      setPushRefresh((current) => current + 1)
      showToast('Notificações push ativadas. Sincronizando lembretes…')
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Não foi possível ativar as notificações push.'
      setPushError(message)
      setPushStatus('error')
      showToast(message)
    }
  }

  const handleDisablePush = async () => {
    if (!authSession) return
    try {
      const registration = await navigator.serviceWorker.getRegistration('/')
      const subscription = await registration?.pushManager.getSubscription()
      if (subscription) {
        const endpoint = subscription.endpoint
        await subscription.unsubscribe()
        setPushSubscribed(false)
        setPushStatus('inactive')
        try {
          await removePushSubscription(authSession.access_token, endpoint)
        } catch (error) {
          const message = error instanceof Error
            ? error.message
            : 'Não foi possível remover a assinatura no servidor.'
          setPushError(message)
          showToast(message)
          return
        }
      } else {
        setPushSubscribed(false)
        setPushStatus('inactive')
      }
      setPushError(null)
      showToast('Notificações push desativadas neste dispositivo.')
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Não foi possível desativar as notificações push.'
      setPushError(message)
      showToast(message)
    }
  }

  const handleSaveEvent = async (draft: Omit<EventRecord, 'id' | 'contract'>, file?: File) => {
    const userId = authSessionRef.current?.user.id
    if (!userId) throw new Error('Entre na sua conta para salvar o evento.')
    let contract: ContractFile | undefined
    let contractId: string | undefined
    if (file) {
      contractId = await saveUserContract(userId, file)
      contract = {
        id: contractId,
        fileName: file.name,
        fileSize: file.size,
        contractName: file.name,
        signedAt: '',
        status: 'pending',
        paymentMethod: 'unrecorded',
      }
    }

    const event: EventRecord = {
      ...draft,
      categoryId: data.plans.find((plan) => plan.id === draft.planId)?.categoryId ?? draft.categoryId,
      id: crypto.randomUUID(),
      contract,
    }
    const goesToPartners = isPartnerEvent(event, dataRef.current)
    try {
      await updateData((current) => ({ ...current, events: [...current.events, event] }))
    } catch (error) {
      if (contractId) {
        try {
          await deleteUserContracts(userId, [contractId])
        } catch (cleanupError) {
          const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : 'erro desconhecido'
          throw new Error(`${error instanceof Error ? error.message : 'O evento não foi salvo.'} ${cleanupMessage}`)
        }
      }
      throw error
    }
    setModal(null)
    setSelectedDay(null)
    setActiveTab(goesToPartners ? 'parceiros' : 'agenda')
    showToast(goesToPartners ? 'Permuta salva em Parceiros.' : 'Evento salvo na agenda.')
  }

  const handleSaveContractDetails = async (eventId: string, details: ContractDetails) => {
    await updateData((current) => ({
      ...current,
      events: current.events.map((event) =>
        event.id === eventId && event.contract
          ? { ...event, contract: { ...event.contract, ...details } }
          : event,
      ),
    }))
    showToast('Dados do contrato atualizados.')
  }

  const handleOpenContract = async (contract: ContractFile) => {
    try {
      const userId = authSessionRef.current?.user.id
      if (!userId) throw new Error('Entre na sua conta para abrir o contrato.')
      const file = await readUserContract(userId, contract.id)
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = contract.fileName
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1500)
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
      showToast(`Não foi possível abrir o contrato: ${detail}`)
    }
  }

  const handleRemoveContract = async (event: EventRecord) => {
    if (!event.contract) return
    const userId = authSessionRef.current?.user.id
    if (!userId) return
    try {
      await updateData((current) => ({
        ...current,
        events: current.events.map((item) =>
          item.id === event.id ? { ...item, contract: undefined } : item,
        ),
      }))
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
      showToast(`Não foi possível desvincular o contrato: ${detail}`)
      return
    }
    try {
      await deleteUserContracts(userId, [event.contract.id])
      showToast('Contrato removido.')
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
      showToast(`O contrato foi desvinculado, mas não foi possível apagar o arquivo da conta: ${detail}`)
    }
  }

  const handleDeleteEvent = async (event: EventRecord) => {
    const userId = authSessionRef.current?.user.id
    if (!userId) return
    try {
      await updateData((current) => ({
        ...current,
        events: current.events.filter((item) => item.id !== event.id),
      }))
      setModal(null)
      if (event.contract) {
        try {
          await deleteUserContracts(userId, [event.contract.id])
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
          showToast(`Evento excluído, mas o contrato não foi removido: ${detail}`)
          return
        }
      }
      showToast('Evento excluído.')
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Erro desconhecido.'
      showToast(`Não foi possível excluir o evento: ${detail}`)
    }
  }

  const handleDeletePartner = (partner: Partner) => {
    void updateData((current) => ({
      ...current,
      partners: current.partners.filter((item) => item.id !== partner.id),
      events: current.events.map((event) =>
        event.partnerId === partner.id ? { ...event, partnerId: '' } : event,
      ),
    })).then(() => {
      setModal(null)
      showToast('Parceiro excluído. Os eventos vinculados foram mantidos.')
    }).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível excluir o parceiro.')
    })
  }

  const handleSavePlan = (plan: Plan) => {
    void updateData((current) => ({
      ...current,
      plans: current.plans.some((item) => item.id === plan.id)
        ? current.plans.map((item) => item.id === plan.id ? plan : item)
        : [...current.plans, plan],
    })).then(() => {
      setModal(null)
      showToast('Plano salvo.')
    }).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível salvar o plano.')
    })
  }

  const handleSaveCategory = (category: Category) => {
    void updateData((current) => ({
      ...current,
      categories: current.categories.some((item) => item.id === category.id)
        ? current.categories.map((item) => item.id === category.id ? category : item)
        : [...current.categories, { ...category, sortOrder: current.categories.length }],
    })).then(() => {
      setModal(null)
      showToast('Categoria salva.')
    }).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível salvar a categoria.')
    })
  }

  const handleSavePartner = (partner: Partner) => {
    void updateData((current) => ({
      ...current,
      partners: current.partners.some((item) => item.id === partner.id)
        ? current.partners.map((item) => item.id === partner.id ? partner : item)
        : [...current.partners, partner],
    })).then(() => {
      setModal(null)
      showToast('Parceiro salvo.')
    }).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível salvar o parceiro.')
    })
  }

  const handleSaveConditions = (eventConditions: string) => {
    void updateData((current) => ({ ...current, eventConditions })).then(() => {
      setModal(null)
      showToast('Condições atualizadas.')
    }).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível salvar as condições.')
    })
  }

  const handleSaveProfile = async (name: string, avatarFile: File | null) => {
    const currentSession = authSessionRef.current
    if (!currentSession) throw new Error('Sua sessão expirou. Entre novamente.')

    const existingAvatarPath = `${currentSession.user.id}/profile/avatar`
    let avatarPath = currentSession.user.user_metadata.avatar_path === existingAvatarPath
      ? existingAvatarPath
      : null
    if (avatarFile) {
      avatarPath = await saveUserAvatar(currentSession.user.id, avatarFile)
    }

    const client = await getSupabaseClient()
    const { data: { user }, error } = await client.auth.updateUser({
      data: { full_name: name.trim(), avatar_path: avatarPath },
    })
    if (error) throw error
    if (!user) throw new Error('O Supabase não retornou o perfil atualizado.')

    const updatedSession = { ...currentSession, user }
    authSessionRef.current = updatedSession
    setAuthSession(updatedSession)
    setAvatarRefresh((refresh) => refresh + 1)
    showToast('Perfil atualizado.')
  }

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    const currentSession = authSessionRef.current
    const email = currentSession?.user.email
    if (!currentSession || !email) throw new Error('Não foi possível identificar a conta atual.')

    const client = await getSupabaseClient()
    const { error: verificationError } = await client.auth.signInWithPassword({
      email,
      password: currentPassword,
    })
    if (verificationError) throw new Error('A senha atual não está correta.')

    const { error } = await client.auth.updateUser({ password: newPassword })
    if (error) throw error
    showToast('Senha alterada.')
  }

  const handleSetTheme = (theme: Theme) => {
    if (dataRef.current.theme === theme) return
    void updateData((current) => ({ ...current, theme })).catch((error: unknown) => {
      showToast(error instanceof Error ? error.message : 'Não foi possível alterar o tema.')
    })
  }

  const handleToggleTheme = () => {
    const theme: Theme = dataRef.current.theme === 'light' ? 'dark' : 'light'
    handleSetTheme(theme)
  }

  const handleSignOut = async () => {
    try {
      const client = await getSupabaseClient()
      const { error } = await client.auth.signOut()
      if (error) throw error
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível sair da conta.'
      setAuthError(message)
      showToast(message)
    }
  }

  if (!authReady) {
    return <AccountStatusPage message="Verificando sua conta…" />
  }

  if (!isSupabaseConfigured() || !authSession) {
    return <LoginScreen
      configured={isSupabaseConfigured()}
      error={authError}
      onClearError={() => setAuthError(null)}
    />
  }

  if (workspaceError) {
    return <AccountStatusPage
      message="Não foi possível abrir os dados desta conta."
      detail={workspaceError}
      actionLabel="Tentar novamente"
      onAction={() => {
        setWorkspaceError(null)
        setWorkspaceLoadRun((run) => run + 1)
      }}
      secondaryLabel="Sair da conta"
      onSecondary={() => void handleSignOut()}
    />
  }

  if (legacyData) {
    return <LegacyImportPage
      email={authSession.user.email ?? ''}
      dataAvailable={legacyData.data !== null}
      warning={legacyData.warning}
      busy={migrationBusy}
      error={migrationError}
      onImport={() => void handleImportLegacyData()}
      onStartFresh={() => void handleStartFresh()}
      onSignOut={() => void handleSignOut()}
    />
  }

  if (!workspaceReady) {
    return <AccountStatusPage message="Carregando os dados da sua conta…" />
  }

  const currentPage = activeTab === 'agenda'
    ? 'Agenda'
    : activeTab === 'planos'
      ? 'Planos'
      : activeTab === 'parceiros'
        ? 'Parceiros'
        : 'Contratos'

  return (
    <div className="app-shell" data-theme={data.theme}>
      <header className="topbar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActiveTab('agenda') }}>
          <span className="brand-mark"><img src="/storyflow-icon-192.png" alt="" /></span>
          <span>StoryFlow</span>
        </a>
        <span className="topbar-caption">Seu trabalho, organizado com carinho.</span>
        <button
          className="icon-button theme-button"
          type="button"
          aria-label={data.theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo noturno'}
          title={data.theme === 'dark' ? 'Modo claro' : 'Modo noturno'}
          disabled={cloudSaveStatus === 'saving'}
          onClick={handleToggleTheme}
        >
          <Icon name={data.theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <button
          className="icon-button notification-button"
          type="button"
          aria-label="Abrir avisos"
          onClick={() => setModal({ type: 'notifications' })}
        >
          <Icon name="bell" />
          <span className="notification-dot" />
        </button>
        <button
          className="profile-button"
          type="button"
          aria-label="Abrir configurações da conta"
          title="Configurações da conta"
          onClick={() => setModal({ type: 'settings' })}
        >
          {avatar?.userId === authSession.user.id && avatar.url
            ? <img src={avatar.url} alt="" />
            : <span>{initialsForName(displayNameForSession(authSession))}</span>}
        </button>
      </header>

      <div className="welcome-banner" role="status">
        Bem-vindo, {displayNameForSession(authSession)}!
      </div>

      {cloudSaveStatus === 'saving' && (
        <div className="cloud-save-status" role="status">Salvando na sua conta…</div>
      )}
      {cloudSaveStatus === 'error' && (
        <div className="storage-banner storage-banner-warning" role="alert">
          Não foi possível salvar a última alteração na sua conta. Revise os dados e tente salvá-los novamente.
        </div>
      )}
      {workspaceNotice && (
        <div className="storage-banner storage-banner-warning" role="status">
          {workspaceNotice}
        </div>
      )}

      <main className="page-content">
        {activeTab === 'agenda' && (
          <AgendaPage
            data={data}
            month={month}
            selectedDay={selectedDay}
            onMonthChange={setMonth}
            onSelectDay={setSelectedDay}
            onNewEvent={() => setModal({ type: 'event' })}
            onOpenContract={handleOpenContract}
            onRemoveContract={handleRemoveContract}
            onDeleteEvent={(event) => setModal({ type: 'delete-event', event })}
          />
        )}
        {activeTab === 'planos' && (
          <PlansPage
            data={data}
            onNewPlan={() => setModal({ type: 'plan' })}
            onEditPlan={(plan) => setModal({ type: 'plan', plan })}
            onNewCategory={() => setModal({ type: 'category' })}
            onEditCategory={(category) => setModal({ type: 'category', category })}
            onEditConditions={() => setModal({ type: 'conditions' })}
          />
        )}
        {activeTab === 'parceiros' && (
          <PartnersPage
            data={data}
            onNewPartner={() => setModal({ type: 'partner' })}
            onEditPartner={(partner) => setModal({ type: 'partner', partner })}
            onDeletePartner={(partner) => setModal({ type: 'delete-partner', partner })}
            onDeleteEvent={(event) => setModal({ type: 'delete-event', event })}
          />
        )}
        {activeTab === 'contratos' && (
          <ContractsPage
            data={data}
            onNewEvent={() => setModal({ type: 'event' })}
            onOpenContract={handleOpenContract}
            onSaveContract={handleSaveContractDetails}
          />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navegação principal">
        {([
          ['agenda', 'Agenda', 'calendar'],
          ['planos', 'Planos', 'layers'],
          ['parceiros', 'Parceiros', 'users'],
          ['contratos', 'Contratos', 'file'],
        ] as const).map(([tab, label, icon]) => (
          <button
            type="button"
            className={`nav-item ${activeTab === tab ? 'nav-item-active' : ''}`}
            key={tab}
            aria-current={activeTab === tab ? 'page' : undefined}
            onClick={() => { setActiveTab(tab); setSelectedDay(null) }}
          >
            <Icon name={icon} size={21} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {modal?.type === 'event' && (
        <EventForm
          data={data}
          onClose={() => setModal(null)}
          onSave={handleSaveEvent}
        />
      )}
      {modal?.type === 'plan' && (
        <PlanForm
          categories={data.categories.filter((category) => category.id !== PARTNER_CATEGORY_ID)}
          plan={modal.plan}
          onClose={() => setModal(null)}
          onSave={handleSavePlan}
        />
      )}
      {modal?.type === 'category' && (
        <CategoryForm
          categories={data.categories}
          category={modal.category}
          onClose={() => setModal(null)}
          onSave={handleSaveCategory}
        />
      )}
      {modal?.type === 'partner' && (
        <PartnerForm
          partner={modal.partner}
          onClose={() => setModal(null)}
          onSave={handleSavePartner}
        />
      )}
      {modal?.type === 'conditions' && (
        <ConditionsForm
          initialValue={data.eventConditions}
          onClose={() => setModal(null)}
          onSave={handleSaveConditions}
        />
      )}
      {modal?.type === 'settings' && (
        <AccountSettingsPanel
          session={authSession}
          avatarUrl={avatar?.userId === authSession.user.id ? avatar.url : null}
          avatarError={avatarError}
          theme={data.theme}
          notificationPermission={notificationPermission}
          pushSubscribed={pushSubscribed}
          pushStatus={pushStatus}
          onSaveProfile={handleSaveProfile}
          onSetTheme={handleSetTheme}
          onOpenNotifications={() => setModal({ type: 'notifications', returnToSettings: true })}
          onChangePassword={handleChangePassword}
          onSignOut={() => void handleSignOut()}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'notifications' && (
        <NotificationsPanel
          events={data.events}
          plans={data.plans}
          permission={notificationPermission}
          session={authSession}
          pushSupported={'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window}
          pushSubscribed={pushSubscribed}
          pushStatus={pushSubscribed && pushStatus === 'inactive' ? 'syncing' : pushStatus}
          pushError={pushError}
          onRequestPermission={requestNotifications}
          onEnablePush={handleEnablePush}
          onDisablePush={handleDisablePush}
          onSignOut={handleSignOut}
          onClose={() => setModal(modal.returnToSettings ? { type: 'settings' } : null)}
        />
      )}
      {modal?.type === 'delete-event' && (
        <ConfirmActionDialog
          title="Excluir evento?"
          description={`“${modal.event.title}” será removido${modal.event.contract ? ', incluindo o arquivo de contrato armazenado na sua conta' : ''}.`}
          confirmLabel="Excluir evento"
          onClose={() => setModal(null)}
          onConfirm={() => { void handleDeleteEvent(modal.event) }}
        />
      )}
      {modal?.type === 'delete-partner' && (
        <ConfirmActionDialog
          title="Excluir parceiro?"
          description={`${modal.partner.name} será removido da lista. Os eventos vinculados serão mantidos, mas ficarão sem parceiro associado.`}
          confirmLabel="Excluir parceiro"
          onClose={() => setModal(null)}
          onConfirm={() => handleDeletePartner(modal.partner)}
        />
      )}

      <div className="sr-only" aria-live="polite">{currentPage}</div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}

function AccountStatusPage({
  message,
  detail,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  message: string
  detail?: string
  actionLabel?: string
  onAction?: () => void
  secondaryLabel?: string
  onSecondary?: () => void
}) {
  return (
    <main className="account-screen">
      <a className="brand account-brand" href="/" aria-label="StoryFlow">
        <span className="brand-mark"><img src="/storyflow-icon-192.png" alt="" /></span>
        <span>StoryFlow</span>
      </a>
      <section className="account-card" aria-live="polite">
        <div className="account-loading-mark"><Icon name="spark" size={25} /></div>
        <h1>{message}</h1>
        {detail && <p className="form-error" role="alert">{detail}</p>}
        {!detail && <p className="account-description">Sua agenda e seus arquivos ficam protegidos na sua conta.</p>}
        {actionLabel && onAction && (
          <button className="button button-primary button-full" type="button" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button className="button button-quiet button-full" type="button" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
      </section>
    </main>
  )
}

function LoginScreen({
  configured,
  error: sessionError,
  onClearError,
}: {
  configured: boolean
  error: string | null
  onClearError: () => void
}) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [message, setMessage] = useState('')
  const [canResendConfirmation, setCanResendConfirmation] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mode === 'signUp' && !name.trim()) {
      setFormError('Informe seu nome.')
      return
    }
    setBusy(true)
    setFormError('')
    setMessage('')
    setCanResendConfirmation(false)
    onClearError()
    try {
      const client = await getSupabaseClient()
      const result = mode === 'signUp'
        ? await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: name.trim() },
          },
        })
        : await client.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) {
        const emailNotConfirmed = result.error.code === 'email_not_confirmed'
        setCanResendConfirmation(emailNotConfirmed)
        setFormError(result.error.code === 'email_not_confirmed'
          ? 'Confirme seu e-mail antes de entrar.'
          : result.error.code === 'weak_password'
            ? 'Escolha uma senha mais forte.'
            : `Não foi possível ${mode === 'signUp' ? 'criar a conta' : 'entrar'}${result.error.code ? ` (${result.error.code})` : ''}.`)
      } else if (mode === 'signUp' && !result.data.session) {
        setCanResendConfirmation(true)
        setMessage('Conta criada. Abra o link no mesmo navegador usado no cadastro. Se ele expirar, entre novamente para pedir outro.')
      } else {
        setPassword('')
      }
    } catch {
      setFormError('Não foi possível acessar o serviço de contas. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  const resendConfirmation = async () => {
    setBusy(true)
    setFormError('')
    setMessage('')
    try {
      const client = await getSupabaseClient()
      const { error } = await client.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) throw error
      setMessage('Enviamos um novo link. Use o e-mail mais recente e abra o link neste mesmo navegador.')
    } catch (error) {
      setFormError(error instanceof Error
        ? `Não foi possível reenviar o link: ${error.message}`
        : 'Não foi possível reenviar o link de confirmação.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="account-screen">
      <a className="brand account-brand" href="/" aria-label="StoryFlow">
        <span className="brand-mark"><img src="/storyflow-icon-192.png" alt="" /></span>
        <span>StoryFlow</span>
      </a>
      <section className="account-card">
        <p className="eyebrow">Seu trabalho, organizado com carinho</p>
        <h1>{mode === 'signUp' ? 'Crie sua conta' : 'Entre na sua conta'}</h1>
        <p className="account-description">Acesse sua agenda, planos, eventos e parceiros de qualquer dispositivo.</p>
        {!configured ? (
          <p className="form-error" role="alert">
            O login ainda não está configurado. {sessionError ?? 'Configure as variáveis públicas do Supabase para continuar.'}
          </p>
        ) : (
          <form className="account-form" onSubmit={(event) => void submit(event)}>
            {mode === 'signUp' && (
              <label className="field">
                <span>Nome</span>
                <input
                  autoComplete="name"
                  type="text"
                  value={name}
                  required
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            <label className="field">
              <span>E-mail</span>
              <input
                autoComplete="email"
                type="email"
                value={email}
                required
                onChange={(event) => {
                  setEmail(event.target.value)
                  setCanResendConfirmation(false)
                }}
              />
            </label>
            <label className="field">
              <span>Senha</span>
              <input
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                type="password"
                minLength={mode === 'signUp' ? 8 : undefined}
                value={password}
                required
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {(formError || sessionError) && <p className="form-error" role="alert">{formError || sessionError}</p>}
            {message && <p className="account-success" role="status">{message}</p>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              {busy ? 'Aguarde…' : mode === 'signUp' ? 'Criar conta' : 'Entrar'}
            </button>
            {canResendConfirmation && (
              <button
                className="button button-quiet button-full"
                type="button"
                disabled={busy}
                onClick={() => void resendConfirmation()}
              >
                Reenviar e-mail de confirmação
              </button>
            )}
            <button
              className="button button-quiet button-full"
              type="button"
              disabled={busy}
              onClick={() => {
                setMode((current) => current === 'signUp' ? 'signIn' : 'signUp')
                setFormError('')
                setMessage('')
                setCanResendConfirmation(false)
              }}
            >
              {mode === 'signUp' ? 'Já tenho uma conta' : 'Criar uma conta'}
            </button>
          </form>
        )}
        <p className="account-privacy">Seus dados ficam associados à sua conta e não são compartilhados com outras profissionais.</p>
      </section>
    </main>
  )
}

function LegacyImportPage({
  email,
  dataAvailable,
  warning,
  busy,
  error,
  onImport,
  onStartFresh,
  onSignOut,
}: {
  email: string
  dataAvailable: boolean
  warning: string | null
  busy: boolean
  error: string | null
  onImport: () => void
  onStartFresh: () => void
  onSignOut: () => void
}) {
  return (
    <main className="account-screen">
      <a className="brand account-brand" href="/" aria-label="StoryFlow">
        <span className="brand-mark"><img src="/storyflow-icon-192.png" alt="" /></span>
        <span>StoryFlow</span>
      </a>
      <section className="account-card">
        <p className="eyebrow">Conta conectada · {email}</p>
        <h1>Seus dados neste dispositivo</h1>
        <p className="account-description">
          {dataAvailable
            ? 'Encontramos uma agenda antiga salva neste navegador. Escolha se deseja copiá-la para sua conta. Depois da importação, o app usará a nuvem em vez dessa cópia local.'
            : 'Há dados antigos neste navegador, mas eles não puderam ser lidos. Você pode começar com uma agenda nova; os dados antigos serão removidos deste dispositivo.'}
        </p>
        {warning && <p className="form-error" role="alert">{warning}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {dataAvailable && (
          <button className="button button-primary button-full" type="button" disabled={busy} onClick={onImport}>
            {busy ? 'Importando dados…' : 'Importar para minha conta'}
          </button>
        )}
        <button className="button button-outline button-full" type="button" disabled={busy} onClick={onStartFresh}>
          {busy ? 'Preparando…' : 'Começar do zero e apagar a cópia local'}
        </button>
        <button className="button button-quiet button-full" type="button" disabled={busy} onClick={onSignOut}>
          Sair da conta
        </button>
      </section>
    </main>
  )
}

function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  )
}

function AgendaPage({
  data,
  month,
  selectedDay,
  onMonthChange,
  onSelectDay,
  onNewEvent,
  onOpenContract,
  onRemoveContract,
  onDeleteEvent,
}: {
  data: AppData
  month: Date
  selectedDay: string | null
  onMonthChange: (date: Date) => void
  onSelectDay: (day: string | null) => void
  onNewEvent: () => void
  onOpenContract: (contract: ContractFile) => void
  onRemoveContract: (event: EventRecord) => void
  onDeleteEvent: (event: EventRecord) => void
}) {
  const [today, setToday] = useState(() => {
    const date = new Date()
    return {
      key: localDateKey(date),
      startTime: new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(),
    }
  })
  useEffect(() => {
    const now = new Date()
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    const timer = window.setTimeout(() => {
      const nextDay = new Date()
      setToday({
        key: localDateKey(nextDay),
        startTime: new Date(nextDay.getFullYear(), nextDay.getMonth(), nextDay.getDate()).getTime(),
      })
    }, midnight.getTime() - now.getTime())
    return () => window.clearTimeout(timer)
  }, [today.key])
  const upcoming = useMemo(() => {
    return data.events
      .filter((event) => selectedDay
        ? localDateKey(new Date(event.startsAt)) === selectedDay
        : new Date(event.startsAt).getTime() >= today.startTime)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  }, [data.events, selectedDay, today.startTime])

  const monthTitle = formatDay(month, { month: 'long', year: 'numeric' })
  const shiftMonth = (amount: number) => onMonthChange(new Date(month.getFullYear(), month.getMonth() + amount, 1))
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1)
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - firstDay.getDay())
  const days = Array.from({ length: 42 }, (_, index) =>
    new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index),
  )

  return (
    <>
      <PageHeader eyebrow="Seu trabalho em um só lugar" title="Agenda">
        <button className="button button-primary" type="button" onClick={onNewEvent}>
          <Icon name="plus" size={18} />
          <span>Novo evento</span>
        </button>
      </PageHeader>

      <div className="agenda-layout">
        <section className="surface calendar-card" aria-label="Calendário mensal">
          <div className="calendar-heading">
            <div>
              <p className="section-kicker">Calendário</p>
              <h2>{monthTitle.charAt(0).toLocaleUpperCase('pt-BR') + monthTitle.slice(1)}</h2>
            </div>
            <div className="month-actions">
              <button className="icon-button" type="button" aria-label="Mês anterior" onClick={() => shiftMonth(-1)}>
                <Icon name="left" size={18} />
              </button>
              <button className="icon-button" type="button" aria-label="Próximo mês" onClick={() => shiftMonth(1)}>
                <Icon name="right" size={18} />
              </button>
            </div>
          </div>
          <div className="calendar-grid calendar-weekdays" aria-hidden="true">
            {weekDays.map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}
          </div>
          <div className="calendar-grid">
            {days.map((day) => {
              const dayKey = localDateKey(day)
              const dayEvents = data.events.filter((event) => localDateKey(new Date(event.startsAt)) === dayKey)
              const categoryIds = [...new Set(dayEvents.map((event) =>
                eventCategoryId(event, data),
              ).filter((id): id is string => Boolean(id)))]
              const isToday = dayKey === today.key
              const isOutsideMonth = day.getMonth() !== month.getMonth()
              return (
                <button
                  type="button"
                  key={dayKey}
                  className={[
                    'calendar-day',
                    isToday ? 'calendar-day-today' : '',
                    selectedDay === dayKey ? 'calendar-day-selected' : '',
                    isOutsideMonth ? 'calendar-day-outside' : '',
                  ].filter(Boolean).join(' ')}
                  aria-label={`${formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}${isToday ? ', hoje' : ''}${dayEvents.length ? `, ${dayEvents.length} evento(s)` : ''}`}
                  aria-pressed={selectedDay === dayKey}
                  onClick={() => onSelectDay(selectedDay === dayKey ? null : dayKey)}
                >
                  <span>{day.getDate()}</span>
                  <span className="day-dots" aria-hidden="true">
                    {categoryIds.slice(0, 3).map((id) => {
                      const category = data.categories.find((item) => item.id === id)
                      return <i key={id} style={{ backgroundColor: category?.dotColorHex ?? '#C9402B' }} />
                    })}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="category-legend" aria-label="Categorias dos eventos">
            {data.categories.map((category) => (
              <span className="legend-item" key={category.id}>
                <i style={{ backgroundColor: category.dotColorHex }} />
                {category.name}
              </span>
            ))}
          </div>
        </section>

        <section className="upcoming-section">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Sua programação</p>
              <h2>{selectedDay ? formatDay(new Date(`${selectedDay}T12:00:00`), { day: 'numeric', month: 'long' }) : 'Próximos eventos'}</h2>
            </div>
            {selectedDay && (
              <button className="text-button" type="button" onClick={() => onSelectDay(null)}>
                Ver todos
              </button>
            )}
          </div>
          {upcoming.length > 0 ? (
            <div className="event-list">
              {upcoming.map((event) => (
                <EventCard
                  event={event}
                  plan={data.plans.find((plan) => plan.id === event.planId)}
                  category={eventCategory(event, data)}
                  todayKey={today.key}
                  onOpenContract={onOpenContract}
                  onRemoveContract={onRemoveContract}
                  onDeleteEvent={onDeleteEvent}
                  key={event.id}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state surface">
              <span className="empty-icon"><Icon name="calendar" size={24} /></span>
              <h3>{selectedDay ? 'Nenhum evento neste dia' : 'Sua agenda está livre'}</h3>
              <p>{selectedDay ? 'Escolha outro dia ou veja todos os próximos eventos.' : 'Adicione um evento para começar a organizar suas coberturas.'}</p>
              {!selectedDay && (
                <button className="button button-outline" type="button" onClick={onNewEvent}>
                  <Icon name="plus" size={17} />
                  Novo evento
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function EventCard({
  event,
  plan,
  category,
  todayKey,
  onOpenContract,
  onRemoveContract,
  onDeleteEvent,
}: {
  event: EventRecord
  plan?: Plan
  category?: Category
  todayKey: string
  onOpenContract: (contract: ContractFile) => void
  onRemoveContract: (event: EventRecord) => void
  onDeleteEvent: (event: EventRecord) => void
}) {
  const date = new Date(event.startsAt)
  const sameDay = localDateKey(date) === todayKey
  const contract = event.contract
  return (
    <article className="surface event-card">
      <div className="event-date">
        <span className="event-date-day">{formatDay(date, { day: '2-digit' })}</span>
        <span>{sameDay ? 'HOJE' : formatDay(date, { weekday: 'short' }).replace('.', '').toLocaleUpperCase('pt-BR')}</span>
      </div>
      <div className="event-details">
        <div className="event-title-line">
          <h3>{event.title}</h3>
          <span className="plan-badge" style={categoryStyle(category)}>
            {plan?.name ?? (event.planId ? 'Plano removido' : 'Permuta')}
          </span>
        </div>
        <p className="event-meta"><Icon name="clock" size={15} />{formatTime(date)}</p>
        {event.location && <p className="event-meta"><Icon name="pin" size={15} />{event.location}</p>}
        <p className={`contract-status ${event.contract ? 'contract-status-attached' : ''}`}>
          <Icon name="clip" size={15} />
          {contract ? (
              <button type="button" onClick={() => onOpenContract(contract)} title={contract.fileName}>
                Contrato · {contract.contractName?.trim() || contract.fileName}
            </button>
          ) : 'Sem contrato'}
        </p>
      </div>
      <div className="event-card-actions">
        {contract && (
          <button
            className="icon-button remove-contract-button"
            type="button"
            aria-label={`Remover contrato ${contract.fileName}`}
            onClick={() => onRemoveContract(event)}
          >
            <Icon name="close" size={16} />
          </button>
        )}
        <button
          className="icon-button event-delete-button"
          type="button"
          aria-label={`Excluir evento ${event.title}`}
          onClick={() => onDeleteEvent(event)}
        >
          <Icon name="trash" size={17} />
        </button>
      </div>
    </article>
  )
}

function ContractsPage({
  data,
  onNewEvent,
  onOpenContract,
  onSaveContract,
}: {
  data: AppData
  onNewEvent: () => void
  onOpenContract: (contract: ContractFile) => void
  onSaveContract: (eventId: string, details: ContractDetails) => Promise<void>
}) {
  const contracts = data.events
    .filter((event): event is EventRecord & { contract: ContractFile } => Boolean(event.contract))
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime())

  return (
    <>
      <PageHeader eyebrow="Documentos dos seus eventos" title="Contratos">
        <button className="button button-primary" type="button" onClick={onNewEvent}>
          <Icon name="plus" size={18} />
          <span>Novo evento</span>
        </button>
      </PageHeader>
      <p className="contracts-intro">Os arquivos e dados abaixo pertencem somente à sua conta.</p>
      {contracts.length > 0 ? (
        <div className="contract-management-list">
          {contracts.map((event) => (
            <ContractManagementCard
              event={event}
              onOpenContract={onOpenContract}
              onSave={onSaveContract}
              key={event.id}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state surface">
          <span className="empty-icon"><Icon name="file" size={24} /></span>
          <h3>Nenhum contrato anexado</h3>
          <p>Ao anexar um contrato na criação de um evento, ele aparecerá nesta aba para consulta e gerenciamento.</p>
          <button className="button button-outline" type="button" onClick={onNewEvent}>
            <Icon name="plus" size={17} />Criar evento com contrato
          </button>
        </div>
      )}
    </>
  )
}

function ContractManagementCard({
  event,
  onOpenContract,
  onSave,
}: {
  event: EventRecord & { contract: ContractFile }
  onOpenContract: (contract: ContractFile) => void
  onSave: (eventId: string, details: ContractDetails) => Promise<void>
}) {
  const { contract } = event
  const [contractName, setContractName] = useState(contract.contractName ?? contract.fileName)
  const [signedAt, setSignedAt] = useState(contract.signedAt ?? '')
  const [status, setStatus] = useState<ContractStatus>(contract.status ?? 'pending')
  const [paymentMethod, setPaymentMethod] = useState<ContractPaymentMethod>(contract.paymentMethod ?? 'unrecorded')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedStatus = contractStatusOptions.find((option) => option.value === status)
  const eventDate = new Date(event.startsAt)

  const handleSubmit = async (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()
    const normalizedName = contractName.trim()
    if (!normalizedName) {
      setError('Informe o nome do contrato.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await onSave(event.id, {
        contractName: normalizedName,
        signedAt,
        status,
        paymentMethod,
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Não foi possível salvar os dados do contrato.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="surface contract-management-card">
      <div className="contract-management-heading">
        <div>
          <h2>{contractName.trim() || contract.fileName}</h2>
          <p>{event.clientName || 'Cliente não informado'} · {event.title}</p>
          <small>Evento em {formatDay(eventDate, { day: '2-digit', month: 'long', year: 'numeric' })}</small>
        </div>
        <span className={`contract-status-badge contract-status-${status}`}>
          {selectedStatus?.label ?? 'Pendente'}
        </span>
      </div>

      <div className="contract-file-row">
        <span className="file-icon"><Icon name="file" size={19} /></span>
        <div className="contract-file-info">
          <strong>{contract.fileName}</strong>
          <small>{formatBytes(contract.fileSize)}</small>
        </div>
        <button className="button button-soft" type="button" onClick={() => onOpenContract(contract)}>
          <Icon name="arrow" size={16} />Baixar
        </button>
      </div>

      <form className="contract-management-form" onSubmit={(submitEvent) => void handleSubmit(submitEvent)}>
        <div className="contract-fields-grid">
          <label className="field field-full">
            Nome do contrato
            <input
              type="text"
              value={contractName}
              maxLength={120}
              onChange={(inputEvent) => setContractName(inputEvent.target.value)}
              required
            />
          </label>
          <label className="field">
            Data de assinatura
            <input type="date" value={signedAt} onChange={(inputEvent) => setSignedAt(inputEvent.target.value)} />
          </label>
          <label className="field">
            Status
            <select
              value={status}
              onChange={(inputEvent) => {
                const nextStatus = contractStatusOptions.find((option) => option.value === inputEvent.target.value)?.value
                if (nextStatus) setStatus(nextStatus)
              }}
            >
              {contractStatusOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="field field-full">
            Pagamento
            <select
              value={paymentMethod}
              onChange={(inputEvent) => {
                const nextMethod = contractPaymentOptions.find((option) => option.value === inputEvent.target.value)?.value
                if (nextMethod) setPaymentMethod(nextMethod)
              }}
            >
              {contractPaymentOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="contract-form-error" role="alert">{error}</p>}
        <div className="contract-form-actions">
          <button className="button button-primary" type="submit" disabled={saving}>
            <Icon name="check" size={17} />{saving ? 'Salvando…' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </article>
  )
}

function PlansPage({
  data,
  onNewPlan,
  onEditPlan,
  onNewCategory,
  onEditCategory,
  onEditConditions,
}: {
  data: AppData
  onNewPlan: () => void
  onEditPlan: (plan: Plan) => void
  onNewCategory: () => void
  onEditCategory: (category: Category) => void
  onEditConditions: () => void
}) {
  const [filter, setFilter] = useState('all')
  const categories = [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder)
  const plans = data.plans
    .filter((plan) => filter === 'all' || plan.categoryId === filter)
    .sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <>
      <PageHeader eyebrow="O que você oferece" title="Planos">
        <button className="button button-primary" type="button" onClick={onNewPlan}>
          <Icon name="plus" size={18} />
          <span>Novo plano</span>
        </button>
      </PageHeader>
      <div className="filter-row" aria-label="Filtrar por categoria">
        <button className={`filter-chip ${filter === 'all' ? 'filter-chip-active' : ''}`} type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Todas</button>
        {categories.map((category) => (
          <span className={`filter-chip-group ${filter === category.id ? 'filter-chip-group-active' : ''}`} key={category.id} style={filter === category.id ? categoryStyle(category) : undefined}>
            <button
              className={`filter-chip ${filter === category.id ? 'filter-chip-active' : ''}`}
              type="button"
              aria-pressed={filter === category.id}
              onClick={() => setFilter(category.id)}
            >
              {category.name}
            </button>
            <button className="filter-edit" type="button" aria-label={`Editar categoria ${category.name}`} onClick={() => onEditCategory(category)}>
              <Icon name="edit" size={12} />
            </button>
          </span>
        ))}
        <button className="filter-chip filter-chip-add" type="button" onClick={onNewCategory}>
          <Icon name="plus" size={15} /> Categoria
        </button>
      </div>
      {plans.length > 0 ? (
        <div className="plan-grid">
          {plans.map((plan) => {
            const category = categories.find((item) => item.id === plan.categoryId)
            return (
              <article className="surface plan-card" key={plan.id}>
                <div className="plan-card-heading">
                  <div>
                    <h2>{plan.name}</h2>
                    <p>{plan.subtitle}</p>
                  </div>
                  <strong>{formatCurrency(plan.priceInCents)}{plan.billingPeriod === 'Mensal' && plan.priceInCents !== null ? <small>/mês</small> : null}</strong>
                </div>
                {category && <span className="plan-badge category-badge" style={categoryStyle(category)}>{category.name}</span>}
                <ul className="included-list">
                  {plan.includedItems.map((item, index) => (
                    <li key={`${plan.id}-${index}`}><Icon name="check" size={16} />{item}</li>
                  ))}
                </ul>
                <button className="button button-soft edit-plan-button" type="button" onClick={() => onEditPlan(plan)}>
                  <Icon name="edit" size={16} />Editar
                </button>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state surface"><h3>Sem planos nesta categoria</h3><p>Crie um plano para começar.</p><button className="button button-outline" type="button" onClick={onNewPlan}>Novo plano</button></div>
      )}
      <section className="conditions-card">
        <div className="conditions-icon"><Icon name="file" size={21} /></div>
        <div className="conditions-content">
          <p className="section-kicker">Para cada evento</p>
          <h2>Condições dos eventos</h2>
          <p>{data.eventConditions}</p>
        </div>
        <button className="icon-button conditions-edit" type="button" aria-label="Editar condições dos eventos" onClick={onEditConditions}><Icon name="edit" size={17} /></button>
      </section>
      <p className="plans-hint"><Icon name="spark" size={16} />Ao criar um evento, você escolhe a categoria e o plano: o valor e o que está incluso ficam sempre à mão.</p>
    </>
  )
}

function PartnersPage({
  data,
  onNewPartner,
  onEditPartner,
  onDeletePartner,
  onDeleteEvent,
}: {
  data: AppData
  onNewPartner: () => void
  onEditPartner: (partner: Partner) => void
  onDeletePartner: (partner: Partner) => void
  onDeleteEvent: (event: EventRecord) => void
}) {
  const partners = [...data.partners].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const scheduledEvents = data.events.filter((event) => isPartnerEvent(event, data))
  const unlinkedEvents = scheduledEvents.filter((event) =>
    !partners.some((partner) => partner.id === event.partnerId),
  ).sort((first, second) => first.startsAt.localeCompare(second.startsAt))
  return (
    <>
      <PageHeader eyebrow="Trocas de serviço" title="Parceiros">
        <button className="button button-primary" type="button" onClick={onNewPartner}>
          <Icon name="plus" size={18} />
          <span>Parceiro</span>
        </button>
      </PageHeader>
      <div className="partners-intro">
        <div className="partners-intro-icon"><Icon name="users" size={22} /></div>
        <p>Registre a troca combinada e veja aqui os eventos agendados para cada parceria. Permutas sem parceiro vinculado aparecem em uma seção separada abaixo.</p>
      </div>
      {partners.length ? (
        <div className="partner-list">
          {partners.map((partner) => {
            const partnerEvents = scheduledEvents
              .filter((event) => event.partnerId === partner.id)
              .sort((first, second) => first.startsAt.localeCompare(second.startsAt))
            return (
              <article className="surface partner-card" key={partner.id}>
                <div className="partner-avatar">{initialsForName(partner.name)}</div>
                <div className="partner-info">
                  <div className="partner-heading"><h2>{partner.name}</h2><span>{partner.segment}</span></div>
                  <div className="partner-exchange">
                    <span>Troca de serviço</span>
                    <p>{partner.serviceExchange || 'Troca ainda não informada. Edite para completar o cadastro.'}</p>
                  </div>
                  <div className="partner-schedule">
                    <div className="partner-schedule-heading">
                      <h3>Permutas agendadas</h3>
                      <span>{partnerEvents.length}</span>
                    </div>
                    {partnerEvents.length ? (
                      <ul className="partner-schedule-list">
                        {partnerEvents.map((event) => {
                          return <PartnerScheduleItem event={event} data={data} onDelete={onDeleteEvent} key={event.id} />
                        })}
                      </ul>
                    ) : (
                      <p className="partner-no-events">Ainda sem eventos agendados. Ao escolher esta parceria em um evento, ele aparece aqui.</p>
                    )}
                  </div>
                </div>
                <div className="partner-actions">
                  <button className="icon-button partner-edit" type="button" aria-label={`Editar ${partner.name}`} onClick={() => onEditPartner(partner)}><Icon name="edit" size={17} /></button>
                  <button className="icon-button partner-delete" type="button" aria-label={`Excluir parceiro ${partner.name}`} onClick={() => onDeletePartner(partner)}><Icon name="trash" size={17} /></button>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="empty-state surface partner-empty">
          <span className="empty-icon"><Icon name="users" size={24} /></span>
          <h3>Seus parceiros aparecem aqui</h3>
          <p>Cadastre a troca de serviço combinada. Quando um parceiro for escolhido em um evento, o agendamento será listado aqui, separado dos eventos sem parceiro.</p>
          <button className="button button-outline" type="button" onClick={onNewPartner}><Icon name="plus" size={17} />Adicionar parceiro</button>
        </div>
      )}
      {unlinkedEvents.length > 0 && (
        <section className="surface unlinked-partner-events">
          <div className="partner-schedule-heading">
            <h2>Permutas sem parceiro vinculado</h2>
            <span>{unlinkedEvents.length}</span>
          </div>
          <p>Estes eventos usam a categoria Parceiros. Selecione um parceiro no cadastro para agrupá-los no cartão correspondente.</p>
          <ul className="partner-schedule-list">
            {unlinkedEvents.map((event) => <PartnerScheduleItem event={event} data={data} onDelete={onDeleteEvent} key={event.id} />)}
          </ul>
        </section>
      )}
    </>
  )
}

function PartnerScheduleItem({ event, data, onDelete }: { event: EventRecord; data: AppData; onDelete: (event: EventRecord) => void }) {
  const startsAt = new Date(event.startsAt)
  const category = eventCategory(event, data)
  return (
    <li>
      <span className="partner-event-date">
        <strong>{formatDay(startsAt, { day: '2-digit', month: 'short' }).replace('.', '')}</strong>
        {formatTime(startsAt)}
      </span>
      <span className="partner-event-details">
        <strong>{event.title}</strong>
        <small>{event.location || event.clientName}</small>
      </span>
      {category && <span className="plan-badge" style={categoryStyle(category)}>{category.name}</span>}
      <button className="icon-button partner-event-delete" type="button" aria-label={`Excluir evento ${event.title}`} onClick={() => onDelete(event)}><Icon name="trash" size={16} /></button>
    </li>
  )
}

function DialogShell({
  title,
  eyebrow,
  onClose,
  children,
  wide = false,
}: {
  title: string
  eyebrow?: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className={`dialog ${wide ? 'dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <header className="dialog-header">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </section>
    </div>
  )
}

function ConfirmActionDialog({
  title,
  description,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  title: string
  description: string
  confirmLabel: string
  onClose: () => void
  onConfirm: () => void | Promise<void>
}) {
  const [working, setWorking] = useState(false)
  const confirm = async () => {
    setWorking(true)
    try {
      await onConfirm()
    } finally {
      setWorking(false)
    }
  }

  return (
    <DialogShell title={title} eyebrow="Esta ação não pode ser desfeita" onClose={onClose}>
      <div className="confirmation-body">
        <p>{description}</p>
        <div className="form-actions">
          <button className="button button-quiet" type="button" onClick={onClose} disabled={working}>Cancelar</button>
          <button className="button button-danger" type="button" onClick={() => { void confirm() }} disabled={working}>{confirmLabel}</button>
        </div>
      </div>
    </DialogShell>
  )
}

function FormActions({ onCancel, label = 'Salvar' }: { onCancel: () => void; label?: string }) {
  return (
    <div className="form-actions">
      <button className="button button-quiet" type="button" onClick={onCancel}>Cancelar</button>
      <button className="button button-primary" type="submit">{label}</button>
    </div>
  )
}

function EventForm({
  data,
  onClose,
  onSave,
}: {
  data: AppData
  onClose: () => void
  onSave: (draft: Omit<EventRecord, 'id' | 'contract'>, file?: File) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [clientName, setClientName] = useState('')
  const [partnerId, setPartnerId] = useState('')
  const [showPartners, setShowPartners] = useState(false)
  const [date, setDate] = useState(() => localDateKey(new Date()))
  const [startTime, setStartTime] = useState('15:00')
  const [endTime, setEndTime] = useState('19:00')
  const [location, setLocation] = useState('')
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? '')
  const [planId, setPlanId] = useState(data.plans.find((item) => item.categoryId === data.categories[0]?.id)?.id ?? '')
  const [file, setFile] = useState<File | undefined>()
  const [reminders, setReminders] = useState<Reminder[]>(['atEvent', 'oneDayBefore'])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const categoryPlans = data.plans.filter((plan) => plan.categoryId === categoryId)
  const selectedPlan = categoryPlans.find((plan) => plan.id === planId)
  const isPartnerCategory = categoryId === PARTNER_CATEGORY_ID
  const selectedPartner = data.partners.find((partner) => partner.id === partnerId)

  const selectCategory = (id: string) => {
    setCategoryId(id)
    setPlanId(data.plans.find((plan) => plan.categoryId === id)?.id ?? '')
    if (id !== PARTNER_CATEGORY_ID) setPartnerId('')
  }

  const toggleReminder = (reminder: Reminder) =>
    setReminders((current) => current.includes(reminder)
      ? current.filter((item) => item !== reminder)
      : [...current, reminder])

  const chooseFile = (candidate?: File) => {
    if (!candidate) return
    if (candidate.size > maxContractSize) {
      setError('O contrato deve ter no máximo 50 MiB.')
      return
    }
    const isPdf = candidate.type === 'application/pdf' || candidate.name.toLocaleLowerCase('pt-BR').endsWith('.pdf')
    if (!isPdf && !candidate.type.startsWith('image/')) {
      setError('Escolha um arquivo PDF ou uma imagem.')
      return
    }
    setError('')
    setFile(candidate)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    if (!title.trim() || !clientName.trim() || (!selectedPlan && !isPartnerCategory) || !date || !startTime || !endTime) {
      setError('Preencha o título, cliente, data, horários e plano contratado.')
      return
    }
    const startsAt = new Date(`${date}T${startTime}:00`)
    const endsAt = new Date(`${date}T${endTime}:00`)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      setError('O horário de término precisa ser depois do início.')
      return
    }
    setSaving(true)
    try {
      await onSave({
        title: title.trim(),
        clientName: clientName.trim(),
        partnerId,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        location: location.trim(),
        reminders,
        planId: selectedPlan?.id ?? '',
        categoryId,
      }, file)
    } catch (saveError) {
      const detail = saveError instanceof Error ? saveError.message : 'Erro desconhecido.'
      setError(`Não foi possível salvar o evento: ${detail}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <DialogShell title="Novo evento" eyebrow="Organize sua próxima cobertura" onClose={onClose} wide>
      <form className="form-body event-form" onSubmit={submit}>
        <div className="form-grid">
          <label className="field field-full">
            <span>Título do evento</span>
            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex.: Aniversário da Júlia" required />
          </label>
          <label className="field field-full">
            <span>Cliente</span>
            <input value={clientName} onChange={(event) => { setClientName(event.target.value); if (partnerId && data.partners.find((partner) => partner.id === partnerId)?.name !== event.target.value) setPartnerId('') }} placeholder="Nome do cliente" required />
          </label>
          {data.partners.length > 0 && (
            <div className="field field-full">
              <button className="text-button partner-picker-toggle" type="button" onClick={() => setShowPartners((visible) => !visible)}>
                <Icon name="users" size={16} />{showPartners ? 'Ocultar parceiros' : 'Escolher entre os parceiros'}
              </button>
              {showPartners && (
                <select
                  aria-label="Escolher parceiro"
                  value={partnerId}
                  onChange={(event) => {
                    const partner = data.partners.find((item) => item.id === event.target.value)
                    setPartnerId(partner?.id ?? '')
                    if (partner) {
                      setClientName(partner.name)
                      setCategoryId(PARTNER_CATEGORY_ID)
                      setPlanId('')
                    }
                  }}
                >
                  <option value="">Selecione um parceiro</option>
                  {data.partners.map((partner) => <option value={partner.id} key={partner.id}>{partner.name} · {partner.segment}</option>)}
                </select>
              )}
            </div>
          )}
          <label className="field field-full">
            <span>Data</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label className="field">
            <span>Horário de início</span>
            <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required />
          </label>
          <label className="field">
            <span>Horário de término</span>
            <input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required />
          </label>
          <label className="field field-full">
            <span>Local</span>
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Ex.: Salão Vila Nova" />
          </label>
        </div>

        <div className="form-section">
          <div className="form-section-heading">
            <div><h3>Categoria</h3><p>Escolha a categoria deste evento.</p></div>
          </div>
          <div className="category-select-grid">
            {data.categories.map((category) => (
              <button
                className={`category-select-chip ${categoryId === category.id ? 'category-select-chip-active' : ''}`}
                style={categoryStyle(category)}
                type="button"
                aria-pressed={categoryId === category.id}
                key={category.id}
                onClick={() => selectCategory(category.id)}
              >
                <i />{category.name}
              </button>
            ))}
          </div>
        </div>

        {isPartnerCategory ? (
          <div className="partner-event-note">
            <span><Icon name="users" size={19} /></span>
            <div>
              <strong>Evento de permuta</strong>
              <p>
                Sem plano pago. {selectedPartner
                  ? `Troca combinada: ${selectedPartner.serviceExchange}`
                  : 'Se quiser, escolha um parceiro acima para vincular este agendamento.'}
              </p>
            </div>
          </div>
        ) : (
          <>
            <label className="field">
              <span>Plano contratado</span>
              <select value={planId} onChange={(event) => setPlanId(event.target.value)} required disabled={categoryPlans.length === 0}>
                {categoryPlans.length === 0 && <option value="">Nenhum plano cadastrado para esta categoria</option>}
                {categoryPlans.map((plan) => <option value={plan.id} key={plan.id}>{plan.name} · {formatCurrency(plan.priceInCents)}</option>)}
              </select>
            </label>
            {selectedPlan && (
              <div className="selected-plan-card">
                <div className="selected-plan-heading"><strong>{selectedPlan.name}</strong><strong>{formatCurrency(selectedPlan.priceInCents)}{selectedPlan.billingPeriod === 'Mensal' ? '/mês' : ''}</strong></div>
                <p>{selectedPlan.subtitle}</p>
                <ul>{selectedPlan.includedItems.map((item, index) => <li key={`${selectedPlan.id}-${index}`}><Icon name="check" size={15} />{item}</li>)}</ul>
              </div>
            )}
          </>
        )}

        <div className="form-section">
          <div className="form-section-heading"><div><h3>Contrato</h3><p>PDF ou foto guardados com segurança na sua conta (até 50 MiB).</p></div></div>
          {file ? (
            <div className="attached-file">
              <span className="file-icon"><Icon name="file" size={19} /></span>
              <span className="attached-file-info"><strong>{file.name}</strong><small>{formatBytes(file.size)}</small></span>
              <button className="icon-button" type="button" aria-label="Remover anexo" onClick={() => setFile(undefined)}><Icon name="close" size={17} /></button>
            </div>
          ) : (
            <div className="file-actions">
              <label className="button button-upload">
                <Icon name="upload" size={17} />Anexar contrato
                <input className="visually-hidden-input" type="file" accept="application/pdf,image/*" onChange={(event) => { chooseFile(event.target.files?.[0]); event.currentTarget.value = '' }} />
              </label>
              <label className="text-button camera-upload">
                Usar câmera
                <input className="visually-hidden-input" type="file" accept="image/*" capture="environment" onChange={(event) => { chooseFile(event.target.files?.[0]); event.currentTarget.value = '' }} />
              </label>
            </div>
          )}
        </div>

        <fieldset className="reminder-fieldset">
          <legend>Avisar no celular</legend>
          <p>Os lembretes selecionados são sincronizados na sua conta para notificações locais e push, quando ativadas.</p>
          <div className="reminder-chips">
            {reminderOptions.map((option) => (
              <button
                className={`reminder-chip ${reminders.includes(option.value) ? 'reminder-chip-active' : ''}`}
                type="button"
                aria-pressed={reminders.includes(option.value)}
                key={option.value}
                onClick={() => toggleReminder(option.value)}
              >
                {reminders.includes(option.value) && <Icon name="check" size={14} />}
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="button button-quiet" type="button" onClick={onClose}>Cancelar</button>
          <button className="button button-primary" type="submit" disabled={saving || (!selectedPlan && !isPartnerCategory)}>
            {saving ? 'Salvando…' : 'Salvar evento'}
          </button>
        </div>
      </form>
    </DialogShell>
  )
}

function PlanForm({
  categories,
  plan,
  onClose,
  onSave,
}: {
  categories: Category[]
  plan?: Plan
  onClose: () => void
  onSave: (plan: Plan) => void
}) {
  const [name, setName] = useState(plan?.name ?? '')
  const [categoryId, setCategoryId] = useState(plan?.categoryId ?? categories[0]?.id ?? '')
  const [price, setPrice] = useState(plan?.priceInCents === null ? '' : plan ? (plan.priceInCents / 100).toFixed(2).replace('.', ',') : '')
  const [billingPeriod, setBillingPeriod] = useState(plan?.billingPeriod ?? 'Única')
  const [subtitle, setSubtitle] = useState(plan?.subtitle ?? '')
  const [items, setItems] = useState(plan?.includedItems.join('\n') ?? '')
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalizedPrice = price.trim().includes(',')
      ? price.trim().replace(/\./g, '').replace(',', '.')
      : price.trim()
    const numericPrice = normalizedPrice === '' ? null : Number(normalizedPrice)
    if (!name.trim() || !categoryId || !Number.isFinite(numericPrice) && numericPrice !== null || numericPrice !== null && numericPrice < 0) {
      setError('Informe nome, categoria e um preço válido.')
      return
    }
    onSave({
      id: plan?.id ?? crypto.randomUUID(),
      categoryId,
      name: name.trim(),
      priceInCents: numericPrice === null ? null : Math.round(numericPrice * 100),
      billingPeriod,
      subtitle: subtitle.trim(),
      includedItems: items.split('\n').map((item) => item.trim()).filter(Boolean),
      sortOrder: plan?.sortOrder ?? Date.now(),
    })
  }

  return (
    <DialogShell title={plan ? 'Editar plano' : 'Novo plano'} eyebrow="Seus serviços" onClose={onClose}>
      <form className="form-body" onSubmit={submit}>
        <label className="field"><span>Nome do plano</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <label className="field"><span>Categoria</span><select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
        <div className="form-grid">
          <label className="field"><span>Preço (R$)</span><input inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="350,00" /></label>
          <label className="field"><span>Tipo de cobrança</span><select value={billingPeriod} onChange={(event) => setBillingPeriod(event.target.value as Plan['billingPeriod'])}><option>Única</option><option>Mensal</option></select></label>
        </div>
        <label className="field"><span>Subtítulo</span><input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Uma breve descrição do plano" /></label>
        <label className="field"><span>O que está incluso <small>(um item por linha)</small></span><textarea rows={5} value={items} onChange={(event) => setItems(event.target.value)} placeholder={'Até 2h de cobertura\nStories em tempo real'} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions onCancel={onClose} label={plan ? 'Salvar alterações' : 'Criar plano'} />
      </form>
    </DialogShell>
  )
}

function CategoryForm({
  categories,
  category,
  onClose,
  onSave,
}: {
  categories: Category[]
  category?: Category
  onClose: () => void
  onSave: (category: Category) => void
}) {
  const [name, setName] = useState(category?.name ?? '')
  const [dotColorHex, setDotColorHex] = useState(category?.dotColorHex ?? '#C9402B')
  const [backgroundColorHex, setBackgroundColorHex] = useState(category?.backgroundColorHex ?? '#FBEBCF')
  const [textColorHex, setTextColorHex] = useState(category?.textColorHex ?? '#7A4A05')
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Informe o nome da categoria.')
      return
    }
    if (categories.some((item) => item.name.toLocaleLowerCase('pt-BR') === name.trim().toLocaleLowerCase('pt-BR') && item.id !== category?.id)) {
      setError('Já existe uma categoria com esse nome.')
      return
    }
    onSave({
      id: category?.id ?? crypto.randomUUID(),
      name: name.trim(),
      dotColorHex,
      backgroundColorHex,
      textColorHex,
      sortOrder: category?.sortOrder ?? categories.length,
    })
  }

  return (
    <DialogShell title={category ? 'Editar categoria' : 'Nova categoria'} eyebrow="Organize seus planos" onClose={onClose}>
      <form className="form-body" onSubmit={submit}>
        <label className="field"><span>Nome</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <div className="color-fields">
          <label className="field"><span>Cor do ponto</span><input type="color" value={dotColorHex} onChange={(event) => setDotColorHex(event.target.value)} /></label>
          <label className="field"><span>Fundo do selo</span><input type="color" value={backgroundColorHex} onChange={(event) => setBackgroundColorHex(event.target.value)} /></label>
          <label className="field"><span>Texto do selo</span><input type="color" value={textColorHex} onChange={(event) => setTextColorHex(event.target.value)} /></label>
        </div>
        <div className="category-preview"><span className="category-dot" style={{ backgroundColor: dotColorHex }} /><span className="plan-badge" style={{ '--category-background': backgroundColorHex, '--category-text': textColorHex } as CSSProperties}>{name || 'Prévia da categoria'}</span></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions onCancel={onClose} label={category ? 'Salvar alterações' : 'Criar categoria'} />
      </form>
    </DialogShell>
  )
}

function PartnerForm({
  partner,
  onClose,
  onSave,
}: {
  partner?: Partner
  onClose: () => void
  onSave: (partner: Partner) => void
}) {
  const [name, setName] = useState(partner?.name ?? '')
  const [segment, setSegment] = useState(partner?.segment ?? '')
  const [serviceExchange, setServiceExchange] = useState(partner?.serviceExchange ?? '')
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || !segment.trim() || !serviceExchange.trim()) {
      setError('Informe o nome, o segmento e a troca de serviço combinada.')
      return
    }
    onSave({
      id: partner?.id ?? crypto.randomUUID(),
      name: name.trim(),
      segment: segment.trim(),
      serviceExchange: serviceExchange.trim(),
    })
  }

  return (
    <DialogShell title={partner ? 'Editar parceiro' : 'Novo parceiro'} eyebrow="Clientes recorrentes" onClose={onClose}>
      <form className="form-body" onSubmit={submit}>
        <label className="field"><span>Nome do parceiro</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} required /></label>
        <label className="field"><span>Segmento</span><input value={segment} onChange={(event) => setSegment(event.target.value)} placeholder="Ex.: Gastronomia" required /></label>
        <label className="field"><span>Troca de serviço combinada</span><textarea rows={4} value={serviceExchange} onChange={(event) => setServiceExchange(event.target.value)} placeholder="Descreva a troca combinada com este parceiro" required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <FormActions onCancel={onClose} label={partner ? 'Salvar alterações' : 'Cadastrar parceiro'} />
      </form>
    </DialogShell>
  )
}

function ConditionsForm({
  initialValue,
  onClose,
  onSave,
}: {
  initialValue: string
  onClose: () => void
  onSave: (value: string) => void
}) {
  const [value, setValue] = useState(initialValue)
  return (
    <DialogShell title="Condições dos eventos" eyebrow="Informações dos seus planos" onClose={onClose}>
      <form className="form-body" onSubmit={(event) => { event.preventDefault(); onSave(value.trim()) }}>
        <label className="field"><span>Texto das condições</span><textarea rows={7} value={value} onChange={(event) => setValue(event.target.value)} required /></label>
        <FormActions onCancel={onClose} label="Salvar condições" />
      </form>
    </DialogShell>
  )
}

function NotificationsPanel({
  events,
  plans,
  permission,
  session,
  pushSupported,
  pushSubscribed,
  pushStatus,
  pushError,
  onRequestPermission,
  onEnablePush,
  onDisablePush,
  onSignOut,
  onClose,
}: {
  events: EventRecord[]
  plans: Plan[]
  permission: string
  session: Session
  pushSupported: boolean
  pushSubscribed: boolean
  pushStatus: 'inactive' | 'syncing' | 'ready' | 'error'
  pushError: string | null
  onRequestPermission: () => Promise<void>
  onEnablePush: () => Promise<void>
  onDisablePush: () => Promise<void>
  onSignOut: () => void
  onClose: () => void
}) {
  const sampleEvent = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0]
  const samplePlan = sampleEvent ? plans.find((plan) => plan.id === sampleEvent.planId) : undefined
  const sample = sampleEvent
    ? reminderMessage(sampleEvent, samplePlan, 'atEvent')
    : { title: 'Hoje às 15h · Aniversário da Júlia', body: 'Salão Vila Nova · Aniversário Clássico. Contrato anexado.' }
  const permissionLabel = permission === 'granted'
    ? 'Autorizados neste navegador'
    : permission === 'denied'
      ? 'Bloqueados nas permissões do navegador'
      : permission === 'unsupported'
        ? 'Não disponíveis neste navegador'
        : 'Ainda não autorizados'
  const pushStatusLabel = pushStatus === 'ready'
    ? 'Ativo e sincronizado'
    : pushStatus === 'syncing'
      ? 'Sincronizando lembretes…'
      : pushStatus === 'error'
        ? 'Não foi possível sincronizar'
        : 'Desativado neste dispositivo'

  return (
    <DialogShell title="Notificações" eyebrow="Lembretes dos seus eventos" onClose={onClose}>
      <div className="notification-panel">
        <p>Ative notificações push para receber lembretes mesmo quando o StoryFlow não estiver aberto. Seus eventos e contratos ficam salvos na sua conta. O serviço de lembretes recebe somente os dados necessários para programar cada aviso.</p>
        <div className="notification-preview">
          <div className="notification-app"><span className="notification-app-icon"><img src="/storyflow-icon-192.png" alt="" /></span><span>STORYFLOW</span><span>agora</span></div>
          <strong>{sample.title}</strong>
          <p>{sample.body}</p>
        </div>
        <div className="permission-row"><span>Status de permissão</span><strong>{permissionLabel}</strong></div>
        <div className="push-account">
            <div className="permission-row"><span>Conta conectada</span><strong>{session.user.email}</strong></div>
            <p className="subtle-note">Eventos, planos, parceiros e contratos são sincronizados na nuvem e associados a esta conta. Os dados não ficam disponíveis para outros usuários.</p>
            <div className="permission-row"><span>Estado do push</span><strong>{pushStatusLabel}</strong></div>
            {pushError && <p className="form-error" role="alert">{pushError}</p>}
            {pushSupported ? (
              pushSubscribed ? (
                <button className="button button-outline button-full" type="button" onClick={() => void onDisablePush()}>
                  Desativar neste dispositivo
                </button>
              ) : (
                <button
                  className="button button-primary button-full"
                  type="button"
                  disabled={permission === 'denied'}
                  onClick={() => void onEnablePush()}
                >
                  Ativar notificações push
                </button>
              )
            ) : (
              <p className="subtle-note">Este navegador não oferece push. Você pode ativar avisos locais enquanto a página estiver aberta.</p>
            )}
            <button className="button button-quiet button-full" type="button" onClick={onSignOut}>
              Sair da conta
            </button>
        </div>
        {permission !== 'granted' && permission !== 'unsupported' && (
          <button
            className="button button-outline button-full"
            type="button"
            onClick={() => void onRequestPermission()}
          >
            Ativar aviso local (com a página aberta)
          </button>
        )}
        {pushSupported && (
          <p className="subtle-note">No iPhone ou iPad, adicione o StoryFlow à Tela de Início (iOS/iPadOS 16.4 ou posterior). A entrega também depende de conexão e das permissões do aparelho.</p>
        )}
        <button className="button button-quiet button-full" type="button" onClick={onClose}>Fechar</button>
      </div>
    </DialogShell>
  )
}

function AccountSettingsPanel({
  session,
  avatarUrl,
  avatarError,
  theme,
  notificationPermission,
  pushSubscribed,
  pushStatus,
  onSaveProfile,
  onSetTheme,
  onOpenNotifications,
  onChangePassword,
  onSignOut,
  onClose,
}: {
  session: Session
  avatarUrl: string | null
  avatarError: string | null
  theme: Theme
  notificationPermission: string
  pushSubscribed: boolean
  pushStatus: 'inactive' | 'syncing' | 'ready' | 'error'
  onSaveProfile: (name: string, avatarFile: File | null) => Promise<void>
  onSetTheme: (theme: Theme) => void
  onOpenNotifications: () => void
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>
  onSignOut: () => void
  onClose: () => void
}) {
  const metadataName = session.user.user_metadata.full_name
  const [name, setName] = useState(
    typeof metadataName === 'string' ? metadataName : '',
  )
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfileBusy(true)
    setProfileError('')
    try {
      await onSaveProfile(name, avatarFile)
      setAvatarFile(null)
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Não foi possível salvar o perfil.')
    } finally {
      setProfileBusy(false)
    }
  }

  const savePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordMessage('')
    if (newPassword !== confirmPassword) {
      setPasswordError('A nova senha e a confirmação não coincidem.')
      return
    }

    setPasswordBusy(true)
    try {
      await onChangePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordMessage('Senha alterada com sucesso.')
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : 'Não foi possível alterar a senha.')
    } finally {
      setPasswordBusy(false)
    }
  }

  const notificationLabel = pushStatus === 'syncing'
    ? 'Sincronizando…'
    : pushStatus === 'error'
      ? 'Erro ao sincronizar'
      : pushSubscribed
        ? 'Ativas neste dispositivo'
        : notificationPermission === 'denied'
          ? 'Bloqueadas nas permissões do navegador'
          : 'Desativadas neste dispositivo'
  const createdAt = new Date(session.user.created_at).toLocaleDateString('pt-BR')

  return (
    <DialogShell title="Configurações" eyebrow="Sua conta StoryFlow" onClose={onClose} wide>
      <div className="settings-panel">
        <section className="settings-section">
          <div>
            <h3>Perfil</h3>
            <p className="settings-description">Atualize seu nome e sua foto de perfil.</p>
          </div>
          <form className="settings-form" onSubmit={(event) => void saveProfile(event)}>
            <div className="settings-profile-row">
              <div className="settings-avatar">
                {avatarUrl
                  ? <img src={avatarUrl} alt="" />
                  : <span>{initialsForName(name || displayNameForSession(session))}</span>}
              </div>
              <label className="field settings-photo-field">
                <span>Foto (PNG, JPEG, WebP ou AVIF; até 5 MB)</span>
                <input
                  type="file"
                  accept="image/avif,image/jpeg,image/png,image/webp"
                  onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)}
                />
                <small>{avatarFile?.name ?? 'Nenhum arquivo selecionado'}</small>
              </label>
            </div>
            <label className="field">
              <span>Nome</span>
              <input
                autoComplete="name"
                maxLength={80}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            {(profileError || avatarError) && (
              <p className="form-error" role="alert">{profileError || avatarError}</p>
            )}
            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={profileBusy || !name.trim()}>
                {profileBusy ? 'Salvando…' : 'Salvar perfil'}
              </button>
            </div>
          </form>
        </section>

        <section className="settings-section">
          <div>
            <h3>Aparência</h3>
            <p className="settings-description">O tema é salvo na sua conta e sincronizado entre dispositivos.</p>
          </div>
          <div className="settings-theme-options" role="group" aria-label="Tema do aplicativo">
            <button
              className={`settings-theme-option ${theme === 'light' ? 'settings-theme-option-active' : ''}`}
              type="button"
              aria-pressed={theme === 'light'}
              onClick={() => onSetTheme('light')}
            >
              Claro
            </button>
            <button
              className={`settings-theme-option ${theme === 'dark' ? 'settings-theme-option-active' : ''}`}
              type="button"
              aria-pressed={theme === 'dark'}
              onClick={() => onSetTheme('dark')}
            >
              Escuro
            </button>
          </div>
        </section>

        <section className="settings-section">
          <div>
            <h3>Notificações</h3>
            <p className="settings-description">Preferências de avisos e lembretes deste dispositivo.</p>
          </div>
          <div className="settings-info-row">
            <span>Notificações push</span>
            <strong>{notificationLabel}</strong>
          </div>
          <button className="button button-outline" type="button" onClick={onOpenNotifications}>
            Gerenciar notificações
          </button>
        </section>

        <section className="settings-section">
          <div>
            <h3>Segurança</h3>
            <p className="settings-description">Confirme sua senha atual antes de escolher uma nova.</p>
          </div>
          <form className="settings-form" onSubmit={(event) => void savePassword(event)}>
            <label className="field">
              <span>Senha atual</span>
              <input
                autoComplete="current-password"
                type="password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <div className="settings-password-grid">
              <label className="field">
                <span>Nova senha</span>
                <input
                  autoComplete="new-password"
                  type="password"
                  minLength={8}
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Confirmar nova senha</span>
                <input
                  autoComplete="new-password"
                  type="password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
            </div>
            {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
            {passwordMessage && <p className="account-success" role="status">{passwordMessage}</p>}
            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={passwordBusy}>
                {passwordBusy ? 'Alterando…' : 'Alterar senha'}
              </button>
            </div>
          </form>
        </section>

        <section className="settings-section">
          <div>
            <h3>Dados da conta</h3>
            <p className="settings-description">Informações vinculadas ao seu acesso individual.</p>
          </div>
          <div className="settings-account-details">
            <div className="settings-info-row">
              <span>E-mail</span>
              <strong>{session.user.email ?? 'Não informado'}</strong>
            </div>
            <div className="settings-info-row">
              <span>Conta criada em</span>
              <strong>{createdAt}</strong>
            </div>
          </div>
          <button className="button button-quiet" type="button" onClick={onSignOut}>
            Sair da conta
          </button>
        </section>
      </div>
    </DialogShell>
  )
}

export default App
