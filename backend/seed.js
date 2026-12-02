// Demo data: node seed.js   (add --force to wipe an existing database)
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./models/User");
const Student = require("./models/Student");
const Course = require("./models/Course");
const Teacher = require("./models/Teacher");
const Payment = require("./models/Payment");
const Attendance = require("./models/Attendance");
const Setting = require("./models/Setting");
const ActivityLog = require("./models/ActivityLog");
const Counter = require("./models/Counter");

const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pickOne = (arr) => arr[rnd(0, arr.length - 1)];
const daysAgo = (n) => new Date(Date.now() - n * 86400000);

(async () => {
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/edutrack");
  if ((await User.countDocuments()) > 0 && !process.argv.includes("--force")) {
    console.log("Database already has data. Run `node seed.js --force` to wipe and re-seed.");
    return process.exit(0);
  }
  for (const m of [User, Student, Course, Teacher, Payment, Attendance, Setting, ActivityLog, Counter]) await m.deleteMany({});

  await Setting.create({ key: "main", instituteName: "Greater Noida Institute of Technology", address: "Knowledge Park III, Greater Noida, UP", email: "info@gnit.example", phone: "+91 120 000 0000" });

  const admin = await User.create({ name: "Anuj Sharma", email: "admin@edutrack.com", password: "Admin@123", role: "admin", phone: "9876500001", bio: "System administrator" });
  const staff = await User.create({ name: "Riya Verma", email: "staff@edutrack.com", password: "Staff@123", role: "staff", phone: "9876500002", bio: "Front office & accounts" });

  const courses = await Course.insertMany([
    { name: "B.Tech Computer Science (AI)", code: "BTECH-CSE", duration: "4 years", description: "Undergraduate engineering programme", feeComponents: [{ title: "Tuition fee", amount: 85000 }, { title: "Exam fee", amount: 6000 }, { title: "Library & Lab", amount: 9000 }] },
    { name: "Full Stack Web Development", code: "FSWD", duration: "6 months", description: "MERN stack job-ready programme", feeComponents: [{ title: "Course fee", amount: 32000 }, { title: "Project & Certification", amount: 4000 }] },
    { name: "Data Science with Python", code: "DS-PY", duration: "8 months", description: "Python, ML and analytics", feeComponents: [{ title: "Course fee", amount: 42000 }, { title: "Certification", amount: 3000 }] },
    { name: "Digital Marketing", code: "DM", duration: "3 months", description: "SEO, ads and analytics", feeComponents: [{ title: "Course fee", amount: 18000 }, { title: "Tools & Material", amount: 2000 }] }
  ].map((c) => ({ ...c, totalFee: c.feeComponents.reduce((s, f) => s + f.amount, 0) })));

  await Teacher.insertMany([
    { name: "Dr. Neha Gupta", email: "neha.gupta@gnit.example", phone: "9811100001", department: "Computer Science", designation: "Professor" },
    { name: "Amit Kumar", email: "amit.kumar@gnit.example", phone: "9811100002", department: "Web Development", designation: "Senior Instructor" },
    { name: "Prof. Sunita Rao", email: "sunita.rao@gnit.example", phone: "9811100003", department: "Data Science", designation: "Associate Professor" },
    { name: "Vikas Tyagi", email: "vikas.tyagi@gnit.example", phone: "9811100004", department: "Marketing", designation: "Instructor", status: "on-leave" },
    { name: "Pooja Mishra", email: "pooja.mishra@gnit.example", phone: "9811100005", department: "Mathematics", designation: "Assistant Professor" }
  ]);

  const names = ["Aarav Singh", "Vivaan Mehta", "Aditya Chauhan", "Ishita Jain", "Kavya Nair", "Rohan Yadav", "Sneha Patel", "Arjun Malik", "Diya Kapoor", "Karan Bansal", "Priya Saxena", "Harsh Tiwari", "Ananya Roy", "Mohit Rana", "Neha Joshi", "Siddharth Pandey", "Tanvi Arora", "Yash Rathi", "Muskan Khan", "Deepak Chaudhary", "Simran Kaur", "Ravi Dubey", "Pallavi Sinha", "Nikhil Goyal"];
  const students = [];
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    students.push(await Student.create({
      name: n, email: n.toLowerCase().replace(/\s+/g, ".") + "@example.com", phone: "98" + rnd(10000000, 99999999),
      gender: i % 3 === 1 ? "female" : i % 3 === 2 ? "other" : "male", age: rnd(18, 26), course: courses[i % courses.length]._id,
      address: "Sector " + rnd(1, 130) + ", Noida", guardianName: "Guardian of " + n.split(" ")[0],
      discount: i % 5 === 0 ? 5000 : 0, admissionDate: daysAgo(rnd(20, 170)), status: i === 22 ? "inactive" : "active"
    }));
  }
  // Student login linked to the first student record
  await User.create({ name: students[0].name, email: "student@edutrack.com", password: "Student@123", role: "student", phone: students[0].phone });
  await Student.updateOne({ _id: students[0]._id }, { email: "student@edutrack.com" });

  // Fee payments spread over the last 6 months
  const modes = ["cash", "upi", "upi", "card", "bank"];
  for (const s of students) {
    const course = courses.find((c) => String(c._id) === String(s.course));
    const payable = course.totalFee - (s.discount || 0);
    const pattern = rnd(0, 3); // 0 = nothing, 1 = partial, 2 = half, 3 = full
    const targets = [0, Math.round(payable * 0.3), Math.round(payable * 0.6), payable];
    let remaining = targets[pattern];
    if (s.email === "student@edutrack.com") remaining = Math.round(payable * 0.6);
    let k = 0;
    while (remaining > 0 && k < 3) {
      const amt = k === 2 || remaining < 4000 ? remaining : Math.round((remaining / (3 - k)) / 100) * 100;
      await Payment.create({ student: s._id, amount: amt, mode: pickOne(modes), paidOn: daysAgo(rnd(2, 150)), collectedBy: pickOne([admin._id, staff._id]), note: k === 0 ? "Admission instalment" : "Instalment " + (k + 1) });
      remaining -= amt; k++;
    }
  }

  // Attendance for the last 6 days
  for (let d = 1; d <= 6; d++) {
    const date = daysAgo(d).toISOString().slice(0, 10);
    for (const c of courses) {
      const list = students.filter((s) => String(s.course) === String(c._id) && s.status === "active");
      await Attendance.create({ course: c._id, date, markedBy: staff._id, records: list.map((s) => ({ student: s._id, status: Math.random() < 0.82 ? "present" : Math.random() < 0.4 ? "late" : "absent" })) });
    }
  }
  await ActivityLog.insertMany([
    { user: admin._id, userName: admin.name, action: "created", entity: "course", details: "Demo courses added" },
    { user: staff._id, userName: staff.name, action: "created", entity: "student", details: "Demo students added" }
  ]);

  console.log("\nSeed complete ✔\n  Admin   : admin@edutrack.com   / Admin@123\n  Staff   : staff@edutrack.com   / Staff@123\n  Student : student@edutrack.com / Student@123\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
