export class HttpError extends Error {
  constructor(status, message, code = 'error') {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'Route not found', 'not_found'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const status = err.status || 500;
  if (status >= 500) console.error('[server error]', err.message);
  res.status(status).json({
    error: {
      code: err.code || 'server_error',
      message: err.message || 'Something went wrong on the server.',
    },
  });
}
