-- "Bu ne?": ücretsizde günde 5, ücretli planlarda 50 (adil kullanım, maliyet koruması).
insert into public.plan_limits (plan, feature, per_trip, per_day) values
  ('free', 'landmark_scan', null, 5),
  ('trip_pass', 'landmark_scan', null, 50),
  ('pro_monthly', 'landmark_scan', null, 50),
  ('pro_yearly', 'landmark_scan', null, 50)
on conflict do nothing;
