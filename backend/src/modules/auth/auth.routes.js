const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { User } = require('../../models');
const { asyncHandler, validate, HttpError } = require('../../utils/http');
const { signToken } = require('../../middleware/auth');
const { seedDefaultCategories } = require('../../utils/defaults');

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = validate(registerSchema, req.body);

    const exists = await User.findOne({ email: data.email });
    if (exists) throw new HttpError(409, 'An account with this email already exists');

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    await seedDefaultCategories(user._id);

    res.status(201).json({ token: signToken(user.id), user });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = validate(loginSchema, req.body);

    const user = await User.findOne({ email: data.email });
    const ok = user && (await bcrypt.compare(data.password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Invalid email or password');

    res.json({ token: signToken(user.id), user });
  })
);

module.exports = router;
