import { db } from "../config/db.js"
import type { PaymentDoc, PlanId, Role } from "../types/index.js"

export const proPlans: Record<PlanId, { name: string; amount: number; audience: Role; blurb: string }> = {
  "pro-tutor": {
    name: "Pro Tutor",
    amount: 15,
    audience: "tutor",
    blurb: "Unlimited tuition posts and a verified tutor badge.",
  },
  "pro-student": {
    name: "Pro Student",
    amount: 10,
    audience: "student",
    blurb: "Unlimited saved tuitions and priority application review.",
  },
}

export type RecordPaymentInput = {
  userEmail: string
  userName: string
  userRole: Role
  planName: string
  amount: number
  currency: string
  transactionId: string
  stripeSessionId: string
}

export async function recordPayment(input: RecordPaymentInput) {
  const payments = db.collection<PaymentDoc>("payments")

  const existing = await payments.findOne({ stripeSessionId: input.stripeSessionId })
  if (existing) {
    return existing
  }

  const payment: PaymentDoc = {
    ...input,
    paymentStatus: "paid",
    paidAt: new Date(),
  }

  await payments.insertOne(payment)
  await db
    .collection("users")
    .updateOne(
      { email: input.userEmail },
      { $set: { plan: "pro", updatedAt: new Date() } }
    )

  return payment
}

export function isPlanId(value: unknown): value is PlanId {
  return value === "pro-tutor" || value === "pro-student"
}
