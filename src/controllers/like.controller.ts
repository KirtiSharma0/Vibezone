import { Request, Response } from "express";
import { IUser } from "../models/user";
import { Like } from "../models/like";
import { Post } from "../models/post";
import Comment from "../models/comment";

export class HandleLike {

    async likePost(req: Request, res: Response) {
        try {

            const { postId } = req.params;
            const { user } = (req as any).user as { user: IUser }

            const existingLike = await Like.findOne({ target: postId, user: user._id });
            if (existingLike) {
                return res.status(400).json({ success: false, message: "Already liked" });
            }


            const [createdLike, updatedPost] = await Promise.all([
                Like.create({
                    target: postId,
                    user: user._id
                }),
                Post.findByIdAndUpdate(
                    postId,
                    { $inc: { likeCount: 1 } },
                    { new: true }
                )
            ]);

            res.status(200).json({
                success: true,
                message: "liked successfully",
                data: updatedPost
            });
            return;

        } catch (error) {
            console.log("error", error);
            res.status(500).json({
                success: false,
                message: "internal server error"
            });
            return;
        }
    }

    async unLikePost(req: Request, res: Response) {
        try {

            const { postId } = req.params;
            const { user } = (req as any).user as { user: IUser }

            const existingLike = await Like.findOne({ target: postId, user: user._id });
            if (existingLike) {
                return res.status(400).json({ success: false, message: "Already disLiked" });
            }


            const [deletedLike, updatedPost] = await Promise.all([
                Like.findOneAndDelete({
                    target: postId,
                    user: user._id
                }),
                Post.findByIdAndUpdate(
                    postId,
                    { $inc: { likeCount: -1 } },
                    { new: true }
                )
            ]);

            res.status(200).json({
                success: true,
                message: "unliked successfully",
                data: updatedPost
            });
            return;

        } catch (error) {
            console.log("error", error);
            res.status(500).json({
                success: false,
                message: "internal server error"
            });
            return;
        }
    }


    async likeComment(req: Request, res: Response) {
        try {

            const { commentId } = req.params;
            const { user } = (req as any).user as { user: IUser }

            const existingLike = await Like.findOne({ target: commentId, user: user._id });
            if (existingLike) {
                return res.status(400).json({ success: false, message: "Already liked" });
            }


            const [createdLike, updatedComment] = await Promise.all([
                Like.create({
                    user: user._id,
                    target: commentId
                }),
                Comment.findByIdAndUpdate(
                    commentId,
                    { $inc: { likeCount: 1 } },
                    { new: true }
                )
            ]);

            res.status(200).json({
                success: true,
                message: "liked successfully",
                data: updatedComment
            });
            return;

        } catch (error) {
            console.log("error", error);
            res.status(500).json({
                success: false,
                message: "internal server error"
            });
            return;
        }
    }


    async unLikeComment(req: Request, res: Response) {
        try {

            const { commentId } = req.params;
            const { user } = (req as any).user as { user: IUser }

            const existingLike = await Like.findOne({ target: commentId, user: user._id });
            if (existingLike) {
                return res.status(400).json({ success: false, message: "Already disLiked" });
            }


            const [deletedLike, updatedComment] = await Promise.all([
                Like.findOneAndDelete({
                    user: user._id,
                    target: commentId
                }),
                Comment.findByIdAndUpdate(
                    commentId,
                    { $inc: { likeCount: -1 } },
                    { new: true }
                )
            ]);

            res.status(200).json({
                success: true,
                message: "unliked successfully",
                data: updatedComment
            });
            return;

        } catch (error) {
            console.log("error", error);
            res.status(500).json({
                success: false,
                message: "internal server error"
            });
            return;
        }
    }

}