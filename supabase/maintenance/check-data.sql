-- check-data.sql  (read only, safe to run any time)
-- One result: row counts of every public table, files per storage bucket, and auth users.
select 'public.' || table_name as what,
       (xpath('/row/c/text()',
              query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text::int as n
from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE'
union all
select 'storage: ' || bucket_id, count(*)::int from storage.objects group by bucket_id
union all
select 'auth.users', count(*)::int from auth.users
order by 1;
