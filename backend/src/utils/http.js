const mongoose = require('mongoose');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps async route handlers so thrown errors reach the error middleware.
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// Validates `data` against a zod schema and returns the parsed value.
function validate(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join('.') || 'input'}: ${i.message}`)
      .join(', ');
    throw new HttpError(400, message);
  }
  return result.data;
}

// Validates a MongoDB ObjectId string and returns it.
function parseId(value) {
  const id = String(value || '');
  if (!/^[a-f\d]{24}$/i.test(id) || !mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Invalid id');
  }
  return id;
}

module.exports = { HttpError, asyncHandler, validate, parseId };
