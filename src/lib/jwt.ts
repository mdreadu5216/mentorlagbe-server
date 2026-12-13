import jwt, { type SignOptions } from "jsonwebtoken"

import { env } from "../config/env.js"
import type { AuthenticatedUser, Plan, Role } from "../types/index.js"

export type TokenPayload = {
  sub: string
  email: string
  name: string
  role: Role
  plan: Plan
}

export function signToken(user: AuthenticatedUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    plan: user.plan,
  }

  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  })
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtSecret) as TokenPayload
}
