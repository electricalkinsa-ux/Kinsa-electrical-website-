# KINSA Supabase database notes

The existing KINSA Supabase project already had its initial secure catalogue schema and base RLS policies recorded in project migration history before this V3 frontend connection work. The live project history includes:

- `20261209084638_kinsa_initial_secure_catalogue_schema`
- `20261209084732_harden_kinsa_authorization_and_indexes`
- `20261209084748_optimize_kinsa_admin_rls_policies`
- `20261209084803_remove_legacy_admin_write_policies`

This source package includes the additive migrations applied during the V3 connection work. Their filenames and version numbers match the live Supabase migration history. Do not re-run those migrations manually against the same project.

The files under `setup/` are manual account administration scripts. Run them only after inviting the intended Auth user and confirming the exact email. Never grant owner/admin to an unverified account.

The latest additive migration `20261209122002_restrict_family_profile_management_to_owner.sql` tightens profile management: only the active owner may manage role profiles. Auth-created profiles are inactive by default and must be activated by the owner.
