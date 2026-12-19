const { Expense } = require('../models');
const { HttpError } = require('./http');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function parseMonth(value) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value || '')) {
    throw new HttpError(400, 'month must be in YYYY-MM format');
  }
  const [y, m] = value.split('-').map(Number);
  return {
    year: y,
    month: m,
    from: new Date(Date.UTC(y, m - 1, 1)),
    to: new Date(Date.UTC(y, m, 1)),
    label: `${MONTH_NAMES[m - 1]} ${y}`,
  };
}

function parseYear(value) {
  const y = Number(value);
  if (!Number.isInteger(y) || y < 1970 || y > 2200) {
    throw new HttpError(400, 'year must be a valid 4 digit year');
  }
  return {
    year: y,
    from: new Date(Date.UTC(y, 0, 1)),
    to: new Date(Date.UTC(y + 1, 0, 1)),
    label: String(y),
  };
}

// Loads expenses with category and bank populated.
async function fetchExpenses(userId, from, to) {
  return Expense.find({ user: userId, expenseDate: { $gte: from, $lt: to } })
    .populate('category', 'name subCategories')
    .populate('bankAccount', 'bankName')
    .sort({ expenseDate: 1, _id: 1 });
}

// Sub-categories are embedded in the category, so look the name up there.
function subCategoryName(e) {
  if (!e.subCategory || !e.category || !e.category.subCategories) return '';
  const sub = e.category.subCategories.id(e.subCategory);
  return sub ? sub.name : '';
}

function groupTotals(expenses, keyFn) {
  const map = new Map();
  for (const e of expenses) {
    const key = keyFn(e);
    const row = map.get(key) || { name: key, total: 0, count: 0 };
    row.total += e.amount;
    row.count += 1;
    map.set(key, row);
  }
  return [...map.values()]
    .map((r) => ({ ...r, total: round2(r.total) }))
    .sort((a, b) => b.total - a.total);
}

function summarize(expenses) {
  const total = round2(expenses.reduce((s, e) => s + e.amount, 0));
  return {
    total,
    count: expenses.length,
    byCategory: groupTotals(expenses, (e) => e.category.name),
    byBank: groupTotals(expenses, (e) => e.bankAccount.bankName),
  };
}

function monthKey(date) {
  return date.toISOString().slice(0, 7); // YYYY-MM (dates are stored as UTC)
}

function toTransaction(e) {
  return {
    id: e.id,
    date: e.expenseDate.toISOString().slice(0, 10),
    category: e.category.name,
    subCategory: subCategoryName(e),
    bank: e.bankAccount.bankName,
    paymentMode: e.paymentMode,
    paymentStatus: e.paymentStatus,
    amount: round2(e.amount),
    notes: e.notes || '',
  };
}

async function buildMonthlyReport(userId, monthStr) {
  const range = parseMonth(monthStr);
  const expenses = await fetchExpenses(userId, range.from, range.to);

  // Day-wise totals for the month
  const daysInMonth = new Date(Date.UTC(range.year, range.month, 0)).getUTCDate();
  const daily = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, total: 0 }));
  for (const e of expenses) daily[e.expenseDate.getUTCDate() - 1].total += e.amount;
  daily.forEach((d) => (d.total = round2(d.total)));

  return {
    type: 'monthly',
    period: monthStr,
    label: range.label,
    ...summarize(expenses),
    daily,
    transactions: expenses.map(toTransaction),
  };
}

async function buildYearlyReport(userId, yearValue) {
  const range = parseYear(yearValue);
  const expenses = await fetchExpenses(userId, range.from, range.to);

  const months = MONTH_NAMES.map((name, i) => ({ month: i + 1, name, total: 0, count: 0 }));
  for (const e of expenses) {
    const m = months[e.expenseDate.getUTCMonth()];
    m.total += e.amount;
    m.count += 1;
  }
  months.forEach((m) => (m.total = round2(m.total)));

  // Category totals per month
  const categoryNames = [...new Set(expenses.map((e) => e.category.name))];
  const matrix = categoryNames.map((name) => {
    const row = { name, months: Array(12).fill(0), total: 0 };
    for (const e of expenses) {
      if (e.category.name === name) row.months[e.expenseDate.getUTCMonth()] += e.amount;
    }
    row.months = row.months.map(round2);
    row.total = round2(row.months.reduce((s, v) => s + v, 0));
    return row;
  });

  return {
    type: 'yearly',
    period: String(range.year),
    label: range.label,
    ...summarize(expenses),
    months,
    categoryMatrix: matrix,
    transactions: expenses.map(toTransaction),
  };
}

module.exports = {
  MONTH_NAMES,
  round2,
  parseMonth,
  fetchExpenses,
  subCategoryName,
  summarize,
  monthKey,
  toTransaction,
  buildMonthlyReport,
  buildYearlyReport,
};
