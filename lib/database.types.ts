export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      audio_contributions: {
        Row: {
          audio_url: string
          created_at: string | null
          dialect: string | null
          duration: number | null
          id: string
          play_count: number | null
          session_id: string | null
          trans_id: string | null
          user_id: string
          word: string
        }
        Insert: {
          audio_url: string
          created_at?: string | null
          dialect?: string | null
          duration?: number | null
          id?: string
          play_count?: number | null
          session_id?: string | null
          trans_id?: string | null
          user_id: string
          word: string
        }
        Update: {
          audio_url?: string
          created_at?: string | null
          dialect?: string | null
          duration?: number | null
          id?: string
          play_count?: number | null
          session_id?: string | null
          trans_id?: string | null
          user_id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_contributions_trans_id_fkey"
            columns: ["trans_id"]
            isOneToOne: false
            referencedRelation: "tp_translations"
            referencedColumns: ["id"]
          },
        ]
      }
      care_schedules: {
        Row: {
          created_at: string | null
          date: string
          description: string | null
          id: string
          title: string
        }
        Insert: {
          created_at?: string | null
          date: string
          description?: string | null
          id?: string
          title: string
        }
        Update: {
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          title?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          access_type: string
          color: string | null
          created_at: string | null
          house_id: string | null
          id: string
          is_published: boolean
          name: string
          order_num: number | null
          purpose_type: string
        }
        Insert: {
          access_type?: string
          color?: string | null
          created_at?: string | null
          house_id?: string | null
          id?: string
          is_published?: boolean
          name: string
          order_num?: number | null
          purpose_type?: string
        }
        Update: {
          access_type?: string
          color?: string | null
          created_at?: string | null
          house_id?: string | null
          id?: string
          is_published?: boolean
          name?: string
          order_num?: number | null
          purpose_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "corenull_houses"
            referencedColumns: ["id"]
          },
        ]
      }
      channels: {
        Row: {
          channel_type: string | null
          created_at: string | null
          id: string
          name: string | null
          space_id: string | null
        }
        Insert: {
          channel_type?: string | null
          created_at?: string | null
          id?: string
          name?: string | null
          space_id?: string | null
        }
        Update: {
          channel_type?: string | null
          created_at?: string | null
          id?: string
          name?: string | null
          space_id?: string | null
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          created_at: string | null
          device_id: string | null
          id: string
          message: string
          nickname: string | null
          original: string | null
          room_id: string | null
          sender_id: string | null
          sender_role: string | null
          target_lang: string | null
          translated: string | null
          translated_ko: string | null
          translated_vi: string | null
          translation_error: string | null
        }
        Insert: {
          created_at?: string | null
          device_id?: string | null
          id?: string
          message: string
          nickname?: string | null
          original?: string | null
          room_id?: string | null
          sender_id?: string | null
          sender_role?: string | null
          target_lang?: string | null
          translated?: string | null
          translated_ko?: string | null
          translated_vi?: string | null
          translation_error?: string | null
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          id?: string
          message?: string
          nickname?: string | null
          original?: string | null
          room_id?: string | null
          sender_id?: string | null
          sender_role?: string | null
          target_lang?: string | null
          translated?: string | null
          translated_ko?: string | null
          translated_vi?: string | null
          translation_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          device_id: string | null
          id: string
          joined_at: string | null
          nickname: string | null
          role: string | null
          room_id: string | null
          user_id: string | null
        }
        Insert: {
          device_id?: string | null
          id?: string
          joined_at?: string | null
          nickname?: string | null
          role?: string | null
          room_id?: string | null
          user_id?: string | null
        }
        Update: {
          device_id?: string | null
          id?: string
          joined_at?: string | null
          nickname?: string | null
          role?: string | null
          room_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "chat_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_rooms: {
        Row: {
          core_user_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          invite_code: string
          is_permanent: boolean | null
          is_public: boolean | null
          metadata: Json | null
          owner_device_id: string | null
          room_name: string | null
          room_type: string | null
          space_id: string | null
        }
        Insert: {
          core_user_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          invite_code: string
          is_permanent?: boolean | null
          is_public?: boolean | null
          metadata?: Json | null
          owner_device_id?: string | null
          room_name?: string | null
          room_type?: string | null
          space_id?: string | null
        }
        Update: {
          core_user_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          invite_code?: string
          is_permanent?: boolean | null
          is_public?: boolean | null
          metadata?: Json | null
          owner_device_id?: string | null
          room_name?: string | null
          room_type?: string | null
          space_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_rooms_core_user_id_fkey"
            columns: ["core_user_id"]
            isOneToOne: false
            referencedRelation: "core_users"
            referencedColumns: ["id"]
          },
        ]
      }
      contexts: {
        Row: {
          confidence_map: Json | null
          created_at: string | null
          device_id: string | null
          evolution: Json[] | null
          id: string
          knowledge_unit_ids: string[] | null
          last_synthesized_at: string | null
          person_id: string | null
          project_id: string
          status: Json | null
          summary: string | null
          understanding: Json | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          confidence_map?: Json | null
          created_at?: string | null
          device_id?: string | null
          evolution?: Json[] | null
          id?: string
          knowledge_unit_ids?: string[] | null
          last_synthesized_at?: string | null
          person_id?: string | null
          project_id: string
          status?: Json | null
          summary?: string | null
          understanding?: Json | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          confidence_map?: Json | null
          created_at?: string | null
          device_id?: string | null
          evolution?: Json[] | null
          id?: string
          knowledge_unit_ids?: string[] | null
          last_synthesized_at?: string | null
          person_id?: string | null
          project_id?: string
          status?: Json | null
          summary?: string | null
          understanding?: Json | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      core_users: {
        Row: {
          auth_user_id: string | null
          core_id: string
          created_at: string | null
          device_id: string
          id: string
          nickname: string | null
        }
        Insert: {
          auth_user_id?: string | null
          core_id: string
          created_at?: string | null
          device_id: string
          id?: string
          nickname?: string | null
        }
        Update: {
          auth_user_id?: string | null
          core_id?: string
          created_at?: string | null
          device_id?: string
          id?: string
          nickname?: string | null
        }
        Relationships: []
      }
      corechat_insurance_customers: {
        Row: {
          created_at: string | null
          id: string
          interest_product: string | null
          language: string | null
          last_contact_at: string | null
          name: string | null
          phone: string | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          interest_product?: string | null
          language?: string | null
          last_contact_at?: string | null
          name?: string | null
          phone?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          interest_product?: string | null
          language?: string | null
          last_contact_at?: string | null
          name?: string | null
          phone?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      corechat_insurance_logs: {
        Row: {
          answer_vi: string | null
          created_at: string | null
          customer_id: string | null
          id: string
          intent: string | null
          question_ko: string | null
        }
        Insert: {
          answer_vi?: string | null
          created_at?: string | null
          customer_id?: string | null
          id?: string
          intent?: string | null
          question_ko?: string | null
        }
        Update: {
          answer_vi?: string | null
          created_at?: string | null
          customer_id?: string | null
          id?: string
          intent?: string | null
          question_ko?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corechat_insurance_logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "corechat_insurance_customers"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_bookmarks: {
        Row: {
          created_at: string
          id: string
          message_id: string | null
          owner_key: string
          room_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message_id?: string | null
          owner_key: string
          room_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string | null
          owner_key?: string
          room_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corenull_bookmarks_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corenull_bookmarks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "corenull_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_footprints: {
        Row: {
          id: string
          owner_key: string
          room_id: string
          visited_at: string
        }
        Insert: {
          id?: string
          owner_key: string
          room_id: string
          visited_at?: string
        }
        Update: {
          id?: string
          owner_key?: string
          room_id?: string
          visited_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "corenull_footprints_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "corenull_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_house_members: {
        Row: {
          device_id: string
          house_id: string
          joined_at: string | null
        }
        Insert: {
          device_id: string
          house_id: string
          joined_at?: string | null
        }
        Update: {
          device_id?: string
          house_id?: string
          joined_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corenull_house_members_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "corenull_houses"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_owner_identities: {
        Row: {
          created_at: string | null
          id: string
          owner_key: string
          provider: string
          provider_sub: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          owner_key: string
          provider: string
          provider_sub: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          owner_key?: string
          provider?: string
          provider_sub?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corenull_owner_identities_owner_key_fkey"
            columns: ["owner_key"]
            isOneToOne: false
            referencedRelation: "corenull_houses"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_message_outbox: {
        Row: {
          id: string
          message_id: string | null
          owner_key: string | null
          fact_type: string | null
          payload: Json | null
          idempotency_key: string | null
          status: string | null
          attempts: number | null
          next_attempt_at: string | null
          last_error: string | null
          event_id: string | null
          source: string | null
          event_type: string | null
          source_record_id: string | null
          source_revision: string | null
          auth_user_id: string | null
          house_id: string | null
          room_id: string | null
          payload_sha256: string | null
          attempt_count: number | null
          lease_token: string | null
          lease_until: string | null
          http_status: number | null
          http_body: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          message_id?: string
          owner_key?: string
          fact_type?: string
          payload?: Json
          idempotency_key?: string
          status?: string
          attempts?: number
          next_attempt_at?: string | null
          last_error?: string | null
          event_id?: string
          source?: string
          event_type?: string
          source_record_id?: string
          source_revision?: string
          auth_user_id?: string
          house_id?: string
          room_id?: string
          payload_sha256?: string
          attempt_count?: number
          lease_token?: string
          lease_until?: string | null
          http_status?: number
          http_body?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          message_id?: string
          owner_key?: string
          fact_type?: string
          payload?: Json
          idempotency_key?: string
          status?: string
          attempts?: number
          next_attempt_at?: string | null
          last_error?: string | null
          event_id?: string
          source?: string
          event_type?: string
          source_record_id?: string
          source_revision?: string
          auth_user_id?: string
          house_id?: string
          room_id?: string
          payload_sha256?: string
          attempt_count?: number
          lease_token?: string
          lease_until?: string | null
          http_status?: number
          http_body?: string
          created_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corenull_message_outbox_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      corenull_houses: {
              Row: {
                created_at: string | null
                description: string | null
                id: string
                owner_key: string | null
                primary_language: string
                slug: string | null
                title: string | null
                updated_at: string | null
                avatar_url: string | null
                yard_image_url: string | null
                living_image_url: string | null
                yard_image_position: Json | null
                living_image_position: Json | null
              }
              Insert: {
                created_at?: string | null
                description?: string | null
                id?: string
                owner_key?: string | null
                primary_language?: string
                slug?: string | null
                title?: string | null
                updated_at?: string | null
                avatar_url?: string | null
                yard_image_url?: string | null
                living_image_url?: string | null
                yard_image_position?: Json | null
                living_image_position?: Json | null
              }
              Update: {
                created_at?: string | null
                description?: string | null
                id?: string
                owner_key?: string | null
                primary_language?: string
                slug?: string | null
                title?: string | null
                updated_at?: string | null
                avatar_url?: string | null
                yard_image_url?: string | null
                living_image_url?: string | null
                yard_image_position?: Json | null
                living_image_position?: Json | null
              }
              Relationships: []
            }
      corenull_invite_tokens: {
        Row: {
          created_at: string | null
          created_by: string
          expired_at: string
          house_id: string
          id: string
          invite_token: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          expired_at: string
          house_id: string
          id?: string
          invite_token: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          expired_at?: string
          house_id?: string
          id?: string
          invite_token?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
                  {
                    foreignKeyName: "corenull_invite_tokens_house_id_fkey"
                    columns: ["house_id"]
                    isOneToOne: false
                    referencedRelation: "corenull_houses"
                    referencedColumns: ["id"]
                  },
                ]
              }
              corenull_neighbors: {
                Row: {
                  created_at: string | null
                  house_a_id: string
                  house_b_id: string
                  id: string
                  responded_at: string | null
                  status: string
                }
                Insert: {
                  created_at?: string | null
                  house_a_id: string
                  house_b_id: string
                  id?: string
                  responded_at?: string | null
                  status?: string
                }
                Update: {
                  created_at?: string | null
                  house_a_id?: string
                  house_b_id?: string
                  id?: string
                  responded_at?: string | null
                  status?: string
                }
                Relationships: [
                  {
                    foreignKeyName: "corenull_neighbors_house_a_id_fkey"
                    columns: ["house_a_id"]
                    isOneToOne: false
                    referencedRelation: "corenull_houses"
                    referencedColumns: ["id"]
                  },
                  {
                    foreignKeyName: "corenull_neighbors_house_b_id_fkey"
                    columns: ["house_b_id"]
                    isOneToOne: false
                    referencedRelation: "corenull_houses"
                    referencedColumns: ["id"]
                  },
                ]
              }
              corenull_rooms: {
        Row: {
          bloom_date: string | null
          created_at: string | null
          description: string | null
          house_id: string
          id: string
          room_name: string | null
          room_type: string
          seed_mode: boolean
          slug: string | null
          updated_at: string | null
          visibility: string
        }
        Insert: {
          bloom_date?: string | null
          created_at?: string | null
          description?: string | null
          house_id: string
          id?: string
          room_name?: string | null
          room_type: string
          seed_mode?: boolean
          slug?: string | null
          updated_at?: string | null
          visibility?: string
        }
        Update: {
          bloom_date?: string | null
          created_at?: string | null
          description?: string | null
          house_id?: string
          id?: string
          room_name?: string | null
          room_type?: string
          seed_mode?: boolean
          slug?: string | null
          updated_at?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "corenull_rooms_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "corenull_houses"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          ai_probability: number | null
          ai_risk: string | null
          ai_sentiment: string | null
          channel: string | null
          contract_probability: number | null
          created_at: string | null
          id: number
          language: string | null
          name: string | null
          nationality: string | null
          next_action: string | null
          next_action_date: string | null
          phone: string | null
          priority_rank: number | null
          score: number | null
          stage: string | null
          status: string | null
          user_id: string | null
        }
        Insert: {
          ai_probability?: number | null
          ai_risk?: string | null
          ai_sentiment?: string | null
          channel?: string | null
          contract_probability?: number | null
          created_at?: string | null
          id?: number
          language?: string | null
          name?: string | null
          nationality?: string | null
          next_action?: string | null
          next_action_date?: string | null
          phone?: string | null
          priority_rank?: number | null
          score?: number | null
          stage?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          ai_probability?: number | null
          ai_risk?: string | null
          ai_sentiment?: string | null
          channel?: string | null
          contract_probability?: number | null
          created_at?: string | null
          id?: number
          language?: string | null
          name?: string | null
          nationality?: string | null
          next_action?: string | null
          next_action_date?: string | null
          phone?: string | null
          priority_rank?: number | null
          score?: number | null
          stage?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      debug_traces: {
        Row: {
          created_at: string | null
          error: Json | null
          latency: number | null
          module: string | null
          stage: string | null
          traceid: string | null
        }
        Insert: {
          created_at?: string | null
          error?: Json | null
          latency?: number | null
          module?: string | null
          stage?: string | null
          traceid?: string | null
        }
        Update: {
          created_at?: string | null
          error?: Json | null
          latency?: number | null
          module?: string | null
          stage?: string | null
          traceid?: string | null
        }
        Relationships: []
      }
      dev_contexts: {
        Row: {
          action_reasoning: string | null
          architecture: string | null
          code_context: string | null
          completed_tasks: Json | null
          created_at: string | null
          current_problems: string | null
          decisions: string | null
          dependencies: string | null
          health_score: number | null
          id: string
          key_files: Json | null
          knowledge: string[] | null
          last_idea_summary: string | null
          last_task: string | null
          next_action: string | null
          next_tasks: Json | null
          phase: string | null
          project_id: string
          stack: string | null
          status: Json | null
          summary: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          action_reasoning?: string | null
          architecture?: string | null
          code_context?: string | null
          completed_tasks?: Json | null
          created_at?: string | null
          current_problems?: string | null
          decisions?: string | null
          dependencies?: string | null
          health_score?: number | null
          id?: string
          key_files?: Json | null
          knowledge?: string[] | null
          last_idea_summary?: string | null
          last_task?: string | null
          next_action?: string | null
          next_tasks?: Json | null
          phase?: string | null
          project_id: string
          stack?: string | null
          status?: Json | null
          summary?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          action_reasoning?: string | null
          architecture?: string | null
          code_context?: string | null
          completed_tasks?: Json | null
          created_at?: string | null
          current_problems?: string | null
          decisions?: string | null
          dependencies?: string | null
          health_score?: number | null
          id?: string
          key_files?: Json | null
          knowledge?: string[] | null
          last_idea_summary?: string | null
          last_task?: string | null
          next_action?: string | null
          next_tasks?: Json | null
          phase?: string | null
          project_id?: string
          stack?: string | null
          status?: Json | null
          summary?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      documents: {
        Row: {
          content: string
          created_at: string | null
          doc_type: string | null
          id: string
          project_id: string
          title: string
          user_id: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          doc_type?: string | null
          id?: string
          project_id: string
          title: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          doc_type?: string | null
          id?: string
          project_id?: string
          title?: string
          user_id?: string | null
        }
        Relationships: []
      }
      emotion_analysis_logs: {
        Row: {
          created_at: string | null
          emotion_score: number | null
          id: string
          message_id: string | null
          room_id: string | null
        }
        Insert: {
          created_at?: string | null
          emotion_score?: number | null
          id?: string
          message_id?: string | null
          room_id?: string | null
        }
        Update: {
          created_at?: string | null
          emotion_score?: number | null
          id?: string
          message_id?: string | null
          room_id?: string | null
        }
        Relationships: []
      }
      error_logs: {
        Row: {
          created_at: string | null
          env: string | null
          error_type: string
          id: string
          message: string | null
          service: string
          url: string | null
        }
        Insert: {
          created_at?: string | null
          env?: string | null
          error_type: string
          id?: string
          message?: string | null
          service: string
          url?: string | null
        }
        Update: {
          created_at?: string | null
          env?: string | null
          error_type?: string
          id?: string
          message?: string | null
          service?: string
          url?: string | null
        }
        Relationships: []
      }
      followups: {
        Row: {
          created_at: string | null
          customer_id: number | null
          id: number
          scheduled_at: string | null
          sent: boolean | null
          status: string | null
        }
        Insert: {
          created_at?: string | null
          customer_id?: number | null
          id?: number
          scheduled_at?: string | null
          sent?: boolean | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: number | null
          id?: number
          scheduled_at?: string | null
          sent?: boolean | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "followups_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      hajunai_conversations: {
        Row: {
          confidence: number | null
          connections: string[] | null
          created_at: string | null
          id: string
          keywords: string[] | null
          knowledge_type: string | null
          meta: Json | null
          observed_at: string | null
          original_message: string
          person_id: string | null
          project_id: string | null
          source_ai: string
          source_core: string | null
          summary: string | null
        }
        Insert: {
          confidence?: number | null
          connections?: string[] | null
          created_at?: string | null
          id?: string
          keywords?: string[] | null
          knowledge_type?: string | null
          meta?: Json | null
          observed_at?: string | null
          original_message: string
          person_id?: string | null
          project_id?: string | null
          source_ai: string
          source_core?: string | null
          summary?: string | null
        }
        Update: {
          confidence?: number | null
          connections?: string[] | null
          created_at?: string | null
          id?: string
          keywords?: string[] | null
          knowledge_type?: string | null
          meta?: Json | null
          observed_at?: string | null
          original_message?: string
          person_id?: string | null
          project_id?: string | null
          source_ai?: string
          source_core?: string | null
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hajunai_conversations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      hajunai_logs: {
        Row: {
          context_link: string | null
          created_at: string | null
          id: string
          last_task: string
          notion_page_id: string | null
          problems: string | null
          project: string
          solution: string | null
          status: string | null
          synced_to_notion: boolean | null
          tags: string[] | null
          updated_at: string | null
        }
        Insert: {
          context_link?: string | null
          created_at?: string | null
          id?: string
          last_task: string
          notion_page_id?: string | null
          problems?: string | null
          project: string
          solution?: string | null
          status?: string | null
          synced_to_notion?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Update: {
          context_link?: string | null
          created_at?: string | null
          id?: string
          last_task?: string
          notion_page_id?: string | null
          problems?: string | null
          project?: string
          solution?: string | null
          status?: string | null
          synced_to_notion?: boolean | null
          tags?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      house_members: {
        Row: {
          device_id: string
          house_id: string
          id: string
          joined_at: string | null
          nickname: string | null
          role: string | null
        }
        Insert: {
          device_id: string
          house_id: string
          id?: string
          joined_at?: string | null
          nickname?: string | null
          role?: string | null
        }
        Update: {
          device_id?: string
          house_id?: string
          id?: string
          joined_at?: string | null
          nickname?: string | null
          role?: string | null
        }
        Relationships: []
      }
      hub_activities: {
        Row: {
          action_type: string
          entity_id: string | null
          id: string
          meta: Json | null
          occurred_at: string | null
        }
        Insert: {
          action_type: string
          entity_id?: string | null
          id?: string
          meta?: Json | null
          occurred_at?: string | null
        }
        Update: {
          action_type?: string
          entity_id?: string | null
          id?: string
          meta?: Json | null
          occurred_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hub_activities_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "hub_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_entities: {
        Row: {
          context_id: string
          context_type: string
          created_at: string | null
          id: string
          label: string | null
          meta: Json | null
        }
        Insert: {
          context_id: string
          context_type: string
          created_at?: string | null
          id?: string
          label?: string | null
          meta?: Json | null
        }
        Update: {
          context_id?: string
          context_type?: string
          created_at?: string | null
          id?: string
          label?: string | null
          meta?: Json | null
        }
        Relationships: []
      }
      hub_signals: {
        Row: {
          action_rec: string | null
          action_type: string
          created_at: string | null
          entity_id: string | null
          id: string
          signal_type: string
          status: string | null
        }
        Insert: {
          action_rec?: string | null
          action_type: string
          created_at?: string | null
          entity_id?: string | null
          id?: string
          signal_type: string
          status?: string | null
        }
        Update: {
          action_rec?: string | null
          action_type?: string
          created_at?: string | null
          entity_id?: string | null
          id?: string
          signal_type?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hub_signals_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "hub_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      ideas: {
        Row: {
          content: string
          created_at: string
          id: string
          project_id: string
          status: string
          tags: string[] | null
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          project_id: string
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          status?: string
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ideas_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "contexts"
            referencedColumns: ["project_id"]
          },
        ]
      }
      leads: {
        Row: {
          age: number | null
          budget: string | null
          chat_started: boolean | null
          client_id: string | null
          concerns: string | null
          converted: boolean | null
          country: string | null
          created_at: string | null
          id: string
          intent: number | null
          name: string | null
          paid: boolean | null
          phone: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          age?: number | null
          budget?: string | null
          chat_started?: boolean | null
          client_id?: string | null
          concerns?: string | null
          converted?: boolean | null
          country?: string | null
          created_at?: string | null
          id?: string
          intent?: number | null
          name?: string | null
          paid?: boolean | null
          phone?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          age?: number | null
          budget?: string | null
          chat_started?: boolean | null
          client_id?: string | null
          concerns?: string | null
          converted?: boolean | null
          country?: string | null
          created_at?: string | null
          id?: string
          intent?: number | null
          name?: string | null
          paid?: boolean | null
          phone?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      logs: {
        Row: {
          answer_vi: string | null
          created_at: string | null
          customer_id: number | null
          id: number
          question_ko: string | null
        }
        Insert: {
          answer_vi?: string | null
          created_at?: string | null
          customer_id?: number | null
          id?: number
          question_ko?: string | null
        }
        Update: {
          answer_vi?: string | null
          created_at?: string | null
          customer_id?: number | null
          id?: number
          question_ko?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "logs_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          device_id: string | null
          harvested_at: string | null
          house_id: string | null
          id: string
          language: string | null
          meta: Json
          owner_key: string | null
          relations: Json
          room_id: string | null
          translated_ko: string | null
          translation_status: string | null
          translations: Json | null
          type: string
          user_id: string | null
        }
        Insert: {
          content?: string
          created_at?: string | null
          device_id?: string | null
          harvested_at?: string | null
          house_id?: string | null
          id?: string
          language?: string | null
          meta?: Json
          owner_key?: string | null
          relations?: Json
          room_id?: string | null
          translated_ko?: string | null
          translation_status?: string | null
          translations?: Json | null
          type?: string
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          device_id?: string | null
          harvested_at?: string | null
          house_id?: string | null
          id?: string
          language?: string | null
          meta?: Json
          owner_key?: string | null
          relations?: Json
          room_id?: string | null
          translated_ko?: string | null
          translation_status?: string | null
          translations?: Json | null
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "corenull_houses"
            referencedColumns: ["id"]
          },
        ]
      }
      mind_logs: {
        Row: {
          created_at: string | null
          id: number
          issue: string | null
          next_action: string
          project_id: string
          state: string
          summary: string
        }
        Insert: {
          created_at?: string | null
          id?: number
          issue?: string | null
          next_action: string
          project_id: string
          state: string
          summary: string
        }
        Update: {
          created_at?: string | null
          id?: number
          issue?: string | null
          next_action?: string
          project_id?: string
          state?: string
          summary?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          id: string
          invite_code: string
          username: string | null
        }
        Insert: {
          created_at?: string | null
          id: string
          invite_code: string
          username?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          invite_code?: string
          username?: string | null
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      realtime_messages: {
        Row: {
          ai_source: string | null
          content: string | null
          created_at: string | null
          id: string
          project_id: string | null
          role: string
        }
        Insert: {
          ai_source?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          project_id?: string | null
          role: string
        }
        Update: {
          ai_source?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          project_id?: string | null
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      room_members: {
        Row: {
          id: string
          joined_at: string | null
          role: string | null
          room_id: string | null
          user_id: string | null
        }
        Insert: {
          id?: string
          joined_at?: string | null
          role?: string | null
          room_id?: string | null
          user_id?: string | null
        }
        Update: {
          id?: string
          joined_at?: string | null
          role?: string | null
          room_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      schedules: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_done: boolean | null
          schedule_date: string
          title: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_done?: boolean | null
          schedule_date: string
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_done?: boolean | null
          schedule_date?: string
          title?: string
        }
        Relationships: []
      }
      shark_memories: {
        Row: {
          content: string
          created_at: string | null
          doc_type: string
          id: string
          title: string
          updated_at: string | null
          version: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          doc_type: string
          id?: string
          title: string
          updated_at?: string | null
          version?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          doc_type?: string
          id?: string
          title?: string
          updated_at?: string | null
          version?: string | null
        }
        Relationships: []
      }
      space_members: {
        Row: {
          id: string
          joined_at: string | null
          role: string | null
          space_id: string | null
          user_id: string | null
        }
        Insert: {
          id?: string
          joined_at?: string | null
          role?: string | null
          space_id?: string | null
          user_id?: string | null
        }
        Update: {
          id?: string
          joined_at?: string | null
          role?: string | null
          space_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      spaces: {
        Row: {
          created_at: string | null
          id: string
          room_id: string | null
          space_type: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          room_id?: string | null
          space_type?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          room_id?: string | null
          space_type?: string | null
        }
        Relationships: []
      }
      supported_locales: {
        Row: {
          code: string
          created_at: string
          is_active: boolean
          name_ko: string
          name_local: string
        }
        Insert: {
          code: string
          created_at?: string
          is_active?: boolean
          name_ko: string
          name_local: string
        }
        Update: {
          code?: string
          created_at?: string
          is_active?: boolean
          name_ko?: string
          name_local?: string
        }
        Relationships: []
      }
      tb_dictionary: {
        Row: {
          created_at: string | null
          hue_vi: string | null
          id: string
          meaning_kr: string | null
          mekong_vi: string | null
          southern_vi: string | null
          standard_vi: string | null
          type: string | null
        }
        Insert: {
          created_at?: string | null
          hue_vi?: string | null
          id?: string
          meaning_kr?: string | null
          mekong_vi?: string | null
          southern_vi?: string | null
          standard_vi?: string | null
          type?: string | null
        }
        Update: {
          created_at?: string | null
          hue_vi?: string | null
          id?: string
          meaning_kr?: string | null
          mekong_vi?: string | null
          southern_vi?: string | null
          standard_vi?: string | null
          type?: string | null
        }
        Relationships: []
      }
      tb_trans_logs: {
        Row: {
          asset_group_id: string | null
          conflict_count: number | null
          context_category: string | null
          created_at: string | null
          cultural_notes: Json | null
          detected_dialect: Database["public"]["Enums"]["dialect_type"] | null
          direction: string | null
          emotion: string | null
          emotion_score: number | null
          final_dialect: string | null
          id: string
          intent: Database["public"]["Enums"]["intent_type"] | null
          intent_conf: string | null
          is_cultural_adjusted: boolean | null
          is_southern: boolean | null
          keywords: Json | null
          marriage_type: string | null
          meaning_score: number | null
          partner_device_id: string | null
          risk_score: number | null
          session_id: string | null
          source_text: string
          southern_vi: string | null
          standard_vi: string | null
          trace_id: string | null
          user_id: string | null
        }
        Insert: {
          asset_group_id?: string | null
          conflict_count?: number | null
          context_category?: string | null
          created_at?: string | null
          cultural_notes?: Json | null
          detected_dialect?: Database["public"]["Enums"]["dialect_type"] | null
          direction?: string | null
          emotion?: string | null
          emotion_score?: number | null
          final_dialect?: string | null
          id?: string
          intent?: Database["public"]["Enums"]["intent_type"] | null
          intent_conf?: string | null
          is_cultural_adjusted?: boolean | null
          is_southern?: boolean | null
          keywords?: Json | null
          marriage_type?: string | null
          meaning_score?: number | null
          partner_device_id?: string | null
          risk_score?: number | null
          session_id?: string | null
          source_text: string
          southern_vi?: string | null
          standard_vi?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Update: {
          asset_group_id?: string | null
          conflict_count?: number | null
          context_category?: string | null
          created_at?: string | null
          cultural_notes?: Json | null
          detected_dialect?: Database["public"]["Enums"]["dialect_type"] | null
          direction?: string | null
          emotion?: string | null
          emotion_score?: number | null
          final_dialect?: string | null
          id?: string
          intent?: Database["public"]["Enums"]["intent_type"] | null
          intent_conf?: string | null
          is_cultural_adjusted?: boolean | null
          is_southern?: boolean | null
          keywords?: Json | null
          marriage_type?: string | null
          meaning_score?: number | null
          partner_device_id?: string | null
          risk_score?: number | null
          session_id?: string | null
          source_text?: string
          southern_vi?: string | null
          standard_vi?: string | null
          trace_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      tp_conflicts: {
        Row: {
          conflict_type: string | null
          created_at: string | null
          id: string
          meaning_en: string | null
          meaning_ko: string | null
          meaning_northern: string | null
          meaning_southern: string | null
          note: string | null
          part_of_speech: string | null
          severity: string | null
          word: string
        }
        Insert: {
          conflict_type?: string | null
          created_at?: string | null
          id?: string
          meaning_en?: string | null
          meaning_ko?: string | null
          meaning_northern?: string | null
          meaning_southern?: string | null
          note?: string | null
          part_of_speech?: string | null
          severity?: string | null
          word: string
        }
        Update: {
          conflict_type?: string | null
          created_at?: string | null
          id?: string
          meaning_en?: string | null
          meaning_ko?: string | null
          meaning_northern?: string | null
          meaning_southern?: string | null
          note?: string | null
          part_of_speech?: string | null
          severity?: string | null
          word?: string
        }
        Relationships: []
      }
      tp_translations: {
        Row: {
          audio_hue: string | null
          audio_mekong: string | null
          audio_southern: string | null
          audio_standard: string | null
          category_main: string | null
          category_sub: string | null
          conflict_weight: number | null
          conversion_rule: string | null
          created_at: string | null
          dialect: Database["public"]["Enums"]["dialect_type"] | null
          emotion_score: number | null
          entry_type: string | null
          example_northern: string | null
          example_southern: string | null
          formality_level: string | null
          frequency: number | null
          generation: string | null
          hue_word: string | null
          id: string
          meaning_en: string | null
          meaning_ko: string
          mekong_word: string | null
          notes: string | null
          part_of_speech: string | null
          pronunciation_diff: string | null
          region: string | null
          source: string
          southern_word: string
          standard_word: string
          status: string
        }
        Insert: {
          audio_hue?: string | null
          audio_mekong?: string | null
          audio_southern?: string | null
          audio_standard?: string | null
          category_main?: string | null
          category_sub?: string | null
          conflict_weight?: number | null
          conversion_rule?: string | null
          created_at?: string | null
          dialect?: Database["public"]["Enums"]["dialect_type"] | null
          emotion_score?: number | null
          entry_type?: string | null
          example_northern?: string | null
          example_southern?: string | null
          formality_level?: string | null
          frequency?: number | null
          generation?: string | null
          hue_word?: string | null
          id?: string
          meaning_en?: string | null
          meaning_ko: string
          mekong_word?: string | null
          notes?: string | null
          part_of_speech?: string | null
          pronunciation_diff?: string | null
          region?: string | null
          source?: string
          southern_word: string
          standard_word: string
          status?: string
        }
        Update: {
          audio_hue?: string | null
          audio_mekong?: string | null
          audio_southern?: string | null
          audio_standard?: string | null
          category_main?: string | null
          category_sub?: string | null
          conflict_weight?: number | null
          conversion_rule?: string | null
          created_at?: string | null
          dialect?: Database["public"]["Enums"]["dialect_type"] | null
          emotion_score?: number | null
          entry_type?: string | null
          example_northern?: string | null
          example_southern?: string | null
          formality_level?: string | null
          frequency?: number | null
          generation?: string | null
          hue_word?: string | null
          id?: string
          meaning_en?: string | null
          meaning_ko?: string
          mekong_word?: string | null
          notes?: string | null
          part_of_speech?: string | null
          pronunciation_diff?: string | null
          region?: string | null
          source?: string
          southern_word?: string
          standard_word?: string
          status?: string
        }
        Relationships: []
      }
      translation_logs: {
        Row: {
          conflict_detected: boolean | null
          created_at: string | null
          emotion_score: number | null
          engine_used: string
          id: string
          input_text: string
          output_text: string
          source_locale: string | null
          target_locale: string | null
          user_id: string | null
        }
        Insert: {
          conflict_detected?: boolean | null
          created_at?: string | null
          emotion_score?: number | null
          engine_used: string
          id?: string
          input_text: string
          output_text: string
          source_locale?: string | null
          target_locale?: string | null
          user_id?: string | null
        }
        Update: {
          conflict_detected?: boolean | null
          created_at?: string | null
          emotion_score?: number | null
          engine_used?: string
          id?: string
          input_text?: string
          output_text?: string
          source_locale?: string | null
          target_locale?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      user_vocabulary: {
        Row: {
          created_at: string | null
          id: string
          is_bookmarked: boolean | null
          learn_status: string | null
          meaning_kr: string | null
          memo: string | null
          review_at: string | null
          source_session_id: string | null
          trans_id: string | null
          user_id: string
          word: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_bookmarked?: boolean | null
          learn_status?: string | null
          meaning_kr?: string | null
          memo?: string | null
          review_at?: string | null
          source_session_id?: string | null
          trans_id?: string | null
          user_id: string
          word: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_bookmarked?: boolean | null
          learn_status?: string | null
          meaning_kr?: string | null
          memo?: string | null
          review_at?: string | null
          source_session_id?: string | null
          trans_id?: string | null
          user_id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_vocabulary_trans_id_fkey"
            columns: ["trans_id"]
            isOneToOne: false
            referencedRelation: "tp_translations"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string | null
          id: string
          invite_code: string
          username: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          invite_code: string
          username?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          invite_code?: string
          username?: string | null
        }
        Relationships: []
      }
      visit_logs: {
        Row: {
          created_at: string | null
          device_id: string | null
          house_id: string | null
          id: string
          invited_by: string | null
          ref: string | null
          room_id: string | null
        }
        Insert: {
          created_at?: string | null
          device_id?: string | null
          house_id?: string | null
          id?: string
          invited_by?: string | null
          ref?: string | null
          room_id?: string | null
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          house_id?: string | null
          id?: string
          invited_by?: string | null
          ref?: string | null
          room_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      conversion_stats: {
        Row: {
          count: number | null
          status: string | null
        }
        Relationships: []
      }
      corehub_insurance_dashboard: {
        Row: {
          last_activity: string | null
          lead_count: number | null
          success_count: number | null
          total_customers: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      approve_translation: {
        Args: {
          p_entry_type: string
          p_meaning_ko: string
          p_standard_word: string
        }
        Returns: Json
      }
      auto_save_translation: {
        Args: {
          p_entry_type?: string
          p_meaning_ko: string
          p_standard_word: string
        }
        Returns: Json
      }
      calc_customer_score: { Args: { p_status: string }; Returns: number }
      calc_customer_stage: { Args: { p_score: number }; Returns: string }
      calc_next_action: { Args: { p_status: string }; Returns: string }
      calc_next_action_date: { Args: { p_status: string }; Returns: string }
      create_customer_with_ai: {
        Args: { p_lang: string; p_name: string; p_phone: string }
        Returns: undefined
      }
      generate_invite_code: { Args: never; Returns: string }
      get_recontact_targets: {
        Args: { p_user_id: string }
        Returns: {
          customer_id: string
          last_contact_at: string
          name: string
          phone: string
        }[]
      }
      pgroonga_command:
        | { Args: { groongacommand: string }; Returns: string }
        | {
            Args: { arguments: string[]; groongacommand: string }
            Returns: string
          }
      pgroonga_command_escape_value: {
        Args: { value: string }
        Returns: string
      }
      pgroonga_condition: {
        Args: {
          column_name?: string
          fuzzy_max_distance_ratio?: number
          index_name?: string
          query?: string
          schema_name?: string
          scorers?: string[]
          weights?: number[]
        }
        Returns: Database["public"]["CompositeTypes"]["pgroonga_condition"]
        SetofOptions: {
          from: "*"
          to: "pgroonga_condition"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pgroonga_equal_query_text_array: {
        Args: { query: string; targets: string[] }
        Returns: boolean
      }
      pgroonga_equal_query_text_array_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              targets: string[]
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              targets: string[]
            }
            Returns: boolean
          }
      pgroonga_equal_query_varchar_array: {
        Args: { query: string; targets: string[] }
        Returns: boolean
      }
      pgroonga_equal_query_varchar_array_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              targets: string[]
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              targets: string[]
            }
            Returns: boolean
          }
      pgroonga_equal_text: {
        Args: { other: string; target: string }
        Returns: boolean
      }
      pgroonga_equal_text_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_equal_varchar: {
        Args: { other: string; target: string }
        Returns: boolean
      }
      pgroonga_equal_varchar_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_escape:
        | {
            Args: { value: number }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: boolean }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: number }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: number }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: number }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: number }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { special_characters: string; value: string }
            Returns: string
          }
        | {
            Args: { value: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { value: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.pgroonga_escape(value => bool), public.pgroonga_escape(value => int8), public.pgroonga_escape(value => int2), public.pgroonga_escape(value => int4), public.pgroonga_escape(value => text), public.pgroonga_escape(value => float4), public.pgroonga_escape(value => float8), public.pgroonga_escape(value => timestamp), public.pgroonga_escape(value => timestamptz). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      pgroonga_flush: { Args: { indexname: unknown }; Returns: boolean }
      pgroonga_highlight_html:
        | { Args: { keywords: string[]; target: string }; Returns: string }
        | {
            Args: { indexname: unknown; keywords: string[]; target: string }
            Returns: string
          }
        | { Args: { keywords: string[]; targets: string[] }; Returns: string[] }
        | {
            Args: { indexname: unknown; keywords: string[]; targets: string[] }
            Returns: string[]
          }
      pgroonga_index_column_name:
        | { Args: { columnindex: number; indexname: unknown }; Returns: string }
        | { Args: { columnname: string; indexname: unknown }; Returns: string }
      pgroonga_is_writable: { Args: never; Returns: boolean }
      pgroonga_list_broken_indexes: { Args: never; Returns: string[] }
      pgroonga_list_lagged_indexes: { Args: never; Returns: string[] }
      pgroonga_match_positions_byte:
        | { Args: { keywords: string[]; target: string }; Returns: number[] }
        | {
            Args: { indexname: unknown; keywords: string[]; target: string }
            Returns: number[]
          }
      pgroonga_match_positions_character:
        | { Args: { keywords: string[]; target: string }; Returns: number[] }
        | {
            Args: { indexname: unknown; keywords: string[]; target: string }
            Returns: number[]
          }
      pgroonga_match_term:
        | { Args: { target: string; term: string }; Returns: boolean }
        | { Args: { target: string[]; term: string }; Returns: boolean }
        | { Args: { target: string; term: string }; Returns: boolean }
        | { Args: { target: string[]; term: string }; Returns: boolean }
      pgroonga_match_text_array_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string[]
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string[]
            }
            Returns: boolean
          }
      pgroonga_match_text_array_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          target: string[]
        }
        Returns: boolean
      }
      pgroonga_match_text_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_match_text_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          target: string
        }
        Returns: boolean
      }
      pgroonga_match_varchar_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_match_varchar_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          target: string
        }
        Returns: boolean
      }
      pgroonga_normalize:
        | { Args: { target: string }; Returns: string }
        | { Args: { normalizername: string; target: string }; Returns: string }
      pgroonga_prefix_varchar_condition:
        | {
            Args: {
              conditoin: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              conditoin: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_query_escape: { Args: { query: string }; Returns: string }
      pgroonga_query_expand: {
        Args: {
          query: string
          synonymscolumnname: string
          tablename: unknown
          termcolumnname: string
        }
        Returns: string
      }
      pgroonga_query_extract_keywords: {
        Args: { index_name?: string; query: string }
        Returns: string[]
      }
      pgroonga_query_text_array_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              targets: string[]
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              targets: string[]
            }
            Returns: boolean
          }
      pgroonga_query_text_array_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          targets: string[]
        }
        Returns: boolean
      }
      pgroonga_query_text_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_query_text_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          target: string
        }
        Returns: boolean
      }
      pgroonga_query_varchar_condition:
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_condition"]
              target: string
            }
            Returns: boolean
          }
        | {
            Args: {
              condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition"]
              target: string
            }
            Returns: boolean
          }
      pgroonga_query_varchar_condition_with_scorers: {
        Args: {
          condition: Database["public"]["CompositeTypes"]["pgroonga_full_text_search_condition_with_scorers"]
          target: string
        }
        Returns: boolean
      }
      pgroonga_regexp_text_array: {
        Args: { pattern: string; targets: string[] }
        Returns: boolean
      }
      pgroonga_regexp_text_array_condition: {
        Args: {
          pattern: Database["public"]["CompositeTypes"]["pgroonga_condition"]
          targets: string[]
        }
        Returns: boolean
      }
      pgroonga_result_to_jsonb_objects: {
        Args: { result: Json }
        Returns: Json
      }
      pgroonga_result_to_recordset: {
        Args: { result: Json }
        Returns: Record<string, unknown>[]
      }
      pgroonga_score:
        | { Args: { row: Record<string, unknown> }; Returns: number }
        | { Args: { ctid: unknown; tableoid: unknown }; Returns: number }
      pgroonga_set_writable: {
        Args: { newwritable: boolean }
        Returns: boolean
      }
      pgroonga_snippet_html: {
        Args: { keywords: string[]; target: string; width?: number }
        Returns: string[]
      }
      pgroonga_table_name: { Args: { indexname: unknown }; Returns: string }
      pgroonga_tokenize: {
        Args: { options: string[]; target: string }
        Returns: Json[]
      }
      pgroonga_vacuum: { Args: never; Returns: boolean }
      pgroonga_wal_apply:
        | { Args: never; Returns: number }
        | { Args: { indexname: unknown }; Returns: number }
      pgroonga_wal_set_applied_position:
        | { Args: never; Returns: boolean }
        | { Args: { block: number; offset: number }; Returns: boolean }
        | { Args: { indexname: unknown }; Returns: boolean }
        | {
            Args: { block: number; indexname: unknown; offset: number }
            Returns: boolean
          }
      pgroonga_wal_status: {
        Args: never
        Returns: {
          current_block: number
          current_offset: number
          current_size: number
          last_block: number
          last_offset: number
          last_size: number
          name: string
          oid: unknown
        }[]
      }
      pgroonga_wal_truncate:
        | { Args: never; Returns: number }
        | { Args: { indexname: unknown }; Returns: number }
      process_voca_command: {
        Args: { input_text: string; token: string }
        Returns: Json
      }
      update_customer_ai_score: {
        Args: { p_customer_id: number }
        Returns: undefined
      }
      update_customer_status:
        | {
            Args: { p_customer_id: number; p_status: string }
            Returns: undefined
          }
        | {
            Args: {
              p_ai_probability?: number
              p_ai_risk?: string
              p_ai_sentiment?: string
              p_customer_id: number
              p_memo?: string
              p_status: string
            }
            Returns: undefined
          }
    }
    Enums: {
      dialect_type: "north" | "south" | "neutral" | "unknown"
      intent_type: "NEUTRAL" | "COMPLAINT" | "THREAT" | "AFFECTION" | "REQUEST"
      order_status: "PENDING" | "CONFIRMED" | "SHIPPED" | "CANCELLED"
      payment_status: "PENDING" | "SUCCESS" | "FAIL" | "REFUND"
      service_category: "SUPPORT" | "TRANSLATE" | "COMMERCE_ORDER" | "PREMIUM"
      user_role: "ADMIN" | "B2B" | "GUEST"
    }
    CompositeTypes: {
      pgroonga_condition: {
        query: string | null
        weigths: number[] | null
        scorers: string[] | null
        schema_name: string | null
        index_name: string | null
        column_name: string | null
        fuzzy_max_distance_ratio: number | null
      }
      pgroonga_full_text_search_condition: {
        query: string | null
        weigths: number[] | null
        indexname: string | null
      }
      pgroonga_full_text_search_condition_with_scorers: {
        query: string | null
        weigths: number[] | null
        scorers: string[] | null
        indexname: string | null
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      dialect_type: ["north", "south", "neutral", "unknown"],
      intent_type: ["NEUTRAL", "COMPLAINT", "THREAT", "AFFECTION", "REQUEST"],
      order_status: ["PENDING", "CONFIRMED", "SHIPPED", "CANCELLED"],
      payment_status: ["PENDING", "SUCCESS", "FAIL", "REFUND"],
      service_category: ["SUPPORT", "TRANSLATE", "COMMERCE_ORDER", "PREMIUM"],
      user_role: ["ADMIN", "B2B", "GUEST"],
    },
  },
} as const
