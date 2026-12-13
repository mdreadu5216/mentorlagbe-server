import { randomUUID } from "node:crypto"

import { Router } from "express"
import Stripe from "stripe"
import { z } from "zod"

import { db } from "../config/db.js"
import { env, features } from "../config/env.js"
import { verifyToken } from "../middleware/auth.js"
import { isPlanId, proPlans, recordPayment } from "../services/payments.js"
import type { PaymentDoc } from "../types/index.js"
import { ApiError, badRequest } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"

export const paymentsRouter = Router()

const stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null

const checkoutSchema = z.object({
  planId: z.enum(["pro-tutor", "pro-student"]),
})

const demoSchema = checkoutSchema

paymentsRouter.get("/config", (_req, res) => {
  res.json({
    demo: features.paymentsDemo,
    plans: Object.entries(proPlans).map(([id, plan]) => ({
      id,
      name: plan.name,
      amount: plan.amount,
      currency: "usd",
      audience: plan.audience,
      blurb: plan.blurb,
    })),
  })
})

paymentsRouter.post(
  "/checkout",
  verifyToken,
  asyncHandler(async (req, res) => {
    const { planId } = checkoutSchema.parse(req.body)
    const plan = proPlans[planId]

    if (req.user!.role !== plan.audience) {
      throw badRequest(`The ${plan.name} plan is only available to ${plan.audience} accounts.`)
    }

    if (!stripe) {
      res.json({
        demo: true,
        url: `/payment/success?demo=1&plan=${planId}`,
        planId,
      })
      return
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer_email: req.user!.email,
      client_reference_id: req.user!.id,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: plan.amount * 100,
            recurring: { interval: "month" },
            product_data: {
              name: `${plan.name} — MentorLagbe`,
              description: plan.blurb,
            },
          },
        },
      ],
      metadata: {
        userEmail: req.user!.email,
        userName: req.user!.name,
        userRole: req.user!.role,
        planId,
      },
      success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.clientUrl}/payment/cancel`,
    })

    res.json({ demo: false, url: session.url, planId })
  })
)

paymentsRouter.post(
  "/demo-complete",
  verifyToken,
  asyncHandler(async (req, res) => {
    if (stripe) {
      throw badRequest("Stripe is configured. Complete the real checkout instead.")
    }

    const { planId } = demoSchema.parse(req.body)
    const plan = proPlans[planId]

    if (req.user!.role !== plan.audience) {
      throw badRequest(`The ${plan.name} plan is only available to ${plan.audience} accounts.`)
    }

    const reference = `demo_${randomUUID()}`

    const payment = await recordPayment({
      userEmail: req.user!.email,
      userName: req.user!.name,
      userRole: req.user!.role,
      planName: plan.name,
      amount: plan.amount,
      currency: "usd",
      transactionId: reference,
      stripeSessionId: reference,
    })

    res.json({
      payment: { id: String(payment._id), planName: payment.planName, amount: payment.amount },
      plan: "pro",
      demo: true,
    })
  })
)

paymentsRouter.get(
  "/verify-session",
  verifyToken,
  asyncHandler(async (req, res) => {
    if (!stripe) {
      throw badRequest("Stripe is not configured in this environment.")
    }

    const sessionId = String(req.query.session_id ?? "").trim()

    if (!sessionId) {
      throw badRequest("A checkout session id is required.")
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId)

    if (session.payment_status !== "paid") {
      res.json({ plan: null, status: session.payment_status })
      return
    }

    const planId = session.metadata?.planId
    const planName = isPlanId(planId) ? proPlans[planId].name : "Pro Plan"

    await recordPayment({
      userEmail: session.metadata?.userEmail ?? req.user!.email,
      userName: session.metadata?.userName ?? req.user!.name,
      userRole: (session.metadata?.userRole as "student" | "tutor" | "admin") ?? req.user!.role,
      planName,
      amount: (session.amount_total ?? 0) / 100,
      currency: session.currency ?? "usd",
      transactionId: session.payment_intent ? String(session.payment_intent) : session.id,
      stripeSessionId: session.id,
    })

    res.json({ plan: "pro", status: "paid", planName })
  })
)

paymentsRouter.get(
  "/mine",
  verifyToken,
  asyncHandler(async (req, res) => {
    const items = await db
      .collection<PaymentDoc>("payments")
      .find({ userEmail: req.user!.email })
      .sort({ paidAt: -1 })
      .toArray()

    res.json({
      items: items.map((payment) => ({
        id: String(payment._id),
        planName: payment.planName,
        amount: payment.amount,
        currency: payment.currency,
        transactionId: payment.transactionId,
        paidAt: payment.paidAt,
      })),
    })
  })
)

export async function stripeWebhookHandler(req: import("express").Request, res: import("express").Response) {
  if (!stripe || !env.stripeWebhookSecret) {
    res.status(503).json({ message: "Stripe webhooks are not configured." })
    return
  }

  const signature = req.headers["stripe-signature"]

  if (!signature) {
    res.status(400).json({ message: "Missing Stripe signature." })
    return
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature,
      env.stripeWebhookSecret
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid signature"
    res.status(400).json({ message: `Webhook error: ${message}` })
    return
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object
      const planId = session.metadata?.planId
      const planName = isPlanId(planId) ? proPlans[planId].name : "Pro Plan"

      if (session.metadata?.userEmail) {
        await recordPayment({
          userEmail: session.metadata.userEmail,
          userName: session.metadata.userName ?? "MentorLagbe user",
          userRole: (session.metadata.userRole as "student" | "tutor" | "admin") ?? "student",
          planName,
          amount: (session.amount_total ?? 0) / 100,
          currency: session.currency ?? "usd",
          transactionId: session.payment_intent ? String(session.payment_intent) : session.id,
          stripeSessionId: session.id,
        })
      }
    }
  } catch (error) {
    console.error("[stripe] webhook handling failed:", error)
    res.status(500).json({ message: "Webhook handling failed." })
    return
  }

  res.json({ received: true })
}
