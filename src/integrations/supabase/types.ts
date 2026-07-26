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
      access_logs: {
        Row: {
          accessed_at: string
          action: string
          id: string
          ip_address: string | null
          patient_id: string
          share_link_id: string | null
          user_agent: string | null
        }
        Insert: {
          accessed_at?: string
          action?: string
          id?: string
          ip_address?: string | null
          patient_id: string
          share_link_id?: string | null
          user_agent?: string | null
        }
        Update: {
          accessed_at?: string
          action?: string
          id?: string
          ip_address?: string | null
          patient_id?: string
          share_link_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "access_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "access_logs_share_link_id_fkey"
            columns: ["share_link_id"]
            isOneToOne: false
            referencedRelation: "share_links"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_bookmarks: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          icon_url: string | null
          id: string
          is_pinned: boolean | null
          last_visited_at: string | null
          name: string
          tags: string[] | null
          updated_at: string
          url: string
          user_id: string
          visit_count: number | null
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          icon_url?: string | null
          id?: string
          is_pinned?: boolean | null
          last_visited_at?: string | null
          name: string
          tags?: string[] | null
          updated_at?: string
          url: string
          user_id: string
          visit_count?: number | null
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          icon_url?: string | null
          id?: string
          is_pinned?: boolean | null
          last_visited_at?: string | null
          name?: string
          tags?: string[] | null
          updated_at?: string
          url?: string
          user_id?: string
          visit_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_bookmarks_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "bookmark_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_servers: {
        Row: {
          cpu_usage: number | null
          created_at: string
          description: string | null
          disk_usage: number | null
          display_order: number | null
          icon_url: string | null
          id: string
          ip_address: string | null
          is_favorite: boolean | null
          last_checked_at: string | null
          memory_usage: number | null
          name: string
          notes: string | null
          os: string | null
          port: string | null
          protocol: string | null
          server_type: string | null
          status: string | null
          updated_at: string
          url: string
          user_id: string
        }
        Insert: {
          cpu_usage?: number | null
          created_at?: string
          description?: string | null
          disk_usage?: number | null
          display_order?: number | null
          icon_url?: string | null
          id?: string
          ip_address?: string | null
          is_favorite?: boolean | null
          last_checked_at?: string | null
          memory_usage?: number | null
          name: string
          notes?: string | null
          os?: string | null
          port?: string | null
          protocol?: string | null
          server_type?: string | null
          status?: string | null
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          cpu_usage?: number | null
          created_at?: string
          description?: string | null
          disk_usage?: number | null
          display_order?: number | null
          icon_url?: string | null
          id?: string
          ip_address?: string | null
          is_favorite?: boolean | null
          last_checked_at?: string | null
          memory_usage?: number | null
          name?: string
          notes?: string | null
          os?: string | null
          port?: string | null
          protocol?: string | null
          server_type?: string | null
          status?: string | null
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      admissions: {
        Row: {
          admitted_at: string
          bed_id: string | null
          created_at: string
          diagnosis: string | null
          discharged_at: string | null
          id: string
          notes: string | null
          patient_id: string
          status: string
          unit_id: string
        }
        Insert: {
          admitted_at?: string
          bed_id?: string | null
          created_at?: string
          diagnosis?: string | null
          discharged_at?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          status?: string
          unit_id: string
        }
        Update: {
          admitted_at?: string
          bed_id?: string | null
          created_at?: string
          diagnosis?: string | null
          discharged_at?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          status?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admissions_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_log: {
        Row: {
          created_at: string
          estimated_cost_usd: number | null
          id: string
          model: string | null
          prompt_type: string | null
          provider: string
          tokens_input: number | null
          tokens_output: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          estimated_cost_usd?: number | null
          id?: string
          model?: string | null
          prompt_type?: string | null
          provider: string
          tokens_input?: number | null
          tokens_output?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          estimated_cost_usd?: number | null
          id?: string
          model?: string | null
          prompt_type?: string | null
          provider?: string
          tokens_input?: number | null
          tokens_output?: number | null
          user_id?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          label: string
          last_used_at: string | null
          org_id: string | null
          scopes: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          label?: string
          last_used_at?: string | null
          org_id?: string | null
          scopes?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          label?: string
          last_used_at?: string | null
          org_id?: string | null
          scopes?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_exams: {
        Row: {
          appointment_id: string
          created_at: string
          exam_name: string
          exam_type: string
          id: string
          imaging_exam_id: string | null
          lab_exam_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          appointment_id: string
          created_at?: string
          exam_name: string
          exam_type?: string
          id?: string
          imaging_exam_id?: string | null
          lab_exam_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          exam_name?: string
          exam_type?: string
          id?: string
          imaging_exam_id?: string | null
          lab_exam_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointment_exams_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_exams_imaging_exam_id_fkey"
            columns: ["imaging_exam_id"]
            isOneToOne: false
            referencedRelation: "imaging_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_exams_lab_exam_id_fkey"
            columns: ["lab_exam_id"]
            isOneToOne: false
            referencedRelation: "lab_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          chief_complaint: string | null
          clinic_address: string | null
          clinic_name: string | null
          clinic_phone: string | null
          created_at: string
          date_time: string
          google_event_id: string | null
          id: string
          notes: string | null
          patient_id: string
          professional_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          chief_complaint?: string | null
          clinic_address?: string | null
          clinic_name?: string | null
          clinic_phone?: string | null
          created_at?: string
          date_time: string
          google_event_id?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          professional_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chief_complaint?: string | null
          clinic_address?: string | null
          clinic_name?: string | null
          clinic_phone?: string | null
          created_at?: string
          date_time?: string
          google_event_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          professional_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_records: {
        Row: {
          approved_amount: number | null
          audit_type: string
          auditor_notes: string | null
          billed_amount: number | null
          created_at: string
          glosa_amount: number | null
          id: string
          org_id: string
          status: string
          tiss_authorization_id: string | null
        }
        Insert: {
          approved_amount?: number | null
          audit_type?: string
          auditor_notes?: string | null
          billed_amount?: number | null
          created_at?: string
          glosa_amount?: number | null
          id?: string
          org_id: string
          status?: string
          tiss_authorization_id?: string | null
        }
        Update: {
          approved_amount?: number | null
          audit_type?: string
          auditor_notes?: string | null
          billed_amount?: number | null
          created_at?: string
          glosa_amount?: number | null
          id?: string
          org_id?: string
          status?: string
          tiss_authorization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_records_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_records_tiss_authorization_id_fkey"
            columns: ["tiss_authorization_id"]
            isOneToOne: false
            referencedRelation: "tiss_authorizations"
            referencedColumns: ["id"]
          },
        ]
      }
      beds: {
        Row: {
          bed_number: string
          bed_type: string
          created_at: string
          id: string
          notes: string | null
          patient_id: string | null
          status: string
          unit_id: string
          updated_at: string
          ward: string | null
        }
        Insert: {
          bed_number: string
          bed_type?: string
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string | null
          status?: string
          unit_id: string
          updated_at?: string
          ward?: string | null
        }
        Update: {
          bed_number?: string
          bed_type?: string
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string | null
          status?: string
          unit_id?: string
          updated_at?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "beds_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "beds_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
        ]
      }
      beneficiaries: {
        Row: {
          birth_date: string | null
          card_number: string | null
          cpf: string | null
          created_at: string
          enrolled_at: string
          full_name: string
          id: string
          org_id: string
          plan_name: string | null
          status: string
        }
        Insert: {
          birth_date?: string | null
          card_number?: string | null
          cpf?: string | null
          created_at?: string
          enrolled_at?: string
          full_name: string
          id?: string
          org_id: string
          plan_name?: string | null
          status?: string
        }
        Update: {
          birth_date?: string | null
          card_number?: string | null
          cpf?: string | null
          created_at?: string
          enrolled_at?: string
          full_name?: string
          id?: string
          org_id?: string
          plan_name?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "beneficiaries_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          content: string
          cover_image_url: string | null
          created_at: string
          id: string
          last_checked_at: string | null
          published_at: string | null
          pubmed_articles: Json | null
          status: string
          summary: string | null
          title: string
          topic_id: string
        }
        Insert: {
          content: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          last_checked_at?: string | null
          published_at?: string | null
          pubmed_articles?: Json | null
          status?: string
          summary?: string | null
          title: string
          topic_id: string
        }
        Update: {
          content?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          last_checked_at?: string | null
          published_at?: string | null
          pubmed_articles?: Json | null
          status?: string
          summary?: string | null
          title?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_posts_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "blog_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_topics: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          language: string
          name: string
          pubmed_query: string
          schedule_time: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          language?: string
          name: string
          pubmed_query: string
          schedule_time?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          language?: string
          name?: string
          pubmed_query?: string
          schedule_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_views: {
        Row: {
          country: string | null
          device_type: string | null
          id: string
          post_id: string
          referrer: string | null
          session_id: string | null
          user_agent: string | null
          viewed_at: string
        }
        Insert: {
          country?: string | null
          device_type?: string | null
          id?: string
          post_id: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          viewed_at?: string
        }
        Update: {
          country?: string | null
          device_type?: string | null
          id?: string
          post_id?: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmark_categories: {
        Row: {
          color: string | null
          created_at: string
          display_order: number | null
          icon: string | null
          id: string
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          display_order?: number | null
          icon?: string | null
          id?: string
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          display_order?: number | null
          icon?: string | null
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      clinical_documents: {
        Row: {
          content: Json
          created_at: string
          doc_type: string
          id: string
          patient_id: string
          pdf_url: string | null
          record_id: string | null
          signed_at: string | null
          user_id: string
        }
        Insert: {
          content?: Json
          created_at?: string
          doc_type?: string
          id?: string
          patient_id: string
          pdf_url?: string | null
          record_id?: string | null
          signed_at?: string | null
          user_id: string
        }
        Update: {
          content?: Json
          created_at?: string
          doc_type?: string
          id?: string
          patient_id?: string
          pdf_url?: string | null
          record_id?: string | null
          signed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clinical_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinical_documents_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          consent_type: string
          created_at: string
          description: string
          granted_at: string
          id: string
          ip_address: string | null
          is_active: boolean
          patient_id: string
          revoked_at: string | null
          user_id: string
        }
        Insert: {
          consent_type?: string
          created_at?: string
          description?: string
          granted_at?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          patient_id: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          consent_type?: string
          created_at?: string
          description?: string
          granted_at?: string
          id?: string
          ip_address?: string | null
          is_active?: boolean
          patient_id?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          file_url: string | null
          id: string
          patient_id: string
          request_type: string
          status: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          patient_id: string
          request_type?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          patient_id?: string
          request_type?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_export_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_files: {
        Row: {
          created_at: string
          exam_type: string
          file_name: string
          file_path: string
          id: string
          imaging_exam_id: string | null
          lab_exam_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          exam_type?: string
          file_name?: string
          file_path: string
          id?: string
          imaging_exam_id?: string | null
          lab_exam_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          exam_type?: string
          file_name?: string
          file_path?: string
          id?: string
          imaging_exam_id?: string | null
          lab_exam_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_files_imaging_exam_id_fkey"
            columns: ["imaging_exam_id"]
            isOneToOne: false
            referencedRelation: "imaging_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_files_lab_exam_id_fkey"
            columns: ["lab_exam_id"]
            isOneToOne: false
            referencedRelation: "lab_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      health_alerts: {
        Row: {
          alert_type: string
          created_at: string
          description: string
          id: string
          is_dismissed: boolean
          is_read: boolean
          patient_id: string
          related_data: Json | null
          severity: string
          title: string
          user_id: string
        }
        Insert: {
          alert_type?: string
          created_at?: string
          description?: string
          id?: string
          is_dismissed?: boolean
          is_read?: boolean
          patient_id: string
          related_data?: Json | null
          severity?: string
          title: string
          user_id: string
        }
        Update: {
          alert_type?: string
          created_at?: string
          description?: string
          id?: string
          is_dismissed?: boolean
          is_read?: boolean
          patient_id?: string
          related_data?: Json | null
          severity?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_alerts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      health_professionals: {
        Row: {
          clinic_address: string | null
          clinic_name: string | null
          created_at: string
          crm_number: string | null
          email: string | null
          full_name: string
          id: string
          phone: string | null
          specialty: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          clinic_address?: string | null
          clinic_name?: string | null
          created_at?: string
          crm_number?: string | null
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          specialty?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          clinic_address?: string | null
          clinic_name?: string | null
          created_at?: string
          crm_number?: string | null
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          specialty?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      health_scores: {
        Row: {
          calculated_at: string
          cardiovascular: number | null
          created_at: string
          details: Json | null
          hematologic: number | null
          hepatic: number | null
          hormonal: number | null
          id: string
          immunologic: number | null
          metabolic: number | null
          nutritional: number | null
          overall_score: number
          patient_id: string
          renal: number | null
          user_id: string
        }
        Insert: {
          calculated_at?: string
          cardiovascular?: number | null
          created_at?: string
          details?: Json | null
          hematologic?: number | null
          hepatic?: number | null
          hormonal?: number | null
          id?: string
          immunologic?: number | null
          metabolic?: number | null
          nutritional?: number | null
          overall_score?: number
          patient_id: string
          renal?: number | null
          user_id: string
        }
        Update: {
          calculated_at?: string
          cardiovascular?: number | null
          created_at?: string
          details?: Json | null
          hematologic?: number | null
          hepatic?: number | null
          hormonal?: number | null
          id?: string
          immunologic?: number | null
          metabolic?: number | null
          nutritional?: number | null
          overall_score?: number
          patient_id?: string
          renal?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_scores_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      hospital_units: {
        Row: {
          address: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          org_id: string
          phone: string | null
          total_beds: number
          unit_type: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          org_id: string
          phone?: string | null
          total_beds?: number
          unit_type?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          org_id?: string
          phone?: string | null
          total_beds?: number
          unit_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hospital_units_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      idea_connections: {
        Row: {
          created_at: string
          id: string
          idea_ids: string[]
          insights: string
          methodology_paths: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          idea_ids: string[]
          insights?: string
          methodology_paths?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          idea_ids?: string[]
          insights?: string
          methodology_paths?: string
          user_id?: string
        }
        Relationships: []
      }
      ideas: {
        Row: {
          content: string
          created_at: string
          id: string
          is_archived: boolean
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          tags?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      imaging_exams: {
        Row: {
          ai_findings: Json | null
          body_region: string | null
          created_at: string
          exam_date: string
          file_url: string | null
          id: string
          modality: string
          patient_id: string
          professional_id: string | null
          report_text: string | null
          user_id: string
        }
        Insert: {
          ai_findings?: Json | null
          body_region?: string | null
          created_at?: string
          exam_date?: string
          file_url?: string | null
          id?: string
          modality?: string
          patient_id: string
          professional_id?: string | null
          report_text?: string | null
          user_id: string
        }
        Update: {
          ai_findings?: Json | null
          body_region?: string | null
          created_at?: string
          exam_date?: string
          file_url?: string | null
          id?: string
          modality?: string
          patient_id?: string
          professional_id?: string | null
          report_text?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "imaging_exams_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imaging_exams_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_exams: {
        Row: {
          ai_raw_extraction: Json | null
          created_at: string
          exam_date: string
          exam_type: string | null
          file_type: string | null
          file_url: string | null
          id: string
          patient_id: string
          professional_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          ai_raw_extraction?: Json | null
          created_at?: string
          exam_date?: string
          exam_type?: string | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          patient_id: string
          professional_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          ai_raw_extraction?: Json | null
          created_at?: string
          exam_date?: string
          exam_type?: string | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          patient_id?: string
          professional_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_exams_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_exams_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_results: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          parameter_name: string
          reference_max: number | null
          reference_min: number | null
          status: string | null
          unit: string | null
          value: number | null
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          parameter_name: string
          reference_max?: number | null
          reference_min?: number | null
          status?: string | null
          unit?: string | null
          value?: number | null
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          parameter_name?: string
          reference_max?: number | null
          reference_min?: number | null
          status?: string | null
          unit?: string | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_results_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "lab_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_calculators_log: {
        Row: {
          calculator_type: string
          created_at: string
          id: string
          input_data: Json
          patient_id: string
          result: Json
          user_id: string
        }
        Insert: {
          calculator_type: string
          created_at?: string
          id?: string
          input_data?: Json
          patient_id: string
          result?: Json
          user_id: string
        }
        Update: {
          calculator_type?: string
          created_at?: string
          id?: string
          input_data?: Json
          patient_id?: string
          result?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_calculators_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_record_templates: {
        Row: {
          created_at: string
          fields: Json
          id: string
          name: string
          specialty: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          fields?: Json
          id?: string
          name: string
          specialty?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fields?: Json
          id?: string
          name?: string
          specialty?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      medical_records: {
        Row: {
          appointment_id: string | null
          content: Json
          created_at: string
          id: string
          patient_id: string
          professional_id: string | null
          record_type: string
          signature_hash: string | null
          signed_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          appointment_id?: string | null
          content?: Json
          created_at?: string
          id?: string
          patient_id: string
          professional_id?: string | null
          record_type?: string
          signature_hash?: string | null
          signed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          content?: Json
          created_at?: string
          id?: string
          patient_id?: string
          professional_id?: string | null
          record_type?: string
          signature_hash?: string | null
          signed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      org_invites: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          crm_number: string | null
          email: string
          expires_at: string
          full_name: string
          id: string
          invited_by: string
          is_active: boolean
          org_id: string | null
          phone: string | null
          specialty: string | null
          token: string
          user_type: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          crm_number?: string | null
          email: string
          expires_at: string
          full_name: string
          id?: string
          invited_by: string
          is_active?: boolean
          org_id?: string | null
          phone?: string | null
          specialty?: string | null
          token?: string
          user_type?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          crm_number?: string | null
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string
          is_active?: boolean
          org_id?: string | null
          phone?: string | null
          specialty?: string | null
          token?: string
          user_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          created_at: string
          id: string
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          logo_url: string | null
          max_members: number | null
          max_patients: number | null
          name: string
          plan: string
          primary_color: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_members?: number | null
          max_patients?: number | null
          name: string
          plan?: string
          primary_color?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo_url?: string | null
          max_members?: number | null
          max_patients?: number | null
          name?: string
          plan?: string
          primary_color?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      patient_tags: {
        Row: {
          color: string | null
          created_at: string
          id: string
          label: string
          patient_id: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          label: string
          patient_id: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          label?: string
          patient_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_tags_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_vaccines: {
        Row: {
          applied_at: string | null
          created_at: string
          dose: string | null
          id: string
          notes: string | null
          patient_id: string
          source: string | null
          user_id: string
          vaccine_name: string
        }
        Insert: {
          applied_at?: string | null
          created_at?: string
          dose?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          source?: string | null
          user_id: string
          vaccine_name: string
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          dose?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          source?: string | null
          user_id?: string
          vaccine_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_vaccines_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          allergies: string | null
          avatar_url: string | null
          birth_date: string | null
          blood_type: string | null
          chronic_conditions: string | null
          created_at: string
          emergency_contact: string | null
          full_name: string
          gender: string | null
          id: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          allergies?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          blood_type?: string | null
          chronic_conditions?: string | null
          created_at?: string
          emergency_contact?: string | null
          full_name: string
          gender?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string | null
          avatar_url?: string | null
          birth_date?: string | null
          blood_type?: string | null
          chronic_conditions?: string | null
          created_at?: string
          emergency_contact?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      population_analytics: {
        Row: {
          active_patients: number
          age_distribution: Json
          alert_summary: Json
          avg_health_score: number | null
          created_at: string
          gender_distribution: Json
          id: string
          org_id: string
          parameter_distribution: Json
          period_end: string
          period_start: string
          top_conditions: Json
          total_patients: number
        }
        Insert: {
          active_patients?: number
          age_distribution?: Json
          alert_summary?: Json
          avg_health_score?: number | null
          created_at?: string
          gender_distribution?: Json
          id?: string
          org_id: string
          parameter_distribution?: Json
          period_end: string
          period_start: string
          top_conditions?: Json
          total_patients?: number
        }
        Update: {
          active_patients?: number
          age_distribution?: Json
          alert_summary?: Json
          avg_health_score?: number | null
          created_at?: string
          gender_distribution?: Json
          id?: string
          org_id?: string
          parameter_distribution?: Json
          period_end?: string
          period_start?: string
          top_conditions?: Json
          total_patients?: number
        }
        Relationships: [
          {
            foreignKeyName: "population_analytics_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      prescription_items: {
        Row: {
          created_at: string
          dosage: string | null
          duration: string | null
          frequency: string | null
          id: string
          medication_name: string
          notes: string | null
          prescription_id: string
        }
        Insert: {
          created_at?: string
          dosage?: string | null
          duration?: string | null
          frequency?: string | null
          id?: string
          medication_name: string
          notes?: string | null
          prescription_id: string
        }
        Update: {
          created_at?: string
          dosage?: string | null
          duration?: string | null
          frequency?: string | null
          id?: string
          medication_name?: string
          notes?: string | null
          prescription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescription_items_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      prescriptions: {
        Row: {
          ai_analysis: Json | null
          created_at: string
          file_url: string | null
          id: string
          patient_id: string
          prescription_date: string
          professional_id: string | null
          user_id: string
        }
        Insert: {
          ai_analysis?: Json | null
          created_at?: string
          file_url?: string | null
          id?: string
          patient_id: string
          prescription_date?: string
          professional_id?: string | null
          user_id: string
        }
        Update: {
          ai_analysis?: Json | null
          created_at?: string
          file_url?: string | null
          id?: string
          patient_id?: string
          prescription_date?: string
          professional_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          patient_id: string
          professional_user_id: string
          updated_at: string
        }
        Insert: {
          content?: string
          created_at?: string
          id?: string
          patient_id: string
          professional_user_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          patient_id?: string
          professional_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_notes_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_patient_access: {
        Row: {
          created_at: string
          granted_by: string
          id: string
          is_active: boolean
          patient_id: string
          professional_user_id: string
          scope: string[]
        }
        Insert: {
          created_at?: string
          granted_by: string
          id?: string
          is_active?: boolean
          patient_id: string
          professional_user_id: string
          scope?: string[]
        }
        Update: {
          created_at?: string
          granted_by?: string
          id?: string
          is_active?: boolean
          patient_id?: string
          professional_user_id?: string
          scope?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "professional_patient_access_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
          user_type: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
          user_type?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          user_type?: string | null
        }
        Relationships: []
      }
      provider_network: {
        Row: {
          city: string | null
          contract_end: string | null
          contract_start: string | null
          created_at: string
          id: string
          is_active: boolean
          org_id: string
          phone: string | null
          provider_name: string
          provider_type: string
          specialty: string | null
          state: string | null
        }
        Insert: {
          city?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          org_id: string
          phone?: string | null
          provider_name: string
          provider_type?: string
          specialty?: string | null
          state?: string | null
        }
        Update: {
          city?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          org_id?: string
          phone?: string | null
          provider_name?: string
          provider_type?: string
          specialty?: string | null
          state?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_network_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      service_clicks: {
        Row: {
          clicked_at: string
          id: string
          referrer: string | null
          service_id: string
          user_agent: string | null
        }
        Insert: {
          clicked_at?: string
          id?: string
          referrer?: string | null
          service_id: string
          user_agent?: string | null
        }
        Update: {
          clicked_at?: string
          id?: string
          referrer?: string | null
          service_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_clicks_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_metrics: {
        Row: {
          active_users: number | null
          ai_cost_usd: number | null
          ai_requests: number | null
          ai_tokens_used: number | null
          created_at: string
          id: string
          metric_date: string
          mrr_usd: number | null
          revenue_usd: number | null
          service_id: string
          subscribers: number | null
          total_users: number | null
          updated_at: string
        }
        Insert: {
          active_users?: number | null
          ai_cost_usd?: number | null
          ai_requests?: number | null
          ai_tokens_used?: number | null
          created_at?: string
          id?: string
          metric_date?: string
          mrr_usd?: number | null
          revenue_usd?: number | null
          service_id: string
          subscribers?: number | null
          total_users?: number | null
          updated_at?: string
        }
        Update: {
          active_users?: number | null
          ai_cost_usd?: number | null
          ai_requests?: number | null
          ai_tokens_used?: number | null
          created_at?: string
          id?: string
          metric_date?: string
          mrr_usd?: number | null
          revenue_usd?: number | null
          service_id?: string
          subscribers?: number | null
          total_users?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_metrics_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          category_id: string | null
          created_at: string
          database_account: string | null
          database_url: string | null
          description: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          metrics_endpoint: string | null
          name: string
          repository_account: string | null
          repository_url: string | null
          updated_at: string
          url: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          database_account?: string | null
          database_url?: string | null
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          metrics_endpoint?: string | null
          name: string
          repository_account?: string | null
          repository_url?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          database_account?: string | null
          database_url?: string | null
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          metrics_endpoint?: string | null
          name?: string
          repository_account?: string | null
          repository_url?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      share_links: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          is_active: boolean
          label: string | null
          max_views: number | null
          patient_id: string
          scope: string[]
          token: string
          user_id: string
          view_count: number
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          is_active?: boolean
          label?: string | null
          max_views?: number | null
          patient_id: string
          scope?: string[]
          token?: string
          user_id: string
          view_count?: number
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          is_active?: boolean
          label?: string | null
          max_views?: number | null
          patient_id?: string
          scope?: string[]
          token?: string
          user_id?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "share_links_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      system_updates: {
        Row: {
          auto_generated: boolean
          created_at: string
          description: string
          display_order: number
          id: string
          last_batch_at: string | null
          priority: string
          released_at: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          auto_generated?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          last_batch_at?: string | null
          priority?: string
          released_at?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_generated?: boolean
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          last_batch_at?: string | null
          priority?: string
          released_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tiss_authorizations: {
        Row: {
          authorized_at: string | null
          beneficiary_id: string | null
          created_at: string
          denied_at: string | null
          guide_number: string | null
          id: string
          notes: string | null
          org_id: string
          procedure_code: string
          procedure_name: string
          provider_name: string | null
          requested_at: string
          status: string
        }
        Insert: {
          authorized_at?: string | null
          beneficiary_id?: string | null
          created_at?: string
          denied_at?: string | null
          guide_number?: string | null
          id?: string
          notes?: string | null
          org_id: string
          procedure_code: string
          procedure_name: string
          provider_name?: string | null
          requested_at?: string
          status?: string
        }
        Update: {
          authorized_at?: string | null
          beneficiary_id?: string | null
          created_at?: string
          denied_at?: string | null
          guide_number?: string | null
          id?: string
          notes?: string | null
          org_id?: string
          procedure_code?: string
          procedure_name?: string
          provider_name?: string | null
          requested_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "tiss_authorizations_beneficiary_id_fkey"
            columns: ["beneficiary_id"]
            isOneToOne: false
            referencedRelation: "beneficiaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tiss_authorizations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      triage_results: {
        Row: {
          ai_summary: string
          appointment_id: string | null
          conversation: Json
          created_at: string
          id: string
          patient_id: string
          recommendations: string
          symptoms: string
          urgency_level: string
          user_id: string
        }
        Insert: {
          ai_summary?: string
          appointment_id?: string | null
          conversation?: Json
          created_at?: string
          id?: string
          patient_id: string
          recommendations?: string
          symptoms?: string
          urgency_level?: string
          user_id: string
        }
        Update: {
          ai_summary?: string
          appointment_id?: string | null
          conversation?: Json
          created_at?: string
          id?: string
          patient_id?: string
          recommendations?: string
          symptoms?: string
          urgency_level?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "triage_results_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "triage_results_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          is_active: boolean
          plan_level: string
          token: string
          trial_days: number
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          is_active?: boolean
          plan_level: string
          token?: string
          trial_days?: number
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          is_active?: boolean
          plan_level?: string
          token?: string
          trial_days?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vitals_analyses: {
        Row: {
          created_at: string
          health_score: number | null
          id: string
          indicators: Json | null
          insights: Json | null
          patient_id: string
          provider: string | null
          recommendations: Json | null
          summary: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          health_score?: number | null
          id?: string
          indicators?: Json | null
          insights?: Json | null
          patient_id: string
          provider?: string | null
          recommendations?: Json | null
          summary?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          health_score?: number | null
          id?: string
          indicators?: Json | null
          insights?: Json | null
          patient_id?: string
          provider?: string | null
          recommendations?: Json | null
          summary?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vitals_analyses_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      waiting_list: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          patient_id: string
          preferred_dates: string | null
          professional_id: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id: string
          preferred_dates?: string | null
          professional_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string
          preferred_dates?: string | null
          professional_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiting_list_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiting_list_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "health_professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      wearable_vitals: {
        Row: {
          created_at: string
          id: string
          metric_type: string
          notes: string | null
          patient_id: string
          recorded_at: string
          source: string
          unit: string
          user_id: string
          value: number
          value_secondary: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          metric_type: string
          notes?: string | null
          patient_id: string
          recorded_at?: string
          source?: string
          unit?: string
          user_id: string
          value: number
          value_secondary?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          metric_type?: string
          notes?: string | null
          patient_id?: string
          recorded_at?: string
          source?: string
          unit?: string
          user_id?: string
          value?: number
          value_secondary?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wearable_vitals_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_logs: {
        Row: {
          created_at: string
          event: string
          id: string
          payload: Json
          response_body: string | null
          response_status: number | null
          webhook_id: string
        }
        Insert: {
          created_at?: string
          event: string
          id?: string
          payload?: Json
          response_body?: string | null
          response_status?: number | null
          webhook_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          payload?: Json
          response_body?: string | null
          response_status?: number | null
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_logs_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      webhooks: {
        Row: {
          created_at: string
          events: string[]
          failure_count: number
          id: string
          is_active: boolean
          last_triggered_at: string | null
          org_id: string | null
          secret: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          org_id?: string | null
          secret?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          events?: string[]
          failure_count?: number
          id?: string
          is_active?: boolean
          last_triggered_at?: string | null
          org_id?: string | null
          secret?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_first_admin: {
        Args: { target_user_id: string }
        Returns: undefined
      }
      get_org_role: {
        Args: { _org_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      has_active_invite: { Args: { _email: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      professional_has_access: {
        Args: { _patient_id: string; _prof_user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      org_role: "owner" | "admin" | "professional" | "member"
    }
    CompositeTypes: {
      [_ in never]: never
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
      app_role: ["admin", "user"],
      org_role: ["owner", "admin", "professional", "member"],
    },
  },
} as const
