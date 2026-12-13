import type { ObjectId } from "mongodb"

export type Role = "student" | "tutor" | "admin"
export type Plan = "free" | "pro"
export type ApprovalStatus = "pending" | "approved" | "rejected"
export type ApplicationStatus = "pending" | "accepted" | "rejected"
export type TuitionMode = "Online" | "Offline"
export type PlanId = "pro-tutor" | "pro-student"

export interface Review {
  rating: number
  feedback: string
  createdAt: Date
}

export interface UserDoc {
  _id?: ObjectId
  name: string
  email: string
  emailVerified?: boolean
  image?: string | null
  role: Role
  plan: Plan
  phone?: string
  bio?: string
  bookmarks?: string[]
  createdAt: Date
  updatedAt?: Date
}

export interface TuitionDoc {
  _id?: ObjectId
  tutorId: string
  title: string
  subject: string
  classLevel: string
  mode: TuitionMode
  location: string
  monthlyFee: number
  daysPerWeek: number
  bannerImage: string
  description: string
  tutorName: string
  tutorEmail: string
  approvalStatus: ApprovalStatus
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface ApplicationDoc {
  _id?: ObjectId
  tuitionId: string
  tuitionTitle: string
  subject: string
  monthlyFee: number
  tutorId: string
  tutorName: string
  tutorEmail: string
  studentId: string
  studentName: string
  studentEmail: string
  studentPhone: string
  preferredSchedule: string
  studentNote: string
  status: ApplicationStatus
  review?: Review
  appliedAt: Date
  updatedAt: Date
}

export interface PaymentDoc {
  _id?: ObjectId
  userEmail: string
  userName: string
  userRole: Role
  planName: string
  amount: number
  currency: string
  transactionId: string
  stripeSessionId: string
  paymentStatus: "paid"
  paidAt: Date
}

export interface AuthenticatedUser {
  id: string
  name: string
  email: string
  role: Role
  plan: Plan
  image?: string | null
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser
    }
  }
}

