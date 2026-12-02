-- Uçuş kontrolü 5 dakikada bir çalışır (kalkıştan önceki son saatler ve iniş anı daha sık yenilensin).
-- Her uçuş yalnızca kendi yenileme aralığı dolunca servise sorulur (cacheTtlMin); diğerleri önbellekten okunur.
do $$
begin
  perform cron.schedule(
    'flight-watch',
    '*/5 * * * *',
    $job$
    select net.http_post(
      url := (select value from public.internal_config where key = 'functions_url') || '/flight-watch',
      headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', (select value from public.internal_secrets where key = 'cron')),
      body := '{}'::jsonb,
      timeout_milliseconds := 55000
    );
    $job$
  );
exception when others then
  raise notice 'pg_cron yok, flight-watch yeniden zamanlanmadı: %', sqlerrm;
end;
$$;
