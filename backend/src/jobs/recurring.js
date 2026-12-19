const { Expense, RecurringExpense } = require('../models');
const {
  currentMonthIn,
  firstOfMonth,
  getTimezone,
  monthsToGenerate,
} = require('../utils/months');

// Creates every missing monthly expense for one recurring item, dated the 1st of each month.
// Safe to call repeatedly: a unique index on (recurringExpense, recurringMonth) blocks duplicates,
// and lastGeneratedMonth stops an expense you deleted from coming back.
async function generateForTemplate(tpl, currentMonth) {
  const months = monthsToGenerate(tpl, currentMonth);
  let created = 0;

  for (const month of months) {
    try {
      await Expense.create({
        user: tpl.user,
        category: tpl.category,
        subCategory: tpl.subCategory || null,
        bankAccount: tpl.bankAccount,
        amount: tpl.amount,
        expenseDate: firstOfMonth(month),
        paymentMode: tpl.paymentMode,
        notes: tpl.notes ? `${tpl.title} - ${tpl.notes}` : tpl.title,
        recurringExpense: tpl._id,
        recurringMonth: month,
      });
      created += 1;
    } catch (err) {
      if (err.code !== 11000) throw err; // 11000 = already created, which is fine
    }
  }

  if (months.length > 0) {
    const last = months[months.length - 1];
    await RecurringExpense.updateOne({ _id: tpl._id }, { $set: { lastGeneratedMonth: last } });
    tpl.lastGeneratedMonth = last;
  }
  return created;
}

// Processes all active recurring items (or only one user's when userId is given).
async function runRecurringExpenses({ userId } = {}) {
  const currentMonth = currentMonthIn(getTimezone());
  const filter = { isActive: true };
  if (userId) filter.user = userId;

  const templates = await RecurringExpense.find(filter);
  let created = 0;
  for (const tpl of templates) {
    try {
      created += await generateForTemplate(tpl, currentMonth);
    } catch (err) {
      // One broken item should not stop the others.
      console.error(`Recurring expense ${tpl.id} failed:`, err.message);
    }
  }
  return { templates: templates.length, created };
}

module.exports = { generateForTemplate, runRecurringExpenses };
