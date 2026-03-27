import jwt from "jsonwebtoken";
import { accessTokenOptions, refreshTokenOptions } from "../config/jwt.js";

export const generateAccessToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_ACCESS_SECRET, accessTokenOptions);
};

export const generateRefreshToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, refreshTokenOptions);
};
