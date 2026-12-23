# HezaLab SSO / SAML for Schools

HezaLab uses **Supabase Auth** for identity. Schools that require enterprise
single sign-on can connect their identity provider through Supabase's SAML 2.0
support (available on paid Supabase project tiers) — no application code
changes are required for the basic flow.

## Recommended rollout per school

1. **Choose the connection model.** Supabase supports one SAML connection per
   identity provider entity. For a single school district, create one
   connection per school domain (e.g. `greenhills.ac.rw`) or one per IdP
   tenant, depending on how the district federates.

2. **Register the connection in Supabase.**
   Dashboard → Authentication → Sign In / Providers → SAML 2.0 → Add provider.
   Supply the IdP metadata URL or XML, the entity ID, and the school email
   domain(s). Supabase generates the ACS URL and SP metadata to give the IdP.

3. **Map users to HezaLab roles.** SAML assertions carry email and name
   claims. HezaLab role assignment stays unchanged:
   - Students sign in and are auto-approved as `student` (existing
     `handle_new_user` trigger).
   - Teachers and school administrators still go through the platform-admin
     approval queue (`review_staff_role_request`) unless the district has a
     negotiated auto-provisioning agreement.
   - For auto-provisioning, extend `handle_new_user` to read a SAML group
     attribute (e.g. `hezalab_role`) from `raw_user_meta_data` and set
     `requested_role` accordingly — keep `role_approved = false` so staff
     access still requires approval.

4. **Domain routing (optional).** To send a school's users straight to their
   IdP, add a `school_identity` table keyed by email domain:

   ```sql
   create table public.school_identity (
     email_domain text primary key,
     school_name text not null,
     saml_connection_id text not null,
     created_at timestamptz not null default now()
   );
   ```

   Resolve the domain at sign-in time and pass the Supabase connection id to
   `signInWithSSO` / the provider-specific login hint. Restrict reads to
   platform admins.

5. **Just-in-time provisioning and offboarding.** When a learner leaves the
   school, the district disables them in the IdP; HezaLab sessions end at
   token expiry. For immediate revocation, use the platform-admin
   **School Offboarding** tool (Admin dashboard → School Offboarding), which
   deactivates all member profiles, revokes API keys, and disables webhooks
   for that `school_name`.

## What is NOT covered yet

- Per-school SAML metadata storage inside the app (currently configured in
  the Supabase dashboard per project).
- SCIM user provisioning/deprovisioning — plan this if a district requires
  automated joiner/mover/leaver sync; the `is_active` flag and
  `offboard_school` RPC are the hooks it would call.
- LTI 1.3 launch integration — tracked separately in
  `docs/enterprise-roadmap.md`.
