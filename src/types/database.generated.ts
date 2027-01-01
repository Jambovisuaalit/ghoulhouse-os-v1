// GENERATED from a disposable PostgreSQL catalog by scripts/database-foundation.mjs. Do not edit.
// Source migration SHA-256:
// 20261226021432_gh_os_rbac_rls_foundation_v1.sql: 5337d7221af0c7f82bb6dcd59a44d670192eb8eda7e78c63e9a0cb6ccafd777f
// 20261226021439_gh_os_database_foundation_v1.sql: 63e20c7be8cecdded39cb8dbae819960349bcc49c611a51f8e5669ef8b0eecf2
// 20261226040118_gh_os_production_crm_v1.sql: c89bb5aa0170795dd22ef0dc33e0b2d3be144e191e9efb8874b47cb41bfe2e71
// 20261226040419_gh_os_crm_intake_v1.sql: db4d0ee499154ae759b10b0f4ee242b9e285857618d021695ebcec00567409ab
// 20261226041224_revenue_engine_database_v1.sql: bc373d2edb39645b3afafc9d4d25bccc82a2a2d8abfb01f964c43774ab376cb1
// 20261226083000_company_master_crm_v1.sql: eed7a795141bfcae0b2b3321f01e46aa17036eab0c4c110eaa91f739f58a3991
// 20261226111500_commercial_engine_v1.sql: 35a147c2a7e0410403510734233803d4921ec8c2b2aa6fe6d3b45f06852518c2
// 20261226191113_gh_master_data_database_enforcement_v1.sql: 34478f607c38408daccb81595261fab938e970a31e6ae7e616f7911303831deb
// 20261228065141_gh_os_company_registry_owner_labels_v1.sql: e43989e84baa8c388e73ae208d3e50b93aa9bd8eb93aa6e9ff5383800daf1506
// 20261228071229_gh_os_verified_queue_assignment_v1.sql: ca1187feb2928bb2603799d7cb675463d912517af6661d812d6ab50d4f0b5d60
// 20261228072123_gh_os_contact_followup_tasks_v1.sql: ab34a77d22125540cd5eedc8070d465b505c84be0568e6e04fd22d1ee292ec6b
// 20261228072347_gh_os_active_catalog_read_v1.sql: a37813ff9c102d59b8d9e2b2d890d646d27f8140d1b18cd146b971996c9c0fce
// 20261228073452_gh_os_contract_lifecycle_v1.sql: 9831dffbb1d34823da007ea71b0cd5c7c1935fc7edd9c8204592ed3884e0e316
// 20261228074500_gh_os_active_accounts_v1.sql: 569013b67883f7908454e25ac1c85cd3462117ab096fac3e6f3e88c8d86661e4
// 20261228080200_gh_os_finance_reconciliation_v1.sql: 57a81c6eaec60c26f8c1ac3dab36033592fae302fbec5830f15fba89ec818f46
// 20261228203818_gh_os_content_workspace_v1.sql: 84b321ccf22e6b5459443928d4b1092911557e3839a6906614c9f3078aa5794d
// 20261230060636_gh_os_org_directory_profile_names.sql: 1ae006839003d73c6a7dc4db9f4b558e4ddd12683a00e18f14f2116c666c8a28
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
      commercial_contract_events: {
        Row: {
          id: string;
          organization_id: string;
          contract_id: string;
          status: string;
          evidence_reference: string;
          evidence_note: string;
          verified_by: string;
          changed_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          contract_id: string;
          status: string;
          evidence_reference: string;
          evidence_note: string;
          verified_by: string;
          changed_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          contract_id?: string;
          status?: string;
          evidence_reference?: string;
          evidence_note?: string;
          verified_by?: string;
          changed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_contract_events_organization_id_contract_id_fkey";
            columns: ["organization_id", "contract_id"];
            isOneToOne: false;
            referencedRelation: "commercial_contract_drafts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_contract_events_organization_id_verified_by_fkey";
            columns: ["organization_id", "verified_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
        ];
      };
      commercial_contract_signatures: {
        Row: {
          id: string;
          organization_id: string;
          contract_id: string;
          signed_at: string;
          evidence_reference: string;
          verified_by: string;
          verified_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          contract_id: string;
          signed_at: string;
          evidence_reference: string;
          verified_by: string;
          verified_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          contract_id?: string;
          signed_at?: string;
          evidence_reference?: string;
          verified_by?: string;
          verified_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_contract_signatures_organization_id_contract_id_fkey";
            columns: ["organization_id", "contract_id"];
            isOneToOne: false;
            referencedRelation: "commercial_contract_drafts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "commercial_contract_signatures_organization_id_verified_by_fkey";
            columns: ["organization_id", "verified_by"];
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
      content_posts: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          created_by: string;
          updated_by: string;
          source_key: string | null;
          title: string;
          pillar: string;
          channel: string;
          format: string;
          is_adaptation: boolean;
          scheduled_on: string | null;
          scheduled_time: string;
          caption: string;
          cta: string;
          requirements: string;
          source_url: string;
          canva_url: string;
          stage: string;
          review_ref: string;
          approval_ref: string;
          rights_status: string;
          rights_ref: string;
          published_on: string | null;
          publication_url: string;
          reach: number | null;
          engagement: number | null;
          clicks: number | null;
          leads: number | null;
          metrics_source: string;
          revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          created_by?: string;
          updated_by?: string;
          source_key?: string | null;
          title: string;
          pillar?: string;
          channel: string;
          format: string;
          is_adaptation?: boolean;
          scheduled_on?: string | null;
          scheduled_time?: string;
          caption?: string;
          cta?: string;
          requirements?: string;
          source_url?: string;
          canva_url?: string;
          stage?: string;
          review_ref?: string;
          approval_ref?: string;
          rights_status?: string;
          rights_ref?: string;
          published_on?: string | null;
          publication_url?: string;
          reach?: number | null;
          engagement?: number | null;
          clicks?: number | null;
          leads?: number | null;
          metrics_source?: string;
          revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          created_by?: string;
          updated_by?: string;
          source_key?: string | null;
          title?: string;
          pillar?: string;
          channel?: string;
          format?: string;
          is_adaptation?: boolean;
          scheduled_on?: string | null;
          scheduled_time?: string;
          caption?: string;
          cta?: string;
          requirements?: string;
          source_url?: string;
          canva_url?: string;
          stage?: string;
          review_ref?: string;
          approval_ref?: string;
          rights_status?: string;
          rights_ref?: string;
          published_on?: string | null;
          publication_url?: string;
          reach?: number | null;
          engagement?: number | null;
          clicks?: number | null;
          leads?: number | null;
          metrics_source?: string;
          revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_posts_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "content_posts_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "content_posts_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_posts_organization_id_updated_by_fkey";
            columns: ["organization_id", "updated_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
        ];
      };
      content_strategies: {
        Row: {
          id: string;
          organization_id: string;
          company_id: string;
          created_by: string;
          updated_by: string;
          objective: string;
          audience: string;
          tone: string;
          pillars: string;
          monthly_quota: number | null;
          quota_notes: string;
          source_url: string;
          brand_url: string;
          material_url: string;
          notes: string;
          revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          company_id: string;
          created_by?: string;
          updated_by?: string;
          objective?: string;
          audience?: string;
          tone?: string;
          pillars?: string;
          monthly_quota?: number | null;
          quota_notes?: string;
          source_url?: string;
          brand_url?: string;
          material_url?: string;
          notes?: string;
          revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          company_id?: string;
          created_by?: string;
          updated_by?: string;
          objective?: string;
          audience?: string;
          tone?: string;
          pillars?: string;
          monthly_quota?: number | null;
          quota_notes?: string;
          source_url?: string;
          brand_url?: string;
          material_url?: string;
          notes?: string;
          revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "content_strategies_organization_id_company_id_fkey";
            columns: ["organization_id", "company_id"];
            isOneToOne: false;
            referencedRelation: "crm_companies";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "content_strategies_organization_id_created_by_fkey";
            columns: ["organization_id", "created_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
          },
          {
            foreignKeyName: "content_strategies_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "content_strategies_organization_id_updated_by_fkey";
            columns: ["organization_id", "updated_by"];
            isOneToOne: false;
            referencedRelation: "memberships";
            referencedColumns: ["organization_id", "profile_id"];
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
          queue_priority: number | null;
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
          queue_priority?: number | null;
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
          queue_priority?: number | null;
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
          automation_key: string | null;
          source_contact_id: string | null;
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
          automation_key?: string | null;
          source_contact_id?: string | null;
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
          automation_key?: string | null;
          source_contact_id?: string | null;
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
          {
            foreignKeyName: "sales_tasks_source_contact_id_fkey";
            columns: ["source_contact_id"];
            isOneToOne: false;
            referencedRelation: "crm_contact_history";
            referencedColumns: ["id"];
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
      commercial_contract_status: {
        Row: {
          id: string | null;
          organization_id: string | null;
          offer_id: string | null;
          company_id: string | null;
          created_at: string | null;
          status: string | null;
          changed_at: string | null;
        };
        Relationships: [];
      };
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
      crm_personal_sales_queue: {
        Row: {
          id: string | null;
          organization_id: string | null;
          business_id: string | null;
          name: string | null;
          status: string | null;
          icp_score: number | null;
          assigned_to: string | null;
          next_action: string | null;
          updated_at: string | null;
          queue_priority: number | null;
          prospect_id: string | null;
          task_title: string | null;
          next_due_at: string | null;
          priority_rank: number | null;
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
      gh_active_accounts: { Args: { p_org: string; p_page: number }; Returns: Json };
      gh_commercial_active_catalog_ids: { Args: { p_org: string }; Returns: Json };
      gh_commercial_approve: { Args: { p_org: string; p_offer: string; p_reason: string }; Returns: string };
      gh_commercial_catalog: {
        Args: { p_org: string; p_code: string; p_version: number; p_terms: string; p_products: Json };
        Returns: string;
      };
      gh_commercial_contract: { Args: { p_org: string; p_offer: string }; Returns: string };
      gh_commercial_contract_status: {
        Args: {
          p_org: string;
          p_contract: string;
          p_status: string;
          p_evidence_reference: string;
          p_evidence_note: string;
          p_verified: boolean;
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
      gh_crm_company_owner_labels: { Args: { p_org: string; p_company_ids: string[] }; Returns: Json };
      gh_crm_import: { Args: { p_org: string; p_rows: Json }; Returns: string };
      gh_crm_opportunity_owner_labels: { Args: { p_org: string; p_opportunity_ids: string[] }; Returns: Json };
      gh_crm_ready: { Args: { p_org: string; p_company: string }; Returns: boolean };
      gh_finance_overview: { Args: { p_org: string; p_period: string }; Returns: Json };
      gh_has_permission: { Args: { p_org: string; p_permission: string }; Returns: boolean };
      gh_record_contract_signature: {
        Args: { p_org: string; p_contract: string; p_signed_at: string; p_reference: string; p_verified: boolean };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
