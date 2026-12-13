export class ApiError extends Error {
  status: number
  details?: unknown

  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError(400, message, details)

export const unauthorized = (message = "You must be signed in to continue.") =>
  new ApiError(401, message)

export const forbidden = (message = "You do not have access to this resource.") =>
  new ApiError(403, message)

export const notFound = (message = "Resource not found.") => new ApiError(404, message)
