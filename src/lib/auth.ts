import { mongodbAdapter } from "@better-auth/mongo-adapter"
import { betterAuth } from "better-auth"

import { db } from "../config/db.js"
import { env } from "../config/env.js"
import type { Role } from "../types/index.js"

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

const socialProviders =
  googleClientId && googleClientSecret
    ? {
        google: {
          clientId: googleClientId,
          clientSecret: googleClientSecret,
        },
      }
    : undefined

export const auth = betterAuth({
  appName: "MentorLagbe",
  baseURL: env.betterAuthUrl,
  basePath: "/api/auth",
  secret: env.betterAuthSecret,
  trustedOrigins: [env.clientUrl, env.serverUrl],
  database: mongodbAdapter(db),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },
  socialProviders,
  user: {
    modelName: "users",
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "student",
        input: true,
      },
      plan: {
        type: "string",
        required: true,
        defaultValue: "free",
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: true,
      },
      bio: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  session: { modelName: "sessions" },
  account: { modelName: "accounts" },
  verification: { modelName: "verifications" },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const requested = String((user as Record<string, unknown>).role ?? "student")

          // Only students and tutors can be created from public sign up. Admin
          // accounts are promoted from the admin dashboard or by a seed script.
          const role: Role = requested === "tutor" ? "tutor" : "student"

          return {
            data: {
              ...user,
              role,
              plan: "free",
            },
          }
        },
      },
    },
  },
  advanced: {
    trustedProxyHeaders: true,
  },
})

export type Auth = typeof auth
