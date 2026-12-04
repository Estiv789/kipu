select schemaname, tablename, rowsecurity from pg_tables where schemaname='public' and tablename in ('kipu_spaces','kipu_movements','kipu_share_links');
select tablename, policyname, roles, cmd from pg_policies where schemaname='public' and tablename in ('kipu_spaces','kipu_movements','kipu_share_links');
select routine_name, grantee, privilege_type from information_schema.routine_privileges where routine_schema='public' and routine_name='kipu_get_shared_balance';
