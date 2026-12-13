import type { RequestHandler } from "express"

/**
 * Wraps an async route handler so rejected promises reach the error middleware.
 */
export function asyncHandler(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next)
  }
}
