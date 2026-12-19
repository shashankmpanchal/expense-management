const express = require('express');
const { z } = require('zod');
const { Expense, Category, BankAccount } = require('../../models');
const { asyncHandler, validate, parseId, HttpError } = require('../../utils/http');
const { round2, subCategoryName } = require('../../utils/reportData');

const router = express.Router();

const PAYMENT_MODES = ['UPI', 'Card', 'Cash', 'Net Banking', 'Cheque', 'Auto Debit'];
const PAYMENT_STATUS = [
  'PAID',
  'UNPAID'
];
const objectId = (msg) => z.string({ required_error: msg }).regex(/^[a-f\d]{24}$/i, msg);

const expenseSchema = z.object({
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a number' })
    .positive('Amount must be greater than 0'),
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'Date must be in YYYY-MM-DD format'),
  categoryId: objectId('Select a category'),
  subCategoryId: objectId('Invalid sub-category').nullable().optional(),
  bankAccountId: objectId('Select a bank account'),
  paymentMode: z.enum(PAYMENT_MODES).default('UPI'),
  paymentStatus: z.enum(PAYMENT_STATUS).default('UNPAID'),
  notes: z.string().trim().max(500).nullable().optional(),
});

function populateRefs(query) {
  return query
    .populate('category', 'name subCategories')
    .populate('bankAccount', 'bankName');
}

function parseDate(value) {
  const d = new Date(value.slice(0, 10) + 'T00:00:00.000Z');
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Invalid date');
  return d;
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Confirms the category / sub-category / bank all belong to the current user.
async function checkReferences(userId, data) {
  const category = await Category.findOne({ _id: data.categoryId, user: userId });
  if (!category) throw new HttpError(400, 'Selected category does not exist');

  if (data.subCategoryId && !category.subCategories.id(data.subCategoryId)) {
    throw new HttpError(400, 'Sub-category does not belong to the selected category');
  }

  const bank = await BankAccount.findOne({ _id: data.bankAccountId, user: userId });
  if (!bank) throw new HttpError(400, 'Selected bank account does not exist');
}

function toDto(e) {
  return {
    id: e.id,
    amount: e.amount,
    expenseDate: e.expenseDate.toISOString().slice(0, 10),
    categoryId: e.category.id,
    category: e.category.name,
    subCategoryId: e.subCategory ? String(e.subCategory) : null,
    subCategory: subCategoryName(e) || null,
    bankAccountId: e.bankAccount.id,
    bank: e.bankAccount.bankName,
    paymentMode: e.paymentMode,
    paymentStatus: e.paymentStatus,
    notes: e.notes,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function fieldsFrom(data) {
  return {
    amount: data.amount,
    expenseDate: parseDate(data.expenseDate),
    category: data.categoryId,
    subCategory: data.subCategoryId || null,
    bankAccount: data.bankAccountId,
    paymentMode: data.paymentMode,
    paymentStatus: data.paymentStatus,
    notes: data.notes || null,
  };
}

function buildFilter(userId, q) {
  const filter = { user: userId };

  if (q.from || q.to) {
    filter.expenseDate = {};
    if (q.from) filter.expenseDate.$gte = parseDate(q.from);
    if (q.to) {
      const end = parseDate(q.to);
      end.setUTCDate(end.getUTCDate() + 1); // include the whole "to" day
      filter.expenseDate.$lt = end;
    }
  }
  if (q.categoryId) filter.category = parseId(q.categoryId);
  if (q.subCategoryId) filter.subCategory = parseId(q.subCategoryId);
  if (q.bankAccountId) filter.bankAccount = parseId(q.bankAccountId);
  if (q.paymentMode) filter.paymentMode = String(q.paymentMode);
  if (q.paymentStatus) filter.paymentStatus = String(q.paymentStatus);
  if (q.search) filter.notes = { $regex: escapeRegex(String(q.search)), $options: 'i' };
  return filter;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const filter = buildFilter(req.user.id, req.query);

    const [items, total, amounts] = await Promise.all([
      populateRefs(
        Expense.find(filter)
          .sort({ expenseDate: -1, _id: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
      ),
      Expense.countDocuments(filter),
      Expense.find(filter).select('amount').lean(),
    ]);

    res.json({
      items: items.map(toDto),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      totalAmount: round2(amounts.reduce((s, e) => s + e.amount, 0)),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const expense = await populateRefs(
      Expense.findOne({ _id: parseId(req.params.id), user: req.user.id })
    );
    if (!expense) throw new HttpError(404, 'Expense not found');
    res.json(toDto(expense));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = validate(expenseSchema, req.body);
    await checkReferences(req.user.id, data);

    const created = await Expense.create({ ...fieldsFrom(data), user: req.user.id });
    const expense = await populateRefs(Expense.findById(created._id));
    res.status(201).json(toDto(expense));
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const existing = await Expense.findOne({ _id: id, user: req.user.id });
    if (!existing) throw new HttpError(404, 'Expense not found');

    const data = validate(expenseSchema, req.body);
    await checkReferences(req.user.id, data);

    existing.set(fieldsFrom(data));
    await existing.save();

    const expense = await populateRefs(Expense.findById(id));
    res.json(toDto(expense));
  })
);

router.put(
  '/payment-status/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const existing = await Expense.findOne({ _id: id, user: req.user.id });
    if (!existing) throw new HttpError(404, 'Expense not found');
    await Expense.updateOne({ _id: id }, {paymentStatus: req.body.paymentStatus });
    res.json({ message: 'Expense payment status updated' });
  }),
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const existing = await Expense.findOne({ _id: id, user: req.user.id });
    if (!existing) throw new HttpError(404, 'Expense not found');
    await Expense.deleteOne({ _id: id });
    res.json({ message: 'Expense deleted' });
  })
);

module.exports = router;
module.exports.PAYMENT_MODES = PAYMENT_MODES;
module.exports.checkReferences = checkReferences;
