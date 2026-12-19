const express = require('express');
const { z } = require('zod');
const { Category, Expense } = require('../../models');
const { asyncHandler, validate, parseId, HttpError } = require('../../utils/http');

// Two routers: /api/categories (categories + creating sub-categories)
// and /api/subcategories (update/delete a sub-category).
const categoryRouter = express.Router();
const subCategoryRouter = express.Router();

const nameSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(40),
});

async function findCategory(userId, id) {
  const category = await Category.findOne({ _id: id, user: userId });
  if (!category) throw new HttpError(404, 'Category not found');
  return category;
}

// Sub-categories live inside their category document.
async function findCategoryOfSub(userId, subId) {
  const category = await Category.findOne({ user: userId, 'subCategories._id': subId });
  if (!category) throw new HttpError(404, 'Sub-category not found');
  return category;
}

// ---- Categories ----
categoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ user: req.user.id }).sort({ _id: 1 });
    res.json(categories);
  })
);

categoryRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name } = validate(nameSchema, req.body);
    const dup = await Category.findOne({ user: req.user.id, name });
    if (dup) throw new HttpError(409, 'A category with this name already exists');

    const category = await Category.create({ user: req.user.id, name });
    res.status(201).json(category);
  })
);

categoryRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const category = await findCategory(req.user.id, parseId(req.params.id));
    const { name } = validate(nameSchema, req.body);

    const dup = await Category.findOne({ user: req.user.id, name, _id: { $ne: category._id } });
    if (dup) throw new HttpError(409, 'A category with this name already exists');

    category.name = name;
    await category.save();
    res.json(category);
  })
);

categoryRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const category = await findCategory(req.user.id, parseId(req.params.id));

    const used = await Expense.countDocuments({ category: category._id });
    if (used > 0) {
      throw new HttpError(409, `This category is used by ${used} expense(s) and cannot be deleted.`);
    }
    await Category.deleteOne({ _id: category._id });
    res.json({ message: 'Category deleted' });
  })
);

// ---- Sub-categories ----
categoryRouter.post(
  '/:id/subcategories',
  asyncHandler(async (req, res) => {
    const category = await findCategory(req.user.id, parseId(req.params.id));
    const { name } = validate(nameSchema, req.body);

    if (category.subCategories.some((s) => s.name === name)) {
      throw new HttpError(409, 'This sub-category already exists');
    }
    category.subCategories.push({ name });
    await category.save();

    const sub = category.subCategories[category.subCategories.length - 1];
    res.status(201).json({ id: sub.id, name: sub.name });
  })
);

subCategoryRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const subId = parseId(req.params.id);
    const category = await findCategoryOfSub(req.user.id, subId);
    const { name } = validate(nameSchema, req.body);

    if (category.subCategories.some((s) => s.name === name && s.id !== subId)) {
      throw new HttpError(409, 'This sub-category already exists');
    }
    const sub = category.subCategories.id(subId);
    sub.name = name;
    await category.save();
    res.json({ id: sub.id, name: sub.name });
  })
);

subCategoryRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const subId = parseId(req.params.id);
    const category = await findCategoryOfSub(req.user.id, subId);

    const used = await Expense.countDocuments({ subCategory: subId });
    if (used > 0) {
      throw new HttpError(409, `This sub-category is used by ${used} expense(s) and cannot be deleted.`);
    }
    category.subCategories.pull(subId);
    await category.save();
    res.json({ message: 'Sub-category deleted' });
  })
);

module.exports = { categoryRouter, subCategoryRouter };
