const express = require('express');
const { Expense } = require('../../models');
const { asyncHandler } = require('../../utils/http');
const {
  MONTH_NAMES,
  round2,
  parseMonth,
  fetchExpenses,
  summarize,
  monthKey,
  toTransaction,
} = require('../../utils/reportData');

const router = express.Router();

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function previousMonth(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

// GET /api/dashboard/monthly?month=YYYY-MM
router.get(
  '/monthly',
  asyncHandler(async (req, res) => {
    const month = req.query.month || currentMonth();
    const range = parseMonth(month);
    const userId = req.user.id;

    // Current month
    const expenses = await fetchExpenses(userId, range.from, range.to);
    const summary = summarize(expenses);

    // Previous month total for comparison
    const prev = parseMonth(previousMonth(month));
    const prevDocs = await Expense.find({
      user: userId,
      expenseDate: { $gte: prev.from, $lt: prev.to },
    })
      .select('amount')
      .lean();
    const previousTotal = round2(prevDocs.reduce((s, e) => s + e.amount, 0));

    // Trend: last 6 months ending at the selected month
    const trendMonths = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(range.year, range.month - 1 - i, 1));
      trendMonths.push({
        key: d.toISOString().slice(0, 7),
        label: `${MONTH_NAMES[d.getUTCMonth()].slice(0, 3)} ${String(d.getUTCFullYear()).slice(2)}`,
        total: 0,
      });
    }
    const trendFrom = new Date(Date.UTC(range.year, range.month - 6, 1));
    const trendExpenses = await Expense.find({
      user: userId,
      expenseDate: { $gte: trendFrom, $lt: range.to },
    })
      .select('amount expenseDate')
      .lean();
    for (const e of trendExpenses) {
      const bucket = trendMonths.find((t) => t.key === monthKey(e.expenseDate));
      if (bucket) bucket.total += e.amount;
    }
    trendMonths.forEach((t) => (t.total = round2(t.total)));

    const daysInMonth = new Date(Date.UTC(range.year, range.month, 0)).getUTCDate();
    const highest = expenses.reduce((max, e) => (e.amount > (max ? max.amount : 0) ? e : max), null);

    const recent = expenses
      .slice()
      .sort((a, b) => b.expenseDate - a.expenseDate || (a.id < b.id ? 1 : -1))
      .slice(0, 6)
      .map(toTransaction);

    res.json({
      month,
      label: range.label,
      total: summary.total,
      count: summary.count,
      previousTotal,
      changePercent:
        previousTotal > 0 ? round2(((summary.total - previousTotal) / previousTotal) * 100) : null,
      dailyAverage: round2(summary.total / daysInMonth),
      highestExpense: highest ? toTransaction(highest) : null,
      byCategory: summary.byCategory,
      byBank: summary.byBank,
      trend: trendMonths.map(({ label, total }) => ({ label, total })),
      recent,
    });
  })
);

module.exports = router;
