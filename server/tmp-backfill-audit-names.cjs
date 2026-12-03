const db = require('./db');
(async () => {
  const [r] = await db.query(`
    UPDATE activity_logs al
    JOIN users u ON u.id = al.user_id
    SET al.user_name = COALESCE(NULLIF(al.user_name,''), u.name, u.username),
        al.user_role = COALESCE(NULLIF(al.user_role,''), u.role)
    WHERE al.user_id IS NOT NULL
      AND (al.user_name IS NULL OR al.user_name = '' OR al.user_role IS NULL OR al.user_role = '')
  `);
  console.log('backfilled', r.affectedRows);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
