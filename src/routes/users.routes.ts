import { Router } from "express"
import { z } from "zod"

import { db } from "../config/db.js"
import { verifyToken } from "../middleware/auth.js"
import type { TuitionDoc, UserDoc } from "../types/index.js"
import { badRequest, forbidden, notFound } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"
import { toObjectId } from "../utils/object-id.js"

export const usersRouter = Router()

const FREE_BOOKMARK_LIMIT = 5

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(600).optional(),
  image: z.string().trim().max(600).optional(),
})

function toPublicUser(user: UserDoc) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    role: user.role,
    plan: user.plan,
    phone: user.phone ?? "",
    bio: user.bio ?? "",
  }
}

usersRouter.get(
  "/me",
  verifyToken,
  asyncHandler(async (req, res) => {
    const user = await db.collection<UserDoc>("users").findOne({ email: req.user!.email })

    if (!user) {
      throw notFound("Account not found.")
    }

    res.json({ user: toPublicUser(user) })
  })
)

usersRouter.patch(
  "/me",
  verifyToken,
  asyncHandler(async (req, res) => {
    const data = profileSchema.parse(req.body)
    const update: Record<string, unknown> = { updatedAt: new Date() }

    if (data.name !== undefined) update.name = data.name
    if (data.phone !== undefined) update.phone = data.phone
    if (data.bio !== undefined) update.bio = data.bio
    if (data.image !== undefined) update.image = data.image

    const result = await db
      .collection<UserDoc>("users")
      .findOneAndUpdate({ email: req.user!.email }, { $set: update }, { returnDocument: "after" })

    if (!result) {
      throw notFound("Account not found.")
    }

    res.json({ user: toPublicUser(result) })
  })
)

usersRouter.get(
  "/me/bookmarks",
  verifyToken,
  asyncHandler(async (req, res) => {
    const user = await db.collection<UserDoc>("users").findOne({ email: req.user!.email })
    const ids = (user?.bookmarks ?? []).filter((id) => id.length === 24)

    if (ids.length === 0) {
      res.json({ items: [] })
      return
    }

    const tuitions = await db
      .collection<TuitionDoc>("tuitions")
      .find({ _id: { $in: ids.map((id) => toObjectId(id)) } })
      .toArray()

    const byId = new Map(tuitions.map((tuition) => [String(tuition._id), tuition]))
    const items = ids.flatMap((id) => {
      const tuition = byId.get(id)

      if (!tuition) return []

      return [
        {
          id: String(tuition._id),
          title: tuition.title,
          subject: tuition.subject,
          classLevel: tuition.classLevel,
          mode: tuition.mode,
          location: tuition.location,
          monthlyFee: tuition.monthlyFee,
          bannerImage: tuition.bannerImage,
          tutorName: tuition.tutorName,
          approvalStatus: tuition.approvalStatus,
          isActive: tuition.isActive,
        },
      ]
    })

    res.json({ items })
  })
)

usersRouter.post(
  "/me/bookmarks/:tuitionId",
  verifyToken,
  asyncHandler(async (req, res) => {
    const tuitionId = String(req.params.tuitionId)
    const objectId = toObjectId(tuitionId)
    const users = db.collection<UserDoc>("users")
    const user = await users.findOne({ email: req.user!.email })

    if (!user) {
      throw notFound("Account not found.")
    }

    const bookmarks = user.bookmarks ?? []

    if (bookmarks.includes(tuitionId)) {
      await users.updateOne(
        { email: user.email },
        { $pull: { bookmarks: tuitionId }, $set: { updatedAt: new Date() } }
      )
      res.json({ saved: false })
      return
    }

    if (user.plan !== "pro" && bookmarks.length >= FREE_BOOKMARK_LIMIT) {
      throw forbidden(
        `Free accounts can save up to ${FREE_BOOKMARK_LIMIT} tuitions. Upgrade to Pro for unlimited saves.`
      )
    }

    const tuition = await db.collection<TuitionDoc>("tuitions").findOne({ _id: objectId })

    if (!tuition) {
      throw notFound("Tuition not found.")
    }

    if (!tuition.isActive || tuition.approvalStatus !== "approved") {
      throw badRequest("This tuition is no longer open for applications.")
    }

    await users.updateOne(
      { email: user.email },
      { $addToSet: { bookmarks: tuitionId }, $set: { updatedAt: new Date() } }
    )

    res.json({ saved: true })
  })
)
