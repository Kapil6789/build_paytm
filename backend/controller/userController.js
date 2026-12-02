
import prisma from "../prisma/db.config.js"
import bcrypt from "bcrypt"
import z from "zod"
import jwt from "jsonwebtoken"
import { JWT_SECRET } from "../jwt_secret/config.js"
import { normalizePhoneNumber } from "../utils/phoneNumber.js"

const parse = z.object({
    username: z.string().optional(),
    password: z.string().optional(),
    lastName: z.string().optional(),
    firstName: z.string().optional(),
    phoneNumber: z.string().optional(),
    balance: z.string().optional(),
})

const updateProfileSchema = z.object({
    username: z.string().trim().min(1, "Username cannot be empty."),
});

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z.string().min(8, "New password must be at least 8 characters.").max(72, "New password must be at most 72 characters."),
});


//signup
export const signUpUser = async (req, res) => {
    const { username, password, lastName, firstName, phoneNumber, balance } = req.body
    const success = parse.safeParse(req.body)
    if (!success.success) {
        return res.status(400).json({
            message: "Input validation failed",
            errors: success.error.errors,
        });
    }

    const rawPhoneNumber = typeof phoneNumber === "string" ? phoneNumber.trim() : "";
    const normalizedPhoneNumber = rawPhoneNumber ? normalizePhoneNumber(rawPhoneNumber) : null;
    if (rawPhoneNumber && !normalizedPhoneNumber) {
        return res.status(400).json({ message: "Enter a valid phone number with its country code." });
    }

    try {
        if (typeof password !== "string" || password.length === 0) {
            return res.status(400).json({ message: "Password is required." });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const newUser = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    username,
                    password: passwordHash,
                    lastName,
                    firstName,
                    phoneNumber: normalizedPhoneNumber,
                    balance: parseInt(balance, 10),
                },
                select: {
                    id: true,
                    username: true,
                    firstName: true,
                    lastName: true,
                    phoneNumber: true,
                    balance: true,
                },
            });

            await tx.account.create({
                data: {
                    userId: user.id,
                    balance: parseInt(balance, 10),
                },
            });

            return user;
        });

        const token = jwt.sign({ userId: newUser.id }, JWT_SECRET);

        return res.status(200).json({
            token,
            message: "user created successfully",
            user: newUser,
        });
    }
    catch (err) {
        if (err.code === "P2002") {
            return res.status(409).json({ message: "That username or phone number is already linked to an account." });
        }
        console.error("Error creating user:", err);
        return res.status(500).json({ message: "Could not create account." });
    }

}


//signin


export const signInUser = async (req, res) => {
    const { username, password } = req.body;
    const success = parse.safeParse(req.body);
    if (!success.success) {
        return res.status(400).json({
            message: "Input validation failed",
            errors: success.error.errors,
        });
    }
    try {
        const user = await prisma.user.findFirst({
            where: { username: username },
            select: {
                username: true,
                password: true,
                id: true
            }
        });
        
        if (!user || typeof password !== "string") {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const isBcryptHash = /^\$2[aby]\$/.test(user.password);
        const passwordMatches = isBcryptHash
            ? await bcrypt.compare(password, user.password)
            : user.password === password;

        if (!passwordMatches) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        // Upgrade legacy plain-text rows on successful sign-in during rollout.
        if (!isBcryptHash) {
            const passwordHash = await bcrypt.hash(password, 12);
            await prisma.user.update({
                where: { id: user.id },
                data: { password: passwordHash },
            });
        }

        const token = jwt.sign({ userId: user.id }, JWT_SECRET);
        return res.status(200).json({
            token: token,
            message: "Sign in successfully"
        });
    }
    catch (err) {
        console.error("Error in signInUser:", err);
        return res.status(500).json({
            message: "Server error",
            error: err.message
        });
    }
}

//update user


export const updateUser = async (req, res) => {
    const success = updateProfileSchema.safeParse(req.body);
    if (!success.success) {
        return res.status(400).json({ message: success.error.issues[0].message });
    }

    try {
        const updatedUser = await prisma.user.update({
            where: { id: req.userId },
            data: { username: success.data.username },
            select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
                balance: true,
            },
        });
        return res.status(200).json({
            message: "Profile updated successfully.",
            user: updatedUser,
        });
    }
    catch (err) {
        if (err.code === "P2002") {
            return res.status(409).json({ message: "That username is already in use." });
        }
        if (err.code === "P2025") {
            return res.status(404).json({ message: "Account not found." });
        }
        console.error("Error updating profile:", err);
        return res.status(500).json({ message: "Could not update your profile." });
    }
}

export const changePassword = async (req, res) => {
    const success = changePasswordSchema.safeParse(req.body);
    if (!success.success) {
        return res.status(400).json({ message: success.error.issues[0].message });
    }

    const { currentPassword, newPassword } = success.data;
    if (Buffer.byteLength(newPassword, "utf8") > 72) {
        return res.status(400).json({ message: "New password must be at most 72 bytes." });
    }
    if (currentPassword === newPassword) {
        return res.status(400).json({ message: "Choose a new password different from your current one." });
    }

    try {
        const user = await prisma.user.findUnique({
            where: { id: req.userId },
            select: { id: true, password: true },
        });
        if (!user) return res.status(404).json({ message: "Account not found." });

        const isBcryptHash = /^\$2[aby]\$/.test(user.password);
        const passwordMatches = isBcryptHash
            ? await bcrypt.compare(currentPassword, user.password)
            : user.password === currentPassword;
        if (!passwordMatches) {
            return res.status(400).json({ message: "Current password is incorrect." });
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);
        await prisma.user.update({
            where: { id: user.id },
            data: { password: passwordHash },
        });

        return res.json({ message: "Password changed successfully." });
    } catch (err) {
        console.error("Error changing password:", err);
        return res.status(500).json({ message: "Could not change your password." });
    }
};

//find user

export const findUser = async (req, res) => {
    const { username } = req.body
    const success = parse.safeParse(req.body)
    if (!success.success) {
        return res.status(400).json({
            message: "Input validation failed",
            errors: success.error.errors,
        });
    }

    try {
        const user = await prisma.user.findFirst({
            where: { username: username },
            select: {
                username: true,
                lastName: true,
                id: true,
                firstName: true,
            }
        });
        if (!user) {
            return res.status(404).json({ 
                message: "No user found" 
            });
        }
        return res.status(200).json({ user: user });
        }
    
    catch (err) {
        res.json("error occured " + err)
        console.log(err)
    }
}

export const getCurrentUser = async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.userId },
            select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
                phoneNumber: true,
                account: { select: { balance: true } },
            },
        });
        if (!user) return res.status(404).json({ message: "Account not found." });
        return res.json({ user: { ...user, balance: user.account?.balance ?? 0 } });
    } catch (err) {
        console.error("Error loading account:", err);
        return res.status(500).json({ message: "Could not load your account." });
    }
};

export const updatePhoneNumber = async (req, res) => {
    const success = z.object({ phoneNumber: z.string() }).safeParse(req.body);
    if (!success.success) {
        return res.status(400).json({ message: "Provide a phone number or an empty string to remove it." });
    }

    const rawPhoneNumber = success.data.phoneNumber.trim();
    const phoneNumber = rawPhoneNumber ? normalizePhoneNumber(rawPhoneNumber) : null;
    if (rawPhoneNumber && !phoneNumber) {
        return res.status(400).json({ message: "Enter a valid phone number with its country code." });
    }

    try {
        const user = await prisma.user.update({
            where: { id: req.userId },
            data: { phoneNumber },
            select: { phoneNumber: true },
        });
        return res.json({ user, message: "Phone number updated." });
    } catch (err) {
        if (err.code === "P2002") {
            return res.status(409).json({ message: "That phone number is already linked to another account." });
        }
        if (err.code === "P2025") {
            return res.status(404).json({ message: "Account not found." });
        }
        console.error("Error updating phone number:", err);
        return res.status(500).json({ message: "Could not update your phone number." });
    }
};

export const searchUsers = async (req, res) => {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    const phoneSearch = Boolean(query && /^[+\d\s().-]+$/.test(query) && /\d/.test(query));
    const phoneNumber = phoneSearch ? normalizePhoneNumber(query) : null;
    if (phoneSearch && !phoneNumber) return res.json({ users: [] });

    try {
        const users = await prisma.user.findMany({
            where: {
                id: { not: req.userId },
                ...(phoneSearch ? { phoneNumber } : query ? {
                    OR: [
                        { firstName: { contains: query, mode: "insensitive" } },
                        { lastName: { contains: query, mode: "insensitive" } },
                        { username: { contains: query, mode: "insensitive" } },
                    ],
                } : {}),
            },
            select: { id: true, username: true, firstName: true, lastName: true },
            orderBy: { firstName: "asc" },
            take: 100,
        });
        return res.json({ users });
    } catch (err) {
        console.error("Error searching users:", err);
        return res.status(500).json({ message: "Could not load users." });
    }
};
