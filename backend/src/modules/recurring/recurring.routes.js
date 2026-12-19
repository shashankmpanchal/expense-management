const express = require('express');
const { z } = require('zod');
const { RecurringExpense } = require('../../models');
const { asyncHandler, validate, parseId, HttpError } = require('../../utils/http');
const { subCategoryName } = require('../../utils/reportData');
const { PAYMENT_MODES, checkReferences } = require('../expenses/expenses.routes');
const { addMonths, currentMonthIn, getTimezone } = require('../../utils/months');
const { generateForTemplate, runRecurringExpenses } = require('../../jobs/recurring');

const router = express.Router();

const MAX_BACKFILL_MONTHS = 24;

const objectId = (msg) => z.string({ required_error: msg }).regex(/^[a-f\d]{24}$/i, msg);
const monthField = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format');

const recurringSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(60),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive('Amount must be greater than 0'),
  categoryId: objectId('Select a category'),
  subCategoryId: objectId('Invalid sub-category').nullable().optional(),
  bankAccountId: objectId('Select a bank account'),
  paymentMode: z.enum(PAYMENT_MODES).default('Auto Debit'),
  notes: z.string().trim().max(500).nullable().optional(),
  startMonth: monthField,
  endMonth: z.union([monthField, z.literal(''), z.null()]).optional(),
  isActive: z.boolean().default(true),
});

function populateRefs(query) {
  return query
    .populate('category', 'name subCategories')
    .populate('bankAccount', 'bankName');
}

function fieldsFrom(data) {
  return {
    title: data.title,
    amount: data.amount,
    category: data.categoryId,
    subCategory: data.subCategoryId || null,
    bankAccount: data.bankAccountId,
    paymentMode: data.paymentMode,
    notes: data.notes || null,
    startMonth: data.startMonth,
    endMonth: data.endMonth || null,
    isActive: data.isActive,
  };
}

function toDto(t) {
  return {
    id: t.id,
    title: t.title,
    amount: t.amount,
    categoryId: t.category.id,
    category: t.category.name,
    subCategoryId: t.subCategory ? String(t.subCategory) : null,
    subCategory: subCategoryName(t) || null,
    bankAccountId: t.bankAccount.id,
    bank: t.bankAccount.bankName,
    paymentMode: t.paymentMode,
    notes: t.notes,
    startMonth: t.startMonth,
    endMonth: t.endMonth,
    isActive: t.isActive,
    lastGeneratedMonth: t.lastGeneratedMonth,
    createdAt: t.createdAt,
  };
}

function checkMonths(data, currentMonth) {
  if (data.startMonth < addMonths(currentMonth, -MAX_BACKFILL_MONTHS)) {
    throw new HttpError(400, `Start month can be at most ${MAX_BACKFILL_MONTHS} months in the past`);
  }
  if (data.endMonth && data.endMonth < data.startMonth) {
    throw new HttpError(400, 'End month cannot be before the start month');
  }
}

async function findOwned(userId, id) {
  const tpl = await RecurringExpense.findOne({ _id: id, user: userId });
  if (!tpl) throw new HttpError(404, 'Recurring expense not found');
  return tpl;
}

// Creates any expenses that are due right now for all of this user's active items.
router.post(
  '/run',
  asyncHandler(async (req, res) => {
    res.json(await runRecurringExpenses({ userId: req.user.id }));
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await populateRefs(RecurringExpense.find({ user: req.user.id }).sort({ _id: 1 }));
    res.json(items.map(toDto));
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const tpl = await populateRefs(
      RecurringExpense.findOne({ _id: parseId(req.params.id), user: req.user.id })
    );
    if (!tpl) throw new HttpError(404, 'Recurring expense not found');
    res.json(toDto(tpl));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = validate(recurringSchema, req.body);
    const currentMonth = currentMonthIn(getTimezone());
    checkMonths(data, currentMonth);
    await checkReferences(req.user.id, data);

    const created = await RecurringExpense.create({ ...fieldsFrom(data), user: req.user.id });

    // If the start month is this month or earlier, create those expenses right away.
    const generated = created.isActive ? await generateForTemplate(created, currentMonth) : 0;

    const tpl = await populateRefs(RecurringExpense.findById(created._id));
    res.status(201).json({ ...toDto(tpl), generated });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await findOwned(req.user.id, parseId(req.params.id));
    const data = validate(recurringSchema, req.body);
    const currentMonth = currentMonthIn(getTimezone());
    checkMonths(data, currentMonth);
    await checkReferences(req.user.id, data);

    // When resuming a paused item, continue from this month instead of back-filling the pause.
    if (!existing.isActive && data.isActive) {
      const previous = addMonths(currentMonth, -1);
      if (!existing.lastGeneratedMonth || existing.lastGeneratedMonth < previous) {
        existing.lastGeneratedMonth = previous;
      }
    }

    existing.set(fieldsFrom(data));
    await existing.save();

    const generated = existing.isActive ? await generateForTemplate(existing, currentMonth) : 0;

    const tpl = await populateRefs(RecurringExpense.findById(existing._id));
    res.json({ ...toDto(tpl), generated });
  })
);

// Deleting the item stops future expenses. Expenses already created are kept.
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const tpl = await findOwned(req.user.id, parseId(req.params.id));
    await RecurringExpense.deleteOne({ _id: tpl._id });
    res.json({ message: 'Recurring expense deleted' });
  })
);

module.exports = router;
