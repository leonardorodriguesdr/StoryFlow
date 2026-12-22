export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      user_app_data: {
        Row: {
          user_id: string
          data: Json
          updated_at: string
        }
        Insert: {
          user_id: string
          data: Json
          updated_at?: string
        }
        Update: {
          user_id?: string
          data?: Json
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          id: string
          user_id: string
          endpoint: string
          p256dh: string
          auth_key: string
          created_at: string
          last_seen_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          endpoint: string
          p256dh: string
          auth_key: string
          created_at?: string
          last_seen_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          endpoint?: string
          p256dh?: string
          auth_key?: string
          created_at?: string
          last_seen_at?: string | null
        }
        Relationships: []
      }
      push_reminders: {
        Row: {
          id: string
          user_id: string
          event_id: string
          reminder_type: string
          event_title: string
          client_name: string
          location: string
          plan_name: string
          starts_at: string
          time_zone: string
          has_contract: boolean
          scheduled_at: string
          schedule_name: string
          schedule_created: boolean
          status: 'pending' | 'sending' | 'sent' | 'cancelled'
          sending_started_at: string | null
          sent_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          event_id: string
          reminder_type: string
          event_title: string
          client_name: string
          location: string
          plan_name: string
          starts_at: string
          time_zone: string
          has_contract: boolean
          scheduled_at: string
          schedule_name: string
          schedule_created?: boolean
          status?: 'pending' | 'sending' | 'sent' | 'cancelled'
          sending_started_at?: string | null
          sent_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          event_id?: string
          reminder_type?: string
          event_title?: string
          client_name?: string
          location?: string
          plan_name?: string
          starts_at?: string
          time_zone?: string
          has_contract?: boolean
          scheduled_at?: string
          schedule_name?: string
          schedule_created?: boolean
          status?: 'pending' | 'sending' | 'sent' | 'cancelled'
          sending_started_at?: string | null
          sent_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
