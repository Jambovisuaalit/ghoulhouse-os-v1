// GENERATED from a disposable PostgreSQL catalog by scripts/database-foundation.mjs. Do not edit.
// Source migration SHA-256:
// 20261225225813_gh_os_rbac_rls_foundation_v1.sql: 5337d7221af0c7f82bb6dcd59a44d670192eb8eda7e78c63e9a0cb6ccafd777f
// 20261226004501_gh_os_database_foundation_v1.sql: 63e20c7be8cecdded39cb8dbae819960349bcc49c611a51f8e5669ef8b0eecf2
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
    };
    Views: { [_ in never]: never };
    Functions: {
      gh_has_permission: { Args: { p_org: string; p_permission: string }; Returns: boolean };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
