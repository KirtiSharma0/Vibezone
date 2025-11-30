import z from "zod";
import { IUser, User } from "../models/user";
import { comparePassword, hashPassword } from "../utils/password";
import { zodLoginSchema } from "../zod/signin.zod";
import { signupSchema } from "../zod/signup.zod"
import { Request, Response } from "express";

export const signUp = async (req: Request, res: Response) => {
    try {
        console.log(req.body);
        const signUpData = signupSchema.parse(req.body);

        const existingUser = await User.findOne({ email: signUpData.email });

        if (existingUser) {
            res.status(409).json({
                success: false,
                message: "user already exist"
            });
            return;
        }
        const { password } = signUpData;
        const hashedPassword: string = await hashPassword(password);
        signUpData.password = hashedPassword;

        const newUser = new User(signUpData);
        await newUser.save();

        const token: string = newUser.getJwt();
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000 
        });

        res.status(201).json({
            id: newUser._id.toString(),
            name: newUser.name,
            username: newUser.username,
            email: newUser.email,
            imageUrl: newUser.profilePic,
            bio: newUser.bio || ""
        });
        return;


    } catch (error) {
        console.log(error);
        if (error instanceof z.ZodError) {
            res.status(400).json({
                success: false,
                message: "invalid data",
                errors: error.errors
            });
            return;
        }
        res.status(500).json({
            success: false,
            message: "something went wrong",
        });
        return;
    }
}


export const signIn = async (req: Request, res: Response) => {
    try {
        const data = req.body;

        const refinedData = zodLoginSchema.parse(data);

        const user: IUser | null = await User.findOne({
            email: refinedData.email,
        });
        if (!user) {
            res.status(400).json({
                success: false,
                message: "user not found",
            });
            return;
        }

        const isPasswordCorrect: boolean = await comparePassword(
            refinedData.password,
            user.password
        );
        if (!isPasswordCorrect) {
            res.status(401).json({
                success: false,
                message: "wrong credentials",
            });
            return;
        }

        const token: string = user.getJwt();
        res.cookie("token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000 
        });

        res.status(200).json({
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            imageUrl: user.profilePic,
            bio: user.bio || ""
        });
        return;
    } catch (error) {
        if (error instanceof z.ZodError) {
            console.log("error: ", error)
            res.status(400).json({
                success: false,
                message: "invalid data",
            });
            return;
        }

        res.status(500).json({
            success: false,
            message: "internal server error",
        });
        return;
    }
}


export const logout = async (req: Request, res: Response) => {
    try {
        res.cookie("token", "", {
            expires: new Date(0),
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        });

        res.status(200).json({
            success: true,
            message: "logout successfull",
        });
        return;
    } catch (error) {
        console.log(error);
        res.status(500).json({
            success: false,
            message: "internal server error",
            error: error,
        });
        return;
    }
};