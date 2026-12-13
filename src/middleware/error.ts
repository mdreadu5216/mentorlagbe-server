import type { NextFunction, Request, Response } from "express"
import { MongoServerError } from "mongodb"
import { ZodError } from "zod"

import { ApiError } from "../utils/api-error.js"

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    message: `Route ${req.method} ${req.originalUrl} does not exist.`,
  })
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    })
    return
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      message: error.issues[0]?.message ?? "Invalid request data.",
      details: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    })
    return
  }

  if (error instanceof MongoServerError && error.code === 11000) {
    res.status(409).json({
      message: "A matching record already exists.",
    })
    return
  }

  if (error instanceof Error && error.name === "MulterError") {
    res.status(400).json({ message: error.message })
    return
  }

  console.error("[api] unhandled error:", error)

  res.status(500).json({
    message: "Something went wrong on our side. Please try again.",
  })
}
