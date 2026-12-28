// GENERATED from a disposable PostgreSQL catalog by scripts/database-foundation.mjs. Do not edit.
// Source migration SHA-256:
// 20261226021432_gh_os_rbac_rls_foundation_v1.sql: 5337d7221af0c7f82bb6dcd59a44d670192eb8eda7e78c63e9a0cb6ccafd777f
// 20261226021439_gh_os_database_foundation_v1.sql: 63e20c7be8cecdded39cb8dbae819960349bcc49c611a51f8e5669ef8b0eecf2
// 20261226040118_gh_os_production_crm_v1.sql: c89bb5aa0170795dd22ef0dc33e0b2d3be144e191e9efb8874b47cb41bfe2e71
// 20261226040419_gh_os_crm_intake_v1.sql: db4d0ee499154ae759b10b0f4ee242b9e285857618d021695ebcec00567409ab
// 20261226041224_revenue_engine_database_v1.sql: bc373d2edb39645b3afafc9d4d25bccc82a2a2d8abfb01f964c43774ab376cb1
// 20261226083000_company_master_crm_v1.sql: eed7a795141bfcae0b2b3321f01e46aa17036eab0c4c110eaa91f739f58a3991
// 20261226111500_commercial_engine_v1.sql: 35a147c2a7e0410403510734233803d4921ec8c2b2aa6fe6d3b45f06852518c2
// 20261226183000_crm_operational_activation_v2.sql: 91bbe53870eae6478187936b6f14f7da10ea0c342b1529d12f84b8eb652cf24c
// 20261226190000_crm_proposal_won_evidence_guard_v1.sql: 86d1f8425648ba2d70c78371f50843bed639122a5322e5ff7e6431c3647b8084
// 20261226191113_gh_master_data_database_enforcement_v1.sql: 34478f607c38408daccb81595261fab938e970a31e6ae7e616f7911303831deb
// 20261226195734_crm_evidence_catalog_term_binding_v1.sql: fe6506bdcb659fe1881d57ac689fe205fac31c2fcc23073f0a828d8b9e9c337a
// 20261228070000_crm_intake_identity_v1.sql: 88521eedf080f409d9aea1ddee77ad67154a01506658d50885be5648b3498609
// This is the candidate schema, NOT an attestation of the remote database.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string | null;
          event: string;
          subject_id: string | null;
          role_code: string | null;
          old_state: string | null;
          new_state: string | null;
          occurred_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_id?: string | null;
          event: string;
          subject_id?: string | null;
          role_code?: string | null;
          old_state?: string | null;
          new_state?: string | null;
          occurred_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          actor_id?: string | null;
          event?: string;
          subject_id?: string | null;
          role_code?: string | null;
          old_state?: string | null;
          new_state?: string | null;
          occurred_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      commercial_catalog_releases: {
        Row: {
          organization_id: string;
          catalog_id: string;
          approved_by: string;
          approved_at: string;
        };
        Insert: {
          organization_id: string;
          catalog_id: string;
          approved_by?: string;
          approved_at?: string;
        };
        Update: {
          organization_id?: string;
          catalog_id?: string;
          approved_by?: string;
          approved_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_catalog_releases_organization_id_approved_by_fkey";
            columns: ["organization_id", "approved_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_catalog_releases_organization_id_catalog_id_fkey";
            columns: ["organization_id", "catalog_id"];
            isOneToOne: false;
            referencedRelation: "commercial_catalog_versions";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      commercial_catalog_versions: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          version: number;
          terms: string;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          code: string;
          version: number;
          terms: string;
          created_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          code?: string;
          version?: number;
          terms?: string;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_catalog_versions_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_catalog_versions_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      commercial_contract_drafts: {
        Row: {
          id: string;
          organization_id: string;
          offer_id: string;
          company_id: string;
          snapshot: Json;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          offer_id: string;
          company_id: string;
          snapshot: Json;
          created_by?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          offer_id?: string;
          company_id?: string;
          snapshot?: Json;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_contract_drafts_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_contract_drafts_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_contract_drafts_organization_id_offer_id_fkey";
            columns: ["organization_id", "offer_id"];
            isOneToOne: false;
            referencedRelation: "commercial_offer_approvals";
            referencedColumns: ["organization_id", "offer_id"];
          },
        ];
      };
      commercial_evidence_events: {
        Row: {
          id: string;
          organization_id: string;
          source_id: string;
          event: string;
          actor_id: string;
          reason: string;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          source_id: string;
          event: string;
          actor_id?: string;
          reason: string;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          source_id?: string;
          event?: string;
          actor_id?: string;
          reason?: string;
          recorded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_evidence_events_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_evidence_events_organization_id_source_id_fkey";
            columns: ["organization_id", "source_id"];
            isOneToOne: false;
            referencedRelation: "commercial_evidence_sources";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      commercial_evidence_sources: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          opportunity_id: string;
          offer_id: string;
          offer_version: number;
          contact_id: string;
          purpose: string;
          evidence_type: string;
          approver_name: string;
          approver_position: string;
          occurred_at: string;
          source_ref: string;
          content_sha256: string;
          inspected_by: string;
          inspected_at: string;
          expires_at: string;
          service_scope: string;
          contract_months: number;
          commercial_variations: boolean;
          exception_approval_ref: string | null;
          service_start_at: string | null;
          condition_result: string | null;
          contract_draft_id: string | null;
          supersedes_id: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          opportunity_id: string;
          offer_id: string;
          offer_version: number;
          contact_id: string;
          purpose: string;
          evidence_type: string;
          approver_name: string;
          approver_position: string;
          occurred_at: string;
          source_ref: string;
          content_sha256: string;
          inspected_by: string;
          inspected_at?: string;
          expires_at: string;
          service_scope: string;
          contract_months: number;
          commercial_variations?: boolean;
          exception_approval_ref?: string | null;
          service_start_at?: string | null;
          condition_result?: string | null;
          contract_draft_id?: string | null;
          supersedes_id?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          opportunity_id?: string;
          offer_id?: string;
          offer_version?: number;
          contact_id?: string;
          purpose?: string;
          evidence_type?: string;
          approver_name?: string;
          approver_position?: string;
          occurred_at?: string;
          source_ref?: string;
          content_sha256?: string;
          inspected_by?: string;
          inspected_at?: string;
          expires_at?: string;
          service_scope?: string;
          contract_months?: number;
          commercial_variations?: boolean;
          exception_approval_ref?: string | null;
          service_start_at?: string | null;
          condition_result?: string | null;
          contract_draft_id?: string | null;
          supersedes_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_company_id_opp_fkey";
            columns: ["organization_id", "company_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "company_id", "id"];
          },
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_contact_id_fkey";
            columns: ["organization_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "crm_contacts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_contract_draft_fkey";
            columns: ["organization_id", "contract_draft_id"];
            isOneToOne: false;
            referencedRelation: "commercial_contract_drafts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_inspected_by_fkey";
            columns: ["organization_id", "inspected_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_offer_id_fkey";
            columns: ["organization_id", "offer_id"];
            isOneToOne: false;
            referencedRelation: "commercial_offers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_evidence_sources_organization_id_supersedes_id_fkey";
            columns: ["organization_id", "supersedes_id"];
            isOneToOne: false;
            referencedRelation: "commercial_evidence_sources";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      commercial_handoffs: {
        Row: {
          id: string;
          organization_id: string;
          opportunity_id: string;
          offer_id: string;
          contract_draft_id: string;
          acceptance_source_id: string;
          effective_source_id: string;
          prepayment_source_id: string;
          production_owner_id: string;
          service_start_at: string;
          created_by: string;
          created_at: string;
          state: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          opportunity_id: string;
          offer_id: string;
          contract_draft_id: string;
          acceptance_source_id: string;
          effective_source_id: string;
          prepayment_source_id: string;
          production_owner_id: string;
          service_start_at: string;
          created_by?: string;
          created_at?: string;
          state?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          opportunity_id?: string;
          offer_id?: string;
          contract_draft_id?: string;
          acceptance_source_id?: string;
          effective_source_id?: string;
          prepayment_source_id?: string;
          production_owner_id?: string;
          service_start_at?: string;
          created_by?: string;
          created_at?: string;
          state?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_handoffs_organization_id_acceptance_source_id_fkey";
            columns: ["organization_id", "acceptance_source_id"];
            isOneToOne: false;
            referencedRelation: "commercial_evidence_sources";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_contract_draft_id_fkey";
            columns: ["organization_id", "contract_draft_id"];
            isOneToOne: false;
            referencedRelation: "commercial_contract_drafts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_effective_source_id_fkey";
            columns: ["organization_id", "effective_source_id"];
            isOneToOne: false;
            referencedRelation: "commercial_evidence_sources";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_offer_id_fkey";
            columns: ["organization_id", "offer_id"];
            isOneToOne: false;
            referencedRelation: "commercial_offers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_opportunity_id_fkey";
            columns: ["organization_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_prepayment_source_id_fkey";
            columns: ["organization_id", "prepayment_source_id"];
            isOneToOne: false;
            referencedRelation: "commercial_evidence_sources";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_handoffs_organization_id_production_owner_id_fkey";
            columns: ["organization_id", "production_owner_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
        ];
      };
      commercial_offer_approvals: {
        Row: {
          organization_id: string;
          offer_id: string;
          approved_by: string;
          reason: string;
          approved_at: string;
        };
        Insert: {
          organization_id: string;
          offer_id: string;
          approved_by?: string;
          reason: string;
          approved_at?: string;
        };
        Update: {
          organization_id?: string;
          offer_id?: string;
          approved_by?: string;
          reason?: string;
          approved_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_offer_approvals_organization_id_approved_by_fkey";
            columns: ["organization_id", "approved_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_offer_approvals_organization_id_offer_id_fkey";
            columns: ["organization_id", "offer_id"];
            isOneToOne: false;
            referencedRelation: "commercial_offers";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      commercial_offers: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          opportunity_id: string;
          catalog_id: string;
          version: number;
          previous_id: string | null;
          title: string;
          snapshot: Json;
          net_cents: number;
          tax_cents: number;
          total_cents: number;
          created_by: string;
          created_at: string;
          request_id: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          opportunity_id: string;
          catalog_id: string;
          version: number;
          previous_id?: string | null;
          title: string;
          snapshot: Json;
          net_cents: number;
          tax_cents: number;
          total_cents: number;
          created_by?: string;
          created_at?: string;
          request_id: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          opportunity_id?: string;
          catalog_id?: string;
          version?: number;
          previous_id?: string | null;
          title?: string;
          snapshot?: Json;
          net_cents?: number;
          tax_cents?: number;
          total_cents?: number;
          created_by?: string;
          created_at?: string;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_offers_organization_id_catalog_id_fkey";
            columns: ["organization_id", "catalog_id"];
            isOneToOne: false;
            referencedRelation: "commercial_catalog_releases";
            referencedColumns: ["organization_id", "catalog_id"];
          },
          {
            foreignKeyName: "commercial_offers_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_offers_organization_id_company_id_opportunity_i_fkey";
            columns: ["organization_id", "company_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "company_id", "id"];
          },
          {
            foreignKeyName: "commercial_offers_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "commercial_offers_organization_id_previous_id_fkey";
            columns: ["organization_id", "previous_id"];
            isOneToOne: false;
            referencedRelation: "commercial_offers";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      commercial_products: {
        Row: {
          id: string;
          organization_id: string;
          catalog_id: string;
          code: string;
          name: string;
          description: string;
          unit: string;
          net_unit_cents: number;
          tax_basis_points: number;
        };
        Insert: {
          id?: string;
          organization_id: string;
          catalog_id: string;
          code: string;
          name: string;
          description: string;
          unit: string;
          net_unit_cents: number;
          tax_basis_points: number;
        };
        Update: {
          id?: string;
          organization_id?: string;
          catalog_id?: string;
          code?: string;
          name?: string;
          description?: string;
          unit?: string;
          net_unit_cents?: number;
          tax_basis_points?: number;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_products_organization_id_catalog_id_fkey";
            columns: ["organization_id", "catalog_id"];
            isOneToOne: false;
            referencedRelation: "commercial_catalog_versions";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      company_contacts: {
        Row: {
          organization_id: string;
          company_id: string;
          contact_id: string;
          created_at: string;
        };
        Insert: {
          organization_id: string;
          company_id: string;
          contact_id: string;
          created_at?: string;
        };
        Update: {
          organization_id?: string;
          company_id?: string;
          contact_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_contacts_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "company_contacts_organization_id_contact_id_fkey";
            columns: ["organization_id", "contact_id"];
            isOneToOne: false;
            referencedRelation: "crm_contacts";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      company_events: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          actor_id: string | null;
          resource: string;
          record_id: string;
          operation: string;
          old_state: Json | null;
          new_state: Json;
          occurred_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          actor_id?: string | null;
          resource: string;
          record_id: string;
          operation: string;
          old_state?: Json | null;
          new_state: Json;
          occurred_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          actor_id?: string | null;
          resource?: string;
          record_id?: string;
          operation?: string;
          old_state?: Json | null;
          new_state?: Json;
          occurred_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_events_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      crm_companies: {
        Row: {
          id: string;
          organization_id: string;
          business_id: string;
          name: string;
          municipality: string;
          industry: string;
          uusimaa: boolean;
          employees: number | null;
          projects_over_3000: boolean;
          decision_maker_verified: boolean;
          icp_score: number | null;
          status: string;
          status_evidence: string;
          assigned_to: string | null;
          next_action: string;
          created_at: string;
          website_domain: string;
          approval_revision: number;
          customer_check: string;
          contact_check: string;
          marketing_check: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          business_id: string;
          name: string;
          municipality?: string;
          industry?: string;
          uusimaa?: boolean;
          employees?: number | null;
          projects_over_3000?: boolean;
          decision_maker_verified?: boolean;
          icp_score?: never;
          status?: string;
          status_evidence?: string;
          assigned_to?: string | null;
          next_action?: string;
          created_at?: string;
          website_domain?: string;
          approval_revision?: number;
          customer_check?: string;
          contact_check?: string;
          marketing_check?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          business_id?: string;
          name?: string;
          municipality?: string;
          industry?: string;
          uusimaa?: boolean;
          employees?: number | null;
          projects_over_3000?: boolean;
          decision_maker_verified?: boolean;
          icp_score?: never;
          status?: string;
          status_evidence?: string;
          assigned_to?: string | null;
          next_action?: string;
          created_at?: string;
          website_domain?: string;
          approval_revision?: number;
          customer_check?: string;
          contact_check?: string;
          marketing_check?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_companies_organization_id_assigned_to_fkey";
            columns: ["organization_id", "assigned_to"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_companies_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      crm_contact_history: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          actor_id: string;
          kind: string;
          channel: string;
          note: string;
          occurred_at: string;
          opportunity_id: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          actor_id?: string;
          kind: string;
          channel: string;
          note: string;
          occurred_at?: string;
          opportunity_id?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          actor_id?: string;
          kind?: string;
          channel?: string;
          note?: string;
          occurred_at?: string;
          opportunity_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "crm_contact_history_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_contact_history_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "crm_history_opportunity_fk";
            columns: ["organization_id", "company_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "company_id", "id"];
          },
        ];
      };
      crm_contact_import_events: {
        Row: {
          id: string;
          organization_id: string;
          import_id: string;
          actor_id: string;
          event: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          import_id: string;
          actor_id: string;
          event: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          import_id?: string;
          actor_id?: string;
          event?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contact_import_event_org_fk";
            columns: ["organization_id", "import_id"];
            isOneToOne: false;
            referencedRelation: "crm_contact_imports";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "crm_contact_import_events_import_id_fkey";
            columns: ["import_id"];
            isOneToOne: false;
            referencedRelation: "crm_contact_imports";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crm_contact_import_events_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
        ];
      };
      crm_contact_imports: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string;
          request_id: string;
          source_name: string;
          rows: Json;
          status: string;
          report: Json;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_id?: string;
          request_id: string;
          source_name: string;
          rows: Json;
          status?: string;
          report?: Json;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          actor_id?: string;
          request_id?: string;
          source_name?: string;
          rows?: Json;
          status?: string;
          report?: Json;
          created_at?: string;
          completed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "crm_contact_imports_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_contact_imports_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      crm_contacts: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          name: string;
          title: string;
          email: string;
          phone: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          name: string;
          title?: string;
          email?: string;
          phone?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          name?: string;
          title?: string;
          email?: string;
          phone?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_contacts_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      crm_import_reports: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string;
          inserted_count: number;
          duplicate_ids: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          actor_id?: string;
          inserted_count: number;
          duplicate_ids: string[];
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          actor_id?: string;
          inserted_count?: number;
          duplicate_ids?: string[];
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_import_reports_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_import_reports_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      crm_intake_identity_events: {
        Row: {
          id: string;
          organization_id: string;
          intake_id: string;
          company_id: string;
          actor_id: string;
          business_id: string;
          official_name: string;
          source_ref: string;
          review_note: string;
          verified_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          intake_id: string;
          company_id: string;
          actor_id?: string;
          business_id: string;
          official_name: string;
          source_ref: string;
          review_note: string;
          verified_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          intake_id?: string;
          company_id?: string;
          actor_id?: string;
          business_id?: string;
          official_name?: string;
          source_ref?: string;
          review_note?: string;
          verified_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_intake_identity_events_intake_id_fkey";
            columns: ["intake_id"];
            isOneToOne: false;
            referencedRelation: "crm_intake_records";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crm_intake_identity_events_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_intake_identity_events_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      crm_intake_records: {
        Row: {
          id: string;
          organization_id: string;
          source_name: string;
          source_version: string;
          source_row: number;
          source_kind: string;
          name: string;
          business_id: string | null;
          domain: string;
          review_status: string;
          raw_record: Json;
          linked_company_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          source_name: string;
          source_version: string;
          source_row: number;
          source_kind: string;
          name: string;
          business_id?: string | null;
          domain?: string;
          review_status: string;
          raw_record: Json;
          linked_company_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          source_name?: string;
          source_version?: string;
          source_row?: number;
          source_kind?: string;
          name?: string;
          business_id?: string | null;
          domain?: string;
          review_status?: string;
          raw_record?: Json;
          linked_company_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_intake_records_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crm_intake_records_organization_id_linked_company_id_fkey";
            columns: ["organization_id", "linked_company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      crm_sales_records: {
        Row: {
          id: string;
          organization_id: string;
          opportunity_id: string;
          company_id: string;
          actor_id: string;
          kind: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          opportunity_id: string;
          company_id: string;
          actor_id?: string;
          kind: string;
          payload: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          opportunity_id?: string;
          company_id?: string;
          actor_id?: string;
          kind?: string;
          payload?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_sales_records_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "crm_sales_records_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "crm_sales_records_organization_id_opportunity_id_fkey";
            columns: ["organization_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      membership_roles: {
        Row: {
          organization_id: string;
          profile_id: string;
          role_code: string;
          granted_at: string;
        };
        Insert: {
          organization_id: string;
          profile_id: string;
          role_code: string;
          granted_at?: string;
        };
        Update: {
          organization_id?: string;
          profile_id?: string;
          role_code?: string;
          granted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "membership_roles_organization_id_profile_id_fkey";
            columns: ["organization_id", "profile_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "membership_roles_role_code_fkey";
            columns: ["role_code"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["code"];
          },
        ];
      };
      memberships: {
        Row: {
          organization_id: string;
          profile_id: string;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          organization_id: string;
          profile_id: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          organization_id?: string;
          profile_id?: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      permissions: {
        Row: {
          code: string;
          label: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          code: string;
          label: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          label?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      prospect_research: {
        Row: {
          id: string;
          organization_id: string;
          prospect_id: string;
          actor_id: string;
          source_url: string;
          finding: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          prospect_id: string;
          actor_id?: string;
          source_url: string;
          finding: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          prospect_id?: string;
          actor_id?: string;
          source_url?: string;
          finding?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prospect_research_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "prospect_research_organization_id_prospect_id_fkey";
            columns: ["organization_id", "prospect_id"];
            isOneToOne: false;
            referencedRelation: "prospects";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      prospect_reviews: {
        Row: {
          id: string;
          organization_id: string;
          prospect_id: string;
          actor_id: string;
          decision: string;
          reason: string;
          created_at: string;
          company_revision: number | null;
        };
        Insert: {
          id?: string;
          organization_id: string;
          prospect_id: string;
          actor_id?: string;
          decision: string;
          reason: string;
          created_at?: string;
          company_revision?: number | null;
        };
        Update: {
          id?: string;
          organization_id?: string;
          prospect_id?: string;
          actor_id?: string;
          decision?: string;
          reason?: string;
          created_at?: string;
          company_revision?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "prospect_reviews_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "prospect_reviews_organization_id_prospect_id_fkey";
            columns: ["organization_id", "prospect_id"];
            isOneToOne: false;
            referencedRelation: "prospects";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      prospect_verifications: {
        Row: {
          id: string;
          organization_id: string;
          prospect_id: string;
          research_id: string;
          actor_id: string;
          criterion: string;
          result: string;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          prospect_id: string;
          research_id: string;
          actor_id?: string;
          criterion: string;
          result: string;
          note: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          prospect_id?: string;
          research_id?: string;
          actor_id?: string;
          criterion?: string;
          result?: string;
          note?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prospect_verifications_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "prospect_verifications_organization_id_prospect_id_researc_fkey";
            columns: ["organization_id", "prospect_id", "research_id"];
            isOneToOne: false;
            referencedRelation: "prospect_research";
            referencedColumns: ["organization_id", "prospect_id", "id"];
          },
        ];
      };
      prospects: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string | null;
          intake_record_id: string | null;
          assigned_to: string | null;
          next_action: string;
          created_at: string;
          updated_at: string;
          workflow_stage: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id?: string | null;
          intake_record_id?: string | null;
          assigned_to?: string | null;
          next_action?: string;
          created_at?: string;
          updated_at?: string;
          workflow_stage?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string | null;
          intake_record_id?: string | null;
          assigned_to?: string | null;
          next_action?: string;
          created_at?: string;
          updated_at?: string;
          workflow_stage?: string;
        };
        Relationships: [
          {
            foreignKeyName: "prospects_organization_id_assigned_to_fkey";
            columns: ["organization_id", "assigned_to"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "prospects_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "prospects_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "prospects_organization_id_intake_record_id_fkey";
            columns: ["organization_id", "intake_record_id"];
            isOneToOne: false;
            referencedRelation: "crm_intake_records";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      role_permissions: {
        Row: {
          role_code: string;
          permission_code: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          role_code: string;
          permission_code: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          role_code?: string;
          permission_code?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_code_fkey";
            columns: ["permission_code"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "role_permissions_role_code_fkey";
            columns: ["role_code"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["code"];
          },
        ];
      };
      roles: {
        Row: {
          code: string;
          label: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          code: string;
          label: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          label?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      sales_opportunities: {
        Row: {
          id: string;
          organization_id: string;
          prospect_id: string;
          company_id: string;
          stage_id: string;
          assigned_to: string;
          title: string;
          estimated_monthly_value_cents: number | null;
          currency: string;
          next_action: string;
          expected_close_on: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          prospect_id: string;
          company_id: string;
          stage_id: string;
          assigned_to?: string;
          title: string;
          estimated_monthly_value_cents?: number | null;
          currency?: string;
          next_action?: string;
          expected_close_on?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          prospect_id?: string;
          company_id?: string;
          stage_id?: string;
          assigned_to?: string;
          title?: string;
          estimated_monthly_value_cents?: number | null;
          currency?: string;
          next_action?: string;
          expected_close_on?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_opportunities_organization_id_assigned_to_fkey";
            columns: ["organization_id", "assigned_to"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "sales_opportunities_organization_id_prospect_id_company_id_fkey";
            columns: ["organization_id", "prospect_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "prospects";
            referencedColumns: ["organization_id", "id", "company_id"];
          },
          {
            foreignKeyName: "sales_opportunities_organization_id_stage_id_fkey";
            columns: ["organization_id", "stage_id"];
            isOneToOne: false;
            referencedRelation: "sales_pipeline_stages";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      sales_pipeline_stages: {
        Row: {
          id: string;
          organization_id: string;
          code: string;
          label: string;
          position: number;
          outcome: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          code: string;
          label: string;
          position: number;
          outcome?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          code?: string;
          label?: string;
          position?: number;
          outcome?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_pipeline_stages_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      sales_stage_transitions: {
        Row: {
          organization_id: string;
          from_stage_id: string;
          to_stage_id: string;
        };
        Insert: {
          organization_id: string;
          from_stage_id: string;
          to_stage_id: string;
        };
        Update: {
          organization_id?: string;
          from_stage_id?: string;
          to_stage_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_stage_transitions_organization_id_from_stage_id_fkey";
            columns: ["organization_id", "from_stage_id"];
            isOneToOne: false;
            referencedRelation: "sales_pipeline_stages";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "sales_stage_transitions_organization_id_to_stage_id_fkey";
            columns: ["organization_id", "to_stage_id"];
            isOneToOne: false;
            referencedRelation: "sales_pipeline_stages";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      sales_tasks: {
        Row: {
          id: string;
          organization_id: string;
          prospect_id: string;
          opportunity_id: string | null;
          assigned_to: string;
          title: string;
          due_at: string | null;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          prospect_id: string;
          opportunity_id?: string | null;
          assigned_to?: string;
          title: string;
          due_at?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          prospect_id?: string;
          opportunity_id?: string | null;
          assigned_to?: string;
          title?: string;
          due_at?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_tasks_organization_id_assigned_to_fkey";
            columns: ["organization_id", "assigned_to"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "sales_tasks_organization_id_prospect_id_fkey";
            columns: ["organization_id", "prospect_id"];
            isOneToOne: false;
            referencedRelation: "prospects";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "sales_tasks_organization_id_prospect_id_opportunity_id_fkey";
            columns: ["organization_id", "prospect_id", "opportunity_id"];
            isOneToOne: false;
            referencedRelation: "sales_opportunities";
            referencedColumns: ["organization_id", "prospect_id", "id"];
          },
        ];
      };
      suppression_list: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          actor_id: string | null;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          actor_id?: string | null;
          reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          actor_id?: string | null;
          reason?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "suppression_list_organization_id_actor_id_fkey";
            columns: ["organization_id", "actor_id"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "suppression_list_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
    };
    Views: {
      companies: {
        Row: {
          id: string | null;
          organization_id: string | null;
          business_id: string | null;
          name: string | null;
          municipality: string | null;
          industry: string | null;
          uusimaa: boolean | null;
          employees: number | null;
          projects_over_3000: boolean | null;
          decision_maker_verified: boolean | null;
          icp_score: number | null;
          status: string | null;
          status_evidence: string | null;
          assigned_to: string | null;
          next_action: string | null;
          created_at: string | null;
          website_domain: string | null;
        };
        Relationships: [];
      };
      contacts: {
        Row: {
          id: string | null;
          organization_id: string | null;
          company_id: string | null;
          name: string | null;
          title: string | null;
          email: string | null;
          phone: string | null;
          created_at: string | null;
        };
        Relationships: [];
      };
      crm_active_opportunities: {
        Row: {
          id: string | null;
          organization_id: string | null;
          prospect_id: string | null;
          company_id: string | null;
          stage_id: string | null;
          assigned_to: string | null;
          title: string | null;
          estimated_monthly_value_cents: number | null;
          currency: string | null;
          next_action: string | null;
          expected_close_on: string | null;
          created_at: string | null;
          updated_at: string | null;
        };
        Relationships: [];
      };
      crm_contactable_companies: {
        Row: {
          id: string | null;
          organization_id: string | null;
          business_id: string | null;
          name: string | null;
          municipality: string | null;
          industry: string | null;
          uusimaa: boolean | null;
          employees: number | null;
          projects_over_3000: boolean | null;
          decision_maker_verified: boolean | null;
          icp_score: number | null;
          status: string | null;
          status_evidence: string | null;
          assigned_to: string | null;
          next_action: string | null;
          created_at: string | null;
          website_domain: string | null;
          approval_revision: number | null;
          customer_check: string | null;
          contact_check: string | null;
          marketing_check: string | null;
          updated_at: string | null;
        };
        Relationships: [];
      };
      crm_intake_research: {
        Row: {
          id: string | null;
          organization_id: string | null;
          source_kind: string | null;
          name: string | null;
          business_id: string | null;
          domain: string | null;
          review_status: string | null;
          linked_company_id: string | null;
          created_at: string | null;
          bucket: string | null;
        };
        Relationships: [];
      };
      crm_noncontactable_companies: {
        Row: {
          id: string | null;
          organization_id: string | null;
          business_id: string | null;
          name: string | null;
          municipality: string | null;
          industry: string | null;
          uusimaa: boolean | null;
          employees: number | null;
          projects_over_3000: boolean | null;
          decision_maker_verified: boolean | null;
          icp_score: number | null;
          status: string | null;
          status_evidence: string | null;
          assigned_to: string | null;
          next_action: string | null;
          created_at: string | null;
          website_domain: string | null;
          approval_revision: number | null;
          customer_check: string | null;
          contact_check: string | null;
          marketing_check: string | null;
          updated_at: string | null;
        };
        Relationships: [];
      };
      sales_activities: {
        Row: {
          id: string | null;
          organization_id: string | null;
          company_id: string | null;
          actor_id: string | null;
          kind: string | null;
          channel: string | null;
          note: string | null;
          occurred_at: string | null;
          opportunity_id: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      gh_commercial_approve: { Args: { p_org: string; p_offer: string; p_reason: string }; Returns: string };
      gh_commercial_catalog: {
        Args: { p_org: string; p_code: string; p_version: number; p_terms: string; p_products: Json };
        Returns: string;
      };
      gh_commercial_contract: { Args: { p_org: string; p_offer: string }; Returns: string };
      gh_commercial_evidence_event: {
        Args: { p_org: string; p_source: string; p_event: string; p_reason: string };
        Returns: string;
      };
      gh_commercial_gate: { Args: { p_org: string; p_opportunity: string; p_phase: string }; Returns: boolean };
      gh_commercial_handoff: {
        Args: {
          p_org: string;
          p_opportunity: string;
          p_acceptance: string;
          p_effective: string;
          p_prepayment: string;
          p_contract: string;
          p_start: string;
          p_owner: string;
        };
        Returns: string;
      };
      gh_commercial_offer: {
        Args: {
          p_org: string;
          p_opportunity: string;
          p_catalog: string;
          p_title: string;
          p_lines: Json;
          p_previous: string;
          p_request: string;
        };
        Returns: string;
      };
      gh_commercial_release: { Args: { p_org: string; p_catalog: string }; Returns: string };
      gh_contact_import_commit: { Args: { p_org: string; p_import: string }; Returns: string };
      gh_contact_import_preview: {
        Args: { p_org: string; p_request: string; p_source: string; p_rows: Json };
        Returns: string;
      };
      gh_crm_import: { Args: { p_org: string; p_rows: Json }; Returns: string };
      gh_crm_intake_identity: {
        Args: {
          p_org: string;
          p_intake: string;
          p_business_id: string;
          p_official_name: string;
          p_source_ref: string;
          p_note: string;
          p_expected: Json;
          p_attested: boolean;
        };
        Returns: string;
      };
      gh_crm_ready: { Args: { p_org: string; p_company: string }; Returns: boolean };
      gh_has_permission: { Args: { p_org: string; p_permission: string }; Returns: boolean };
      gh_prospect_stage: { Args: { p_org: string; p_prospect: string; p_stage: string }; Returns: string };
      gh_sales_record: {
        Args: { p_org: string; p_opportunity: string; p_kind: string; p_payload: Json };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
