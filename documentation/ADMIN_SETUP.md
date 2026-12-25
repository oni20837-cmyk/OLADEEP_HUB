# Securely set the first administrator

1. Start the app and create your own account using your own email.
2. Confirm the email if Supabase email confirmation is enabled.
3. In Supabase, open **Authentication → Users** and verify your account.
4. Copy your own user UUID.
5. In Supabase SQL Editor, run this statement after replacing the UUID with your own:

```sql
update public.profiles
set role = 'admin'
where id = 'PASTE-YOUR-OWN-USER-UUID-HERE';
```

6. Sign out and sign back in so the frontend reloads your profile role.

Never expose this SQL in the public website. Never let visitors submit or edit the `role` field. Keep the Supabase service-role key private and do not place it in frontend code.

If you cannot verify the user UUID, stop and ask for help rather than promoting an unknown account.
