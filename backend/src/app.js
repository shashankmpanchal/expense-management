require('dotenv').config();
const express = require('express');
const cors = require('cors');

const { requireAuth } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/error');

const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/users.routes');
const bankRoutes = require('./modules/banks/banks.routes');
const { categoryRouter, subCategoryRouter } = require('./modules/categories/categories.routes');
const expenseRoutes = require('./modules/expenses/expenses.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');
const reportRoutes = require('./modules/reports/reports.routes');
const recurringRoutes = require('./modules/recurring/recurring.routes');

const app = express();

const allowedOrigins = ['http://localhost:5173', process.env.CLIENT_URL];

// app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Public
app.use('/api/auth', authRoutes);

// Protected (JWT required)
app.use('/api/users', requireAuth, userRoutes);
app.use('/api/banks', requireAuth, bankRoutes);
app.use('/api/categories', requireAuth, categoryRouter);
app.use('/api/subcategories', requireAuth, subCategoryRouter);
app.use('/api/expenses', requireAuth, expenseRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);
app.use('/api/reports', requireAuth, reportRoutes);
app.use('/api/recurring', requireAuth, recurringRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
