# Security notes

- Frontend environment variables must contain only the Supabase project URL and anon/publishable key.
- Never expose a service-role key in frontend code, source control, screenshots or public ZIP files.
- Row Level Security is the actual data boundary. Hiding admin pages in React is not sufficient security.
- Visitor message policies restrict access to the visitor's own conversation. Admin access is controlled by `profiles.role`.
- Visitors cannot update their own role. Promote the owner account manually using the procedure in `ADMIN_SETUP.md`.
- Profile email values are synchronized from Supabase Auth, cannot be changed by authenticated clients, and are readable only by the profile owner or an authorized admin under the profile RLS boundary.
- Use email confirmation, strong passwords, password reset redirect allowlists and HTTPS in production.
- Configure Supabase Auth rate limits and CAPTCHA/abuse controls before opening registration publicly.
- Contact submissions are public inserts; protect the form with provider-side rate limits/CAPTCHA before production.
- Chat attachments use the private `private-chat-attachments` bucket. Uploads pass through the authenticated backend API, which checks the 10 MB limit, extension/MIME agreement and file signatures before forwarding to Storage with the visitor's Supabase access token.
- Storage RLS binds objects to an existing conversation and its visitor, with admin access controlled by `profiles.role`. Messages with attachments must reference an existing object in the same conversation path.
- For an existing database, review `database/migrations/20261226_private_chat_attachments.sql` and `database/migrations/20261226_profile_email_fallback.sql` against actual policies, triggers, bucket settings and existing objects before approval. Do not run the full schema on an existing project or make the attachment bucket public.
- File validation checks supported content signatures, requires valid UTF-8 for plain text, and rejects NUL bytes. These are format sanity checks, not malware scanning.
- Keep dependencies updated and monitor Supabase logs.
- The included schema is a starter security baseline and should receive a professional security review before handling sensitive or high-volume customer data.
