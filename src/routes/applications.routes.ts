import { Router } from "express"
import { z } from "zod"

import { db } from "../config/db.js"
import { verifyStudent, verifyTutor } from "../middleware/auth.js"
import type { ApplicationDoc, TuitionDoc } from "../types/index.js"
import { ApiError, badRequest, forbidden, notFound } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import { toObjectId } from "../utils/object-id.js"

export const applicationsRouter = Router()

const applySchema = z.object({
  tuitionId: z.string().trim().min(1, "Tuition is required."),
  studentPhone: z
    .string()
    .trim()
    .min(6, "A contact number is required.")
    .max(30, "Contact number is too long."),
  preferredSchedule: z
    .string()
    .trim()
    .min(2, "Preferred schedule is required.")
    .max(120, "Preferred schedule is too long."),
  studentNote: z.string().trim().max(600, "Note is too long.").default(""),
})

const statusSchema = z.object({
  status: z.enum(["accepted", "rejected"]),
})

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  feedback: z.string().trim().min(3, "Please add a short feedback.").max(600),
})

function serialize(application: ApplicationDoc) {
  return {
    id: String(application._id),
    tuitionId: application.tuitionId,
    tuitionTitle: application.tuitionTitle,
    subject: application.subject,
    monthlyFee: application.monthlyFee,
    tutorId: application.tutorId,
    tutorName: application.tutorName,
    tutorEmail: application.tutorEmail,
    studentId: application.studentId,
    studentName: application.studentName,
    studentEmail: application.studentEmail,
    studentPhone: application.studentPhone,
    preferredSchedule: application.preferredSchedule,
    studentNote: application.studentNote,
    status: application.status,
    review: application.review ?? null,
    appliedAt: application.appliedAt,
  }
}

applicationsRouter.post(
  "/",
  verifyStudent,
  asyncHandler(async (req, res) => {
    const data = applySchema.parse(req.body)
    const tuition = await db
      .collection<TuitionDoc>("tuitions")
      .findOne({ _id: toObjectId(data.tuitionId) })

    if (!tuition) {
      throw notFound("Tuition not found.")
    }

    if (tuition.approvalStatus !== "approved" || !tuition.isActive) {
      throw badRequest("This tuition is not accepting applications right now.")
    }

    if (tuition.tutorEmail === req.user!.email) {
      throw badRequest("You cannot apply to your own tuition post.")
    }

    const applications = db.collection<ApplicationDoc>("applications")
    const duplicate = await applications.findOne({
      tuitionId: data.tuitionId,
      studentEmail: req.user!.email,
    })

    if (duplicate) {
      throw new ApiError(409, "You have already applied for this tuition.")
    }

    const now = new Date()
    const application: ApplicationDoc = {
      tuitionId: data.tuitionId,
      tuitionTitle: tuition.title,
      subject: tuition.subject,
      monthlyFee: tuition.monthlyFee,
      tutorId: tuition.tutorId,
      tutorName: tuition.tutorName,
      tutorEmail: tuition.tutorEmail,
      studentId: req.user!.id,
      studentName: req.user!.name,
      studentEmail: req.user!.email,
      studentPhone: data.studentPhone,
      preferredSchedule: data.preferredSchedule,
      studentNote: data.studentNote,
      status: "pending",
      appliedAt: now,
      updatedAt: now,
    }

    const result = await applications.insertOne(application)

    res.status(201).json({
      application: serialize({ ...application, _id: result.insertedId }),
      message: "Application submitted. The tutor will review it soon.",
    })
  })
)

applicationsRouter.get(
  "/mine",
  verifyStudent,
  asyncHandler(async (req, res) => {
    const items = await db
      .collection<ApplicationDoc>("applications")
      .find({ studentEmail: req.user!.email })
      .sort({ appliedAt: -1 })
      .toArray()

    res.json({ items: items.map(serialize) })
  })
)

applicationsRouter.get(
  "/received",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const items = await db
      .collection<ApplicationDoc>("applications")
      .find({ tutorEmail: req.user!.email })
      .sort({ appliedAt: -1 })
      .toArray()

    res.json({ items: items.map(serialize) })
  })
)

applicationsRouter.patch(
  "/:id/status",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const { status } = statusSchema.parse(req.body)
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<ApplicationDoc>("applications")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Application not found.")
    }

    if (existing.tutorEmail !== req.user!.email) {
      throw forbidden("You can only manage applications for your own tuitions.")
    }

    const updated = await collection.findOneAndUpdate(
      { _id: id },
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: "after" }
    )

    res.json({
      application: updated ? serialize(updated) : null,
      message: `Application ${status}.`,
    })
  })
)

applicationsRouter.post(
  "/:id/review",
  verifyStudent,
  asyncHandler(async (req, res) => {
    const data = reviewSchema.parse(req.body)
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<ApplicationDoc>("applications")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Application not found.")
    }

    if (existing.studentEmail !== req.user!.email) {
      throw forbidden("You can only review your own applications.")
    }

    if (existing.status !== "accepted") {
      throw badRequest("You can review a tuition only after your application is accepted.")
    }

    const updated = await collection.findOneAndUpdate(
      { _id: id },
      {
        $set: {
          review: { rating: data.rating, feedback: data.feedback, createdAt: new Date() },
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    )

    res.json({ application: updated ? serialize(updated) : null, message: "Thanks for the review." })
  })
)

applicationsRouter.delete(
  "/:id",
  verifyStudent,
  asyncHandler(async (req, res) => {
    const id = toObjectId(String(req.params.id))
    const collection = db.collection<ApplicationDoc>("applications")
    const existing = await collection.findOne({ _id: id })

    if (!existing) {
      throw notFound("Application not found.")
    }

    if (existing.studentEmail !== req.user!.email) {
      throw forbidden("You can only withdraw your own applications.")
    }

    if (existing.status !== "pending") {
      throw badRequest("Only pending applications can be withdrawn.")
    }

    await collection.deleteOne({ _id: id })

    res.json({ message: "Application withdrawn." })
  })
)
