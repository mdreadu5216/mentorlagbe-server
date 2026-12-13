import { Router } from "express"

import { db } from "../config/db.js"
import { verifyAdmin, verifyStudent, verifyTutor } from "../middleware/auth.js"
import type { ApplicationDoc, PaymentDoc, TuitionDoc, UserDoc } from "../types/index.js"
import { asyncHandler } from "../utils/async-handler.js"

export const statsRouter = Router()

statsRouter.get(
  "/student",
  verifyStudent,
  asyncHandler(async (req, res) => {
    const applications = db.collection<ApplicationDoc>("applications")
    const [totalApplied, accepted, pending, user] = await Promise.all([
      applications.countDocuments({ studentEmail: req.user!.email }),
      applications.countDocuments({ studentEmail: req.user!.email, status: "accepted" }),
      applications.countDocuments({ studentEmail: req.user!.email, status: "pending" }),
      db.collection<UserDoc>("users").findOne({ email: req.user!.email }),
    ])

    res.json({
      totalApplied,
      accepted,
      pending,
      saved: (user?.bookmarks ?? []).length,
      plan: req.user!.plan,
    })
  })
)

statsRouter.get(
  "/tutor",
  verifyTutor,
  asyncHandler(async (req, res) => {
    const tuitions = db.collection<TuitionDoc>("tuitions")
    const applications = db.collection<ApplicationDoc>("applications")

    const [totalTuitions, approved, pendingTuitions, totalApplicants, newApplicants] =
      await Promise.all([
        tuitions.countDocuments({ tutorId: req.user!.id }),
        tuitions.countDocuments({ tutorId: req.user!.id, approvalStatus: "approved" }),
        tuitions.countDocuments({ tutorId: req.user!.id, approvalStatus: "pending" }),
        applications.countDocuments({ tutorEmail: req.user!.email }),
        applications.countDocuments({ tutorEmail: req.user!.email, status: "pending" }),
      ])

    res.json({
      totalTuitions,
      approved,
      pendingTuitions,
      totalApplicants,
      newApplicants,
      plan: req.user!.plan,
    })
  })
)

statsRouter.get(
  "/admin",
  verifyAdmin,
  asyncHandler(async (_req, res) => {
    const users = db.collection<UserDoc>("users")
    const tuitions = db.collection<TuitionDoc>("tuitions")
    const payments = db.collection<PaymentDoc>("payments")

    const [totalUsers, totalTutors, totalStudents, totalAdmins] = await Promise.all([
      users.countDocuments({}),
      users.countDocuments({ role: "tutor" }),
      users.countDocuments({ role: "student" }),
      users.countDocuments({ role: "admin" }),
    ])

    const [pendingTuitions, approvedTuitions, rejectedTuitions, totalTuitions] =
      await Promise.all([
        tuitions.countDocuments({ approvalStatus: "pending" }),
        tuitions.countDocuments({ approvalStatus: "approved" }),
        tuitions.countDocuments({ approvalStatus: "rejected" }),
        tuitions.countDocuments({}),
      ])

    const revenueAgg = await payments
      .aggregate<{ _id: null; total: number; count: number }>([
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ])
      .toArray()

    res.json({
      totalUsers,
      totalTutors,
      totalStudents,
      totalAdmins,
      totalTuitions,
      pendingTuitions,
      approvedTuitions,
      rejectedTuitions,
      totalPayments: revenueAgg[0]?.count ?? 0,
      totalRevenue: revenueAgg[0]?.total ?? 0,
    })
  })
)
