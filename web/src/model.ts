export type BillingPeriod = 'Única' | 'Mensal'
export type Reminder = 'atEvent' | 'oneDayBefore' | 'oneWeekBefore'
export type Theme = 'light' | 'dark'
export type ContractStatus = 'active' | 'pending' | 'ended'
export type ContractPaymentMethod = 'unrecorded' | 'deposit' | 'full' | 'installments'
export const PARTNER_CATEGORY_ID = 'cat-parceiros'

export interface Category {
  id: string
  name: string
  dotColorHex: string
  backgroundColorHex: string
  textColorHex: string
  sortOrder: number
}

export interface Plan {
  id: string
  categoryId: string
  name: string
  priceInCents: number | null
  billingPeriod: BillingPeriod
  subtitle: string
  includedItems: string[]
  sortOrder: number
}

export interface Partner {
  id: string
  name: string
  segment: string
  serviceExchange: string
}

export interface ContractFile {
  id: string
  fileName: string
  fileSize: number
  contractName?: string
  signedAt?: string
  status?: ContractStatus
  paymentMethod?: ContractPaymentMethod
}

export interface EventRecord {
  id: string
  title: string
  clientName: string
  partnerId: string
  startsAt: string
  endsAt: string
  location: string
  contract?: ContractFile
  reminders: Reminder[]
  planId: string
  categoryId?: string
}

export interface AppData {
  categories: Category[]
  plans: Plan[]
  partners: Partner[]
  events: EventRecord[]
  eventConditions: string
  theme: Theme
}

const eventItems = [
  'Stories em tempo real + 1 Reels oficial',
  'Entrega de todo o material gravado',
]

export const createInitialData = (): AppData => {
  const categories: Category[] = [
    { id: 'cat-15-anos', name: '15 anos', dotColorHex: '#D63C7E', backgroundColorHex: '#FBE0EC', textColorHex: '#8A1F4B', sortOrder: 0 },
    { id: 'cat-aniversario', name: 'Aniversário', dotColorHex: '#1F8FA6', backgroundColorHex: '#D9F0F5', textColorHex: '#0E5565', sortOrder: 1 },
    { id: 'cat-casamento', name: 'Casamento', dotColorHex: '#5B5F6B', backgroundColorHex: '#E6E7EB', textColorHex: '#34363E', sortOrder: 2 },
    { id: 'cat-extras-casamento', name: 'Extras casamento', dotColorHex: '#6B4FBB', backgroundColorHex: '#E8E1F8', textColorHex: '#46308A', sortOrder: 3 },
    { id: 'cat-conteudo-mensal', name: 'Conteúdo mensal', dotColorHex: '#0F8A7E', backgroundColorHex: '#D5F0EC', textColorHex: '#0A5F56', sortOrder: 4 },
    { id: 'cat-avulsos', name: 'Avulsos', dotColorHex: '#C27A12', backgroundColorHex: '#FBEBCF', textColorHex: '#7A4A05', sortOrder: 5 },
    { id: PARTNER_CATEGORY_ID, name: 'Parceiros', dotColorHex: '#4F7A5A', backgroundColorHex: '#E2EFE4', textColorHex: '#31573B', sortOrder: 6 },
  ]

  const categoryId = Object.fromEntries(categories.map((category) => [category.name, category.id]))
  const plans: Plan[] = []
  const addPlan = (
    category: string,
    name: string,
    priceInCents: number | null,
    subtitle: string,
    includedItems: string[],
    billingPeriod: BillingPeriod = 'Única',
  ) => {
    plans.push({
      id: `plan-${plans.length + 1}`,
      categoryId: categoryId[category],
      name,
      priceInCents,
      billingPeriod,
      subtitle,
      includedItems,
      sortOrder: plans.length,
    })
  }
  const eventPlan = (duration: string) => [
    duration,
    ...eventItems,
  ]

  addPlan('15 anos', 'Essência', 35000, 'Principais momentos da festa', eventPlan('Até 2h de cobertura'))
  addPlan('15 anos', 'Clássico', 45000, 'Cobertura da festa', eventPlan('Até 4h de cobertura'))
  addPlan('15 anos', 'Eternizar', 65000, 'Making of + festa', eventPlan('Até 6h de cobertura'))
  addPlan('Aniversário', 'Essência', 35000, 'Principais momentos da festa', eventPlan('Até 2h de cobertura'))
  addPlan('Aniversário', 'Clássico', 55000, 'Cobertura completa da festa', eventPlan('Até 4h de cobertura'))
  addPlan('Casamento', 'Essência', 55000, 'Cerimônia + ensaio dos noivos', eventPlan('Até 2h30 de cobertura'))
  addPlan('Casamento', 'Clássico', 75000, 'Cerimônia e festa', eventPlan('Até 5h de cobertura'))
  addPlan('Casamento', 'Eternizar', 95000, 'Making of + cerimônia + festa', eventPlan('Até 8h de cobertura'))
  addPlan('Extras casamento', 'Casamento Civil', 25000, 'Cerimônia civil + registros após a celebração', eventPlan('Até 2h de cobertura'))
  addPlan('Extras casamento', 'Pré-wedding', 35000, 'Registros espontâneos e bastidores do ensaio', eventPlan('Até 2h de cobertura'))
  addPlan('Extras casamento', 'Chá de Panela/Noivado', 35000, 'Chá de panela, chá bar ou noivado', eventPlan('Até 3h de cobertura'))
  addPlan('Conteúdo mensal', 'Essência', 25000, 'Conteúdos autênticos e de qualidade', ['1 diária de captação por mês', 'Até 6 Reels editados', 'Planejamento dos conteúdos'], 'Mensal')
  addPlan('Conteúdo mensal', 'Presença', 45000, 'Mais frequência e fortalecimento do posicionamento', ['2 diárias de captação por mês', 'Até 12 Reels editados', 'Planejamento dos conteúdos'], 'Mensal')
  addPlan('Conteúdo mensal', 'Destaque', 75000, 'Produção contínua e estratégica', ['3 diárias de captação por mês', 'Até 20 Reels editados', 'Planejamento dos conteúdos'], 'Mensal')
  addPlan('Avulsos', 'Reels para redes sociais', 5000, 'Vídeo avulso', ['Reel de até 60 segundos'])
  addPlan('Avulsos', 'Tour pelo espaço', 10000, 'Vídeo avulso', ['Apresentação do ambiente'])
  addPlan('Avulsos', 'Vídeo institucional', 10000, 'Vídeo avulso', ['Apresentação da empresa ou do profissional'])
  addPlan('Avulsos', 'Vídeo personalizado', null, 'Vídeo avulso', ['Orçamento conforme o projeto'])

  return {
    categories,
    plans,
    partners: [],
    events: [],
    eventConditions: 'Reserva confirmada com contrato assinado e sinal. Reels oficial em até 24h; o restante, por link, em até 5 dias. Pix à vista com 5% de desconto; cartão em até 10x.',
    theme: 'light',
  }
}

export const formatCurrency = (cents: number | null): string => {
  if (cents === null) return 'Sob orçamento'
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100)
}

export const localDateKey = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export const initialsForName = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toLocaleUpperCase('pt-BR')
