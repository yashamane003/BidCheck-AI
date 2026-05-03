import bcrypt from "bcryptjs";
import express from "express";
import jwt from "jsonwebtoken";
import db from "../db.js";

const router = express.Router();

router.post("/register", (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password || !role) {
    return res.status(400).json({ message: "email, password and role are required" });
  }

  if (role !== "bidder") {
    return res.status(403).json({ message: "Only bidder accounts can be registered here" });
  }

  const existingUser = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email.trim().toLowerCase());

  if (existingUser) {
    return res.status(409).json({ message: "User already exists" });
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  db.prepare(
    `
      INSERT INTO users (email, password_hash, role)
      VALUES (?, ?, ?)
    `
  ).run(email.trim().toLowerCase(), passwordHash, "bidder");

  return res.json({ message: "registered" });
});

router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required" });
  }

  const user = db
    .prepare(
      `
        SELECT id, email, password_hash, role
        FROM users
        WHERE email = ?
      `
    )
    .get(email.trim().toLowerCase());

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const payload = { id: user.id, email: user.email, role: user.role };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "12h" });

  return res.json({
    token,
    user: payload,
  });
});

export default router;
