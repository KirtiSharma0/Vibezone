import { Request, Response, NextFunction } from "express";
import jwt from 'jsonwebtoken'
import { User, IUser } from "../models/user";

const userAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token } = req.cookies;
        if (!token) {
            res.status(401).json({
                success: false,
                message: "please signin again"
            })
            return;
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: string };
        const { id } = decoded;
        if (!id) {
            res.status(401).json({
                success: false,
                message: "invalid token"
            })
            return;
        }
        const user: IUser | null = await User.findById(id);
        if (!user) {
            res.status(404).json({
                success: false,
                message: "no user found with this id"
            })
            return;
        }
        (req as any).user = user;
        next();
    } catch (err) {
        console.log(`Authentication error:`, err);
        res.status(401).json({
            success: false,
            message: "Authentication failed",
            error: err instanceof Error ? err.message : "Unknown error"
        })
    }
}

export default userAuth;