const db = require('../db');
const { syncKpiUnitFromPemimpin } = require('../lib/sync-kpi-unit-from-pemimpin');

syncKpiUnitFromPemimpin(db)
  .then((result) => {
    console.log('DELETED_PREV', result.deleted);
    console.log('INSERTED', result.inserted);
    console.log('UNITS', result.unitCount);
    result.units
      .slice()
      .sort((a, b) => a.org.localeCompare(b.org) || a.unit_name.localeCompare(b.unit_name, 'id'))
      .forEach((u) => {
        console.log([u.org, u.kpi, u.bobot.toFixed(1), u.unit_name, u.jabatan, u.pemimpin].join('\t'));
      });
    if (result.skipped.length) {
      console.log('--- SKIP ---');
      result.skipped.forEach((s) => console.log([s.org, s.unit_name, s.jabatan, s.name, s.reason].join(' | ')));
    }
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
