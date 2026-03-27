import bcrypt from "bcrypt";
import User from "../models/auth.model.js";

export const seedAdmin = async () => {
    try {
        const adminEmail = "admin@gmail.com";
        const adminPassword = "admin@123";

        const existingAdmin = await User.findOne({ where: { email: adminEmail } });

        if (!existingAdmin) {
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            await User.create({
                name: "Admin",
                email: adminEmail,
                password: hashedPassword,
                role: "admin",
                phone: "0000000000" // Placeholder phone for admin
            });
            console.log("✅ Admin user seeded successfully");
        } else {
            console.log("ℹ️ Admin user already exists");
        }
    } catch (error) {
        console.error("❌ Failed to seed admin user:", error.message);
    }
};
