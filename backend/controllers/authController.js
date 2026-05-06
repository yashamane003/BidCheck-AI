import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getUserByEmail } from "../models/authModel.js";

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing. Add it to backend/.env and restart the server.");
  }

  return process.env.JWT_SECRET;
}

export function register(req, res) {
  return res.status(403).json({
    message: "Self-signup is disabled. Use the fixed admin or bidder login shown on the login page.",
  });
}

export async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const user = await getUserByEmail(email);

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const payload = { id: user.id, email: user.email, role: user.role };
    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: "12h" });

    return res.json({
      token,
      user: payload,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Server error" });
  }
}
