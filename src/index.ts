import { app } from "./app.js"
import { connectDb } from "./config/db.js"
import { env, features } from "./config/env.js"

async function main() {
  await connectDb()

  app.listen(env.port, () => {
    console.log(`[api] MentorLagbe server ready on ${env.serverUrl}`)
    console.log(`[api] database: ${env.dbName}`)
    console.log(
      `[api] stripe: ${features.stripe ? "live keys" : "demo mode"} | imgbb: ${
        features.imgbb ? "live key" : "local demo storage"
      }`
    )
  })
}

main().catch((error) => {
  console.error("[api] failed to start:", error)
  process.exit(1)
})
