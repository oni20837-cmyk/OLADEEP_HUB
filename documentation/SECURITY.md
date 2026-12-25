# Security notes

- Frontend environment variables must contain only the Supabase project URL and anon/publishable key.
- Never expose a service-role key in frontend code, source control, screenshots or public ZIP files.
- Row Level Security is the actual data boundary. Hiding admin pages in React is not sufficient security.
- Visitor message policies restrict access to the visitor's own conversation. Admin access is controlled by `profiles.role`.
- Visitors cannot update their own role. Promote the owner account manually using the procedure in `ADMIN_SETUP.md`.
- Use email confirmation, strong passwords, password reset redirect allowlists and HTTPS in production.
- Configure Supabase Auth rate limits and CAPTCHA/abuse controls before opening registration publicly.
- Contact submissions are public inserts; protect the form with provider-side rate limits/CAPTCHA before production.
- Review storage policies before adding attachments. Do not make private chat attachments public.
- Keep dependencies updated and monitor Supabase logs.
- The included schema is a starter security baseline and should receive a professional security review before handling sensitive or high-volume customer data.
