import { Router, Request, Response, NextFunction } from "express";
import authRouter from "./routes/auth.route";
import postRouter from "./routes/post.route";
import userRouter from "./routes/user.route";
import connectionRouter from "./routes/connection.route";
import commentRouter from "./routes/comment.route";
import { uploadFile } from "./controllers/post.controller";
import userAuth from "./middlewares/userAuth";
import { upload } from "./middlewares/multer";

const router: Router = Router();

// Multer error handler wrapper to ensure CORS headers are sent
const uploadWithErrorHandling = (req: Request, res: Response, next: NextFunction) => {
    upload.single("file")(req, res, (err: any) => {
        if (err) {
            console.log("Multer error: ", err);
            return res.status(400).json({
                success: false,
                message: err.message || "File upload error"
            });
        }
        next();
    });
};

// Upload endpoint at root level (for frontend compatibility)
router.post('/upload', userAuth, uploadWithErrorHandling, uploadFile);

router.use('/auth', authRouter);
router.use('/posts', postRouter);
router.use('/users', userRouter);
router.use('/connections', connectionRouter);
router.use('/comments', commentRouter);

export default router;