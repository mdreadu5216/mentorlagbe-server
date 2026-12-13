import { MongoClient, type Db } from "mongodb"

import { env } from "./env.js"

export const mongoClient = new MongoClient(env.mongoUri, {
  serverSelectionTimeoutMS: 15000,
})

export const db: Db = mongoClient.db(env.dbName)

export async function connectDb() {
  await mongoClient.connect()
  await ensureIndexes()
  return db
}

async function ensureIndexes() {
  const tuitions = db.collection("tuitions")
  await tuitions.createIndexes([
    { key: { approvalStatus: 1, isActive: 1, createdAt: -1 } },
    { key: { subject: 1 } },
    { key: { mode: 1 } },
    { key: { tutorEmail: 1 } },
    { key: { tutorId: 1 } },
  ])

  const applications = db.collection("applications")
  await applications.createIndexes([
    { key: { tuitionId: 1, studentEmail: 1 }, unique: true },
    { key: { studentEmail: 1, appliedAt: -1 } },
    { key: { tutorEmail: 1, appliedAt: -1 } },
  ])

  const payments = db.collection("payments")
  await payments.createIndexes([
    { key: { userEmail: 1, paidAt: -1 } },
    { key: { stripeSessionId: 1 }, unique: true, sparse: true },
  ])

  const users = db.collection("users")
  // BetterAuth already manages the unique email index; only add the role index.
  await users.createIndexes([{ key: { role: 1 } }])
}
