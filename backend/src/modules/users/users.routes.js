const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { User, BankAccount, Category, Expense } = require('../../models');
const { asyncHandler, validate, HttpError } = require('../../utils/http');

const router = express.Router();

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const deleteSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account'),
});

async function loadUser(id) {
  const user = await User.findById(id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    res.json(await loadUser(req.user.id));
  })
);

router.put(
  '/me',
  asyncHandler(async (req, res) => {
    const data = validate(profileSchema, req.body);

    const clash = await User.findOne({ email: data.email, _id: { $ne: req.user.id } });
    if (clash) throw new HttpError(409, 'That email is already in use');

    const user = await loadUser(req.user.id);
    user.set(data);
    await user.save();
    res.json(user);
  })
);

router.put(
  '/me/password',
  asyncHandler(async (req, res) => {
    const data = validate(passwordSchema, req.body);
    const user = await loadUser(req.user.id);

    const ok = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!ok) throw new HttpError(400, 'Current password is incorrect');

    user.passwordHash = await bcrypt.hash(data.newPassword, 10);
    await user.save();
    res.json({ message: 'Password updated' });
  })
);

router.delete(
  '/me',
  asyncHandler(async (req, res) => {
    const data = validate(deleteSchema, req.body);
    const user = await loadUser(req.user.id);

    const ok = await bcrypt.compare(data.password, user.passwordHash);
    if (!ok) throw new HttpError(400, 'Password is incorrect');

    await Promise.all([
      Expense.deleteMany({ user: user._id }),
      BankAccount.deleteMany({ user: user._id }),
      Category.deleteMany({ user: user._id }),
    ]);
    await User.deleteOne({ _id: user._id });
    res.json({ message: 'Account deleted' });
  })
);

module.exports = router;
