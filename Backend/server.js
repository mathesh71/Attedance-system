// 1. Imports
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// 2. App setup
const app = express();
app.use(express.json());
app.use(cors());

// 3. MongoDB Connection (Atlas)
mongoose.connect(
  "mongodb://uttandaramanb:uttand%4004@ac-34vpyre-shard-00-00.tudirkm.mongodb.net:27017,ac-34vpyre-shard-00-01.tudirkm.mongodb.net:27017,ac-34vpyre-shard-00-02.tudirkm.mongodb.net:27017/attendance_system?ssl=true&replicaSet=atlas-rqoanl-shard-0&authSource=admin&retryWrites=true&w=majority&appName=Taskmanager"
)
  .then(() => console.log("MongoDB Connected"))
  .catch(err => console.log("Mongo Error:", err));

// 4. Schemas
const studentSchema = new mongoose.Schema({
  name: String,
  student_id: String,
  device_id: String
});

const attendanceSchema = new mongoose.Schema({
  student_id: String,
  subject_id: String,
  lat: Number,
  lon: Number,
  inside: Boolean,
  status: String,
  time: Date
});

const subjectSchema = new mongoose.Schema({
  name: String,
  code: String,
  start_time: String,
  end_time: String
});

const Student = mongoose.model("Student", studentSchema);
const Attendance = mongoose.model("Attendance", attendanceSchema, "attendance");
const Subject = mongoose.model("Subject", subjectSchema, "subjects");

const settingsSchema = new mongoose.Schema({
  key: { type: String, unique: true },
  value: mongoose.Schema.Types.Mixed
});
const Settings = mongoose.model("Settings", settingsSchema, "settings");

async function getSetting(key, defaultValue) {
  try {
    const doc = await Settings.findOne({ key });
    return doc ? doc.value : defaultValue;
  } catch (e) {
    return defaultValue;
  }
}

// 5. Geofence Function
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;

  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// 6. Constants
const COLLEGE_LAT = 11.0168;
const COLLEGE_LON = 76.9558;
const RADIUS = 0.2;

// 7. Register API
app.post("/register", async (req, res) => {
  const student = new Student(req.body);
  await student.save();
  res.json({ message: "Registered" });
});

// 8. Location API (Main Logic)
app.post("/location", async (req, res) => {
  const { student_id, subject_id, lat, lon } = req.body;

  // Prevent multiple attendance records for the same subject in a day
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const existingRecord = await Attendance.findOne({
    student_id,
    subject_id,
    time: { $gte: startOfDay }
  });

  if (existingRecord) {
    return res.status(400).json({ message: "Attendance already marked for this subject today." });
  }

  // Fetch subject to get specific timings
  const subject = await Subject.findById(subject_id);

  // Fetch dynamic settings from DB (fall back to original hardcoded values if not set)
  const collegeLat = await getSetting("college_lat", 11.0168);
  const collegeLon = await getSetting("college_lon", 76.9558);
  const radius = await getSetting("radius", 0.2);

  let startTimeInMinutes, endTimeInMinutes;
  let displayStartTime = "09:00";
  let displayEndTime = "10:00";

  if (subject && subject.start_time && subject.end_time) {
    const [startH, startM] = subject.start_time.split(":").map(Number);
    const [endH, endM] = subject.end_time.split(":").map(Number);
    startTimeInMinutes = startH * 60 + startM;
    endTimeInMinutes = endH * 60 + endM;
    displayStartTime = subject.start_time;
    displayEndTime = subject.end_time;
  } else {
    const lateTime = await getSetting("late_time", "09:05");
    const absentTime = await getSetting("absent_time", "10:00");
    const [lateH, lateM] = lateTime.split(":").map(Number);
    const [absentH, absentM] = absentTime.split(":").map(Number);
    startTimeInMinutes = lateH * 60 + lateM - 5;
    endTimeInMinutes = absentH * 60 + absentM;
    displayStartTime = `${String(Math.floor(startTimeInMinutes / 60)).padStart(2, '0')}:${String(startTimeInMinutes % 60).padStart(2, '0')}`;
    displayEndTime = absentTime;
  }

  const distance = calculateDistance(lat, lon, collegeLat, collegeLon);
  const inside = distance <= radius;

  // Get current time in Indian Standard Time (IST) to match the user's timezone
  const now = new Date();
  const istTimeStr = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const localDate = new Date(istTimeStr);
  const hours = localDate.getHours();
  const minutes = localDate.getMinutes();
  const currentTimeInMinutes = hours * 60 + minutes;

  let status;

  if (inside) {
    if (currentTimeInMinutes <= startTimeInMinutes + 5) {
      status = "Present";
    } else if (currentTimeInMinutes <= endTimeInMinutes) {
      status = "Late";
    } else {
      status = "Absent";
    }
  } else {
    status = "Absent";
  }

  // Debug Logging to show exactly why a student got marked Absent/Present/Late in the terminal
  console.log("\n==============================================");
  console.log("📍 ATTENDANCE MARKING ATTEMPT DEBUG:");
  console.log(`👤 Student ID:       ${student_id}`);
  console.log(`📚 Subject Name:     ${subject ? subject.name : 'Unknown'}`);
  console.log(`🛰️ Student GPS:      ${lat}, ${lon}`);
  console.log(`🏫 Target Campus:    ${collegeLat}, ${collegeLon}`);
  console.log(`📏 Calculated Dist:  ${distance.toFixed(4)} km`);
  console.log(`🌐 Allowed Radius:   ${radius} km`);
  console.log(`🟢 Inside Campus?    ${inside}`);
  console.log(`⏰ Current IST Time: ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} (${currentTimeInMinutes} mins)`);
  console.log(`⏳ Class Start Time: ${displayStartTime} (${startTimeInMinutes} mins)`);
  console.log(`🛑 Class End Time:   ${displayEndTime} (${endTimeInMinutes} mins)`);
  console.log(`📝 Resulting Status: ${status}`);
  console.log("==============================================\n");

  const record = new Attendance({
    student_id,
    subject_id,
    lat,
    lon,
    inside,
    status,
    time: new Date()
  });

  await record.save();

  res.json({ inside, status });
});

// 9. Get Attendance API
app.get("/get-attendance", async (req, res) => {
  const data = await Attendance.find();
  res.json(data);
});

// Background job to mark absent students
async function autoMarkAbsents() {
  try {
    const today = new Date();
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);

    // Get current time in Indian Standard Time (IST)
    const istTimeStr = today.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
    const localDate = new Date(istTimeStr);
    const hours = localDate.getHours();
    const minutes = localDate.getMinutes();
    const currentTimeInMinutes = hours * 60 + minutes;

    // Fetch all subjects and students
    const subjects = await Subject.find();
    const students = await User.find({ role: "student" });

    for (const subject of subjects) {
      if (!subject.start_time || !subject.end_time) continue;

      const [endH, endM] = subject.end_time.split(":").map(Number);
      const endTimeInMinutes = endH * 60 + endM;

      // If current time is past the class end time
      if (currentTimeInMinutes > endTimeInMinutes) {
        for (const student of students) {
          // Check if this student already has an attendance record for this subject today
          const existing = await Attendance.findOne({
            student_id: student.email,
            subject_id: subject._id,
            time: { $gte: startOfDay }
          });

          if (!existing) {
            // Create an Absent record!
            const absentRecord = new Attendance({
              student_id: student.email,
              subject_id: subject._id,
              lat: 0,
              lon: 0,
              inside: false,
              status: "Absent",
              time: new Date()
            });
            await absentRecord.save();
            console.log(`[Auto-Absent] Marked student ${student.email} Absent for subject ${subject.name} (Class ended at ${subject.end_time})`);
          }
        }
      }
    }
  } catch (error) {
    console.error("Error in autoMarkAbsents background task:", error);
  }
}

// Run the auto-absent task every 60 seconds
setInterval(autoMarkAbsents, 60000);

// 10. Start Server
app.listen(5000, () => {
  console.log("Server running on port 5000");
});

// User schema for login and signup
const userSchema = new mongoose.Schema({
  username: String,
  email: String,
  password: String,
  role: String
});

const User = mongoose.model("User", userSchema, "users");

app.post("/auth", async (req, res) => {
  try {
    const { username, email, password, role, action } = req.body;

    const existingUser = await User.findOne({ email });

    // 🔹 SIGNUP FLOW
    if (action === "signup") {
      if (existingUser) {
        return res.status(400).json({
          message: "User already exists. Please login."
        });
      }

      const newUser = new User({ username, email, password, role });
      await newUser.save();

      return res.json({
        message: "Signup successful",
        type: "signup"
      });
    }

    // 🔹 LOGIN FLOW
    if (action === "login") {
      if (!existingUser) {
        return res.status(404).json({
          message: "User not found. Please signup."
        });
      }

      if (existingUser.role !== role) {
        return res.status(400).json({
          message: `Registered as ${existingUser.role}, not ${role}`
        });
      }

      if (existingUser.password !== password) {
        return res.status(401).json({
          message: "Invalid password"
        });
      }

      return res.json({
        message: "Login successful",
        type: "login",
        role: existingUser.role,
        userId: existingUser.email,
        username: existingUser.username || existingUser.email.split('@')[0]
      });
    }

  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// New Dashboard APIs

// Get subjects
app.get("/subjects", async (req, res) => {
  const subjects = await Subject.find();
  res.json(subjects);
});

// Add subject
app.post("/subjects", async (req, res) => {
  const subject = new Subject(req.body);
  await subject.save();
  res.json(subject);
});

// Teacher mark attendance manually
app.post("/teacher/attendance", async (req, res) => {
  const { student_id, subject_id, status } = req.body;
  const record = new Attendance({
    student_id,
    subject_id,
    status,
    inside: true, // Manual override
    time: new Date()
  });
  await record.save();
  res.json(record);
});

// Get attendance for a specific student
app.get("/attendance/student/:id", async (req, res) => {
  const data = await Attendance.find({ student_id: req.params.id });
  res.json(data);
});

// Get attendance for a specific subject
app.get("/attendance/subject/:subjectId", async (req, res) => {
  const data = await Attendance.find({ subject_id: req.params.subjectId });
  res.json(data);
});

// Get all students (Users with role student)
app.get("/students", async (req, res) => {
  const students = await User.find({ role: "student" }).select('-password');
  res.json(students);
});

// Settings GET & POST APIs
app.get("/settings", async (req, res) => {
  const college_lat = await getSetting("college_lat", 11.0168);
  const college_lon = await getSetting("college_lon", 76.9558);
  const radius = await getSetting("radius", 0.2);
  const late_time = await getSetting("late_time", "09:05");
  const absent_time = await getSetting("absent_time", "10:00");

  res.json({
    college_lat,
    college_lon,
    radius,
    late_time,
    absent_time
  });
});

app.post("/settings", async (req, res) => {
  const { college_lat, college_lon, radius, late_time, absent_time } = req.body;

  try {
    if (college_lat !== undefined) await Settings.findOneAndUpdate({ key: "college_lat" }, { value: Number(college_lat) }, { upsert: true });
    if (college_lon !== undefined) await Settings.findOneAndUpdate({ key: "college_lon" }, { value: Number(college_lon) }, { upsert: true });
    if (radius !== undefined) await Settings.findOneAndUpdate({ key: "radius" }, { value: Number(radius) }, { upsert: true });
    if (late_time !== undefined) await Settings.findOneAndUpdate({ key: "late_time" }, { value: late_time }, { upsert: true });
    if (absent_time !== undefined) await Settings.findOneAndUpdate({ key: "absent_time" }, { value: absent_time }, { upsert: true });

    res.json({ message: "Settings updated successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to update settings" });
  }
});