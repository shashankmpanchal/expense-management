const cron = require('node-cron');
const { runRecurringExpenses } = require('./recurring');
const { getTimezone } = require('../utils/months');

function startScheduler() {
  const timezone = getTimezone();

  const run = (reason) =>
    runRecurringExpenses()
      .then((r) => console.log(`[recurring] ${reason}: ${r.created} expense(s) created from ${r.templates} item(s)`))
      .catch((err) => console.error(`[recurring] ${reason} failed:`, err.message));

  // 1) Catch-up: if the server was off on the 1st, create the missed expenses now.
  run('startup catch-up');

  // 2) Main schedule: 00:05 on the 1st day of every month.
  cron.schedule('5 0 1 * *', () => run('monthly run'), { timezone });

  console.log(`[recurring] scheduled for 00:05 on the 1st of every month (${timezone})`);
}

module.exports = { startScheduler };
