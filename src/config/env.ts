import "dotenv/config"

function required(name: string): string {
  const value = process.env[name]
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value.trim()
}

const port = Number(process.env.PORT ?? 5000)

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port,
  serverUrl: (process.env.SERVER_URL ?? `http://localhost:${port}`).replace(/\/$/, ""),
  clientUrl: (process.env.CLIENT_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  betterAuthUrl: (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  betterAuthSecret: required("BETTER_AUTH_SECRET"),
  mongoUri: required("MONGODB_URI"),
  dbName: process.env.DB_NAME ?? "mentorlagbedb",
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  imgbbApiKey: process.env.IMGBB_API_KEY ?? "",
} as const

export const features = {
  stripe: Boolean(env.stripeSecretKey),
  imgbb: Boolean(env.imgbbApiKey),
  paymentsDemo: !env.stripeSecretKey,
  uploadsDemo: !env.imgbbApiKey,
} as const
