import multer from "multer"

import { badRequest } from "../utils/api-error.js"

const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowed.includes(file.mimetype)) {
      callback(badRequest("Only JPG, PNG, WEBP, GIF or AVIF images are allowed."))
      return
    }

    callback(null, true)
  },
})
