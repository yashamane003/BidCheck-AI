import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import db from "../db.js";

const router = express.Router();

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing. Add it to the project root .env file and restart the server.");
  }

  return process.env.JWT_SECRET;
}

router.post("/register", (req, res) => {
  return res.status(403).json({
    message: "Self-signup is disabled. Use the fixed admin or bidder login shown on the login page.",
  });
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
  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: "12h" });

  return res.json({
    token,
    user: payload,
  });
});

export default router;
