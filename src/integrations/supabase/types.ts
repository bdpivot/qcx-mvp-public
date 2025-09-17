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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      bug_reports: {
        Row: {
          assigned_to: string | null
          created_at: string
          description: string
          id: string
          priority: string
          reported_by: string
          resolution_notes: string | null
          status: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          description: string
          id?: string
          priority?: string
          reported_by: string
          resolution_notes?: string | null
          status?: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          description?: string
          id?: string
          priority?: string
          reported_by?: string
          resolution_notes?: string | null
          status?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      client_types: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          approval_threshold: number | null
          business_hours: string | null
          company_logo_url: string | null
          company_name: string
          created_at: string
          default_contract_terms: string | null
          default_payment_terms: string | null
          enable_approval_workflow: boolean | null
          footer_text: string | null
          general_email: string
          id: string
          letter_head_text: string | null
          order_form_graphic_url: string | null
          phone_number: string
          physical_address: string
          primary_color: string | null
          rep_name: string
          rep_title: string
          secondary_color: string | null
          signature_required: boolean | null
          social_media_links: Json | null
          tax_rate: number | null
          updated_at: string
          website_url: string | null
        }
        Insert: {
          approval_threshold?: number | null
          business_hours?: string | null
          company_logo_url?: string | null
          company_name?: string
          created_at?: string
          default_contract_terms?: string | null
          default_payment_terms?: string | null
          enable_approval_workflow?: boolean | null
          footer_text?: string | null
          general_email?: string
          id?: string
          letter_head_text?: string | null
          order_form_graphic_url?: string | null
          phone_number?: string
          physical_address?: string
          primary_color?: string | null
          rep_name?: string
          rep_title?: string
          secondary_color?: string | null
          signature_required?: boolean | null
          social_media_links?: Json | null
          tax_rate?: number | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          approval_threshold?: number | null
          business_hours?: string | null
          company_logo_url?: string | null
          company_name?: string
          created_at?: string
          default_contract_terms?: string | null
          default_payment_terms?: string | null
          enable_approval_workflow?: boolean | null
          footer_text?: string | null
          general_email?: string
          id?: string
          letter_head_text?: string | null
          order_form_graphic_url?: string | null
          phone_number?: string
          physical_address?: string
          primary_color?: string | null
          rep_name?: string
          rep_title?: string
          secondary_color?: string | null
          signature_required?: boolean | null
          social_media_links?: Json | null
          tax_rate?: number | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: []
      }
      failed_login_attempts: {
        Row: {
          attempt_count: number
          created_at: string
          email: string
          id: string
          ip_address: unknown | null
          locked_until: string | null
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          created_at?: string
          email: string
          id?: string
          ip_address?: unknown | null
          locked_until?: string | null
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          email?: string
          id?: string
          ip_address?: unknown | null
          locked_until?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      legal_templates: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          template_type: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          template_type: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          template_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      nda_access_tokens: {
        Row: {
          access_count: number | null
          accessed_at: string | null
          created_at: string
          expires_at: string
          id: string
          nda_id: string
          token: string
          updated_at: string
        }
        Insert: {
          access_count?: number | null
          accessed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          nda_id: string
          token: string
          updated_at?: string
        }
        Update: {
          access_count?: number | null
          accessed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          nda_id?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nda_access_tokens_nda_id_fkey"
            columns: ["nda_id"]
            isOneToOne: false
            referencedRelation: "ndas"
            referencedColumns: ["id"]
          },
        ]
      }
      ndas: {
        Row: {
          client_company: string | null
          client_email: string
          client_name: string
          content: string
          created_at: string
          esign_status: string | null
          esign_url: string | null
          expires_at: string | null
          id: string
          rep_id: string
          signature_fields: Json | null
          signed_at: string | null
          status: string
          template_id: string | null
          updated_at: string
        }
        Insert: {
          client_company?: string | null
          client_email: string
          client_name: string
          content: string
          created_at?: string
          esign_status?: string | null
          esign_url?: string | null
          expires_at?: string | null
          id?: string
          rep_id: string
          signature_fields?: Json | null
          signed_at?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          client_company?: string | null
          client_email?: string
          client_name?: string
          content?: string
          created_at?: string
          esign_status?: string | null
          esign_url?: string | null
          expires_at?: string | null
          id?: string
          rep_id?: string
          signature_fields?: Json | null
          signed_at?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ndas_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ndas_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "legal_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      package_items: {
        Row: {
          created_at: string
          fixed_quantity: number | null
          id: string
          is_required: boolean
          package_id: string
          product_id: string
          quantity_multiplier: number
          quantity_source: string
          setup_fee: number | null
          sort_order: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          fixed_quantity?: number | null
          id?: string
          is_required?: boolean
          package_id: string
          product_id: string
          quantity_multiplier?: number
          quantity_source?: string
          setup_fee?: number | null
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          fixed_quantity?: number | null
          id?: string
          is_required?: boolean
          package_id?: string
          product_id?: string
          quantity_multiplier?: number
          quantity_source?: string
          setup_fee?: number | null
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "package_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "package_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      packages: {
        Row: {
          client_type_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        Insert: {
          client_type_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          client_type_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packages_client_type_id_fkey"
            columns: ["client_type_id"]
            isOneToOne: false
            referencedRelation: "client_types"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          created_at: string
          description: string | null
          id: string
          name: string
          resource: string
        }
        Insert: {
          action: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          resource: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          resource?: string
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          sort_order: number | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          sort_order?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          sort_order?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          is_managed: boolean | null
          is_product: boolean | null
          license_type: string | null
          margin_percent: number | null
          microsoft_name: string | null
          minutes_per_month: number | null
          name: string
          new_quote_format: string | null
          pricing_model: string | null
          primary_vendor: string | null
          provider: string | null
          sort_order: number | null
          unit_cost: number | null
          unit_price: number | null
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_managed?: boolean | null
          is_product?: boolean | null
          license_type?: string | null
          margin_percent?: number | null
          microsoft_name?: string | null
          minutes_per_month?: number | null
          name: string
          new_quote_format?: string | null
          pricing_model?: string | null
          primary_vendor?: string | null
          provider?: string | null
          sort_order?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          is_managed?: boolean | null
          is_product?: boolean | null
          license_type?: string | null
          margin_percent?: number | null
          microsoft_name?: string | null
          minutes_per_month?: number | null
          name?: string
          new_quote_format?: string | null
          pricing_model?: string | null
          primary_vendor?: string | null
          provider?: string | null
          sort_order?: number | null
          unit_cost?: number | null
          unit_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_name: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          company_name?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quote_templates: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          default_values: Json
          description: string | null
          id: string
          is_active: boolean
          name: string
          template_items: Json
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          default_values?: Json
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          template_items?: Json
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          default_values?: Json
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          template_items?: Json
          updated_at?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          approval_notes: string | null
          approval_required: boolean | null
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          company_name: string
          contact_email: string
          contact_name: string
          created_at: string
          customer_id: string | null
          esign_status: string | null
          esign_url: string | null
          expires_at: string | null
          id: string
          quote_data: Json
          quote_number: string
          rep_id: string | null
          status: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          approval_notes?: string | null
          approval_required?: boolean | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          company_name: string
          contact_email: string
          contact_name: string
          created_at?: string
          customer_id?: string | null
          esign_status?: string | null
          esign_url?: string | null
          expires_at?: string | null
          id?: string
          quote_data: Json
          quote_number: string
          rep_id?: string | null
          status?: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          approval_notes?: string | null
          approval_required?: boolean | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          company_name?: string
          contact_email?: string
          contact_name?: string
          created_at?: string
          customer_id?: string | null
          esign_status?: string | null
          esign_url?: string | null
          expires_at?: string | null
          id?: string
          quote_data?: Json
          quote_number?: string
          rep_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          permission_id: string
          role_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          permission_id: string
          role_id: string
        }
        Update: {
          created_at?: string
          id?: string
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          is_system: boolean
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          is_system?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          is_system?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_audit_log: {
        Row: {
          created_at: string
          details: Json | null
          event_type: string
          id: string
          ip_address: unknown | null
          resource_id: string | null
          resource_type: string | null
          severity: Database["public"]["Enums"]["security_severity"] | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: Json | null
          event_type: string
          id?: string
          ip_address?: unknown | null
          resource_id?: string | null
          resource_type?: string | null
          severity?: Database["public"]["Enums"]["security_severity"] | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: Json | null
          event_type?: string
          id?: string
          ip_address?: unknown | null
          resource_id?: string | null
          resource_type?: string | null
          severity?: Database["public"]["Enums"]["security_severity"] | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      service_time_tracking: {
        Row: {
          created_at: string | null
          created_by: string | null
          hours_spent: number
          id: string
          labor_cost_per_hour: number
          month_year: string
          notes: string | null
          product_id: string
          total_labor_cost: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          hours_spent?: number
          id?: string
          labor_cost_per_hour?: number
          month_year: string
          notes?: string | null
          product_id: string
          total_labor_cost?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          hours_spent?: number
          id?: string
          labor_cost_per_hour?: number
          month_year?: string
          notes?: string | null
          product_id?: string
          total_labor_cost?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_time_tracking_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_time_tracking_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          id: string
          role_id: string
          user_id: string
        }
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role_id: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          id?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_update_user_role: {
        Args: {
          change_reason?: string
          new_role: Database["public"]["Enums"]["user_role"]
          target_user_id: string
        }
        Returns: Json
      }
      check_account_lockout: {
        Args: { user_email: string; user_ip?: unknown }
        Returns: Json
      }
      clear_failed_login_attempts: {
        Args: { user_email: string }
        Returns: undefined
      }
      detect_security_threats: {
        Args: Record<PropertyKey, never>
        Returns: {
          details: Json
          event_count: number
          last_occurrence: string
          severity: Database["public"]["Enums"]["security_severity"]
          threat_type: string
          user_id: string
        }[]
      }
      generate_nda_access_token: {
        Args: { expiry_hours?: number; nda_uuid: string }
        Returns: string
      }
      get_company_settings_secure: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_public_company_info: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_quote_with_customer_data: {
        Args: { quote_uuid: string }
        Returns: {
          approval_notes: string
          approval_required: boolean
          approval_status: string
          approved_at: string
          approved_by: string
          company_name: string
          contact_email: string
          contact_name: string
          created_at: string
          customer_id: string
          esign_status: string
          esign_url: string
          expires_at: string
          id: string
          quote_data: Json
          quote_number: string
          rep_id: string
          status: string
          total_amount: number
          updated_at: string
        }[]
      }
      get_quotes_anonymized_report: {
        Args: Record<PropertyKey, never>
        Returns: {
          approval_required: boolean
          approval_status: string
          company_name_masked: string
          contact_email_domain: string
          contact_name_masked: string
          created_at: string
          esign_status: string
          id: string
          quote_number: string
          rep_id: string
          status: string
          total_amount: number
        }[]
      }
      get_quotes_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          approval_required: boolean
          approval_status: string
          company_name_masked: string
          contact_name_masked: string
          created_at: string
          esign_status: string
          id: string
          quote_data: Json
          quote_number: string
          rep_id: string
          status: string
          total_amount: number
        }[]
      }
      get_recent_quotes_summary: {
        Args: { limit_count?: number }
        Returns: {
          company_name_masked: string
          created_at: string
          id: string
          quote_data: Json
          quote_number: string
          status: string
          total_amount: number
        }[]
      }
      has_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      log_customer_data_access: {
        Args: { access_method?: string; quote_uuid: string }
        Returns: undefined
      }
      log_nda_customer_access: {
        Args: { access_method?: string; nda_uuid: string }
        Returns: undefined
      }
      manager_can_access_quote: {
        Args: { quote_id: string }
        Returns: boolean
      }
      record_failed_login: {
        Args: { user_email: string; user_ip?: unknown }
        Returns: Json
      }
      secure_get_quote_customer_data: {
        Args: { access_reason?: string; quote_uuid: string }
        Returns: Json
      }
      validate_password_complexity: {
        Args: { password: string }
        Returns: boolean
      }
    }
    Enums: {
      security_severity: "low" | "medium" | "high" | "critical"
      user_role: "admin" | "rep" | "customer" | "manager"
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
      security_severity: ["low", "medium", "high", "critical"],
      user_role: ["admin", "rep", "customer", "manager"],
    },
  },
} as const
