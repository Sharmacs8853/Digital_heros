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
      is_admin: { Args: never; Returns: boolean }
    }
    Enums: {
      app_role: "customer" | "admin"
      pricing_model: "area" | "fixed" | "per_item"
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
      pricing_model: ["area", "fixed", "per_item"],
    },
  },
} as const
