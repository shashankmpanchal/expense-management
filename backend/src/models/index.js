const mongoose = require('mongoose');

const { Schema } = mongoose;

// Makes JSON output use `id` (string) instead of `_id`, and hides `__v`.
function cleanJson(schema, extra) {
  schema.set('toJSON', {
    versionKey: false,
    transform: (doc, ret) => {
      ret.id = String(ret._id);
      delete ret._id;
      if (extra) extra(ret);
      return ret;
    },
  });
}

// ---------- User ----------
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);
cleanJson(userSchema, (ret) => delete ret.passwordHash);

// ---------- Bank account ----------
const bankAccountSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bankName: { type: String, required: true, trim: true },
    accountType: { type: String, default: 'Savings' },
    last4: { type: String, default: null },
    openingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
cleanJson(bankAccountSchema);

// ---------- Category (sub-categories are embedded) ----------
const subCategorySchema = new Schema({
  name: { type: String, required: true, trim: true },
});

const categorySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
    subCategories: [subCategorySchema],
  },
  { timestamps: true }
);
cleanJson(categorySchema, (ret) => {
  ret.subCategories = (ret.subCategories || [])
    .map((s) => ({ id: String(s.id ?? s._id), name: s.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

// ---------- Expense ----------
const expenseSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    subCategory: { type: Schema.Types.ObjectId, default: null }, // _id of an embedded sub-category
    bankAccount: {
      type: Schema.Types.ObjectId,
      ref: 'BankAccount',
      required: true,
    },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: Date, required: true },
    paymentMode: { type: String, default: 'UPI' },
    paymentStatus: { type: String, default: 'UNPAID' },
    notes: { type: String, default: null },
  },
  { timestamps: true },
);
expenseSchema.index({ user: 1, expenseDate: -1 });
cleanJson(expenseSchema);

// ---------- Recurring expense (template for fixed monthly expenses) ----------
const recurringExpenseSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    subCategory: { type: Schema.Types.ObjectId, default: null }, // _id of an embedded sub-category
    bankAccount: { type: Schema.Types.ObjectId, ref: 'BankAccount', required: true },
    paymentMode: { type: String, default: 'Auto Debit' },
    notes: { type: String, default: null },
    startMonth: { type: String, required: true }, // "YYYY-MM", first month to create an expense for
    endMonth: { type: String, default: null }, // optional last month (for example when an EMI ends)
    isActive: { type: Boolean, default: true },
    lastGeneratedMonth: { type: String, default: null }, // "YYYY-MM"
  },
  { timestamps: true }
);
cleanJson(recurringExpenseSchema);

module.exports = {
  User: mongoose.model('User', userSchema),
  BankAccount: mongoose.model('BankAccount', bankAccountSchema),
  Category: mongoose.model('Category', categorySchema),
  Expense: mongoose.model('Expense', expenseSchema),
  RecurringExpense: mongoose.model('RecurringExpense', recurringExpenseSchema),
};
