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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          city: string
          created_at: string
          customer_id: string
          id: string
          is_default: boolean
          label: string | null
          line1: string
          line2: string | null
          updated_at: string
        }
        Insert: {
          city: string
          created_at?: string
          customer_id: string
          id?: string
          is_default?: boolean
          label?: string | null
          line1: string
          line2?: string | null
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          customer_id?: string
          id?: string
          is_default?: boolean
          label?: string | null
          line1?: string
          line2?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_email_outbox: {
        Row: {
          attempt_count: number
          created_at: string
          id: string
          last_attempt_at: string | null
          last_error: string | null
          payload: Json
          recipient: string
          request_id: string
          request_type: string
          sent_at: string | null
          status: string
          submission_key: string | null
        }
        Insert: {
          attempt_count?: number
          created_at?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          payload: Json
          recipient?: string
          request_id: string
          request_type: string
          sent_at?: string | null
          status?: string
          submission_key?: string | null
        }
        Update: {
          attempt_count?: number
          created_at?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          payload?: Json
          recipient?: string
          request_id?: string
          request_type?: string
          sent_at?: string | null
          status?: string
          submission_key?: string | null
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: string
          logo_path: string | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_path?: string | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_path?: string | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      business_document_decisions: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string | null
          decision: string
          decision_channel: string
          document_id: string
          id: string
          recorded_by: string | null
        }
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          decision: string
          decision_channel?: string
          document_id: string
          id?: string
          recorded_by?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          decision?: string
          decision_channel?: string
          document_id?: string
          id?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_document_decisions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_document_decisions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: true
            referencedRelation: "business_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      business_document_items: {
        Row: {
          created_at: string
          description: string
          document_id: string
          id: string
          line_total: number
          product_id: string | null
          quantity: number
          sort_order: number
          unit_price: number
          variant_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          document_id: string
          id?: string
          line_total: number
          product_id?: string | null
          quantity?: number
          sort_order?: number
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          document_id?: string
          id?: string
          line_total?: number
          product_id?: string | null
          quantity?: number
          sort_order?: number
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_document_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "business_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_document_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_document_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      business_document_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          document_id: string
          id: string
          notes: string | null
          provider: string
          provider_checked: boolean
          provider_reference: string
          recorded_by: string | null
          transaction_type: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          document_id: string
          id?: string
          notes?: string | null
          provider: string
          provider_checked?: boolean
          provider_reference: string
          recorded_by?: string | null
          transaction_type: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          document_id?: string
          id?: string
          notes?: string | null
          provider?: string
          provider_checked?: boolean
          provider_reference?: string
          recorded_by?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_document_transactions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "business_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      business_documents: {
        Row: {
          accepted_at: string | null
          billing_address: string | null
          created_at: string
          created_by: string | null
          currency: string
          customer_email: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          discount_amount: number
          discount_authorized_by: string | null
          discount_reason: string | null
          document_number: number
          document_type: string
          grand_total: number
          id: string
          issued_at: string | null
          notes: string | null
          origin_document_id: string | null
          ppda_amount: number
          ppda_rate: number
          rejected_at: string | null
          source_id: string | null
          source_type: string
          status: string
          subtotal: number
          taxable_amount: number
          terms: string | null
          updated_at: string
          valid_until: string | null
          vat_amount: number
          vat_rate: number
        }
        Insert: {
          accepted_at?: string | null
          billing_address?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          discount_amount?: number
          discount_authorized_by?: string | null
          discount_reason?: string | null
          document_number: number
          document_type: string
          grand_total?: number
          id?: string
          issued_at?: string | null
          notes?: string | null
          origin_document_id?: string | null
          ppda_amount?: number
          ppda_rate?: number
          rejected_at?: string | null
          source_id?: string | null
          source_type: string
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Update: {
          accepted_at?: string | null
          billing_address?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          discount_amount?: number
          discount_authorized_by?: string | null
          discount_reason?: string | null
          document_number?: number
          document_type?: string
          grand_total?: number
          id?: string
          issued_at?: string | null
          notes?: string | null
          origin_document_id?: string | null
          ppda_amount?: number
          ppda_rate?: number
          rejected_at?: string | null
          source_id?: string | null
          source_type?: string
          status?: string
          subtotal?: number
          taxable_amount?: number
          terms?: string | null
          updated_at?: string
          valid_until?: string | null
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_documents_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_documents_origin_document_id_fkey"
            columns: ["origin_document_id"]
            isOneToOne: false
            referencedRelation: "business_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          cart_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          variant_id: string | null
        }
        Insert: {
          cart_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          variant_id?: string | null
        }
        Update: {
          cart_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey"
            columns: ["cart_id"]
            isOneToOne: false
            referencedRelation: "carts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          converted_order_id: string | null
          created_at: string
          customer_id: string | null
          id: string
          session_token: string | null
          status: Database["public"]["Enums"]["cart_status_enum"]
          updated_at: string
        }
        Insert: {
          converted_order_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          session_token?: string | null
          status?: Database["public"]["Enums"]["cart_status_enum"]
          updated_at?: string
        }
        Update: {
          converted_order_id?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          session_token?: string | null
          status?: Database["public"]["Enums"]["cart_status_enum"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_converted_order_id_fkey"
            columns: ["converted_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          parent_id: string | null
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
          parent_id?: string | null
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          parent_id?: string | null
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_enquiries: {
        Row: {
          additional_requirements: string | null
          budget: number | null
          contact_person: string
          created_at: string
          delivery_location: string | null
          email: string
          id: string
          internal_notes: string | null
          organisation_name: string
          phone: string
          products_required: string | null
          quantity: number | null
          status: Database["public"]["Enums"]["corporate_status_enum"]
          submission_key: string | null
          updated_at: string
        }
        Insert: {
          additional_requirements?: string | null
          budget?: number | null
          contact_person: string
          created_at?: string
          delivery_location?: string | null
          email: string
          id?: string
          internal_notes?: string | null
          organisation_name: string
          phone: string
          products_required?: string | null
          quantity?: number | null
          status?: Database["public"]["Enums"]["corporate_status_enum"]
          submission_key?: string | null
          updated_at?: string
        }
        Update: {
          additional_requirements?: string | null
          budget?: number | null
          contact_person?: string
          created_at?: string
          delivery_location?: string | null
          email?: string
          id?: string
          internal_notes?: string | null
          organisation_name?: string
          phone?: string
          products_required?: string | null
          quantity?: number | null
          status?: Database["public"]["Enums"]["corporate_status_enum"]
          submission_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      customer_interest_events: {
        Row: {
          category_id: string | null
          created_at: string
          customer_id: string | null
          device_category: string
          event_category: string
          event_name: string
          id: string
          metadata: Json
          page_path: string
          product_id: string | null
          search_term: string | null
          session_id: string
          visitor_id: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          customer_id?: string | null
          device_category: string
          event_category: string
          event_name: string
          id?: string
          metadata?: Json
          page_path: string
          product_id?: string | null
          search_term?: string | null
          session_id: string
          visitor_id: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          customer_id?: string | null
          device_category?: string
          event_category?: string
          event_name?: string
          id?: string
          metadata?: Json
          page_path?: string
          product_id?: string | null
          search_term?: string | null
          session_id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_interest_events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_interest_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_interest_events_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          created_at: string
          id: string
          referral_code: string
          student_status: Database["public"]["Enums"]["student_status_enum"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id: string
          referral_code: string
          student_status?: Database["public"]["Enums"]["student_status_enum"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string
          student_status?: Database["public"]["Enums"]["student_status_enum"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_categories: {
        Row: {
          category_id: string
          discount_id: string
        }
        Insert: {
          category_id: string
          discount_id: string
        }
        Update: {
          category_id?: string
          discount_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_categories_discount_id_fkey"
            columns: ["discount_id"]
            isOneToOne: false
            referencedRelation: "discounts"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_products: {
        Row: {
          discount_id: string
          product_id: string
        }
        Insert: {
          discount_id: string
          product_id: string
        }
        Update: {
          discount_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_products_discount_id_fkey"
            columns: ["discount_id"]
            isOneToOne: false
            referencedRelation: "discounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      discounts: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          max_discount_amount: number | null
          min_order_total: number | null
          min_quantity: number | null
          name: string
          scope: Database["public"]["Enums"]["discount_scope_enum"]
          starts_at: string | null
          type: Database["public"]["Enums"]["discount_type_enum"]
          updated_at: string
          value: number
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          min_order_total?: number | null
          min_quantity?: number | null
          name: string
          scope: Database["public"]["Enums"]["discount_scope_enum"]
          starts_at?: string | null
          type: Database["public"]["Enums"]["discount_type_enum"]
          updated_at?: string
          value: number
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_discount_amount?: number | null
          min_order_total?: number | null
          min_quantity?: number | null
          name?: string
          scope?: Database["public"]["Enums"]["discount_scope_enum"]
          starts_at?: string | null
          type?: Database["public"]["Enums"]["discount_type_enum"]
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      enquiries: {
        Row: {
          created_at: string
          customer_id: string | null
          email: string | null
          id: string
          internal_notes: string | null
          message: string
          name: string
          phone: string | null
          status: Database["public"]["Enums"]["enquiry_status_enum"]
          submission_key: string | null
          topic: Database["public"]["Enums"]["enquiry_topic_enum"]
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          message: string
          name: string
          phone?: string | null
          status?: Database["public"]["Enums"]["enquiry_status_enum"]
          submission_key?: string | null
          topic: Database["public"]["Enums"]["enquiry_topic_enum"]
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          email?: string | null
          id?: string
          internal_notes?: string | null
          message?: string
          name?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["enquiry_status_enum"]
          submission_key?: string | null
          topic?: Database["public"]["Enums"]["enquiry_topic_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "enquiries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          created_at: string
          id: string
          low_stock_threshold: number
          product_id: string
          quantity_on_hand: number
          quantity_reserved: number
          status: Database["public"]["Enums"]["inventory_status_enum"]
          updated_at: string
          variant_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          low_stock_threshold?: number
          product_id: string
          quantity_on_hand?: number
          quantity_reserved?: number
          status?: Database["public"]["Enums"]["inventory_status_enum"]
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          low_stock_threshold?: number
          product_id?: string
          quantity_on_hand?: number
          quantity_reserved?: number
          status?: Database["public"]["Enums"]["inventory_status_enum"]
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          inventory_id: string
          movement_type: Database["public"]["Enums"]["movement_type_enum"]
          note: string | null
          quantity_delta: number
          reference_id: string | null
          reference_type: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_id: string
          movement_type: Database["public"]["Enums"]["movement_type_enum"]
          note?: string | null
          quantity_delta: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          inventory_id?: string
          movement_type?: Database["public"]["Enums"]["movement_type_enum"]
          note?: string | null
          quantity_delta?: number
          reference_id?: string | null
          reference_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: string
          enabled: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          category: string
          enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_user_states: {
        Row: {
          created_at: string
          is_read: boolean
          notification_id: string
          read_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_read?: boolean
          notification_id: string
          read_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_read?: boolean
          notification_id?: string
          read_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_user_states_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          dedupe_key: string | null
          id: string
          is_read: boolean
          recipient_role_id: string | null
          recipient_user_id: string | null
          related_entity_id: string | null
          related_entity_type: string | null
          title: string
          type: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          is_read?: boolean
          recipient_role_id?: string | null
          recipient_user_id?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          dedupe_key?: string | null
          id?: string
          is_read?: boolean
          recipient_role_id?: string | null
          recipient_user_id?: string | null
          related_entity_id?: string | null
          related_entity_type?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_role_id_fkey"
            columns: ["recipient_role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_courier_dispatches: {
        Row: {
          created_at: string
          customer_update: string | null
          delivered_at: string | null
          dispatch_status: string
          dispatched_at: string | null
          order_id: string
          tracking_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          customer_update?: string | null
          delivered_at?: string | null
          dispatch_status?: string
          dispatched_at?: string | null
          order_id: string
          tracking_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          customer_update?: string | null
          delivered_at?: string | null
          dispatch_status?: string
          dispatched_at?: string | null
          order_id?: string
          tracking_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_courier_dispatches_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_fulfilment_item_checks: {
        Row: {
          inspected: boolean
          inspected_at: string | null
          inspected_by: string | null
          order_id: string
          order_item_id: string
          picked: boolean
          picked_at: string | null
          picked_by: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          inspected?: boolean
          inspected_at?: string | null
          inspected_by?: string | null
          order_id: string
          order_item_id: string
          picked?: boolean
          picked_at?: string | null
          picked_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          inspected?: boolean
          inspected_at?: string | null
          inspected_by?: string | null
          order_id?: string
          order_item_id?: string
          picked?: boolean
          picked_at?: string | null
          picked_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_fulfilment_item_checks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_fulfilment_item_checks_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_fulfilment_tasks: {
        Row: {
          order_id: string
          packed_at: string | null
          packed_by: string | null
          picked_at: string | null
          picked_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          order_id: string
          packed_at?: string | null
          packed_by?: string | null
          picked_at?: string | null
          picked_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          order_id?: string
          packed_at?: string | null
          packed_by?: string | null
          picked_at?: string | null
          picked_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_fulfilment_tasks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          discount_amount: number
          id: string
          line_total: number
          order_id: string
          product_id: string
          product_name_snapshot: string
          quantity: number
          sku_snapshot: string
          unit_price: number
          variant_id: string | null
        }
        Insert: {
          discount_amount?: number
          id?: string
          line_total: number
          order_id: string
          product_id: string
          product_name_snapshot: string
          quantity: number
          sku_snapshot: string
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          discount_amount?: number
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string
          product_name_snapshot?: string
          quantity?: number
          sku_snapshot?: string
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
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
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["payment_status_enum"] | null
          id: string
          order_id: string
          to_status: Database["public"]["Enums"]["payment_status_enum"]
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["payment_status_enum"]
            | null
          id?: string
          order_id: string
          to_status: Database["public"]["Enums"]["payment_status_enum"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?:
            | Database["public"]["Enums"]["payment_status_enum"]
            | null
          id?: string
          order_id?: string
          to_status?: Database["public"]["Enums"]["payment_status_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          order_id: string
          provider: string
          provider_reference: string | null
          transaction_type: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          id?: string
          order_id: string
          provider: string
          provider_reference?: string | null
          transaction_type: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          order_id?: string
          provider?: string
          provider_reference?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          order_id: string
          to_status: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id: string
          to_status: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          order_id?: string
          to_status?: string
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
          customer_id: string | null
          delivery_address_id: string | null
          delivery_snapshot: Json | null
          discount_total: number
          fulfillment_type: Database["public"]["Enums"]["fulfillment_type_enum"]
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          internal_notes: string | null
          notes: string | null
          order_number: string
          order_status: Database["public"]["Enums"]["order_status_enum"]
          payment_method: string
          payment_status: Database["public"]["Enums"]["payment_status_enum"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          delivery_address_id?: string | null
          delivery_snapshot?: Json | null
          discount_total?: number
          fulfillment_type: Database["public"]["Enums"]["fulfillment_type_enum"]
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          order_number: string
          order_status?: Database["public"]["Enums"]["order_status_enum"]
          payment_method: string
          payment_status?: Database["public"]["Enums"]["payment_status_enum"]
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          delivery_address_id?: string | null
          delivery_snapshot?: Json | null
          discount_total?: number
          fulfillment_type?: Database["public"]["Enums"]["fulfillment_type_enum"]
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          order_number?: string
          order_status?: Database["public"]["Enums"]["order_status_enum"]
          payment_method?: string
          payment_status?: Database["public"]["Enums"]["payment_status_enum"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_delivery_address_id_fkey"
            columns: ["delivery_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
        }
        Relationships: []
      }
      procurement_budget_events: {
        Row: {
          actor_id: string
          budget_id: string
          created_at: string
          event_data: Json
          event_type: string
          id: string
          reason: string | null
        }
        Insert: {
          actor_id: string
          budget_id: string
          created_at?: string
          event_data?: Json
          event_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          actor_id?: string
          budget_id?: string
          created_at?: string
          event_data?: Json
          event_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "procurement_budget_events_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "procurement_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_budget_monthly_allocations: {
        Row: {
          allocation: number
          budget_id: string
          created_at: string
          id: string
          month_number: number
          updated_at: string
        }
        Insert: {
          allocation: number
          budget_id: string
          created_at?: string
          id?: string
          month_number: number
          updated_at?: string
        }
        Update: {
          allocation?: number
          budget_id?: string
          created_at?: string
          id?: string
          month_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "procurement_budget_monthly_allocations_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "procurement_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_budget_revisions: {
        Row: {
          annual_limit: number
          budget_id: string
          budget_year: number
          change_reason: string | null
          changed_by: string
          created_at: string
          currency_code: string
          id: string
          revision: number
          status: string
        }
        Insert: {
          annual_limit: number
          budget_id: string
          budget_year: number
          change_reason?: string | null
          changed_by: string
          created_at?: string
          currency_code: string
          id?: string
          revision: number
          status: string
        }
        Update: {
          annual_limit?: number
          budget_id?: string
          budget_year?: number
          change_reason?: string | null
          changed_by?: string
          created_at?: string
          currency_code?: string
          id?: string
          revision?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "procurement_budget_revisions_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "procurement_budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      procurement_budgets: {
        Row: {
          annual_limit: number
          approved_at: string | null
          approved_by: string | null
          budget_year: number
          created_at: string
          created_by: string
          currency_code: string
          decision_reason: string | null
          id: string
          last_changed_by: string
          revision: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
        }
        Insert: {
          annual_limit: number
          approved_at?: string | null
          approved_by?: string | null
          budget_year: number
          created_at?: string
          created_by: string
          currency_code: string
          decision_reason?: string | null
          id?: string
          last_changed_by: string
          revision?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          annual_limit?: number
          approved_at?: string | null
          approved_by?: string | null
          budget_year?: number
          created_at?: string
          created_by?: string
          currency_code?: string
          decision_reason?: string | null
          id?: string
          last_changed_by?: string
          revision?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          alt_text: string | null
          created_at: string
          display_order: number
          id: string
          is_primary: boolean
          product_id: string
          storage_path: string
          updated_at: string
          variant_id: string | null
        }
        Insert: {
          alt_text?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          product_id: string
          storage_path: string
          updated_at?: string
          variant_id?: string | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_primary?: boolean
          product_id?: string
          storage_path?: string
          updated_at?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_specifications: {
        Row: {
          id: string
          product_id: string
          spec_definition_id: string
          value: string
          variant_id: string | null
        }
        Insert: {
          id?: string
          product_id: string
          spec_definition_id: string
          value: string
          variant_id?: string | null
        }
        Update: {
          id?: string
          product_id?: string
          spec_definition_id?: string
          value?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_specifications_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_specifications_spec_definition_id_fkey"
            columns: ["spec_definition_id"]
            isOneToOne: false
            referencedRelation: "specification_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_specifications_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
          price: number
          product_id: string
          sale_price: number | null
          sku: string
          status: Database["public"]["Enums"]["variant_status_enum"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
          price: number
          product_id: string
          sale_price?: number | null
          sku: string
          status?: Database["public"]["Enums"]["variant_status_enum"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          price?: number
          product_id?: string
          sale_price?: number | null
          sku?: string
          status?: Database["public"]["Enums"]["variant_status_enum"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_views: {
        Row: {
          customer_id: string | null
          id: string
          product_id: string
          viewed_at: string
        }
        Insert: {
          customer_id?: string | null
          id?: string
          product_id: string
          viewed_at?: string
        }
        Update: {
          customer_id?: string | null
          id?: string
          product_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_views_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_views_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          base_price: number
          brand_id: string | null
          category_id: string
          condition: Database["public"]["Enums"]["condition_enum"]
          created_at: string
          description: string | null
          id: string
          is_featured: boolean
          name: string
          product_type: Database["public"]["Enums"]["product_type_enum"]
          raw_attributes: Json
          sale_price: number | null
          seo_description: string | null
          seo_title: string | null
          sku: string
          slug: string
          status: Database["public"]["Enums"]["product_status_enum"]
          updated_at: string
          view_count: number
          warranty_text: string | null
        }
        Insert: {
          base_price: number
          brand_id?: string | null
          category_id: string
          condition?: Database["public"]["Enums"]["condition_enum"]
          created_at?: string
          description?: string | null
          id?: string
          is_featured?: boolean
          name: string
          product_type: Database["public"]["Enums"]["product_type_enum"]
          raw_attributes?: Json
          sale_price?: number | null
          seo_description?: string | null
          seo_title?: string | null
          sku: string
          slug: string
          status?: Database["public"]["Enums"]["product_status_enum"]
          updated_at?: string
          view_count?: number
          warranty_text?: string | null
        }
        Update: {
          base_price?: number
          brand_id?: string | null
          category_id?: string
          condition?: Database["public"]["Enums"]["condition_enum"]
          created_at?: string
          description?: string | null
          id?: string
          is_featured?: boolean
          name?: string
          product_type?: Database["public"]["Enums"]["product_type_enum"]
          raw_attributes?: Json
          sale_price?: number | null
          seo_description?: string | null
          seo_title?: string | null
          sku?: string
          slug?: string
          status?: Database["public"]["Enums"]["product_status_enum"]
          updated_at?: string
          view_count?: number
          warranty_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_path?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      purchase_order_items: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          line_total: number | null
          product_name_snapshot: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received: number
          sku_snapshot: string
          unit_cost: number
          variant_name_snapshot: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          line_total?: number | null
          product_name_snapshot: string
          purchase_order_id: string
          quantity_ordered: number
          quantity_received?: number
          sku_snapshot: string
          unit_cost: number
          variant_name_snapshot?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          line_total?: number | null
          product_name_snapshot?: string
          purchase_order_id?: string
          quantity_ordered?: number
          quantity_received?: number
          sku_snapshot?: string
          unit_cost?: number
          variant_name_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_receipts: {
        Row: {
          id: string
          linked_at: string
          linked_by: string
          purchase_order_id: string
          stock_receipt_id: string
        }
        Insert: {
          id?: string
          linked_at?: string
          linked_by: string
          purchase_order_id: string
          stock_receipt_id: string
        }
        Update: {
          id?: string
          linked_at?: string
          linked_by?: string
          purchase_order_id?: string
          stock_receipt_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_receipts_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_receipts_stock_receipt_id_fkey"
            columns: ["stock_receipt_id"]
            isOneToOne: true
            referencedRelation: "stock_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          currency_code: string
          expected_delivery_date: string | null
          id: string
          notes: string | null
          order_number: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          supplier_id: string
          supplier_name_snapshot: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by: string
          currency_code?: string
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          order_number: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id: string
          supplier_name_snapshot: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          currency_code?: string
          expected_delivery_date?: string | null
          id?: string
          notes?: string | null
          order_number?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id?: string
          supplier_name_snapshot?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          id: string
          referred_customer_id: string | null
          referred_order_id: string | null
          referrer_customer_id: string
          reward_amount: number | null
          reward_status: Database["public"]["Enums"]["reward_status_enum"]
          status: Database["public"]["Enums"]["referral_status_enum"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          referred_customer_id?: string | null
          referred_order_id?: string | null
          referrer_customer_id: string
          reward_amount?: number | null
          reward_status?: Database["public"]["Enums"]["reward_status_enum"]
          status?: Database["public"]["Enums"]["referral_status_enum"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          referred_customer_id?: string | null
          referred_order_id?: string | null
          referrer_customer_id?: string
          reward_amount?: number | null
          reward_status?: Database["public"]["Enums"]["reward_status_enum"]
          status?: Database["public"]["Enums"]["referral_status_enum"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_customer_id_fkey"
            columns: ["referred_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referred_order_id_fkey"
            columns: ["referred_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_customer_id_fkey"
            columns: ["referrer_customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_bookings: {
        Row: {
          created_at: string
          customer_id: string | null
          end_date: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          internal_notes: string | null
          notes: string | null
          quantity: number
          rental_product_id: string
          start_date: string
          status: Database["public"]["Enums"]["rental_status_enum"]
          submission_key: string | null
          total_charge: number | null
          tracking_token: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          end_date: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          quantity?: number
          rental_product_id: string
          start_date: string
          status?: Database["public"]["Enums"]["rental_status_enum"]
          submission_key?: string | null
          total_charge?: number | null
          tracking_token?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          end_date?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          internal_notes?: string | null
          notes?: string | null
          quantity?: number
          rental_product_id?: string
          start_date?: string
          status?: Database["public"]["Enums"]["rental_status_enum"]
          submission_key?: string | null
          total_charge?: number | null
          tracking_token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_bookings_rental_product_id_fkey"
            columns: ["rental_product_id"]
            isOneToOne: false
            referencedRelation: "rental_products"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_condition_reports: {
        Row: {
          booking_id: string
          condition: string
          created_at: string
          event_type: string
          id: string
          notes: string
          recorded_by: string | null
        }
        Insert: {
          booking_id: string
          condition: string
          created_at?: string
          event_type: string
          id?: string
          notes: string
          recorded_by?: string | null
        }
        Update: {
          booking_id?: string
          condition?: string
          created_at?: string
          event_type?: string
          id?: string
          notes?: string
          recorded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_condition_reports_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "rental_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_payment_transactions: {
        Row: {
          amount: number
          booking_id: string
          created_at: string
          created_by: string | null
          currency: string
          id: string
          provider: string
          provider_reference: string | null
          transaction_type: string
        }
        Insert: {
          amount: number
          booking_id: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          provider: string
          provider_reference?: string | null
          transaction_type: string
        }
        Update: {
          amount?: number
          booking_id?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          provider?: string
          provider_reference?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_payment_transactions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "rental_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_products: {
        Row: {
          created_at: string
          daily_rate: number | null
          deposit_amount: number | null
          id: string
          is_available: boolean
          monthly_rate: number | null
          product_id: string
          updated_at: string
          variant_id: string | null
          weekly_rate: number | null
        }
        Insert: {
          created_at?: string
          daily_rate?: number | null
          deposit_amount?: number | null
          id?: string
          is_available?: boolean
          monthly_rate?: number | null
          product_id: string
          updated_at?: string
          variant_id?: string | null
          weekly_rate?: number | null
        }
        Update: {
          created_at?: string
          daily_rate?: number | null
          deposit_amount?: number | null
          id?: string
          is_available?: boolean
          monthly_rate?: number | null
          product_id?: string
          updated_at?: string
          variant_id?: string | null
          weekly_rate?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rental_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rental_products_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      rental_status_history: {
        Row: {
          booking_id: string
          changed_by: string | null
          created_at: string
          from_status: string | null
          id: string
          note: string | null
          to_status: string
        }
        Insert: {
          booking_id: string
          changed_by?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status: string
        }
        Update: {
          booking_id?: string
          changed_by?: string | null
          created_at?: string
          from_status?: string | null
          id?: string
          note?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rental_status_history_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "rental_bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_parts: {
        Row: {
          cost: number
          id: string
          inventory_movement_id: string | null
          part_name: string
          product_id: string | null
          quantity: number
          ticket_id: string
          variant_id: string | null
        }
        Insert: {
          cost?: number
          id?: string
          inventory_movement_id?: string | null
          part_name: string
          product_id?: string | null
          quantity?: number
          ticket_id: string
          variant_id?: string | null
        }
        Update: {
          cost?: number
          id?: string
          inventory_movement_id?: string | null
          part_name?: string
          product_id?: string | null
          quantity?: number
          ticket_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "repair_parts_inventory_movement_id_fkey"
            columns: ["inventory_movement_id"]
            isOneToOne: false
            referencedRelation: "inventory_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_parts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_parts_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repair_parts_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_status_history: {
        Row: {
          assigned_technician_id: string | null
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["repair_status_enum"] | null
          id: string
          is_baseline: boolean
          ticket_id: string
          to_status: Database["public"]["Enums"]["repair_status_enum"]
        }
        Insert: {
          assigned_technician_id?: string | null
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["repair_status_enum"] | null
          id?: string
          is_baseline?: boolean
          ticket_id: string
          to_status: Database["public"]["Enums"]["repair_status_enum"]
        }
        Update: {
          assigned_technician_id?: string | null
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["repair_status_enum"] | null
          id?: string
          is_baseline?: boolean
          ticket_id?: string
          to_status?: Database["public"]["Enums"]["repair_status_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "repair_status_history_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_tickets: {
        Row: {
          accessories_received: string | null
          assigned_technician_id: string | null
          brand: string | null
          created_at: string
          customer_id: string | null
          device_type: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          model: string | null
          problem_description: string
          quote_amount: number | null
          quote_approved_at: string | null
          serial_number: string | null
          status: Database["public"]["Enums"]["repair_status_enum"]
          submission_key: string | null
          ticket_number: string
          tracking_token: string | null
          updated_at: string
        }
        Insert: {
          accessories_received?: string | null
          assigned_technician_id?: string | null
          brand?: string | null
          created_at?: string
          customer_id?: string | null
          device_type: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          model?: string | null
          problem_description: string
          quote_amount?: number | null
          quote_approved_at?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["repair_status_enum"]
          submission_key?: string | null
          ticket_number: string
          tracking_token?: string | null
          updated_at?: string
        }
        Update: {
          accessories_received?: string | null
          assigned_technician_id?: string | null
          brand?: string | null
          created_at?: string
          customer_id?: string | null
          device_type?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          model?: string | null
          problem_description?: string
          quote_amount?: number | null
          quote_approved_at?: string | null
          serial_number?: string | null
          status?: Database["public"]["Enums"]["repair_status_enum"]
          submission_key?: string | null
          ticket_number?: string
          tracking_token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repair_tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_updates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_internal: boolean
          note: string
          ticket_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_internal?: boolean
          note: string
          ticket_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_internal?: boolean
          note?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "repair_updates_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      repair_work_logs: {
        Row: {
          created_at: string
          duration_minutes: number
          id: string
          internal_note: string | null
          technician_id: string
          ticket_id: string
          work_date: string
          work_performed: string
        }
        Insert: {
          created_at?: string
          duration_minutes: number
          id?: string
          internal_note?: string | null
          technician_id?: string
          ticket_id: string
          work_date?: string
          work_performed: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          id?: string
          internal_note?: string | null
          technician_id?: string
          ticket_id?: string
          work_date?: string
          work_performed?: string
        }
        Relationships: [
          {
            foreignKeyName: "repair_work_logs_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      review_images: {
        Row: {
          alt_text: string | null
          created_at: string
          id: string
          image_url: string
          review_id: string
        }
        Insert: {
          alt_text?: string | null
          created_at?: string
          id?: string
          image_url: string
          review_id: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          id?: string
          image_url?: string
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_images_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          admin_response: string | null
          admin_response_at: string | null
          admin_response_by: string | null
          comment: string | null
          created_at: string
          customer_id: string | null
          id: string
          order_id: string | null
          product_id: string | null
          rating: number
          rental_booking_id: string | null
          repair_ticket_id: string | null
          review_type: Database["public"]["Enums"]["review_type_enum"]
          status: Database["public"]["Enums"]["review_status_enum"]
          title: string | null
          updated_at: string
          verified_purchase: boolean
        }
        Insert: {
          admin_response?: string | null
          admin_response_at?: string | null
          admin_response_by?: string | null
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          order_id?: string | null
          product_id?: string | null
          rating: number
          rental_booking_id?: string | null
          repair_ticket_id?: string | null
          review_type?: Database["public"]["Enums"]["review_type_enum"]
          status?: Database["public"]["Enums"]["review_status_enum"]
          title?: string | null
          updated_at?: string
          verified_purchase?: boolean
        }
        Update: {
          admin_response?: string | null
          admin_response_at?: string | null
          admin_response_by?: string | null
          comment?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          order_id?: string | null
          product_id?: string | null
          rating?: number
          rental_booking_id?: string | null
          repair_ticket_id?: string | null
          review_type?: Database["public"]["Enums"]["review_type_enum"]
          status?: Database["public"]["Enums"]["review_status_enum"]
          title?: string | null
          updated_at?: string
          verified_purchase?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_rental_booking_id_fkey"
            columns: ["rental_booking_id"]
            isOneToOne: false
            referencedRelation: "rental_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_repair_ticket_id_fkey"
            columns: ["repair_ticket_id"]
            isOneToOne: false
            referencedRelation: "repair_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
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
          name: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      site_media: {
        Row: {
          alt_text: string
          created_at: string
          display_order: number
          file_size_bytes: number | null
          id: string
          is_active: boolean
          media_type: string
          mime_type: string | null
          placement: Database["public"]["Enums"]["site_media_placement_enum"]
          storage_path: string
          title: string | null
          updated_at: string
        }
        Insert: {
          alt_text: string
          created_at?: string
          display_order?: number
          file_size_bytes?: number | null
          id?: string
          is_active?: boolean
          media_type?: string
          mime_type?: string | null
          placement: Database["public"]["Enums"]["site_media_placement_enum"]
          storage_path: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          alt_text?: string
          created_at?: string
          display_order?: number
          file_size_bytes?: number | null
          id?: string
          is_active?: boolean
          media_type?: string
          mime_type?: string | null
          placement?: Database["public"]["Enums"]["site_media_placement_enum"]
          storage_path?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      site_promotions: {
        Row: {
          created_at: string
          cta_label: string | null
          cta_url: string | null
          description: string | null
          display_order: number
          ends_at: string | null
          id: string
          is_active: boolean
          media_id: string
          starts_at: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          media_id: string
          starts_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cta_label?: string | null
          cta_url?: string | null
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          media_id?: string
          starts_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_promotions_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "site_media"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          id: string
          is_public: boolean
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          id?: string
          is_public?: boolean
          key: string
          updated_at?: string
          value: Json
        }
        Update: {
          id?: string
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      specification_definitions: {
        Row: {
          data_type: Database["public"]["Enums"]["spec_data_type_enum"]
          display_order: number
          id: string
          key: string
          label: string
          product_type: Database["public"]["Enums"]["product_type_enum"]
          unit: string | null
        }
        Insert: {
          data_type: Database["public"]["Enums"]["spec_data_type_enum"]
          display_order?: number
          id?: string
          key: string
          label: string
          product_type: Database["public"]["Enums"]["product_type_enum"]
          unit?: string | null
        }
        Update: {
          data_type?: Database["public"]["Enums"]["spec_data_type_enum"]
          display_order?: number
          id?: string
          key?: string
          label?: string
          product_type?: Database["public"]["Enums"]["product_type_enum"]
          unit?: string | null
        }
        Relationships: []
      }
      stock_receipt_items: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          line_total: number | null
          product_name_snapshot: string
          quantity_received: number
          receipt_id: string
          sku_snapshot: string
          unit_cost: number
          variant_name_snapshot: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          line_total?: number | null
          product_name_snapshot: string
          quantity_received: number
          receipt_id: string
          sku_snapshot: string
          unit_cost: number
          variant_name_snapshot?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          line_total?: number | null
          product_name_snapshot?: string
          quantity_received?: number
          receipt_id?: string
          sku_snapshot?: string
          unit_cost?: number
          variant_name_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_receipt_items_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_receipt_items_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "stock_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_receipts: {
        Row: {
          created_at: string
          currency_code: string
          id: string
          notes: string | null
          receipt_number: string
          received_at: string
          received_by: string
          supplier_id: string
          supplier_invoice_reference: string | null
          supplier_name_snapshot: string
          total_cost: number
        }
        Insert: {
          created_at?: string
          currency_code?: string
          id?: string
          notes?: string | null
          receipt_number: string
          received_at?: string
          received_by: string
          supplier_id: string
          supplier_invoice_reference?: string | null
          supplier_name_snapshot: string
          total_cost?: number
        }
        Update: {
          created_at?: string
          currency_code?: string
          id?: string
          notes?: string | null
          receipt_number?: string
          received_at?: string
          received_by?: string
          supplier_id?: string
          supplier_invoice_reference?: string | null
          supplier_name_snapshot?: string
          total_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_receipts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      student_verifications: {
        Row: {
          created_at: string
          customer_id: string
          document_path: string | null
          email: string
          expires_at: string | null
          full_name: string
          id: string
          institution: string
          phone: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["verification_status_enum"]
          student_id_number: string
          submission_key: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          document_path?: string | null
          email: string
          expires_at?: string | null
          full_name: string
          id?: string
          institution: string
          phone: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status_enum"]
          student_id_number: string
          submission_key?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          document_path?: string | null
          email?: string
          expires_at?: string | null
          full_name?: string
          id?: string
          institution?: string
          phone?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status_enum"]
          student_id_number?: string
          submission_key?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_verifications_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_compliance_events: {
        Row: {
          actor_id: string
          compliance_record_id: string
          created_at: string
          event_data: Json
          event_type: string
          id: string
          reason: string | null
          supplier_id: string
        }
        Insert: {
          actor_id: string
          compliance_record_id: string
          created_at?: string
          event_data?: Json
          event_type: string
          id?: string
          reason?: string | null
          supplier_id: string
        }
        Update: {
          actor_id?: string
          compliance_record_id?: string
          created_at?: string
          event_data?: Json
          event_type?: string
          id?: string
          reason?: string | null
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_compliance_events_compliance_record_id_fkey"
            columns: ["compliance_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_compliance_events_compliance_record_id_fkey"
            columns: ["compliance_record_id"]
            isOneToOne: false
            referencedRelation: "supplier_compliance_register"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_compliance_events_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_compliance_profiles: {
        Row: {
          decision_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          supplier_id: string
          updated_at: string
        }
        Insert: {
          decision_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          decision_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_compliance_profiles_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: true
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_compliance_records: {
        Row: {
          created_at: string
          created_by: string
          document_id: string | null
          expires_at: string | null
          id: string
          is_required: boolean
          issued_at: string | null
          reference_number: string | null
          requirement_code: string
          requirement_name: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          submitted_by: string | null
          supplier_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          document_id?: string | null
          expires_at?: string | null
          id?: string
          is_required?: boolean
          issued_at?: string | null
          reference_number?: string | null
          requirement_code: string
          requirement_name: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document_id?: string | null
          expires_at?: string | null
          id?: string
          is_required?: boolean
          issued_at?: string | null
          reference_number?: string | null
          requirement_code?: string
          requirement_name?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_compliance_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "supplier_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_compliance_records_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_contract_events: {
        Row: {
          actor_id: string
          contract_id: string
          created_at: string
          event_data: Json
          event_type: string
          id: string
          reason: string | null
        }
        Insert: {
          actor_id: string
          contract_id: string
          created_at?: string
          event_data?: Json
          event_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          actor_id?: string
          contract_id?: string
          created_at?: string
          event_data?: Json
          event_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_contract_events_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "supplier_contract_register"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_contract_events_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "supplier_contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_contracts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          contract_number: string
          contract_type: string
          contract_value: number | null
          created_at: string
          created_by: string
          currency_code: string
          decision_reason: string | null
          effective_date: string
          expiry_date: string
          id: string
          renewal_notice_days: number
          status: string
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          supplier_id: string
          terminated_at: string | null
          terminated_by: string | null
          termination_reason: string | null
          title: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number: string
          contract_type: string
          contract_value?: number | null
          created_at?: string
          created_by: string
          currency_code?: string
          decision_reason?: string | null
          effective_date: string
          expiry_date: string
          id?: string
          renewal_notice_days?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          supplier_id: string
          terminated_at?: string | null
          terminated_by?: string | null
          termination_reason?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number?: string
          contract_type?: string
          contract_value?: number | null
          created_at?: string
          created_by?: string
          currency_code?: string
          decision_reason?: string | null
          effective_date?: string
          expiry_date?: string
          id?: string
          renewal_notice_days?: number
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          supplier_id?: string
          terminated_at?: string | null
          terminated_by?: string | null
          termination_reason?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_documents: {
        Row: {
          created_at: string
          description: string | null
          document_reference: string | null
          document_type: string
          file_size_bytes: number
          id: string
          mime_type: string
          original_file_name: string
          record_id: string
          record_type: string
          storage_path: string
          supplier_id: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          document_reference?: string | null
          document_type: string
          file_size_bytes: number
          id?: string
          mime_type: string
          original_file_name: string
          record_id: string
          record_type: string
          storage_path: string
          supplier_id: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          description?: string | null
          document_reference?: string | null
          document_type?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          original_file_name?: string
          record_id?: string
          record_type?: string
          storage_path?: string
          supplier_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_documents_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_adjustments: {
        Row: {
          adjustment_reference: string
          adjustment_type: string
          amount: number
          currency_code: string
          id: string
          reason: string
          recorded_at: string
          recorded_by: string
          supplier_invoice_id: string
        }
        Insert: {
          adjustment_reference: string
          adjustment_type: string
          amount: number
          currency_code: string
          id?: string
          reason: string
          recorded_at?: string
          recorded_by: string
          supplier_invoice_id: string
        }
        Update: {
          adjustment_reference?: string
          adjustment_type?: string
          amount?: number
          currency_code?: string
          id?: string
          reason?: string
          recorded_at?: string
          recorded_by?: string
          supplier_invoice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_adjustments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoice_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_adjustments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_payments: {
        Row: {
          amount: number
          currency_code: string
          id: string
          notes: string | null
          original_payment_id: string | null
          payment_method: string
          provider: string
          provider_checked: boolean
          provider_reference: string
          recorded_at: string
          recorded_by: string
          supplier_invoice_id: string
          transaction_type: string
        }
        Insert: {
          amount: number
          currency_code: string
          id?: string
          notes?: string | null
          original_payment_id?: string | null
          payment_method: string
          provider: string
          provider_checked?: boolean
          provider_reference: string
          recorded_at?: string
          recorded_by: string
          supplier_invoice_id: string
          transaction_type?: string
        }
        Update: {
          amount?: number
          currency_code?: string
          id?: string
          notes?: string | null
          original_payment_id?: string | null
          payment_method?: string
          provider?: string
          provider_checked?: boolean
          provider_reference?: string
          recorded_at?: string
          recorded_by?: string
          supplier_invoice_id?: string
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_payments_original_payment_id_fkey"
            columns: ["original_payment_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoice_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_payments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoice_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_payments_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_receipts: {
        Row: {
          id: string
          matched_at: string
          matched_by: string
          stock_receipt_id: string
          supplier_invoice_id: string
        }
        Insert: {
          id?: string
          matched_at?: string
          matched_by: string
          stock_receipt_id: string
          supplier_invoice_id: string
        }
        Update: {
          id?: string
          matched_at?: string
          matched_by?: string
          stock_receipt_id?: string
          supplier_invoice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoice_receipts_stock_receipt_id_fkey"
            columns: ["stock_receipt_id"]
            isOneToOne: true
            referencedRelation: "stock_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_receipts_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoice_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_invoice_receipts_supplier_invoice_id_fkey"
            columns: ["supplier_invoice_id"]
            isOneToOne: false
            referencedRelation: "supplier_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoices: {
        Row: {
          created_at: string
          created_by: string
          currency_code: string
          due_date: string | null
          id: string
          invoice_date: string
          invoice_number: string
          notes: string | null
          supplier_id: string
          supplier_invoice_reference: string
          supplier_name_snapshot: string
          total_amount: number
        }
        Insert: {
          created_at?: string
          created_by: string
          currency_code: string
          due_date?: string | null
          id?: string
          invoice_date: string
          invoice_number: string
          notes?: string | null
          supplier_id: string
          supplier_invoice_reference: string
          supplier_name_snapshot: string
          total_amount: number
        }
        Update: {
          created_at?: string
          created_by?: string
          currency_code?: string
          due_date?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          notes?: string | null
          supplier_id?: string
          supplier_invoice_reference?: string
          supplier_name_snapshot?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_reconciliation_events: {
        Row: {
          actor_id: string
          created_at: string
          event_data: Json
          event_type: string
          id: string
          reconciliation_id: string
        }
        Insert: {
          actor_id: string
          created_at?: string
          event_data?: Json
          event_type: string
          id?: string
          reconciliation_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          event_data?: Json
          event_type?: string
          id?: string
          reconciliation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_reconciliation_events_reconciliation_id_fkey"
            columns: ["reconciliation_id"]
            isOneToOne: false
            referencedRelation: "supplier_reconciliations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_reconciliation_lines: {
        Row: {
          amount: number
          direction: string
          document_type: string
          id: string
          match_status: string
          matched_record_id: string | null
          matched_record_type: string | null
          notes: string | null
          reconciliation_id: string
          recorded_at: string
          recorded_by: string
          statement_reference: string
          transaction_date: string
          variance_amount: number
        }
        Insert: {
          amount: number
          direction: string
          document_type: string
          id?: string
          match_status?: string
          matched_record_id?: string | null
          matched_record_type?: string | null
          notes?: string | null
          reconciliation_id: string
          recorded_at?: string
          recorded_by: string
          statement_reference: string
          transaction_date: string
          variance_amount?: number
        }
        Update: {
          amount?: number
          direction?: string
          document_type?: string
          id?: string
          match_status?: string
          matched_record_id?: string | null
          matched_record_type?: string | null
          notes?: string | null
          reconciliation_id?: string
          recorded_at?: string
          recorded_by?: string
          statement_reference?: string
          transaction_date?: string
          variance_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_reconciliation_lines_reconciliation_id_fkey"
            columns: ["reconciliation_id"]
            isOneToOne: false
            referencedRelation: "supplier_reconciliations"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_reconciliations: {
        Row: {
          balance_variance: number | null
          created_at: string
          created_by: string
          currency_code: string
          decided_at: string | null
          decided_by: string | null
          id: string
          internal_ledger_balance: number
          notes: string | null
          reconciliation_number: string
          rejection_reason: string | null
          statement_date: string
          statement_period_end: string
          statement_period_start: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          supplier_id: string
          supplier_name_snapshot: string
          supplier_statement_balance: number
        }
        Insert: {
          balance_variance?: number | null
          created_at?: string
          created_by: string
          currency_code: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          internal_ledger_balance: number
          notes?: string | null
          reconciliation_number: string
          rejection_reason?: string | null
          statement_date: string
          statement_period_end: string
          statement_period_start: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id: string
          supplier_name_snapshot: string
          supplier_statement_balance: number
        }
        Update: {
          balance_variance?: number | null
          created_at?: string
          created_by?: string
          currency_code?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          internal_ledger_balance?: number
          notes?: string | null
          reconciliation_number?: string
          rejection_reason?: string | null
          statement_date?: string
          statement_period_end?: string
          statement_period_start?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id?: string
          supplier_name_snapshot?: string
          supplier_statement_balance?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_reconciliations_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          contact_name: string | null
          created_at: string
          created_by: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          tax_reference: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          created_by: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          tax_reference?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact_name?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          tax_reference?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          added_at: string
          id: string
          product_id: string
          variant_id: string | null
          wishlist_id: string
        }
        Insert: {
          added_at?: string
          id?: string
          product_id: string
          variant_id?: string | null
          wishlist_id: string
        }
        Update: {
          added_at?: string
          id?: string
          product_id?: string
          variant_id?: string | null
          wishlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_wishlist_id_fkey"
            columns: ["wishlist_id"]
            isOneToOne: false
            referencedRelation: "wishlists"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlists: {
        Row: {
          created_at: string
          customer_id: string
          id: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          id?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      inventory_movement_totals: {
        Row: {
          inventory_id: string | null
          last_movement_at: string | null
          movement_count: number | null
          net_quantity_delta: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      storefront_inventory_status: {
        Row: {
          product_id: string | null
          status: Database["public"]["Enums"]["inventory_status_enum"] | null
          variant_id: string | null
        }
        Insert: {
          product_id?: string | null
          status?: Database["public"]["Enums"]["inventory_status_enum"] | null
          variant_id?: string | null
        }
        Update: {
          product_id?: string | null
          status?: Database["public"]["Enums"]["inventory_status_enum"] | null
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_compliance_register: {
        Row: {
          created_at: string | null
          created_by: string | null
          document_id: string | null
          effective_status: string | null
          expires_at: string | null
          id: string | null
          is_required: boolean | null
          issued_at: string | null
          reference_number: string | null
          requirement_code: string | null
          requirement_name: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          submitted_at: string | null
          submitted_by: string | null
          supplier_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          document_id?: string | null
          effective_status?: never
          expires_at?: string | null
          id?: string | null
          is_required?: boolean | null
          issued_at?: string | null
          reference_number?: string | null
          requirement_code?: string | null
          requirement_name?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          document_id?: string | null
          effective_status?: never
          expires_at?: string | null
          id?: string | null
          is_required?: boolean | null
          issued_at?: string | null
          reference_number?: string | null
          requirement_code?: string | null
          requirement_name?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          supplier_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_compliance_records_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "supplier_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_compliance_records_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_contract_register: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          contract_number: string | null
          contract_type: string | null
          contract_value: number | null
          created_at: string | null
          created_by: string | null
          currency_code: string | null
          days_until_expiry: number | null
          decision_reason: string | null
          effective_date: string | null
          effective_status: string | null
          expiry_date: string | null
          id: string | null
          renewal_notice_days: number | null
          status: string | null
          submitted_at: string | null
          submitted_by: string | null
          summary: string | null
          supplier_id: string | null
          terminated_at: string | null
          terminated_by: string | null
          termination_reason: string | null
          title: string | null
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number?: string | null
          contract_type?: string | null
          contract_value?: number | null
          created_at?: string | null
          created_by?: string | null
          currency_code?: string | null
          days_until_expiry?: never
          decision_reason?: string | null
          effective_date?: string | null
          effective_status?: never
          expiry_date?: string | null
          id?: string | null
          renewal_notice_days?: number | null
          status?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          supplier_id?: string | null
          terminated_at?: string | null
          terminated_by?: string | null
          termination_reason?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          contract_number?: string | null
          contract_type?: string | null
          contract_value?: number | null
          created_at?: string | null
          created_by?: string | null
          currency_code?: string | null
          days_until_expiry?: never
          decision_reason?: string | null
          effective_date?: string | null
          effective_status?: never
          expiry_date?: string | null
          id?: string | null
          renewal_notice_days?: number | null
          status?: string | null
          submitted_at?: string | null
          submitted_by?: string | null
          summary?: string | null
          supplier_id?: string | null
          terminated_at?: string | null
          terminated_by?: string | null
          termination_reason?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_contracts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_invoice_balances: {
        Row: {
          adjusted_total: number | null
          amount_paid: number | null
          balance_due: number | null
          created_at: string | null
          created_by: string | null
          credit_total: number | null
          currency_code: string | null
          debit_total: number | null
          due_date: string | null
          id: string | null
          invoice_date: string | null
          invoice_number: string | null
          notes: string | null
          payment_status: string | null
          supplier_id: string | null
          supplier_invoice_reference: string | null
          supplier_name_snapshot: string | null
          total_amount: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_cart_item_quantity: {
        Args: {
          p_cart_id: string
          p_product_id: string
          p_quantity: number
          p_variant_id: string
        }
        Returns: undefined
      }
      add_supplier_reconciliation_line: {
        Args: {
          p_amount: number
          p_direction: string
          p_document_type: string
          p_matched_record_id?: string
          p_matched_record_type?: string
          p_notes?: string
          p_reconciliation_id: string
          p_statement_reference: string
          p_transaction_date: string
        }
        Returns: string
      }
      admin_list_customers: {
        Args: {
          p_activity?: string
          p_limit?: number
          p_offset?: number
          p_registered_from?: string
          p_registered_to?: string
          p_search?: string
        }
        Returns: {
          account_status: string
          active_order_count: number
          completed_order_count: number
          completed_purchase_value: number
          created_at: string
          email: string
          enquiry_count: number
          full_name: string
          id: string
          last_activity: string
          order_count: number
          phone: string
          rental_count: number
          repair_count: number
          student_status: string
          total_count: number
        }[]
      }
      apply_inventory_movement: {
        Args: {
          p_inventory_id: string
          p_movement_type: Database["public"]["Enums"]["movement_type_enum"]
          p_note?: string
          p_quantity_delta: number
          p_reference_id?: string
          p_reference_type?: string
        }
        Returns: undefined
      }
      approve_purchase_order: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      clear_cart_items: { Args: { p_cart_id: string }; Returns: undefined }
      complete_order_packing: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      convert_accepted_quotation_to_invoice: {
        Args: { p_quotation_id: string }
        Returns: {
          invoice_id: string
          invoice_number: number
        }[]
      }
      create_order: {
        Args: {
          p_cart_id: string
          p_delivery_address_id?: string
          p_fulfillment_type: Database["public"]["Enums"]["fulfillment_type_enum"]
          p_guest_delivery_city?: string
          p_guest_delivery_district?: string
          p_guest_delivery_line1?: string
          p_guest_delivery_line2?: string
          p_guest_email?: string
          p_guest_name?: string
          p_guest_phone?: string
          p_notes?: string
          p_payment_method: string
        }
        Returns: {
          order_id: string
          order_number: string
        }[]
      }
      create_order_with_courier: {
        Args: {
          p_cart_id: string
          p_courier_city: string
          p_courier_delivery_mode: string
          p_courier_district: string
          p_courier_other_name: string
          p_courier_provider: string
          p_delivery_address_id: string
          p_fulfillment_type: Database["public"]["Enums"]["fulfillment_type_enum"]
          p_guest_delivery_city: string
          p_guest_delivery_district: string
          p_guest_delivery_line1: string
          p_guest_delivery_line2: string
          p_guest_email: string
          p_guest_name: string
          p_guest_phone: string
          p_notes: string
          p_payment_method: string
        }
        Returns: {
          order_id: string
          order_number: string
        }[]
      }
      create_procurement_budget: {
        Args: {
          p_annual_limit: number
          p_budget_year: number
          p_currency_code: string
          p_reason?: string
        }
        Returns: string
      }
      create_purchase_order: {
        Args: {
          p_currency_code?: string
          p_expected_delivery_date?: string
          p_lines: Json
          p_notes?: string
          p_supplier_id: string
        }
        Returns: string
      }
      create_supplier_contract: {
        Args: {
          p_contract_type: string
          p_contract_value?: number
          p_currency_code?: string
          p_effective_date: string
          p_expiry_date: string
          p_renewal_notice_days?: number
          p_summary?: string
          p_supplier_id: string
          p_title: string
        }
        Returns: string
      }
      create_supplier_reconciliation: {
        Args: {
          p_currency_code: string
          p_notes?: string
          p_period_end: string
          p_period_start: string
          p_statement_date: string
          p_supplier_id: string
          p_supplier_statement_balance: number
        }
        Returns: string
      }
      decide_procurement_budget: {
        Args: { p_approve: boolean; p_budget_id: string; p_reason?: string }
        Returns: undefined
      }
      decide_supplier_compliance: {
        Args: { p_decision: string; p_reason?: string; p_record_id: string }
        Returns: undefined
      }
      decide_supplier_compliance_profile: {
        Args: { p_decision: string; p_reason?: string; p_supplier_id: string }
        Returns: undefined
      }
      decide_supplier_contract: {
        Args: { p_approve: boolean; p_contract_id: string; p_reason?: string }
        Returns: undefined
      }
      decide_supplier_reconciliation: {
        Args: {
          p_approve: boolean
          p_reason?: string
          p_reconciliation_id: string
        }
        Returns: undefined
      }
      generate_order_number: { Args: never; Returns: string }
      generate_procurement_alert_notifications: { Args: never; Returns: number }
      generate_referral_code: { Args: never; Returns: string }
      generate_ticket_number: { Args: never; Returns: string }
      generate_tracking_token: { Args: never; Returns: string }
      get_admin_customer_interest_analytics: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      get_public_review_stats: {
        Args: {
          p_product_id?: string
          p_review_type?: Database["public"]["Enums"]["review_type_enum"]
        }
        Returns: {
          average_rating: number
          five_star: number
          four_star: number
          one_star: number
          review_count: number
          review_type: Database["public"]["Enums"]["review_type_enum"]
          three_star: number
          two_star: number
        }[]
      }
      get_rental_available_quantity: {
        Args: {
          p_end_date?: string
          p_rental_product_id: string
          p_start_date?: string
        }
        Returns: number
      }
      has_permission: {
        Args: { permission_key: string; uid: string }
        Returns: boolean
      }
      has_role: { Args: { role_name: string; uid: string }; Returns: boolean }
      issue_order_invoice: {
        Args: { p_order_id: string }
        Returns: {
          document_id: string
          document_number: number
        }[]
      }
      issue_rental_invoice: {
        Args: { p_booking_id: string }
        Returns: {
          document_id: string
          document_number: number
        }[]
      }
      log_audit_event: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
        }
        Returns: undefined
      }
      mark_role_notification_read: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      purge_customer_interest_events: { Args: never; Returns: number }
      receive_purchase_order: {
        Args: {
          p_lines: Json
          p_notes?: string
          p_order_id: string
          p_supplier_invoice_reference?: string
        }
        Returns: string
      }
      receive_supplier_stock: {
        Args: {
          p_currency_code?: string
          p_lines: Json
          p_notes?: string
          p_supplier_id: string
          p_supplier_invoice_reference?: string
        }
        Returns: string
      }
      record_customer_interest_event: {
        Args: {
          p_category_id?: string
          p_device_category?: string
          p_event_category: string
          p_event_name: string
          p_metadata?: Json
          p_page_path: string
          p_product_id?: string
          p_search_term?: string
          p_session_id: string
          p_visitor_id: string
        }
        Returns: boolean
      }
      record_inventory_reconciliation: {
        Args: { p_inventory_id: string; p_note: string }
        Returns: number
      }
      record_supplier_invoice_adjustment: {
        Args: {
          p_adjustment_reference: string
          p_adjustment_type: string
          p_amount: number
          p_reason: string
          p_supplier_invoice_id: string
        }
        Returns: string
      }
      record_supplier_invoice_payment: {
        Args: {
          p_amount: number
          p_notes?: string
          p_payment_method: string
          p_provider: string
          p_provider_checked?: boolean
          p_provider_reference: string
          p_supplier_invoice_id: string
        }
        Returns: string
      }
      record_supplier_payment_reversal: {
        Args: {
          p_original_payment_id: string
          p_provider: string
          p_provider_checked: boolean
          p_provider_reference: string
          p_reason: string
        }
        Returns: string
      }
      register_supplier_document: {
        Args: {
          p_description?: string
          p_document_reference: string
          p_document_type: string
          p_file_size_bytes: number
          p_mime_type: string
          p_original_file_name: string
          p_record_id: string
          p_record_type: string
          p_storage_path: string
          p_supplier_id: string
        }
        Returns: string
      }
      register_supplier_invoice: {
        Args: {
          p_due_date?: string
          p_invoice_date: string
          p_notes?: string
          p_receipt_ids: string[]
          p_supplier_id: string
          p_supplier_invoice_reference: string
          p_total_amount?: number
        }
        Returns: string
      }
      remove_cart_item: {
        Args: { p_cart_id: string; p_cart_item_id: string }
        Returns: undefined
      }
      remove_repair_part: {
        Args: { p_part_id: string; p_ticket_id: string }
        Returns: undefined
      }
      remove_user_role_atomic: {
        Args: { p_role_id: string; p_user_id: string }
        Returns: boolean
      }
      revise_procurement_budget: {
        Args: { p_annual_limit: number; p_budget_id: string; p_reason: string }
        Returns: undefined
      }
      save_order_fulfilment_item_check: {
        Args: {
          p_inspected: boolean
          p_order_item_id: string
          p_picked: boolean
        }
        Returns: undefined
      }
      save_supplier_compliance_requirement: {
        Args: {
          p_document_id?: string
          p_expires_at?: string
          p_is_required?: boolean
          p_issued_at?: string
          p_reference_number?: string
          p_requirement_code: string
          p_requirement_name: string
          p_supplier_id: string
        }
        Returns: string
      }
      search_storefront_products: {
        Args: {
          p_available_only?: boolean
          p_brand_ids?: string[]
          p_category_id?: string
          p_limit?: number
          p_max_price?: number
          p_min_price?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
        }
        Returns: {
          display_price: number
          has_active_variants: boolean
          product_id: string
          regular_price: number
          total_count: number
        }[]
      }
      set_cart_item_quantity: {
        Args: { p_cart_id: string; p_cart_item_id: string; p_quantity: number }
        Returns: undefined
      }
      set_notification_preference: {
        Args: { p_category: string; p_enabled: boolean }
        Returns: undefined
      }
      set_procurement_budget_monthly_allocations: {
        Args: { p_allocations: Json; p_budget_id: string }
        Returns: undefined
      }
      set_rental_charge: {
        Args: { p_booking_id: string; p_total_charge: number }
        Returns: undefined
      }
      submit_procurement_budget: {
        Args: { p_budget_id: string }
        Returns: undefined
      }
      submit_purchase_order: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      submit_supplier_contract: {
        Args: { p_contract_id: string }
        Returns: undefined
      }
      submit_supplier_reconciliation: {
        Args: { p_reconciliation_id: string }
        Returns: undefined
      }
      terminate_supplier_contract: {
        Args: { p_contract_id: string; p_reason: string }
        Returns: undefined
      }
      update_rental_status_atomic: {
        Args: {
          p_booking_id: string
          p_new_status: Database["public"]["Enums"]["rental_status_enum"]
        }
        Returns: undefined
      }
    }
    Enums: {
      cart_status_enum: "active" | "converted" | "abandoned"
      condition_enum: "new" | "refurbished" | "used"
      corporate_status_enum:
        | "new"
        | "contacted"
        | "quoted"
        | "negotiating"
        | "approved"
        | "completed"
        | "cancelled"
      discount_scope_enum:
        | "all"
        | "category"
        | "product"
        | "student"
        | "campaign"
      discount_type_enum: "percentage" | "fixed"
      enquiry_status_enum: "new" | "read" | "responded" | "closed"
      enquiry_topic_enum:
        | "product"
        | "stock"
        | "pricing"
        | "rental"
        | "repair"
        | "corporate"
        | "other"
        | "order_assistance"
      fulfillment_type_enum: "pickup" | "delivery"
      inventory_status_enum:
        | "in_stock"
        | "low_stock"
        | "out_of_stock"
        | "discontinued"
        | "coming_soon"
      movement_type_enum:
        | "opening"
        | "sale"
        | "return"
        | "adjustment"
        | "rental_checkout"
        | "rental_return"
        | "damage"
        | "lost"
        | "correction"
        | "supplier_receipt"
      order_status_enum:
        | "pending"
        | "confirmed"
        | "processing"
        | "ready_for_pickup"
        | "out_for_delivery"
        | "completed"
        | "cancelled"
        | "refunded"
      payment_status_enum:
        | "unpaid"
        | "paid"
        | "refunded"
        | "partial"
        | "partially_refunded"
      product_status_enum: "draft" | "published" | "archived"
      product_type_enum:
        | "laptop"
        | "desktop"
        | "macbook"
        | "phone"
        | "tablet"
        | "monitor"
        | "printer"
        | "accessory"
        | "networking"
        | "other"
      referral_status_enum: "pending" | "qualified" | "rewarded" | "rejected"
      rental_status_enum:
        | "requested"
        | "approved"
        | "ready"
        | "active"
        | "returned"
        | "overdue"
        | "cancelled"
        | "damaged"
        | "lost"
      repair_status_enum:
        | "checked_in"
        | "diagnosing"
        | "quoted"
        | "awaiting_approval"
        | "in_progress"
        | "ready_for_pickup"
        | "completed"
        | "cancelled"
      review_status_enum: "pending" | "approved" | "rejected" | "hidden"
      review_type_enum: "product" | "rental" | "repair"
      reward_status_enum: "pending" | "issued"
      site_media_placement_enum:
        | "homepage_hero"
        | "homepage_banner"
        | "store_photo"
        | "rental_promo"
        | "corporate_promo"
        | "other"
        | "logo"
        | "footer_logo"
        | "repair_promo"
        | "location"
        | "promotions"
      spec_data_type_enum: "text" | "number" | "boolean" | "enum"
      student_status_enum:
        | "none"
        | "pending"
        | "approved"
        | "rejected"
        | "expired"
      variant_status_enum: "active" | "discontinued"
      verification_status_enum: "pending" | "approved" | "rejected" | "expired"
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
  public: {
    Enums: {
      cart_status_enum: ["active", "converted", "abandoned"],
      condition_enum: ["new", "refurbished", "used"],
      corporate_status_enum: [
        "new",
        "contacted",
        "quoted",
        "negotiating",
        "approved",
        "completed",
        "cancelled",
      ],
      discount_scope_enum: [
        "all",
        "category",
        "product",
        "student",
        "campaign",
      ],
      discount_type_enum: ["percentage", "fixed"],
      enquiry_status_enum: ["new", "read", "responded", "closed"],
      enquiry_topic_enum: [
        "product",
        "stock",
        "pricing",
        "rental",
        "repair",
        "corporate",
        "other",
        "order_assistance",
      ],
      fulfillment_type_enum: ["pickup", "delivery"],
      inventory_status_enum: [
        "in_stock",
        "low_stock",
        "out_of_stock",
        "discontinued",
        "coming_soon",
      ],
      movement_type_enum: [
        "opening",
        "sale",
        "return",
        "adjustment",
        "rental_checkout",
        "rental_return",
        "damage",
        "lost",
        "correction",
        "supplier_receipt",
      ],
      order_status_enum: [
        "pending",
        "confirmed",
        "processing",
        "ready_for_pickup",
        "out_for_delivery",
        "completed",
        "cancelled",
        "refunded",
      ],
      payment_status_enum: [
        "unpaid",
        "paid",
        "refunded",
        "partial",
        "partially_refunded",
      ],
      product_status_enum: ["draft", "published", "archived"],
      product_type_enum: [
        "laptop",
        "desktop",
        "macbook",
        "phone",
        "tablet",
        "monitor",
        "printer",
        "accessory",
        "networking",
        "other",
      ],
      referral_status_enum: ["pending", "qualified", "rewarded", "rejected"],
      rental_status_enum: [
        "requested",
        "approved",
        "ready",
        "active",
        "returned",
        "overdue",
        "cancelled",
        "damaged",
        "lost",
      ],
      repair_status_enum: [
        "checked_in",
        "diagnosing",
        "quoted",
        "awaiting_approval",
        "in_progress",
        "ready_for_pickup",
        "completed",
        "cancelled",
      ],
      review_status_enum: ["pending", "approved", "rejected", "hidden"],
      review_type_enum: ["product", "rental", "repair"],
      reward_status_enum: ["pending", "issued"],
      site_media_placement_enum: [
        "homepage_hero",
        "homepage_banner",
        "store_photo",
        "rental_promo",
        "corporate_promo",
        "other",
        "logo",
        "footer_logo",
        "repair_promo",
        "location",
        "promotions",
      ],
      spec_data_type_enum: ["text", "number", "boolean", "enum"],
      student_status_enum: [
        "none",
        "pending",
        "approved",
        "rejected",
        "expired",
      ],
      variant_status_enum: ["active", "discontinued"],
      verification_status_enum: ["pending", "approved", "rejected", "expired"],
    },
  },
} as const
