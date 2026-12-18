-- Turning the "before user created" hook off in the dashboard resets the
-- function's grants to the defaults (execute for PUBLIC, anon and
-- authenticated) and drops supabase_auth_admin. Put them back: only Auth may
-- call it, whether the hook is on or off.
revoke all on function private.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function private.before_user_created(jsonb) to supabase_auth_admin;
