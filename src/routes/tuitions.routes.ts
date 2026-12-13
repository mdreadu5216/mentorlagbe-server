import { Router } from "express"
import type { Filter, Sort } from "mongodb"
import { z } from "zod"

import { db } from "../config/db.js"
import { attachUserIfPresent, verifyTutor } from "../middleware/auth.js"
import type { ApplicationDoc, TuitionDoc, UserDoc } from "../types/index.js"
import { badRequest, forbidden, notFound } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import { toObjectId } from "../utils/object-id.js"

export const tuitionsRouter = Router()

const FREE_POST_LIMIT = 2

const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  subject: z.string().trim().max(60).optional(),
  classLevel: z.string().trim().max(60).optional(),
  mode: z.enum(["Online", "Offline"]).optional(),
  minFee: z.coerce.number().min(0).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  sort: z.enum(["newest", "fee-asc", "fee-desc"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
})

const tuitionSchema = z.object({
  title: z.string().trim().min(8, "Title must be at least 8 characters.").max(120),
  subject: z.string().trim().min(2, "Subject is required.").max(60),
  classLevel: z.string().trim().min(1, "Class level is required.").max(60),
  mode: z.enum(["Online", "Offline"]),
  location: z.string().trim().min(2, "Location is required.").max(120),
  monthlyFee: z.coerce.number().min(1, "Monthly fee must be greater than 0.").max(100000),
  daysPerWeek: z.coerce.number().int().min(1).max(7),
  bannerImage: z.string().trim().min(1, "A banner image is required.").max(600),
  description: z
    .string()
    .trim()
    .min(30, "Description must be at least 30 characters.")
    .max(2000),
})

const statusSchema = z.object({ isActive: z.boolean() })

function serialize(tuition: TuitionDoc) {
  return {
    id: String(tuition._id),
    tutorId: tuition.tutorId,
    title: tuition.title,
    subject: tuition.subject,
    classLevel: tuition.classLevel,
    mode: tuition.mode,
    location: tuition.location,
    monthlyFee: tuition.monthlyFee,
    daysPerWeek: tuition.daysPerWeek,
    bannerImage: tuition.bannerImage,
    description: tuition.description,
    tutorName: tuition.tutorName,
    tutorEmail: tuition.tutorEmail,
    approvalStatus: tuition.approvalStatus,
    isActive: tuition.isActive,
    createdAt: tuition.createdAt,
    updatedAt: tuition.updatedAt,
  }
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

tuitionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = listQuerySchema.parse(req.query)
    const filter: Record<string, unknown> = { approvalStatus: "approved", isActive: true }

    if (query.q) {
      const regex = new RegExp(escapeRegex(query.q), "i")
      filter.$or = [{ title: regex }, { subject: regex }, { tutorName: regex }]
    }

    if (query.subject) filter.subject = query.subject
    if (query.classLevel) filter.classLevel = query.classLevel
    if (query.mode) filter.mode = query.mode

    if (query.minFee !== undefined || query.maxFee !== undefined) {
      filter.monthlyFee = {
        ...(query.minFee !== undefined ? { $gte: query.minFee } : {}),
        ...(query.maxFee !== undefined ? { $lte: query.maxFee } : {}),
      }
    }

    const sort: Sort =
      query.sort === "fee-asc"
        ? { monthlyFee: 1 }
        : query.sort === "fee-desc"
          ? { monthlyFee: -1 }
          : { createdAt: -1 }

    const collection = db.collection<TuitionDoc>("tuitions")
    const total = await collection.countDocuments(filter)
    const pages = Math.max(1, Math.ceil(total / query.limit))
    const page = Math.min(query.page, pages)

    const items = await collection
      .find(filter)
      .sort(sort)
      .skip((page - 1) * query.limit)
      .limit(query.limit)
      .toArray()

    res.json({
      items: items.map(serialize),
      pagination: { page, limit: query.limit, total, pages },
    })
  })
)

tuitionsRouter.get(
  "/featured",
  asyncHandler(async (_req, res) => {
    const items = await db
      .collection<TuitionDoc>("tuitions")
      .find({ approvalStatus: "approved", isActive: true })
      .sort({ createdAt: -1 })
      .limit(6)
      .toArray()

    res.json({ items: items.map(serialize) })
  })
)

tuitionsRouter.get(
  "/facets",
  asyncHandler(async (_req, res) => {
    const collection = db.collection<TuitionDoc>("tuitions")
    const filter: Filter<TuitionDoc> = { approvalStatus: "approved", isActive: true }

    const [subjects, classLevels] = await Promise.all([
      collection.distinct("subject", filter),
      collection.distinct("classLevel", filter),
    ])

    res.json({
      subjects: (subjects as string[]).sort(),
      classLevels: (classLevels as string[]).filter(Boolean).sort(),
    })
  })
)

tuitionsRouter.get(
  "/mine",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const items = await db
      .collection<TuitionDoc>("tuitions")
      .find({ tutorId: req.user!.id })
      .sort({ createdAt: -1 })
      .toArray()

    res.json({ items: items.map(serialize) })
  })
)

tuitionsRouter.get(
  "/:id",
  attachUserIfPresent,
  asyncHandler(async (req, res) => {
    const tuition = await db
      .collection<TuitionDoc>("tuitions")
      .findOne({ _id: toObjectId(String(req.params.id)) })

    if (!tuition) {
      throw notFound("Tuition not found.")
    }

    const isOwner = req.user?.email === tuition.tutorEmail
    const isAdmin = req.user?.role === "admin"

    if (!isOwner && !isAdmin && (tuition.approvalStatus !== "approved" || !tuition.isActive)) {
      throw notFound("This tuition is no longer available.")
    }

    let alreadyApplied = false
    let isSaved = false

    if (req.user?.role === "student") {
      const [application, student] = await Promise.all([
        db.collection("applications").findOne({
          tuitionId: String(tuition._id),
          studentEmail: req.user.email,
        }),
        db.collection<UserDoc>("users").findOne({ email: req.user.email }),
      ])

      alreadyApplied = Boolean(application)
      isSaved = (student?.bookmarks ?? []).includes(String(tuition._id))
    }

    const tutor = await db
      .collection<UserDoc>("users")
      .findOne({ email: tuition.tutorEmail }, { projection: { name: 1, image: 1, bio: 1, plan: 1 } })

    const [reviews, ratingStats] = await Promise.all([
      db
        .collection<ApplicationDoc>("applications")
        .find({ tuitionId: String(tuition._id), "review.rating": { $exists: true } })
        .sort({ "review.createdAt": -1 })
        .limit(6)
        .toArray(),
      db
        .collection<ApplicationDoc>("applications")
        .aggregate<{ average: number; count: number }>([
          { $match: { tuitionId: String(tuition._id), "review.rating": { $exists: true } } },
          { $group: { _id: null, average: { $avg: "$review.rating" }, count: { $sum: 1 } } },
        ])
        .next(),
    ])

    res.json({
      tuition: {
        ...serialize(tuition),
        alreadyApplied,
        isSaved,
        rating: {
          average: Number((ratingStats?.average ?? 0).toFixed(1)),
          count: ratingStats?.count ?? 0,
        },
        reviews: reviews.map((application) => ({
          id: String(application._id),
          studentName: application.studentName,
          rating: application.review?.rating ?? 0,
          feedback: application.review?.feedback ?? "",
          createdAt: application.review?.createdAt ?? null,
        })),
        tutor: {
          name: tutor?.name ?? tuition.tutorName,
          image: tutor?.image ?? null,
          bio: tutor?.bio ?? "",
          isPro: tutor?.plan === "pro",
        },
      },
    })
  })
)

tuitionsRouter.post(
  "/",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const data = tuitionSchema.parse(req.body)
    const collection = db.collection<TuitionDoc>("tuitions")
    const posted = await collection.countDocuments({ tutorId: req.user!.id })

    if (req.user!.plan !== "pro" && posted >= FREE_POST_LIMIT) {
      throw forbidden(
        `Free tutor accounts can post up to ${FREE_POST_LIMIT} tuitions. Upgrade to Pro for unlimited posts.`
      )
    }

    const now = new Date()
    const tuition: TuitionDoc = {
      ...data,
      tutorId: req.user!.id,
      tutorName: req.user!.name,
      tutorEmail: req.user!.email,
      approvalStatus: "pending",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }

    const result = await collection.insertOne(tuition)

    res.status(201).json({
      tuition: serialize({ ...tuition, _id: result.insertedId }),
      message: "Tuition submitted. An admin will review it shortly.",
    })
  })
)

tuitionsRouter.patch(
  "/:id",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<TuitionDoc>("tuitions")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Tuition not found.")
    }

    if (existing.tutorId !== req.user!.id) {
      throw forbidden("You can only edit your own tuition posts.")
    }

    const data = tuitionSchema.parse(req.body)

    const updated = await collection.findOneAndUpdate(
      { _id: id },
      { $set: { ...data, approvalStatus: "pending", updatedAt: new Date() } },
      { returnDocument: "after" }
    )

    if (!updated) {
      throw notFound("Tuition not found.")
    }

    res.json({
      tuition: serialize(updated),
      message: "Tuition updated and sent back for approval.",
    })
  })
)

tuitionsRouter.patch(
  "/:id/status",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const { isActive } = statusSchema.parse(req.body)
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<TuitionDoc>("tuitions")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Tuition not found.")
    }

    if (existing.tutorId !== req.user!.id) {
      throw forbidden("You can only update your own tuition posts.")
    }

    if (isActive && existing.approvalStatus !== "approved") {
      throw badRequest("A tuition must be approved before it can be reopened.")
    }

    const updated = await collection.findOneAndUpdate(
      { _id: id },
      { $set: { isActive, updatedAt: new Date() } },
      { returnDocument: "after" }
    )

    res.json({ tuition: updated ? serialize(updated) : null })
  })
)

tuitionsRouter.delete(
  "/:id",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<TuitionDoc>("tuitions")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Tuition not found.")
    }

    if (existing.tutorId !== req.user!.id) {
      throw forbidden("You can only delete your own tuition posts.")
    }

    await collection.deleteOne({ _id: id })
    await db.collection("applications").deleteMany({ tuitionId: String(id) })

    res.json({ message: "Tuition deleted." })
  })
)
