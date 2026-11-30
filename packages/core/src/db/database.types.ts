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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      cart_items: {
        Row: {
          created_at: string
          design_id: string
          id: string
          quantity: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          design_id: string
          id?: string
          quantity: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          design_id?: string
          id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
        ]
      }
      designs: {
        Row: {
          config: Json
          created_at: string
          document: Json
          id: string
          name: string
          product_id: string
          schema_version: number
          updated_at: string
          user_id: string
        }
        Insert: {
          config: Json
          created_at?: string
          document: Json
          id?: string
          name?: string
          product_id: string
          schema_version?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          document?: Json
          id?: string
          name?: string
          product_id?: string
          schema_version?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "designs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      divisions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          tagline: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          tagline?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          tagline?: string | null
        }
        Relationships: []
      }
      option_groups: {
        Row: {
          code: string
          id: string
          input_type: string
          is_required: boolean
          label: string
          product_id: string
          sort_order: number
        }
        Insert: {
          code: string
          id?: string
          input_type: string
          is_required?: boolean
          label: string
          product_id: string
          sort_order?: number
        }
        Update: {
          code?: string
          id?: string
          input_type?: string
          is_required?: boolean
          label?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "option_groups_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      option_values: {
        Row: {
          code: string
          group_id: string
          id: string
          is_active: boolean
          is_default: boolean
          label: string
          price_adder: number
          price_multiplier: number
          sort_order: number
        }
        Insert: {
          code: string
          group_id: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label: string
          price_adder?: number
          price_multiplier?: number
          sort_order?: number
        }
        Update: {
          code?: string
          group_id?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          label?: string
          price_adder?: number
          price_multiplier?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "option_values_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "option_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          breakdown: Json
          config: Json
          design_document: Json
          design_id: string | null
          design_name: string
          id: string
          line_no: number
          order_id: string
          pricing_version: number
          product_id: string
          product_name: string
          product_slug: string
          quantity: number
          total_minor: number
        }
        Insert: {
          breakdown: Json
          config: Json
          design_document: Json
          design_id?: string | null
          design_name: string
          id?: string
          line_no: number
          order_id: string
          pricing_version: number
          product_id: string
          product_name: string
          product_slug: string
          quantity: number
          total_minor: number
        }
        Update: {
          breakdown?: Json
          config?: Json
          design_document?: Json
          design_id?: string | null
          design_name?: string
          id?: string
          line_no?: number
          order_id?: string
          pricing_version?: number
          product_id?: string
          product_name?: string
          product_slug?: string
          quantity?: number
          total_minor?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_design_id_fkey"
            columns: ["design_id"]
            isOneToOne: false
            referencedRelation: "designs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: number
          note: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          note?: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: never
          note?: string | null
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          currency: string
          customer_email: string
          discount_minor: number
          id: string
          net_minor: number
          order_number: number
          paid_at: string | null
          setup_fees_minor: number
          status: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          subtotal_net_minor: number
          tax_minor: number
          total_minor: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          currency: string
          customer_email: string
          discount_minor: number
          id?: string
          net_minor: number
          order_number?: never
          paid_at?: string | null
          setup_fees_minor: number
          status?: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          subtotal_net_minor: number
          tax_minor: number
          total_minor: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          customer_email?: string
          discount_minor?: number
          id?: string
          net_minor?: number
          order_number?: never
          paid_at?: string | null
          setup_fees_minor?: number
          status?: Database["public"]["Enums"]["order_status"]
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          subtotal_net_minor?: number
          tax_minor?: number
          total_minor?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      price_quotes: {
        Row: {
          breakdown: Json
          config: Json
          config_hash: string
          created_at: string
          currency: string
          expires_at: string
          guest_id: string | null
          id: string
          pricing_version: number
          product_id: string
          total_gross_minor: number
          user_id: string | null
        }
        Insert: {
          breakdown: Json
          config: Json
          config_hash: string
          created_at?: string
          currency: string
          expires_at?: string
          guest_id?: string | null
          id?: string
          pricing_version: number
          product_id: string
          total_gross_minor: number
          user_id?: string | null
        }
        Update: {
          breakdown?: Json
          config?: Json
          config_hash?: string
          created_at?: string
          currency?: string
          expires_at?: string
          guest_id?: string | null
          id?: string
          pricing_version?: number
          product_id?: string
          total_gross_minor?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_quotes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      print_files: {
        Row: {
          bytes: number
          created_at: string
          dpi: number
          file_name: string
          id: string
          job_id: string
          kind: string
          order_id: string
          order_item_id: string
          row_no: number | null
          storage_path: string
        }
        Insert: {
          bytes: number
          created_at?: string
          dpi: number
          file_name: string
          id?: string
          job_id: string
          kind: string
          order_id: string
          order_item_id: string
          row_no?: number | null
          storage_path: string
        }
        Update: {
          bytes?: number
          created_at?: string
          dpi?: number
          file_name?: string
          id?: string
          job_id?: string
          kind?: string
          order_id?: string
          order_item_id?: string
          row_no?: number | null
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "print_files_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "print_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_files_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_files_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      print_jobs: {
        Row: {
          created_at: string
          created_by: string | null
          done_rows: number
          error: string | null
          finished_at: string | null
          id: string
          locked_until: string | null
          order_id: string
          order_item_id: string
          proof_id: string
          status: Database["public"]["Enums"]["print_job_status"]
          total_rows: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          done_rows?: number
          error?: string | null
          finished_at?: string | null
          id?: string
          locked_until?: string | null
          order_id: string
          order_item_id: string
          proof_id: string
          status?: Database["public"]["Enums"]["print_job_status"]
          total_rows: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          done_rows?: number
          error?: string | null
          finished_at?: string | null
          id?: string
          locked_until?: string | null
          order_id?: string
          order_item_id?: string
          proof_id?: string
          status?: Database["public"]["Enums"]["print_job_status"]
          total_rows?: number
        }
        Relationships: [
          {
            foreignKeyName: "print_jobs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_jobs_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "print_jobs_proof_id_fkey"
            columns: ["proof_id"]
            isOneToOne: false
            referencedRelation: "proofs"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          base_rate: number
          created_at: string
          currency: string
          division_id: string
          id: string
          is_active: boolean
          min_unit_minor: number
          name: string
          pricing_model: Database["public"]["Enums"]["pricing_model"]
          pricing_version: number
          print_spec: Json
          qty_rules: Json
          setup_fee_minor: number
          size_rules: Json
          slug: string
          summary: string | null
          tax_rate_id: string
          updated_at: string
        }
        Insert: {
          base_rate: number
          created_at?: string
          currency?: string
          division_id: string
          id?: string
          is_active?: boolean
          min_unit_minor?: number
          name: string
          pricing_model: Database["public"]["Enums"]["pricing_model"]
          pricing_version?: number
          print_spec?: Json
          qty_rules?: Json
          setup_fee_minor?: number
          size_rules?: Json
          slug: string
          summary?: string | null
          tax_rate_id: string
          updated_at?: string
        }
        Update: {
          base_rate?: number
          created_at?: string
          currency?: string
          division_id?: string
          id?: string
          is_active?: boolean
          min_unit_minor?: number
          name?: string
          pricing_model?: Database["public"]["Enums"]["pricing_model"]
          pricing_version?: number
          print_spec?: Json
          qty_rules?: Json
          setup_fee_minor?: number
          size_rules?: Json
          slug?: string
          summary?: string | null
          tax_rate_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_division_id_fkey"
            columns: ["division_id"]
            isOneToOne: false
            referencedRelation: "divisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_tax_rate_id_fkey"
            columns: ["tax_rate_id"]
            isOneToOne: false
            referencedRelation: "tax_rates"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_name: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          company_name?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          company_name?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      proof_events: {
        Row: {
          action: string
          actor_id: string | null
          comment: string | null
          created_at: string
          id: number
          order_id: string
          proof_id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          comment?: string | null
          created_at?: string
          id?: never
          order_id: string
          proof_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          comment?: string | null
          created_at?: string
          id?: never
          order_id?: string
          proof_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "proof_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proof_events_proof_id_fkey"
            columns: ["proof_id"]
            isOneToOne: false
            referencedRelation: "proofs"
            referencedColumns: ["id"]
          },
        ]
      }
      proofs: {
        Row: {
          created_at: string
          created_by: string | null
          customer_comment: string | null
          decided_at: string | null
          decided_by: string | null
          design_document: Json
          id: string
          image_path: string
          order_id: string
          order_item_id: string
          status: Database["public"]["Enums"]["proof_status"]
          version: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_comment?: string | null
          decided_at?: string | null
          decided_by?: string | null
          design_document: Json
          id?: string
          image_path: string
          order_id: string
          order_item_id: string
          status?: Database["public"]["Enums"]["proof_status"]
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_comment?: string | null
          decided_at?: string | null
          decided_by?: string | null
          design_document?: Json
          id?: string
          image_path?: string
          order_id?: string
          order_item_id?: string
          status?: Database["public"]["Enums"]["proof_status"]
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proofs_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_events: {
        Row: {
          id: string
          received_at: string
          type: string
        }
        Insert: {
          id: string
          received_at?: string
          type: string
        }
        Update: {
          id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      tax_rates: {
        Row: {
          code: string
          id: string
          label: string
          rate_bps: number
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          code: string
          id?: string
          label: string
          rate_bps: number
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          code?: string
          id?: string
          label?: string
          rate_bps?: number
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: []
      }
      variable_data_sets: {
        Row: {
          columns: string[]
          file_name: string
          id: string
          order_id: string
          order_item_id: string
          row_count: number
          rows: Json
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          columns: string[]
          file_name: string
          id?: string
          order_id: string
          order_item_id: string
          row_count: number
          rows: Json
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          columns?: string[]
          file_name?: string
          id?: string
          order_id?: string
          order_item_id?: string
          row_count?: number
          rows?: Json
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "variable_data_sets_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "variable_data_sets_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      volume_tiers: {
        Row: {
          discount_bps: number
          id: string
          min_qty: number
          product_id: string
        }
        Insert: {
          discount_bps: number
          id?: string
          min_qty: number
          product_id: string
        }
        Update: {
          discount_bps?: number
          id?: string
          min_qty?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volume_tiers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bump_product_pricing_version: {
        Args: { p_product_id: string }
        Returns: undefined
      }
      claim_print_job: {
        Args: { p_job_id: string; p_lease_seconds: number }
        Returns: Database["public"]["Tables"]["print_jobs"]["Row"][]
      }
      decide_proof: {
        Args: { p_approve: boolean; p_comment: string; p_proof_id: string }
        Returns: Database["public"]["Enums"]["proof_status"]
      }
      is_admin: { Args: never; Returns: boolean }
      mark_order_paid: {
        Args: {
          p_amount_minor: number
          p_currency: string
          p_order_id: string
          p_payment_intent_id: string
          p_session_id: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "customer" | "admin"
      order_status:
        | "quote"
        | "order"
        | "artwork"
        | "proof"
        | "production"
        | "completed"
        | "cancelled"
      pricing_model: "area" | "fixed" | "per_item"
      print_job_status: "queued" | "running" | "done" | "failed"
      proof_status: "pending" | "approved" | "changes_requested" | "superseded"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["customer", "admin"],
      order_status: [
        "quote",
        "order",
        "artwork",
        "proof",
        "production",
        "completed",
        "cancelled",
      ],
      pricing_model: ["area", "fixed", "per_item"],
      print_job_status: ["queued", "running", "done", "failed"],
      proof_status: ["pending", "approved", "changes_requested", "superseded"],
    },
  },
} as const
