const db = require('./db');
(async () => {
  const [cols] = await db.query('SHOW COLUMNS FROM activity_logs');
  console.log(cols.map((c) => c.Field + ':' + c.Type).join('\n'));
  const [sample] = await db.query('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 3');
  console.log('SAMPLE', JSON.stringify(sample, null, 2));
  const [cnt] = await db.query('SELECT COUNT(*) c FROM activity_logs');
  console.log('COUNT', cnt[0].c);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
