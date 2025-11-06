const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

// ===== MongoDB Connection =====
mongoose.connect("mongodb://localhost:27017/slotswapper");

// ===== Schemas =====
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
});

const eventSchema = new mongoose.Schema({
  ownerId: String,
  title: String,
  startTime: String,
  endTime: String,
  status: { type: String, default: "BUSY" },
});

const User = mongoose.model("User", userSchema);
const Event = mongoose.model("Event", eventSchema);

// ===== Helper =====
const SECRET = "secret123";
function auth(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "No token" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

// ===== Routes =====

// Signup
app.post("/signup", async (req, res) => {
  const { name, email, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hashed });
  res.json(user);
});

// Login
app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ error: "User not found" });
  const match = await bcrypt.compare(password, user.password);
  if (!match) return res.status(400).json({ error: "Wrong password" });
  const token = jwt.sign({ id: user._id }, SECRET);
  res.json({ token });
});

// Create Event
app.post("/events", auth, async (req, res) => {
  const { title, startTime, endTime } = req.body;
  const event = await Event.create({
    ownerId: req.user.id,
    title,
    startTime,
    endTime,
  });
  res.json(event);
});

// Get My Events
app.get("/events", auth, async (req, res) => {
  const events = await Event.find({ ownerId: req.user.id });
  res.json(events);
});

// Make Swappable
app.put("/events/:id/swappable", auth, async (req, res) => {
  const event = await Event.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user.id },
    { status: "SWAPPABLE" },
    { new: true }
  );
  res.json(event);
});

// Get all Swappable Slots (other users)
app.get("/swappable", auth, async (req, res) => {
  const events = await Event.find({
    status: "SWAPPABLE",
    ownerId: { $ne: req.user.id },
  });
  res.json(events);
});

app.listen(5000, () => console.log("Server running on http://localhost:5000"));
