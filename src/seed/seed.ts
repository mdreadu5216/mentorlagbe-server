/**
 * Seeds MentorLagbe with a realistic, fully connected demo dataset.
 *
 * Usage: npm run seed
 *
 * WARNING: this script wipes the four business collections before inserting.
 * Only run it against a development database.
 */
import { db, mongoClient } from "../config/db.js"
import { auth } from "../lib/auth.js"
import type {
  ApplicationDoc,
  ApplicationStatus,
  PaymentDoc,
  Plan,
  Role,
  TuitionDoc,
  TuitionMode,
  UserDoc,
} from "../types/index.js"

const USER_PASSWORD = "Password@123"

type SeedUser = {
  name: string
  email: string
  password?: string
  role: Role
  plan?: Plan
  phone: string
  bio: string
  image?: string
}

const admin: SeedUser = {
  name: "MentorLagbe Admin",
  email: "admin@mentorlagbe.com",
  password: "Admin@12345",
  role: "admin",
  phone: "+8801700000000",
  bio: "Platform moderator. Approves tuition posts and keeps MentorLagbe safe.",
}

const tutors: SeedUser[] = [
  {
    name: "Ayesha Rahman",
    email: "ayesha.rahman@mentorlagbe.com",
    role: "tutor",
    plan: "pro",
    phone: "+8801711000001",
    bio: "HSC maths and physics coach with eight years of board-exam experience.",
    image: "/tutors/ayesha-rahman.jpg",
  },
  {
    name: "Ravi Menon",
    email: "ravi.menon@mentorlagbe.com",
    role: "tutor",
    plan: "pro",
    phone: "+8801711000002",
    bio: "Exams are pattern games. I teach the patterns, then the physics behind them.",
    image: "/tutors/ravi-menon.jpg",
  },
  {
    name: "Priya Nair",
    email: "priya.nair@mentorlagbe.com",
    role: "tutor",
    phone: "+8801711000003",
    bio: "IELTS and spoken English. Focused on sounding natural, not memorised.",
    image: "/tutors/priya-nair.jpg",
  },
  {
    name: "Daniel Whitfield",
    email: "daniel.whitfield@mentorlagbe.com",
    role: "tutor",
    phone: "+8801711000004",
    bio: "Full-stack engineer teaching Python and web development through real projects.",
    image: "/tutors/daniel-whitfield.jpg",
  },
  {
    name: "Hana Kim",
    email: "hana.kim@mentorlagbe.com",
    role: "tutor",
    phone: "+8801711000005",
    bio: "Organic chemistry without the panic. Reaction maps, mnemonics, past papers.",
    image: "/tutors/hana-kim.jpg",
  },
  {
    name: "Sofia Martinez",
    email: "sofia.martinez@mentorlagbe.com",
    role: "tutor",
    phone: "+8801711000006",
    bio: "Spanish teacher and acoustic guitarist. Calm, patient, conversational lessons.",
    image: "/tutors/sofia-martinez.jpg",
  },
]

const students: SeedUser[] = [
  {
    name: "Tanvir Ahmed",
    email: "tanvir.ahmed@example.com",
    role: "student",
    plan: "pro",
    phone: "+8801811000011",
    bio: "HSC 2027 candidate. Aiming for BUET.",
    image: "/tutors/marcus-lee.jpg",
  },
  {
    name: "Nusrat Jahan",
    email: "nusrat.jahan@example.com",
    role: "student",
    phone: "+8801811000012",
    bio: "Learning IELTS for a master's application.",
    image: "/tutors/leila-haddad.jpg",
  },
  {
    name: "Farhan Kabir",
    email: "farhan.kabir@example.com",
    role: "student",
    phone: "+8801811000013",
    bio: "CSE first year student, exploring web development.",
    image: "/tutors/kenji-sato.jpg",
  },
  {
    name: "Maliha Chowdhury",
    email: "maliha.chowdhury@example.com",
    role: "student",
    phone: "+8801811000014",
    bio: "Hoping to study medicine. Biology is my favourite subject.",
    image: "/tutors/amara-diallo.jpg",
  },
]

type SeedTuition = {
  tutor: number
  title: string
  subject: string
  classLevel: string
  mode: TuitionMode
  location: string
  monthlyFee: number
  daysPerWeek: number
  bannerImage: string
  description: string
  approvalStatus: TuitionDoc["approvalStatus"]
  isActive?: boolean
  daysAgo: number
}

const tuitionSeeds: SeedTuition[] = [
  {
    tutor: 0,
    title: "HSC Higher Mathematics Batch",
    subject: "Mathematics",
    classLevel: "HSC",
    mode: "Online",
    location: "Online (Zoom + recorded)",
    monthlyFee: 3000,
    daysPerWeek: 3,
    bannerImage: "/tuitions/hsc-higher-mathematics.svg",
    description:
      "A structured HSC higher maths batch covering matrices, vectors, calculus and probability. Weekly board-style tests, worked solutions and a private doubt channel.",
    approvalStatus: "approved",
    daysAgo: 2,
  },
  {
    tutor: 1,
    title: "Physics Foundation for Class 9 and 10",
    subject: "Physics",
    classLevel: "Class 9-10",
    mode: "Offline",
    location: "Dhanmondi, Dhaka",
    monthlyFee: 2500,
    daysPerWeek: 2,
    bannerImage: "/tuitions/physics-foundation.svg",
    description:
      "Concept-first physics for classes 9 and 10 with hands-on demonstrations, numerical drills and monthly parent reports. Small groups of eight students.",
    approvalStatus: "approved",
    daysAgo: 4,
  },
  {
    tutor: 3,
    title: "Python for Absolute Beginners",
    subject: "Programming",
    classLevel: "Beginner",
    mode: "Online",
    location: "Online (Google Meet)",
    monthlyFee: 4000,
    daysPerWeek: 3,
    bannerImage: "/tuitions/python-beginners.svg",
    description:
      "Learn Python from zero by building tiny projects every week: a calculator, a quiz app and a scraper. Includes code reviews and lifetime notes access.",
    approvalStatus: "approved",
    daysAgo: 5,
  },
  {
    tutor: 2,
    title: "IELTS 7+ Speaking and Writing",
    subject: "IELTS",
    classLevel: "IELTS",
    mode: "Online",
    location: "Online (Zoom)",
    monthlyFee: 5500,
    daysPerWeek: 4,
    bannerImage: "/tuitions/ielts-band-seven.svg",
    description:
      "Band-7 focused IELTS coaching with two speaking mocks per week, writing task feedback within 24 hours and a vocabulary system that actually sticks.",
    approvalStatus: "approved",
    daysAgo: 7,
  },
  {
    tutor: 2,
    title: "Spoken English Confidence Lab",
    subject: "English",
    classLevel: "All levels",
    mode: "Online",
    location: "Online (Google Meet)",
    monthlyFee: 2200,
    daysPerWeek: 2,
    bannerImage: "/tuitions/spoken-english.svg",
    description:
      "Small-group speaking practice for people who understand English but freeze while talking. Weekly role plays, pronunciation drills and zero judgement.",
    approvalStatus: "approved",
    daysAgo: 9,
  },
  {
    tutor: 4,
    title: "Organic Chemistry Made Simple",
    subject: "Chemistry",
    classLevel: "HSC",
    mode: "Offline",
    location: "Chattogram, Bangladesh",
    monthlyFee: 3200,
    daysPerWeek: 2,
    bannerImage: "/tuitions/organic-chemistry.svg",
    description:
      "Reaction maps, mechanisms and past-paper patterns for HSC organic chemistry. Includes printed reaction notebooks and a monthly mock exam.",
    approvalStatus: "approved",
    daysAgo: 11,
  },
  {
    tutor: 4,
    title: "Medical Admission Biology Intensive",
    subject: "Biology",
    classLevel: "Admission",
    mode: "Offline",
    location: "Mirpur, Dhaka",
    monthlyFee: 4500,
    daysPerWeek: 3,
    bannerImage: "/tuitions/medical-biology.svg",
    description:
      "Medical admission biology with daily MCQ drills, chapter-end analysis and a question bank of 8000+ previous admission questions.",
    approvalStatus: "approved",
    daysAgo: 13,
  },
  {
    tutor: 3,
    title: "Full-stack Web Development Mentorship",
    subject: "Web Development",
    classLevel: "Beginner",
    mode: "Online",
    location: "Online (Discord + live calls)",
    monthlyFee: 6000,
    daysPerWeek: 2,
    bannerImage: "/tuitions/fullstack-web.svg",
    description:
      "A one-to-one mentorship covering React, Node.js and MongoDB. You ship three portfolio projects with code reviews and interview preparation.",
    approvalStatus: "approved",
    daysAgo: 15,
  },
  {
    tutor: 0,
    title: "Accounting for BBA First Year",
    subject: "Accounting",
    classLevel: "University",
    mode: "Online",
    location: "Online (Zoom)",
    monthlyFee: 2800,
    daysPerWeek: 2,
    bannerImage: "/tuitions/bba-accounting.svg",
    description:
      "Journal to financial statements, explained with real Bangladeshi company examples. Weekly problem sets and exam-style practice.",
    approvalStatus: "approved",
    daysAgo: 18,
  },
  {
    tutor: 5,
    title: "Acoustic Guitar One-to-One",
    subject: "Guitar",
    classLevel: "All levels",
    mode: "Offline",
    location: "Gulshan, Dhaka",
    monthlyFee: 2000,
    daysPerWeek: 1,
    bannerImage: "/tuitions/acoustic-guitar.svg",
    description:
      "Personalised acoustic guitar lessons from your first chord to fingerstyle arrangements. Bring your own instrument, or use the studio guitar.",
    approvalStatus: "approved",
    daysAgo: 20,
  },
  {
    tutor: 5,
    title: "Portrait Drawing Studio",
    subject: "Drawing",
    classLevel: "All levels",
    mode: "Offline",
    location: "Zindabazar, Sylhet",
    monthlyFee: 1800,
    daysPerWeek: 1,
    bannerImage: "/tuitions/portrait-drawing.svg",
    description:
      "Learn proportion, shading and charcoal portraiture in a calm weekend studio. All materials included, no drawing experience required.",
    approvalStatus: "approved",
    daysAgo: 23,
  },
  {
    tutor: 2,
    title: "Spanish A1 in Twelve Weeks",
    subject: "Spanish",
    classLevel: "Beginner",
    mode: "Online",
    location: "Online (Zoom)",
    monthlyFee: 3500,
    daysPerWeek: 3,
    bannerImage: "/tuitions/spanish-a1.svg",
    description:
      "Speak Spanish from the first class. Twelve weeks of guided conversation, listening homework and a final recorded presentation.",
    approvalStatus: "approved",
    daysAgo: 26,
  },
  {
    tutor: 1,
    title: "Class 8 Science Group Package",
    subject: "Science",
    classLevel: "Class 8",
    mode: "Offline",
    location: "Uttara, Dhaka",
    monthlyFee: 2200,
    daysPerWeek: 2,
    bannerImage: "/tuitions/class-eight-science.svg",
    description:
      "A combined science package for class eight students covering physics, chemistry and biology basics with weekly quizzes.",
    approvalStatus: "pending",
    daysAgo: 1,
  },
  {
    tutor: 3,
    title: "Advanced Calculus for BUET Admission",
    subject: "Mathematics",
    classLevel: "Admission",
    mode: "Online",
    location: "Online (Zoom)",
    monthlyFee: 5000,
    daysPerWeek: 3,
    bannerImage: "/tuitions/buet-calculus.svg",
    description:
      "Admission-level calculus with timed problem sets, shortcut techniques and past BUET question walkthroughs.",
    approvalStatus: "pending",
    daysAgo: 3,
  },
  {
    tutor: 0,
    title: "Math Tuition",
    subject: "Mathematics",
    classLevel: "Class 6",
    mode: "Online",
    location: "Online",
    monthlyFee: 1000,
    daysPerWeek: 1,
    bannerImage: "/tuitions/hsc-higher-mathematics.svg",
    description: "Basic math tuition for school students.",
    approvalStatus: "rejected",
    daysAgo: 8,
  },
]

type SeedApplication = {
  tuition: number
  student: number
  status: ApplicationStatus
  preferredSchedule: string
  note: string
  review?: { rating: number; feedback: string }
  daysAgo: number
}

const applicationSeeds: SeedApplication[] = [
  {
    tuition: 0,
    student: 0,
    status: "accepted",
    preferredSchedule: "Sat, Mon, Wed · 7:00 PM",
    note: "I am weak in calculus but strong in matrices. Can we start with integration?",
    review: {
      rating: 5,
      feedback: "Ayesha apu explains every step. My test score jumped from 62 to 88 in a month.",
    },
    daysAgo: 12,
  },
  {
    tuition: 0,
    student: 2,
    status: "pending",
    preferredSchedule: "Friday · 10:00 AM",
    note: "Looking for extra practice before the mid-term exam.",
    daysAgo: 2,
  },
  {
    tuition: 3,
    student: 1,
    status: "pending",
    preferredSchedule: "Sun to Wed · 8:00 PM",
    note: "Targeting band 7.5 for a UK master's application.",
    daysAgo: 5,
  },
  {
    tuition: 1,
    student: 1,
    status: "accepted",
    preferredSchedule: "Sat, Tue · 4:30 PM",
    note: "Please focus on numerical problems and electricity.",
    review: {
      rating: 4,
      feedback: "Very patient with questions and the demonstrations really helped.",
    },
    daysAgo: 18,
  },
  {
    tuition: 2,
    student: 2,
    status: "accepted",
    preferredSchedule: "Mon, Wed, Fri · 9:00 PM",
    note: "Complete beginner. I know a little HTML.",
    daysAgo: 16,
  },
  {
    tuition: 4,
    student: 1,
    status: "rejected",
    preferredSchedule: "Sunday · 7:00 PM",
    note: "I want to practise speaking for interviews.",
    daysAgo: 10,
  },
  {
    tuition: 3,
    student: 3,
    status: "accepted",
    preferredSchedule: "Sat, Sun · 6:00 PM",
    note: "Writing task 2 is my weakest area.",
    review: {
      rating: 5,
      feedback: "The written feedback within 24 hours is exactly what I needed.",
    },
    daysAgo: 21,
  },
  {
    tuition: 6,
    student: 3,
    status: "pending",
    preferredSchedule: "Daily · 8:00 AM",
    note: "Preparing for the medical admission test in November.",
    daysAgo: 4,
  },
  {
    tuition: 7,
    student: 2,
    status: "accepted",
    preferredSchedule: "Tue, Thu · 8:30 PM",
    note: "I want to build a portfolio before internship applications.",
    daysAgo: 14,
  },
  {
    tuition: 8,
    student: 0,
    status: "pending",
    preferredSchedule: "Friday · 5:00 PM",
    note: "Need help with the final accounting project.",
    daysAgo: 3,
  },
]

const paymentSeeds: Array<{ user: string; planName: string; amount: number; daysAgo: number }> = [
  { user: "ayesha.rahman@mentorlagbe.com", planName: "Pro Tutor", amount: 15, daysAgo: 30 },
  { user: "ravi.menon@mentorlagbe.com", planName: "Pro Tutor", amount: 15, daysAgo: 22 },
  { user: "tanvir.ahmed@example.com", planName: "Pro Student", amount: 10, daysAgo: 9 },
]

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

async function ensureUser(seed: SeedUser) {
  const users = db.collection<UserDoc>("users")
  const existing = await users.findOne({ email: seed.email })

  let id: string

  if (existing) {
    id = String(existing._id)
  } else {
    const result = await auth.api.signUpEmail({
      body: {
        name: seed.name,
        email: seed.email,
        password: seed.password ?? USER_PASSWORD,
        role: seed.role === "tutor" ? "tutor" : "student",
      },
    })

    id = result.user.id
  }

  await users.updateOne(
    { email: seed.email },
    {
      $set: {
        name: seed.name,
        role: seed.role,
        plan: seed.plan ?? "free",
        phone: seed.phone,
        bio: seed.bio,
        image: seed.image ?? null,
        emailVerified: true,
        bookmarks: [],
        updatedAt: new Date(),
      },
    }
  )

  return { id, name: seed.name, email: seed.email, role: seed.role }
}

async function clearDatabase() {
  await Promise.all([
    db.collection("users").deleteMany({}),
    db.collection("accounts").deleteMany({}),
    db.collection("sessions").deleteMany({}),
    db.collection("verifications").deleteMany({}),
    db.collection("tuitions").deleteMany({}),
    db.collection("applications").deleteMany({}),
    db.collection("payments").deleteMany({}),
  ])
}

async function seed() {
  console.log("[seed] connecting to MongoDB…")
  await mongoClient.connect()

  console.log("[seed] clearing demo collections…")
  await clearDatabase()

  console.log("[seed] creating admin, tutors and students…")
  const adminUser = await ensureUser(admin)
  const tutorUsers = []

  for (const tutor of tutors) {
    tutorUsers.push(await ensureUser(tutor))
  }

  const studentUsers = []
  for (const student of students) {
    studentUsers.push(await ensureUser(student))
  }

  console.log(`[seed] creating ${tuitionSeeds.length} tuition posts…`)
  const tuitions = db.collection<TuitionDoc>("tuitions")
  const tuitionIds: string[] = []

  for (const item of tuitionSeeds) {
    const tutor = tutorUsers[item.tutor]
    const createdAt = daysAgo(item.daysAgo)

    const doc: TuitionDoc = {
      tutorId: tutor.id,
      title: item.title,
      subject: item.subject,
      classLevel: item.classLevel,
      mode: item.mode,
      location: item.location,
      monthlyFee: item.monthlyFee,
      daysPerWeek: item.daysPerWeek,
      bannerImage: item.bannerImage,
      description: item.description,
      tutorName: tutor.name,
      tutorEmail: tutor.email,
      approvalStatus: item.approvalStatus,
      isActive: item.isActive ?? item.approvalStatus === "approved",
      createdAt,
      updatedAt: createdAt,
    }

    const result = await tuitions.insertOne(doc)
    tuitionIds.push(String(result.insertedId))
  }

  console.log(`[seed] creating ${applicationSeeds.length} applications…`)
  const applications = db.collection<ApplicationDoc>("applications")

  for (const item of applicationSeeds) {
    const tuitionId = tuitionIds[item.tuition]
    const seedTuition = tuitionSeeds[item.tuition]
    const tutor = tutorUsers[seedTuition.tutor]
    const student = studentUsers[item.student]
    const appliedAt = daysAgo(item.daysAgo)

    const doc: ApplicationDoc = {
      tuitionId,
      tuitionTitle: seedTuition.title,
      subject: seedTuition.subject,
      monthlyFee: seedTuition.monthlyFee,
      tutorId: tutor.id,
      tutorName: tutor.name,
      tutorEmail: tutor.email,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      studentPhone: students[item.student].phone,
      preferredSchedule: item.preferredSchedule,
      studentNote: item.note,
      status: item.status,
      ...(item.review
        ? {
            review: {
              rating: item.review.rating,
              feedback: item.review.feedback,
              createdAt: daysAgo(Math.max(0, item.daysAgo - 5)),
            },
          }
        : {}),
      appliedAt,
      updatedAt: appliedAt,
    }

    await applications.insertOne(doc)
  }

  console.log(`[seed] creating ${paymentSeeds.length} Pro payments…`)
  const payments = db.collection<PaymentDoc>("payments")
  const allUsers = [adminUser, ...tutorUsers, ...studentUsers]
  const byEmail = new Map(allUsers.map((user) => [user.email, user]))

  for (const item of paymentSeeds) {
    const user = byEmail.get(item.user)

    if (!user) continue

    const reference = `seed_${Math.random().toString(36).slice(2, 12)}`

    await payments.insertOne({
      userEmail: user.email,
      userName: user.name,
      userRole: user.role,
      planName: item.planName,
      amount: item.amount,
      currency: "usd",
      transactionId: reference,
      stripeSessionId: reference,
      paymentStatus: "paid",
      paidAt: daysAgo(item.daysAgo),
    })
  }

  console.log("[seed] done.")
  console.log("       admin: admin@mentorlagbe.com / Admin@12345")
  console.log(`       tutors and students: <email above> / ${USER_PASSWORD}`)
}

seed()
  .catch((error) => {
    console.error("[seed] failed:", error)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoClient.close()
  })
