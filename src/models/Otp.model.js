import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const Otp = sequelize.define("otps", {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  user_id: DataTypes.UUID,
  otp: DataTypes.STRING,
  expires_at: DataTypes.DATE,
}, {
  timestamps: false,
});

export default Otp;
