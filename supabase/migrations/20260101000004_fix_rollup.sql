create or replace function public.roll_up_batch()
returns trigger
language plpgsql as $$
declare total int; done int; failed int;
begin
  select count(*), count(*) filter (where status in ('succeeded'::frame_status, 'failed'::frame_status, 'skipped'::frame_status)),
         count(*) filter (where status = 'failed'::frame_status)
    into total, done, failed
  from frames where batch_id = new.batch_id;

  if done = total then
    update batches
       set status = case when failed = total then 'failed'::batch_status
                         when failed > 0     then 'partial'::batch_status
                         else 'succeeded'::batch_status end,
           finished_at = now()
     where id = new.batch_id and status <> 'cancelled'::batch_status;
  end if;
  return new;
end $$;


