const { Category } = require('../models');

const DEFAULT_CATEGORIES = [
  { name: 'EMI', subs: ['Home Loan', 'Car Loan', 'Personal Loan', 'Other EMI'] },
  { name: 'Bills', subs: ['Light Bill', 'Restaurant Bill', 'Gas Bill', 'Home Maintenance'] },
  { name: 'Investment', subs: ['SIP', 'FD / RD', 'Stocks', 'Other Investment'] },
  { name: 'Purchases', subs: ['Shopping'] },
  { name: 'Pocket Money', subs: [] },
  { name: 'Medical Bills', subs: ['Doctor', 'Medicines', 'Lab Tests', 'Hospital'] },
  { name: 'Vehicle Maintenance', subs: ['Fuel', 'Service', 'Repair', 'Insurance'] },
];

// Creates the default categories and sub-categories for a newly registered user.
async function seedDefaultCategories(userId) {
  await Category.insertMany(
    DEFAULT_CATEGORIES.map((c) => ({
      user: userId,
      name: c.name,
      isDefault: true,
      subCategories: c.subs.map((name) => ({ name })),
    }))
  );
}

module.exports = { DEFAULT_CATEGORIES, seedDefaultCategories };
