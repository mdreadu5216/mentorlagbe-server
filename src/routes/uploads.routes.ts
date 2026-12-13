import { randomUUID } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

import { Router } from "express"

import { env, features } from "../config/env.js"
import { verifyToken } from "../middleware/auth.js"
import { imageUpload } from "../middleware/upload.js"
import { ApiError, badRequest } from "../utils/api-error.js"
import { asyncHandler } from "../utils/async-handler.js"

export const uploadsRouter = Router()

export const uploadsDir = path.resolve(process.cwd(), "uploads")

const extensionByMime: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
}

uploadsRouter.post(
  "/",
  verifyToken,
  imageUpload.single("image"),
  asyncHandler(async (req, res) => {
    const file = req.file

    if (!file) {
      throw badRequest("Attach an image file using the `image` field.")
    }

    if (features.imgbb) {
      const form = new URLSearchParams()
      form.set("key", env.imgbbApiKey)
      form.set("image", file.buffer.toString("base64"))
      form.set("name", `mentorlagbe-${Date.now()}`)

      const response = await fetch("https://api.imgbb.com/1/upload", {
        method: "POST",
        body: form,
      })

      const payload = (await response.json()) as {
        success?: boolean
        data?: { url?: string; display_url?: string }
        error?: { message?: string }
      }

      if (!response.ok || !payload.success || !payload.data?.url) {
        throw new ApiError(
          502,
          payload.error?.message ?? "ImgBB rejected the upload. Please try another image."
        )
      }

      res.status(201).json({
        url: payload.data.url,
        provider: "imgbb",
      })
      return
    }

    const extension = extensionByMime[file.mimetype] ?? "jpg"
    const fileName = `${randomUUID()}.${extension}`

    await mkdir(uploadsDir, { recursive: true })
    await writeFile(path.join(uploadsDir, fileName), file.buffer)

    res.status(201).json({
      url: `${env.serverUrl}/uploads/${fileName}`,
      provider: "local",
      demo: true,
    })
  })
)
