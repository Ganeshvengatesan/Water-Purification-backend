import jwt from "jsonwebtoken";
import User from "../models/auth.model.js";

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  let token = req.cookies.accessToken;

  if (!token && authHeader) {
    token = authHeader.split(" ")[1];
  }

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  jwt.verify(token, process.env.JWT_ACCESS_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ message: "Invalid or expired token" });
    req.userId = decoded.id;
    next();
  });
};

export const isAdmin = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.userId);
    if (user && user.role === "admin") {
      next();
    } else {
      res.status(403).json({ message: "Admin access required" });
    }
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

export default authMiddleware;
