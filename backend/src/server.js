const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error('Missing JWT_SECRET. Copy .env.example to .env and set a value.');
  }
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Expense Management API running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  console.error('Is MongoDB running and MONGODB_URI correct in backend/.env?');
  process.exit(1);
});
