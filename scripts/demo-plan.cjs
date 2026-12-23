const { dayKey, dayBounds } = require('../firebase-tests/domain.cjs');

function demoPlan(now, account, sites) {
  if (account.employeeId !== 'sst-prueba' || account.role !== 'driver' || !account.uid) throw new Error('Only the pilot driver is allowed.');
  const [today] = dayBounds(dayKey(now));
  const hour = 3600000, day = 24 * hour;
  const specifications = [
    { days: 1, start: 8, hours: 8, site: 'sst-office' },
    { days: 2, start: 7.5, hours: 7.5, site: 'airport' },
    { days: 3, start: 8, hours: 9, site: 'plantation' },
    { days: 4, start: 23, hours: 3, site: 'sst-office' }
  ];
  return specifications.map(s => {
    const startedAt = today - s.days * day + s.start * hour;
    const endedAt = startedAt + s.hours * hour;
    const site = sites.find(p => p.id === s.site);
    if (!site || endedAt >= today) throw new Error('Demo records must use approved sites and finish before today.');
    return {
      id: `demo-v1-${dayKey(startedAt)}-${s.site}`,
      uid: account.uid, employeeId: account.employeeId, name: account.name,
      startedAt, endedAt, entrySite: site.name, entrySiteId: site.id, exitSite: site.name, exitSiteId: site.id,
      demo: true, demoBatch: 'pilot-history-v1', source: 'authorised-demo-seed',
      note: 'Synthetic sample requested for pilot UI testing. Not GPS attendance; excluded from work totals.'
    };
  });
}
module.exports = { demoPlan };
