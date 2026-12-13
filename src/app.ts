import { toNodeHandler } from "better-auth/node"
import cors from "cors"
import express from "express"

import { env } from "./config/env.js"
import { auth } from "./lib/auth.js"
import { errorHandler, notFoundHandler } from "./middleware/error.js"
import { adminRouter } from "./routes/admin.routes.js"
import { applicationsRouter } from "./routes/applications.routes.js"
import { authRouter } from "./routes/auth.routes.js"
import { paymentsRouter, stripeWebhookHandler } from "./routes/payments.routes.js"
import { statsRouter } from "./routes/stats.routes.js"
import { tuitionsRouter } from "./routes/tuitions.routes.js"
import { uploadsDir, uploadsRouter } from "./routes/uploads.routes.js"
import { usersRouter } from "./routes/users.routes.js"

export const app = express()

app.disable("x-powered-by")
app.set("trust proxy", 1)

app.use(
  cors({
    origin: [env.clientUrl, env.serverUrl],
    credentials: true,
  })
)

// `toNodeHandler` mounts the BetterAuth router; it must run before the JSON
// body parser so BetterAuth can read the raw request stream itself.
app.use("/api/auth", authRouter)
app.all("/api/auth/*splat", toNodeHandler(auth))

// Stripe signs the raw payload, so this route needs the untouched body.
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhookHandler
)

app.use(express.json({ limit: "1mb" }))

app.use("/uploads", express.static(uploadsDir, { maxAge: "7d", fallthrough: true }))

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "mentorlagbe-api",
    time: new Date().toISOString(),
  })
})

app.use("/api/users", usersRouter)
app.use("/api/tuitions", tuitionsRouter)
app.use("/api/applications", applicationsRouter)
app.use("/api/payments", paymentsRouter)
app.use("/api/uploads", uploadsRouter)
app.use("/api/stats", statsRouter)
app.use("/api/admin", adminRouter)

app.use(notFoundHandler)
app.use(errorHandler)
