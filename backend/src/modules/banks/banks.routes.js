const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const { BankAccount, Expense } = require('../../models');
const { asyncHandler, validate, parseId, HttpError } = require('../../utils/http');
const { round2 } = require('../../utils/reportData');

const router = express.Router();

const bankSchema = z.object({
  bankName: z.string().trim().min(2, 'Bank name is required').max(60),
  accountType: z.enum(['Savings', 'Current', 'Credit Card', 'Salary', 'Wallet']).default('Savings'),
  last4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Last 4 digits must be exactly 4 numbers')
    .optional()
    .nullable()
    .or(z.literal('')),
  openingBalance: z.coerce.number().default(0),
  isActive: z.boolean().default(true),
});

const normalize = (d) => ({ ...d, last4: d.last4 ? d.last4 : null });

async function findOwned(userId, id) {
  const bank = await BankAccount.findOne({ _id: id, user: userId });
  if (!bank) throw new HttpError(404, 'Bank account not found');
  return bank;
}

// Attach total spent and expense count for each account
async function withSpent(userId, banks) {
  const sums = await Expense.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId) } },
    { $group: { _id: '$bankAccount', total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const map = new Map(sums.map((s) => [String(s._id), s]));
  return banks.map((b) => {
    const s = map.get(b.id);
    return { ...b.toJSON(), totalSpent: round2(s ? s.total : 0), expenseCount: s ? s.count : 0 };
  });
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const banks = await BankAccount.find({ user: req.user.id }).sort({ _id: 1 });
    res.json(await withSpent(req.user.id, banks));
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const bank = await findOwned(req.user.id, parseId(req.params.id));
    const [withTotals] = await withSpent(req.user.id, [bank]);
    res.json(withTotals);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = normalize(validate(bankSchema, req.body));
    const bank = await BankAccount.create({ ...data, user: req.user.id });
    res.status(201).json(bank);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const bank = await findOwned(req.user.id, parseId(req.params.id));
    const data = normalize(validate(bankSchema, req.body));
    bank.set(data);
    await bank.save();
    res.json(bank);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const bank = await findOwned(req.user.id, parseId(req.params.id));

    const used = await Expense.countDocuments({ bankAccount: bank._id });
    if (used > 0) {
      throw new HttpError(
        409,
        `This account has ${used} expense(s). Mark it inactive instead of deleting it.`
      );
    }
    await BankAccount.deleteOne({ _id: bank._id });
    res.json({ message: 'Bank account deleted' });
  })
);

module.exports = router;
