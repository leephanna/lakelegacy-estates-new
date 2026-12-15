// Each call uses autocommit. Delivery adapters must deduplicate by the stable event ID.
export async function processOne(db, deliver) {
  if (typeof deliver !== 'function') throw Error('Missing notification adapter');
  const {rows:[job]} = await db.query(`
    with candidate as (
      select id from estate.outbox
      where delivered_at is null and failed_at is null and available_at <= now()
      order by available_at,id limit 1 for update skip locked
    )
    update estate.outbox o set lease=gen_random_uuid(), attempts=attempts+1,
      available_at=now()+interval '2 minutes'
    from candidate c where o.id=c.id returning o.id,o.lead_id,o.lease,o.attempts`);
  if (!job) return 'idle';
  let success = false;
  if (job.attempts <= 5) {
    try {
      success = await deliver({idempotencyKey:job.id,leadId:job.lead_id},
        AbortSignal.timeout(30000)) === true;
    } catch { /* Never persist provider details or personal data. */ }
  }
  const result = await db.query(`
    update estate.outbox set lease=null,
      delivered_at=case when $3 then now() end,
      failed_at=case when not $3 and attempts>=5 then now() end,
      available_at=now()+interval '30 seconds' * power(2,least(attempts-1,4))
    where id=$1 and lease=$2 and delivered_at is null returning failed_at`,
    [job.id,job.lease,success]);
  if (!result.rowCount) return 'stale';
  return success ? 'delivered' : result.rows[0].failed_at ? 'failed' : 'retry';
}

export async function requeueFailed(db,id) {
  const result = await db.query(`update estate.outbox set attempts=0,failed_at=null,available_at=now()
    where id=$1 and failed_at is not null and delivered_at is null`,[id]);
  return result.rowCount === 1;
}
