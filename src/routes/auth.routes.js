import express from "express";
import {
  register,
  login,
  forgotPassword,
  verifyOtp,
  resetPassword,
  refreshToken,
  logout,
  getMe,
  getAllCustomers,
  addCustomer,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
  googleLogin,
} from "../controllers/auth.controller.js";
import authMiddleware, { isAdmin } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/google-login", googleLogin);
router.post("/forgot-password", forgotPassword);
router.post("/verify-otp", verifyOtp);
router.post("/reset-password", resetPassword);
router.get("/refresh", refreshToken);
router.post("/logout", logout);
router.get("/me", authMiddleware, getMe);
router.get("/customers", authMiddleware, isAdmin, getAllCustomers);
router.post("/customers", authMiddleware, isAdmin, addCustomer);
router.get("/customers/:id", authMiddleware, isAdmin, getCustomerById);
router.put("/customers/:id", authMiddleware, isAdmin, updateCustomer);
router.delete("/customers/:id", authMiddleware, isAdmin, deleteCustomer);

export default router;
