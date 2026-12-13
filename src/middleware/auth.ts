import type { NextFunction, Request, RequestHandler, Response } from "express"

import { db } from "../config/db.js"
import { verifyToken as verifyJwt } from "../lib/jwt.js"
import type { AuthenticatedUser, Role, UserDoc } from "../types/index.js"
import { forbidden, unauthorized } from "../utils/api-error.js"

async function loadUser(token: string): Promise<AuthenticatedUser> {
  let payload

  try {
    payload = verifyJwt(token)
  } catch {
    throw unauthorized("Your session expired. Please sign in again.")
  }

  const user = await db.collection<UserDoc>("users").findOne({ email: payload.email })

  if (!user) {
    throw unauthorized("This account no longer exists.")
  }

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    plan: user.plan,
    image: user.image ?? null,
  }
}

/**
 * Requires a valid `Authorization: Bearer <jwt>` header and attaches the fresh
 * database record to `req.user` so role/plan changes take effect immediately.
 */
export const verifyToken: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const header = req.headers.authorization

    if (!header?.startsWith("Bearer ")) {
      throw unauthorized()
    }

    req.user = await loadUser(header.slice(7).trim())
    next()
  } catch (error) {
    next(error)
  }
}

/**
 * Attaches `req.user` when a token is present, but never blocks the request.
 * Used by public endpoints that render extra actions for signed-in users.
 */
export const attachUserIfPresent: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  const header = req.headers.authorization

  if (!header?.startsWith("Bearer ")) {
    next()
    return
  }

  try {
    req.user = await loadUser(header.slice(7).trim())
  } catch {
    // Public endpoint: silently ignore invalid or expired tokens.
  }

  next()
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(unauthorized())
      return
    }

    if (!roles.includes(req.user.role)) {
      next(forbidden(`This action is only available to ${roles.join(" or ")} accounts.`))
      return
    }

    next()
  }
}

export const verifyStudent: RequestHandler[] = [verifyToken, requireRole("student")]
export const verifyTutor: RequestHandler[] = [verifyToken, requireRole("tutor")]
export const verifyAdmin: RequestHandler[] = [verifyToken, requireRole("admin")]
