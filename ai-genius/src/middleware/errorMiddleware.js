// src/middleware/errorMiddleware.js
// Centralised error handler — must be the LAST app.use() in server.js.
// Any route/middleware that calls next(err) ends up here.

const errorHandler = (err, req, res, next) => {
  // Default to 500 if no status code was set
  const statusCode = err.statusCode || 500;
  const status = statusCode >= 400 && statusCode < 500 ? "fail" : "error";

  console.error(`[ERROR] ${statusCode} — ${err.message}`);

  res.status(statusCode).json({
    status,
    message: err.message || "Something went wrong on the server.",
    // Only expose stack trace in development
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
