-- Local development seed only. Never run against staging or production.
-- Test addresses only: real addresses are added per environment with SQL.

insert into private.allowed_signup_emails (email) values
  ('partner.a@example.com'),
  ('partner.b@example.com')
on conflict do nothing;
