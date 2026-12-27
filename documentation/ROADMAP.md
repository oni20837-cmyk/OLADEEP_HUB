# ONI LABS roadmap

## Implemented foundation
- Public landing page
- Sign-up and sign-in UI
- Visitor chat UI
- Admin inbox UI
- Supabase schema and RLS starter policies
- Express API health and authenticated identity endpoint
- ONI LABS public branding and supplied logo assets
- Email confirmation callback states (live delivery still requires Supabase configuration and testing)
- Admin inbox visitor display names
- Authenticated private chat attachment upload/download with backend signature checks and upload progress

## Remaining milestones
1. Review and manually apply the additive attachment migration on the Supabase project.
2. Configure Supabase production redirect URLs, email delivery and the deployed backend URL.
3. Test visitor/admin access, verification and private file boundaries against Supabase.
4. Implement unread indicators and additional admin tools (visitor, project, content, contact and activity-log management).
5. Add dedicated project detail and 404 routes.
6. Add automated tests, accessibility checks and production hardening.
