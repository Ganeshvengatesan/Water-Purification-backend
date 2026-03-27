import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { Op } from "sequelize";
import User from "../models/auth.model.js";
import Otp from "../models/Otp.model.js";
import { generateAccessToken, generateRefreshToken } from "../utils/generateTokens.js";
import { generateOtp } from "../utils/otp.js";

/* REGISTER */
export const register = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ email }, { phone }],
      },
    });

    if (existingUser) {
      return res.status(400).json({ message: "Email or phone number already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "User registered successfully",
      user: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ message: error.message || "Registration failed" });
  }
};

/* LOGIN */
export const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    const user = await User.findOne({
      where: {
        [Op.or]: [{ email: identifier }, { phone: identifier }],
      },
    });

    if (!user) return res.status(401).json({ message: "User not found" });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ message: "Invalid password" });

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    user.refresh_token = refreshToken;
    await user.save();

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: "/",
    });

    res.json({
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Login failed" });
  }
};

/* GET ME */
export const getMe = async (req, res) => {
  try {
    const user = await User.findByPk(req.userId, {
      attributes: ["id", "name", "email", "phone", "role"]
    });
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch user data" });
  }
};

/* FORGOT PASSWORD */
export const forgotPassword = async (req, res) => {
  try {
    const { identifier } = req.body;

    const user = await User.findOne({
      where: {
        [Op.or]: [{ email: identifier }, { phone: identifier }],
      },
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    const otp = generateOtp();

    await Otp.create({
      user_id: user.id,
      otp,
      expires_at: new Date(Date.now() + 5 * 60 * 1000),
    });

    // SEND OTP (email / sms)
    console.log("OTP:", otp);

    res.json({ message: "OTP sent successfully", userId: user.id, otp });
  } catch (error) {
    res.status(500).json({ message: "Failed to send OTP" });
  }
};

/* VERIFY OTP */
export const verifyOtp = async (req, res) => {
  try {
    const { userId, otp } = req.body;

    const record = await Otp.findOne({ where: { user_id: userId, otp } });
    if (!record || record.expires_at < new Date()) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }

    await record.destroy();
    res.json({ message: "OTP verified" });
  } catch (error) {
    res.status(500).json({ message: "OTP verification failed" });
  }
};

/* RESET PASSWORD */
export const resetPassword = async (req, res) => {
  try {
    const { userId, password } = req.body;

    const hashed = await bcrypt.hash(password, 10);
    await User.update({ password: hashed }, { where: { id: userId } });

    res.json({ message: "Password reset successful" });
  } catch (error) {
    res.status(500).json({ message: "Password reset failed" });
  }
};

/* REFRESH TOKEN */
export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "Refresh token missing" });

    const user = await User.findOne({ where: { refresh_token: token } });
    if (!user) return res.status(403).json({ message: "Invalid refresh token" });

    jwt.verify(token, process.env.JWT_REFRESH_SECRET, (err) => {
      if (err) return res.status(403).json({ message: "Refresh token expired or invalid" });
      const newAccessToken = generateAccessToken(user.id);

      res.cookie("accessToken", newAccessToken, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 15 * 60 * 1000,
        path: "/",
      });

      res.json({ accessToken: newAccessToken });
    });
  } catch (error) {
    res.status(500).json({ message: "Token refresh failed" });
  }
};

/* LOGOUT */
export const logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      await User.update({ refresh_token: null }, { where: { refresh_token: token } });
    }
    res.clearCookie("refreshToken", { path: "/" });
    res.clearCookie("accessToken", { path: "/" });
    res.json({ message: "Logged out" });
  } catch (error) {
    res.status(500).json({ message: "Logout failed" });
  }
};

/* GOOGLE LOGIN */
export const googleLogin = async (req, res) => {
  try {
    const { token } = req.body;
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

    let email, name;

    try {
      // First try to verify as an ID Token
      const ticket = await client.verifyIdToken({
        idToken: token,
        audience: process.env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();
      email = payload.email;
      name = payload.name;
    } catch (error) {
      // If ID Token verification fails, try fetching user info with the token as an Access Token
      const response = await fetch(`https://www.googleapis.com/oauth2/v3/userinfo`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) {
        throw new Error("Invalid Google token");
      }

      const data = await response.json();
      email = data.email;
      name = data.name;
    }

    if (!email) {
      return res.status(400).json({ message: "Unable to retrieve email from Google" });
    }

    let user = await User.findOne({ where: { email } });

    if (!user) {
      // Create new user if they don't exist
      user = await User.create({
        name,
        email,
        role: "user",
      });
    }

    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken(user.id);

    user.refresh_token = refreshToken;
    await user.save();

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    res.cookie("accessToken", accessToken, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 15 * 60 * 1000, // 15 minutes
      path: "/",
    });

    res.json({
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Google login error:", error);
    res.status(500).json({ message: "Google login failed" });
  }
};
/* GET ALL USERS (Admin only) */
export const getAllCustomers = async (req, res) => {
  try {
    const customers = await User.findAll({
      where: { role: "user" },
      attributes: ["id", "name", "email", "phone", "createdAt"]
    });
    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch customers" });
  }
};

/* ADD CUSTOMER (Admin only) */
export const addCustomer = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    const existingUser = await User.findOne({
      where: { [Op.or]: [{ email }, { phone }] }
    });

    if (existingUser) {
      return res.status(400).json({ message: "Email or phone number already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: "user"
    });

    res.status(201).json({
      message: "Customer created successfully",
      customer: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to create customer" });
  }
};

/* GET CUSTOMER BY ID (Admin only) */
export const getCustomerById = async (req, res) => {
  try {
    const customer = await User.findByPk(req.params.id, {
      attributes: ["id", "name", "email", "phone", "role", "createdAt"]
    });
    if (!customer) return res.status(404).json({ message: "Customer not found" });
    res.json(customer);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch customer details" });
  }
};

/* UPDATE CUSTOMER (Admin only) */
export const updateCustomer = async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    const customer = await User.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    await customer.update({ name, email, phone });
    res.json({ message: "Customer updated successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to update customer" });
  }
};

/* DELETE CUSTOMER (Admin only) */
export const deleteCustomer = async (req, res) => {
  try {
    const customer = await User.findByPk(req.params.id);
    if (!customer) return res.status(404).json({ message: "Customer not found" });

    await customer.destroy();
    res.json({ message: "Customer deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete customer" });
  }
};

