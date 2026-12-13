import { fromNodeHeaders } from "better-auth/node"
import { Router } from "express"

import { db } from "../config/db.js"
import { auth } from "../lib/auth.js"
import { signToken } from "../lib/jwt.js"
import type { UserDoc } from "../types/index.js"
import { unauthorized } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"

export const authRouter = Router()

authRouter.get(
  "/token",
  asyncHandler(async (req, res) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    })

    if (!session?.user?.email) {
      throw unauthorized("Sign in to request an access token.")
    }

    const user = await db.collection<UserDoc>("users").findOne({ email: session.user.email })

    if (!user) {
      throw unauthorized("This account no longer exists.")
    }

    const id = String(user._id)

    const token = signToken({
      id,
      name: user.name,
      email: user.email,
      role: user.role,
      plan: user.plan,
      image: user.image ?? null,
    })

    res.json({
      token,
      user: {
        id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
        image: user.image ?? null,
        phone: user.phone ?? "",
        bio: user.bio ?? "",
      },
    })
  })
)
