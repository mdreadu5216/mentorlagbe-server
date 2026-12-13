import { ObjectId } from "mongodb"

import { badRequest } from "./api-error.js"

export function toObjectId(value: string): ObjectId {
  if (!ObjectId.isValid(value)) {
    throw badRequest("Invalid id.")
  }
  return new ObjectId(value)
}

export function serialize<T extends { _id?: ObjectId | string }>(doc: T) {
  const { _id, ...rest } = doc as T & { _id: ObjectId | string }
  return { id: String(_id), ...rest }
}
