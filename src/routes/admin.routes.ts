import { Router } from "express"
import { z } from "zod"

import { db } from "../config/db.js"
import { verifyAdmin } from "../middleware/auth.js"
import type { ApprovalStatus, PaymentDoc, TuitionDoc, UserDoc } from "../types/index.js"
import { badRequest, notFound } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import { toObjectId } from "../utils/object-id.js"

export const adminRouter = Router()

const usersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(["student", "tutor", "admin"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

const roleSchema = z.object({ role: z.enum(["student", "tutor", "admin"]) })

const tuitionsQuerySchema = z.object({
  status: z.enum(["all", "pending", "approved", "rejected"]).default("all"),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

const approvalSchema = z.object({ approvalStatus: z.enum(["approved", "rejected"]) })

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function serializeTuition(tuition: TuitionDoc) {
  return {
    id: String(tuition._id),
    title: tuition.title,
    subject: tuition.subject,
    classLevel: tuition.classLevel,
    mode: tuition.mode,
    location: tuition.location,
    monthlyFee: tuition.monthlyFee,
    daysPerWeek: tuition.daysPerWeek,
    bannerImage: tuition.bannerImage,
    tutorName: tuition.tutorName,
    tutorEmail: tuition.tutorEmail,
    approvalStatus: tuition.approvalStatus,
    isActive: tuition.isActive,
    createdAt: tuition.createdAt,
  }
}

adminRouter.get(
  "/users",
  verifyAdmin,
  asyncHandler(async (req, res) => {
    const query = usersQuerySchema.parse(req.query)
    const filter: Record<string, unknown> = {}

    if (query.role) filter.role = query.role

    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), "i")
      filter.$or = [{ name: regex }, { email: regex }]
    }

    const collection = db.collection<UserDoc>("users")
    const total = await collection.countDocuments(filter)
    const pages = Math.max(1, Math.ceil(total / query.limit))
    const page = Math.min(query.page, pages)

    const users = await collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * query.limit)
      .limit(query.limit)
      .toArray()

    res.json({
      items: users.map((user) => ({
        id: String(user._id),
        name: user.name,
        email: user.email,
        image: user.image ?? null,
        role: user.role,
        plan: user.plan,
        phone: user.phone ?? "",
        createdAt: user.createdAt,
      })),
      pagination: { page, limit: query.limit, total, pages },
    })
  })
)

adminRouter.patch(
  "/users/:id/role",
  verifyAdmin,
  asyncHandler(async (req, res) => {
    const { role } = roleSchema.parse(req.body)
    const id = String(req.params.id)

    if (id === req.user!.id) {
      throw badRequest("You cannot change your own role.")
    }

    const collection = db.collection<UserDoc>("users")
    const existing = await collection.findOne({ _id: toObjectId(id) })

    if (!existing) {
      throw notFound("User not found.")
    }

    await collection.updateOne(
      { _id: existing._id },
      { $set: { role, updatedAt: new Date() } }
    )

    res.json({ message: `${existing.name} is now a ${role}.` })
  })
)

adminRouter.get(
  "/tuitions",
  verifyAdmin,
  asyncHandler(async (req, res) => {
    const query = tuitionsQuerySchema.parse(req.query)
    const filter: Record<string, unknown> = {}

    if (query.status !== "all") filter.approvalStatus = query.status

    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), "i")
      filter.$or = [{ title: regex }, { tutorEmail: regex }, { subject: regex }]
    }

    const collection = db.collection<TuitionDoc>("tuitions")
    const total = await collection.countDocuments(filter)
    const pages = Math.max(1, Math.ceil(total / query.limit))
    const page = Math.min(query.page, pages)

    const items = await collection
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * query.limit)
      .limit(query.limit)
      .toArray()

    res.json({
      items: items.map(serializeTuition),
      pagination: { page, limit: query.limit, total, pages },
    })
  })
)

adminRouter.patch(
  "/tuitions/:id/approval",
  verifyAdmin,
  asyncHandler(async (req, res) => {
    const { approvalStatus } = approvalSchema.parse(req.body)
    const collection = db.collection<TuitionDoc>("tuitions")
    const existing = await collection.findOne({ _id: toObjectId(String(req.params.id)) })

    if (!existing) {
      throw notFound("Tuition not found.")
    }

    const updated = await collection.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          approvalStatus: approvalStatus as ApprovalStatus,
          isActive: approvalStatus === "approved" ? existing.isActive : false,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    )

    res.json({
      tuition: updated ? serializeTuition(updated) : null,
      message: `Tuition ${approvalStatus}.`,
    })
  })
)

adminRouter.get(
  "/payments",
  verifyAdmin,
  asyncHandler(async (_req, res) => {
    const items = await db
      .collection<PaymentDoc>("payments")
      .find({})
      .sort({ paidAt: -1 })
      .limit(200)
      .toArray()

    const revenue = items.reduce((total, payment) => total + payment.amount, 0)

    res.json({
      items: items.map((payment) => ({
        id: String(payment._id),
        userEmail: payment.userEmail,
        userName: payment.userName,
        userRole: payment.userRole,
        planName: payment.planName,
        amount: payment.amount,
        currency: payment.currency,
        transactionId: payment.transactionId,
        paymentStatus: payment.paymentStatus,
        paidAt: payment.paidAt,
      })),
      totalRevenue: revenue,
    })
  })
)
