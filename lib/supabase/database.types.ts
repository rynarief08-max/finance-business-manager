
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"business_id": string | null,"created_at": string,"entity": string,"entity_id": string | null,"id": string,"new_data": Json | null,"old_data": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"business_id"?: string | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"business_id"?: string | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_logs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage_logs": {
                  Row: {
                    "answer": string | null,"business_id": string,"created_at": string,"id": string,"input_tokens": number | null,"model": string | null,"output_tokens": number | null,"owner_id": string,"question": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer"?: string | null,"business_id": string,"created_at"?: string,"id"?: string,"input_tokens"?: number | null,"model"?: string | null,"output_tokens"?: number | null,"owner_id": string,"question": string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "answer"?: string | null,"business_id"?: string,"created_at"?: string,"id"?: string,"input_tokens"?: number | null,"model"?: string | null,"output_tokens"?: number | null,"owner_id"?: string,"question"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_logs_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_logs_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"asset_history": {
                  Row: {
                    "asset_id": string,"business_id": string,"condition": string,"created_at": string,"created_by": string | null,"event": string,"id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"business_id": string,"condition": string,"created_at"?: string,"created_by"?: string | null,"event": string,"id"?: string,"value": number
                  }
                  Update: {
                    "asset_id"?: string,"business_id"?: string,"condition"?: string,"created_at"?: string,"created_by"?: string | null,"event"?: string,"id"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_history_business_id_asset_id_fkey"
      columns: ["business_id","asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "asset_history_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asset_history_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "attachment_name": string | null,"attachment_path": string | null,"business_id": string,"category": string,"condition": string,"created_at": string,"created_by": string,"current_value": number,"deleted_at": string | null,"description": string | null,"id": string,"idempotency_key": string | null,"name": string,"purchase_date": string,"purchase_price": number,"transaction_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_name"?: string | null,"attachment_path"?: string | null,"business_id": string,"category": string,"condition": string,"created_at"?: string,"created_by": string,"current_value": number,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"idempotency_key"?: string | null,"name": string,"purchase_date": string,"purchase_price": number,"transaction_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "attachment_name"?: string | null,"attachment_path"?: string | null,"business_id"?: string,"category"?: string,"condition"?: string,"created_at"?: string,"created_by"?: string,"current_value"?: number,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"idempotency_key"?: string | null,"name"?: string,"purchase_date"?: string,"purchase_price"?: number,"transaction_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "assets_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "assets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "address": string | null,"business_id": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"business_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"business_members": {
                  Row: {
                    "branch_id": string | null,"business_id": string,"created_at": string,"id": string,"modules": (string)[] | null,"role": Database["public"]['Enums']["member_role"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"business_id": string,"created_at"?: string,"id"?: string,"modules"?: (string)[] | null,"role": Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "branch_id"?: string | null,"business_id"?: string,"created_at"?: string,"id"?: string,"modules"?: (string)[] | null,"role"?: Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_members_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "business_members_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"businesses": {
                  Row: {
                    "accounting_basis": Database["public"]['Enums']["accounting_basis"],"address": string | null,"business_type": string,"category": string,"created_at": string,"currency": string,"deleted_at": string | null,"email": string | null,"id": string,"is_demo": boolean,"logo_path": string | null,"monthly_profit_target": number | null,"name": string,"onboarding_completed": boolean,"owner_id": string,"phone": string | null,"tax_id": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accounting_basis"?: Database["public"]['Enums']["accounting_basis"],"address"?: string | null,"business_type": string,"category": string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"monthly_profit_target"?: number | null,"name": string,"onboarding_completed"?: boolean,"owner_id": string,"phone"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "accounting_basis"?: Database["public"]['Enums']["accounting_basis"],"address"?: string | null,"business_type"?: string,"category"?: string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_path"?: string | null,"monthly_profit_target"?: number | null,"name"?: string,"onboarding_completed"?: boolean,"owner_id"?: string,"phone"?: string | null,"tax_id"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "businesses_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"is_active": boolean,"is_default": boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"statement_group": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"statement_group": string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"is_default"?: boolean,"kind"?: Database["public"]['Enums']["category_kind"],"name"?: string,"statement_group"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "address": string | null,"business_id": string,"created_at": string,"deleted_at": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_id": string,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"business_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"error_logs": {
                  Row: {
                    "created_at": string,"detail": string | null,"id": string,"message": string,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string | null,"id"?: string,"message": string,"scope": string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string | null,"id"?: string,"message"?: string,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"financial_accounts": {
                  Row: {
                    "account_number": string | null,"archived_at": string | null,"business_id": string,"created_at": string,"current_balance": number,"id": string,"institution": string | null,"name": string,"opening_balance": number,"opening_date": string,"type": Database["public"]['Enums']["account_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_number"?: string | null,"archived_at"?: string | null,"business_id": string,"created_at"?: string,"current_balance"?: number,"id"?: string,"institution"?: string | null,"name": string,"opening_balance"?: number,"opening_date": string,"type": Database["public"]['Enums']["account_type"],"updated_at"?: string
                  }
                  Update: {
                    "account_number"?: string | null,"archived_at"?: string | null,"business_id"?: string,"created_at"?: string,"current_balance"?: number,"id"?: string,"institution"?: string | null,"name"?: string,"opening_balance"?: number,"opening_date"?: string,"type"?: Database["public"]['Enums']["account_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_accounts_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"invitations": {
                  Row: {
                    "business_id": string,"created_at": string,"email": string,"expires_at": string,"id": string,"invited_by": string,"modules": (string)[] | null,"role": Database["public"]['Enums']["member_role"],"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"email": string,"expires_at"?: string,"id"?: string,"invited_by": string,"modules"?: (string)[] | null,"role": Database["public"]['Enums']["member_role"],"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string,"modules"?: (string)[] | null,"role"?: Database["public"]['Enums']["member_role"],"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "amount": number,"created_at": string,"credit": number,"currency": string,"expires_at": string,"id": string,"kind": string,"order_id": string,"paid_at": string | null,"payment_type": string | null,"plan_id": string,"plan_price": number,"provider": string,"provider_transaction_id": string | null,"redirect_url": string | null,"status": Database["public"]['Enums']["invoice_status"],"subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"credit"?: number,"currency"?: string,"expires_at"?: string,"id"?: string,"kind": string,"order_id": string,"paid_at"?: string | null,"payment_type"?: string | null,"plan_id": string,"plan_price": number,"provider"?: string,"provider_transaction_id"?: string | null,"redirect_url"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subscription_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"credit"?: number,"currency"?: string,"expires_at"?: string,"id"?: string,"kind"?: string,"order_id"?: string,"paid_at"?: string | null,"payment_type"?: string | null,"plan_id"?: string,"plan_price"?: number,"provider"?: string,"provider_transaction_id"?: string | null,"redirect_url"?: string | null,"status"?: Database["public"]['Enums']["invoice_status"],"subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ledger_entries": {
                  Row: {
                    "account_id": string,"amount": number,"business_id": string,"created_at": string,"direction": string,"entry_date": string,"id": string,"seq": number,"transaction_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount": number,"business_id": string,"created_at"?: string,"direction": string,"entry_date": string,"id"?: string,"seq"?: never,"transaction_id"?: string | null
                  }
                  Update: {
                    "account_id"?: string,"amount"?: number,"business_id"?: string,"created_at"?: string,"direction"?: string,"entry_date"?: string,"id"?: string,"seq"?: never,"transaction_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_business_id_account_id_fkey"
      columns: ["business_id","account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "ledger_entries_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "ledger_entries_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"business_id": string | null,"created_at": string,"dedupe_key": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"business_id"?: string | null,"created_at"?: string,"dedupe_key": string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"business_id"?: string | null,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payable_payments": {
                  Row: {
                    "amount": number,"business_id": string,"created_at": string,"created_by": string,"id": string,"idempotency_key": string,"notes": string | null,"payable_id": string,"payment_date": string,"transaction_id": string,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"business_id": string,"created_at"?: string,"created_by": string,"id"?: string,"idempotency_key": string,"notes"?: string | null,"payable_id": string,"payment_date": string,"transaction_id": string,"voided_at"?: string | null
                  }
                  Update: {
                    "amount"?: number,"business_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"idempotency_key"?: string,"notes"?: string | null,"payable_id"?: string,"payment_date"?: string,"transaction_id"?: string,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payable_payments_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payable_payments_business_id_payable_id_fkey"
      columns: ["business_id","payable_id"]
isOneToOne: false
      referencedRelation: "payables"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payable_payments_business_id_payable_id_fkey"
      columns: ["business_id","payable_id"]
isOneToOne: false
      referencedRelation: "payables_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payable_payments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payable_payments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payable_payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payables": {
                  Row: {
                    "amount_paid": number,"branch_id": string | null,"business_id": string,"category_id": string,"created_at": string,"created_by": string,"deleted_at": string | null,"due_date": string,"id": string,"idempotency_key": string | null,"issue_date": string,"notes": string | null,"number": string,"supplier_id": string,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid"?: number,"branch_id"?: string | null,"business_id": string,"category_id": string,"created_at"?: string,"created_by": string,"deleted_at"?: string | null,"due_date": string,"id"?: string,"idempotency_key"?: string | null,"issue_date": string,"notes"?: string | null,"number": string,"supplier_id": string,"total_amount": number,"updated_at"?: string
                  }
                  Update: {
                    "amount_paid"?: number,"branch_id"?: string | null,"business_id"?: string,"category_id"?: string,"created_at"?: string,"created_by"?: string,"deleted_at"?: string | null,"due_date"?: string,"id"?: string,"idempotency_key"?: string | null,"issue_date"?: string,"notes"?: string | null,"number"?: string,"supplier_id"?: string,"total_amount"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payables_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payables_business_id_supplier_id_fkey"
      columns: ["business_id","supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "created_at": string,"event_key": string,"id": string,"order_id": string,"payload": NonNullable<Json>,"provider": string,"result": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_key": string,"id"?: string,"order_id": string,"payload": NonNullable<Json>,"provider": string,"result"?: string | null,"status": string
                  }
                  Update: {
                    "created_at"?: string,"event_key"?: string,"id"?: string,"order_id"?: string,"payload"?: NonNullable<Json>,"provider"?: string,"result"?: string | null,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_admins_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"phone": string | null,"suspended_at": string | null,"suspended_reason": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"email": string,"full_name"?: string,"id": string,"phone"?: string | null,"suspended_at"?: string | null,"suspended_reason"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null,"suspended_at"?: string | null,"suspended_reason"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"receivable_payments": {
                  Row: {
                    "amount": number,"business_id": string,"created_at": string,"created_by": string,"id": string,"idempotency_key": string,"notes": string | null,"payment_date": string,"receivable_id": string,"transaction_id": string,"voided_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"business_id": string,"created_at"?: string,"created_by": string,"id"?: string,"idempotency_key": string,"notes"?: string | null,"payment_date": string,"receivable_id": string,"transaction_id": string,"voided_at"?: string | null
                  }
                  Update: {
                    "amount"?: number,"business_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"idempotency_key"?: string,"notes"?: string | null,"payment_date"?: string,"receivable_id"?: string,"transaction_id"?: string,"voided_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receivable_payments_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receivable_payments_business_id_receivable_id_fkey"
      columns: ["business_id","receivable_id"]
isOneToOne: false
      referencedRelation: "receivables"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivable_payments_business_id_receivable_id_fkey"
      columns: ["business_id","receivable_id"]
isOneToOne: false
      referencedRelation: "receivables_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivable_payments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivable_payments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivable_payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"receivables": {
                  Row: {
                    "amount_paid": number,"branch_id": string | null,"business_id": string,"category_id": string,"created_at": string,"created_by": string,"customer_id": string,"deleted_at": string | null,"due_date": string,"id": string,"idempotency_key": string | null,"issue_date": string,"notes": string | null,"number": string,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid"?: number,"branch_id"?: string | null,"business_id": string,"category_id": string,"created_at"?: string,"created_by": string,"customer_id": string,"deleted_at"?: string | null,"due_date": string,"id"?: string,"idempotency_key"?: string | null,"issue_date": string,"notes"?: string | null,"number": string,"total_amount": number,"updated_at"?: string
                  }
                  Update: {
                    "amount_paid"?: number,"branch_id"?: string | null,"business_id"?: string,"category_id"?: string,"created_at"?: string,"created_by"?: string,"customer_id"?: string,"deleted_at"?: string | null,"due_date"?: string,"id"?: string,"idempotency_key"?: string | null,"issue_date"?: string,"notes"?: string | null,"number"?: string,"total_amount"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "receivables_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receivables_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_plans": {
                  Row: {
                    "ai_monthly_quota": number,"code": string,"created_at": string,"description": string,"features": NonNullable<Json>,"id": string,"is_active": boolean,"max_businesses": number | null,"max_transactions_per_month": number | null,"name": string,"price": number,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_monthly_quota"?: number,"code": string,"created_at"?: string,"description"?: string,"features"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"max_businesses"?: number | null,"max_transactions_per_month"?: number | null,"name": string,"price": number,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "ai_monthly_quota"?: number,"code"?: string,"created_at"?: string,"description"?: string,"features"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"max_businesses"?: number | null,"max_transactions_per_month"?: number | null,"name"?: string,"price"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"id": string,"next_plan_id": string | null,"period_end": string,"period_start": string,"plan_id": string,"price_paid": number,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"id"?: string,"next_plan_id"?: string | null,"period_end": string,"period_start": string,"plan_id": string,"price_paid"?: number,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"id"?: string,"next_plan_id"?: string | null,"period_end"?: string,"period_start"?: string,"plan_id"?: string,"price_paid"?: number,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_next_plan_id_fkey"
      columns: ["next_plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "subscription_plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "address": string | null,"business_id": string,"created_at": string,"deleted_at": string | null,"email": string | null,"id": string,"name": string,"notes": string | null,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_id": string,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"business_id"?: string,"created_at"?: string,"deleted_at"?: string | null,"email"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suppliers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    }
                  ]
                },"support_ticket_messages": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"from_staff": boolean,"id": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"from_staff"?: boolean,"id"?: string,"ticket_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"from_staff"?: boolean,"id"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_ticket_messages_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_ticket_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "business_id": string | null,"category": string,"created_at": string,"id": string,"is_priority": boolean,"status": Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"is_priority"?: boolean,"status"?: Database["public"]['Enums']["ticket_status"],"subject": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "business_id"?: string | null,"category"?: string,"created_at"?: string,"id"?: string,"is_priority"?: boolean,"status"?: Database["public"]['Enums']["ticket_status"],"subject"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_attachments": {
                  Row: {
                    "business_id": string,"created_at": string,"file_name": string,"id": string,"mime_type": string,"path": string,"size_bytes": number,"transaction_id": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"file_name": string,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"transaction_id": string,"uploaded_by": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"file_name"?: string,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"transaction_id"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_attachments_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transaction_attachments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transaction_attachments_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transaction_attachments_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "account_id": string,"amount": number,"branch_id": string | null,"business_id": string,"category_id": string | null,"created_at": string,"created_by": string,"customer_id": string | null,"deleted_at": string | null,"deleted_by": string | null,"description": string,"id": string,"idempotency_key": string | null,"notes": string | null,"number": string,"party_name": string | null,"payment_method": Database["public"]['Enums']["payment_method"],"reference": string | null,"source": string,"supplier_id": string | null,"transaction_date": string,"type": Database["public"]['Enums']["transaction_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount": number,"branch_id"?: string | null,"business_id": string,"category_id"?: string | null,"created_at"?: string,"created_by": string,"customer_id"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"description": string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"number": string,"party_name"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"reference"?: string | null,"source"?: string,"supplier_id"?: string | null,"transaction_date": string,"type": Database["public"]['Enums']["transaction_type"],"updated_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"amount"?: number,"branch_id"?: string | null,"business_id"?: string,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"customer_id"?: string | null,"deleted_at"?: string | null,"deleted_by"?: string | null,"description"?: string,"id"?: string,"idempotency_key"?: string | null,"notes"?: string | null,"number"?: string,"party_name"?: string | null,"payment_method"?: Database["public"]['Enums']["payment_method"],"reference"?: string | null,"source"?: string,"supplier_id"?: string | null,"transaction_date"?: string,"type"?: Database["public"]['Enums']["transaction_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_business_id_account_id_fkey"
      columns: ["business_id","account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_business_id_supplier_id_fkey"
      columns: ["business_id","supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_deleted_by_fkey"
      columns: ["deleted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"transfers": {
                  Row: {
                    "amount": number,"business_id": string,"created_at": string,"from_account_id": string,"id": string,"to_account_id": string,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"business_id": string,"created_at"?: string,"from_account_id": string,"id"?: string,"to_account_id": string,"transaction_id": string
                  }
                  Update: {
                    "amount"?: number,"business_id"?: string,"created_at"?: string,"from_account_id"?: string,"id"?: string,"to_account_id"?: string,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transfers_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transfers_business_id_from_account_id_fkey"
      columns: ["business_id","from_account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transfers_business_id_to_account_id_fkey"
      columns: ["business_id","to_account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transfers_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transfers_business_id_transaction_id_fkey"
      columns: ["business_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions_view"
      referencedColumns: ["business_id","id"]
    }
                  ]
                }
          }
          Views: {
            "payables_view": {
                  Row: {
                    "amount_paid": number,"branch_id": string | null,"business_id": string,"category_id": string,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"created_by": string,"days_overdue": number | null,"deleted_at": string | null,"due_date": string,"id": string,"idempotency_key": string | null,"issue_date": string,"notes": string | null,"number": string,"remaining": number | null,"status": string | null,"supplier_id": string,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "payables_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payables_business_id_supplier_id_fkey"
      columns: ["business_id","supplier_id"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payables_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"receivables_view": {
                  Row: {
                    "amount_paid": number,"branch_id": string | null,"business_id": string,"category_id": string,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"created_by": string,"customer_id": string,"days_overdue": number | null,"deleted_at": string | null,"due_date": string,"id": string,"idempotency_key": string | null,"issue_date": string,"notes": string | null,"number": string,"remaining": number | null,"status": string | null,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "receivables_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "receivables_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receivables_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions_view": {
                  Row: {
                    "account_id": string,"account_name": string | null,"amount": number,"branch_id": string | null,"branch_name": string | null,"business_id": string,"category_id": string | null,"category_name": string | null,"created_at": string,"created_by": string,"created_by_name": string | null,"description": string,"has_attachment": boolean | null,"id": string,"notes": string | null,"number": string,"party_name": string | null,"payment_method": Database["public"]['Enums']["payment_method"],"reference": string | null,"search_text": string | null,"source": string,"to_account_id": string | null,"to_account_name": string | null,"transaction_date": string,"type": Database["public"]['Enums']["transaction_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "transactions_business_id_account_id_fkey"
      columns: ["business_id","account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_branch_id_fkey"
      columns: ["business_id","branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_category_id_fkey"
      columns: ["business_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "transactions_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_invitation":
{ Args: { "p_id": string }; Returns: string
                           },
"account_history":
{ Args: { "p_account": string,"p_limit"?: number,"p_offset"?: number }; Returns: {
              "amount": number,"description": string,"direction": string,"entry_date": string,"entry_id": string,"number": string,"running_balance": number,"total_count": number,"transaction_id": string,"type": string
            }[]
                           },
"account_options":
{ Args: { "p_business": string }; Returns: {
              "id": string,"name": string,"type": Database["public"]['Enums']["account_type"]
            }[]
                           },
"admin_activity":
{ Args: { "p_limit": number,"p_offset": number }; Returns: {
              "action": string,"actor": string,"business": string,"created_at": string,"entity": string,"id": string,"total_count": number
            }[]
                           },
"admin_businesses":
{ Args: { "p_limit": number,"p_offset": number,"p_search": string }; Returns: {
              "category": string,"created_at": string,"id": string,"members": number,"name": string,"owner_email": string,"plan": string,"total_count": number,"transactions": number
            }[]
                           },
"admin_health":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_payments":
{ Args: { "p_limit": number,"p_offset": number,"p_status": string }; Returns: {
              "amount": number,"created_at": string,"email": string,"id": string,"kind": string,"order_id": string,"paid_at": string,"payment_type": string,"plan": string,"status": Database["public"]['Enums']["invoice_status"],"total_count": number
            }[]
                           },
"admin_set_suspended":
{ Args: { "p_reason": string,"p_suspend": boolean,"p_user": string }; Returns: undefined
                           },
"admin_subscriptions":
{ Args: { "p_limit": number,"p_offset": number,"p_state": string }; Returns: {
              "email": string,"id": string,"period_end": string,"period_start": string,"plan": string,"state": string,"total_count": number
            }[]
                           },
"admin_tickets":
{ Args: { "p_limit": number,"p_offset": number,"p_status": string }; Returns: {
              "category": string,"created_at": string,"email": string,"id": string,"is_priority": boolean,"status": Database["public"]['Enums']["ticket_status"],"subject": string,"total_count": number,"updated_at": string
            }[]
                           },
"admin_update_plan":
{ Args: { "p": Json,"p_id": string }; Returns: undefined
                           },
"admin_users":
{ Args: { "p_limit": number,"p_offset": number,"p_search": string }; Returns: {
              "businesses": number,"created_at": string,"email": string,"id": string,"is_admin": boolean,"last_sign_in_at": string,"name": string,"plan": string,"suspended_at": string,"suspended_reason": string,"total_count": number
            }[]
                           },
"ai_begin":
{ Args: { "p_business": string,"p_question": string }; Returns: Json
                           },
"ai_usage":
{ Args: { "p_business": string }; Returns: Json
                           },
"apply_invoice_payment":
{ Args: { "p_amount": number,"p_event_key": string,"p_order": string,"p_payload": Json,"p_status": string,"p_txn": string,"p_type": string }; Returns: string
                           },
"archive_account":
{ Args: { "p_archive": boolean,"p_id": string }; Returns: undefined
                           },
"business_context":
{ Args: { "p_business": string }; Returns: Json
                           },
"create_business":
{ Args: { "p": Json }; Returns: string
                           },
"create_demo_workspace":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"create_subscription_invoice":
{ Args: { "p_plan": string }; Returns: {
              "amount": number,
"created_at": string,
"credit": number,
"currency": string,
"expires_at": string,
"id": string,
"kind": string,
"order_id": string,
"paid_at": string | null,
"payment_type": string | null,
"plan_id": string,
"plan_price": number,
"provider": string,
"provider_transaction_id": string | null,
"redirect_url": string | null,
"status": Database["public"]['Enums']["invoice_status"],
"subscription_id": string | null,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "invoices"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_ticket":
{ Args: { "p_body": string,"p_business": string,"p_category": string,"p_subject": string }; Returns: string
                           },
"delete_asset":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_business":
{ Args: { "p_business": string,"p_name": string }; Returns: undefined
                           },
"delete_payable":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_receivable":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_transaction":
{ Args: { "p_id": string }; Returns: undefined
                           },
"get_invitation":
{ Args: { "p_id": string }; Returns: Json
                           },
"invite_member":
{ Args: { "p_business": string,"p_email": string,"p_modules"?: (string)[],"p_role": Database["public"]['Enums']["member_role"] }; Returns: string
                           },
"list_activity":
{ Args: { "p_business": string,"p_limit": number,"p_offset": number }; Returns: {
              "action": string,"actor": string,"amount": string,"created_at": string,"entity": string,"id": string,"subject": string,"total_count": number
            }[]
                           },
"list_members":
{ Args: { "p_business": string }; Returns: {
              "branch_id": string,"email": string,"id": string,"joined_at": string,"modules": (string)[],"name": string,"role": Database["public"]['Enums']["member_role"],"user_id": string
            }[]
                           },
"my_subscription":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_workspaces":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"is_demo": boolean,"logo_path": string,"name": string,"onboarding_completed": boolean,"role": Database["public"]['Enums']["member_role"]
            }[]
                           },
"rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_seconds": number }; Returns: boolean
                           },
"record_payable_payment":
{ Args: { "p_account": string,"p_amount": number,"p_date": string,"p_id": string,"p_key": string,"p_method": Database["public"]['Enums']["payment_method"],"p_notes": string }; Returns: string
                           },
"record_receivable_payment":
{ Args: { "p_account": string,"p_amount": number,"p_date": string,"p_id": string,"p_key": string,"p_method": Database["public"]['Enums']["payment_method"],"p_notes": string }; Returns: string
                           },
"refresh_all_notifications":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"refresh_notifications":
{ Args: { "p_business": string }; Returns: undefined
                           },
"remove_member":
{ Args: { "p_id": string }; Returns: undefined
                           },
"reply_ticket":
{ Args: { "p_body": string,"p_ticket": string }; Returns: undefined
                           },
"report_cash_flow":
{ Args: { "p_business": string,"p_from": string,"p_to": string }; Returns: Json
                           },
"report_cash_series":
{ Args: { "p_business": string,"p_from": string,"p_grain": string,"p_to": string }; Returns: {
              "bucket": string,"inflow": number,"outflow": number
            }[]
                           },
"report_categories":
{ Args: { "p_basis": Database["public"]['Enums']["accounting_basis"],"p_branch"?: string,"p_business": string,"p_from": string,"p_to": string }; Returns: {
              "amount": number,"category_id": string,"entries": number,"kind": Database["public"]['Enums']["category_kind"],"name": string,"statement_group": string
            }[]
                           },
"report_consolidated":
{ Args: { "p_basis": Database["public"]['Enums']["accounting_basis"],"p_from": string,"p_to": string }; Returns: {
              "business_id": string,"cash": number,"currency": string,"expense": number,"income": number,"name": string,"payables": number,"receivables": number
            }[]
                           },
"report_outstanding":
{ Args: { "p_business": string,"p_from": string,"p_kind": string,"p_to": string }; Returns: {
              "contact": string,"days_overdue": number,"due_date": string,"id": string,"issue_date": string,"number": string,"paid": number,"remaining": number,"total": number
            }[]
                           },
"report_parties":
{ Args: { "p_basis": Database["public"]['Enums']["accounting_basis"],"p_business": string,"p_from": string,"p_to": string }; Returns: {
              "amount": number,"entries": number,"kind": Database["public"]['Enums']["category_kind"],"name": string
            }[]
                           },
"report_profit_series":
{ Args: { "p_basis": Database["public"]['Enums']["accounting_basis"],"p_branch"?: string,"p_business": string,"p_from": string,"p_grain": string,"p_to": string }; Returns: {
              "bucket": string,"expense": number,"income": number
            }[]
                           },
"report_summary":
{ Args: { "p_basis": Database["public"]['Enums']["accounting_basis"],"p_branch"?: string,"p_business": string,"p_from": string,"p_to": string }; Returns: Json
                           },
"revoke_invitation":
{ Args: { "p_id": string }; Returns: undefined
                           },
"save_account":
{ Args: { "p": Json,"p_business": string,"p_id": string }; Returns: string
                           },
"save_asset":
{ Args: { "p": Json,"p_business": string,"p_id": string,"p_key"?: string }; Returns: string
                           },
"save_payable":
{ Args: { "p": Json,"p_business": string,"p_id": string,"p_key"?: string }; Returns: string
                           },
"save_receivable":
{ Args: { "p": Json,"p_business": string,"p_id": string,"p_key"?: string }; Returns: string
                           },
"save_transaction":
{ Args: { "p": Json,"p_business": string,"p_id": string,"p_key"?: string }; Returns: string
                           },
"schedule_plan_change":
{ Args: { "p_plan": string }; Returns: undefined
                           },
"update_member":
{ Args: { "p_branch": string,"p_id": string,"p_modules": (string)[],"p_role": Database["public"]['Enums']["member_role"] }; Returns: undefined
                           },
"void_payable_payment":
{ Args: { "p_payment": string }; Returns: undefined
                           },
"void_receivable_payment":
{ Args: { "p_payment": string }; Returns: undefined
                           }
          }
          Enums: {
            "account_type": "cash"|"bank"|"ewallet"|"other","accounting_basis": "cash"|"accrual","category_kind": "income"|"expense","invoice_status": "pending"|"paid"|"failed"|"expired"|"refunded","member_role": "owner"|"admin"|"accountant"|"cashier"|"viewer","payment_method": "cash"|"bank_transfer"|"qris"|"debit_card"|"credit_card"|"ewallet"|"other","ticket_status": "open"|"in_progress"|"resolved"|"closed","transaction_type": "income"|"expense"|"transfer"|"asset_purchase"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_type": ["cash", "bank", "ewallet", "other"],"accounting_basis": ["cash", "accrual"],"category_kind": ["income", "expense"],"invoice_status": ["pending", "paid", "failed", "expired", "refunded"],"member_role": ["owner", "admin", "accountant", "cashier", "viewer"],"payment_method": ["cash", "bank_transfer", "qris", "debit_card", "credit_card", "ewallet", "other"],"ticket_status": ["open", "in_progress", "resolved", "closed"],"transaction_type": ["income", "expense", "transfer", "asset_purchase"]
          }
        }
} as const
