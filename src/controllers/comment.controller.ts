import { Request, Response } from "express";
import { IUser } from "../models/user";
import { Post } from "../models/post";
import Comment, { IComment } from "../models/comment";
import { uploadOnCloudinary } from "../utils/cloudinary";
import fs from 'fs'
import mongoose from "mongoose";

export const addCommentOnPost = async (req: Request, res: Response) => {
    try {
        const { text } = req.body;
        const { postId } = req.params;
        const { user } = (req as any) as { user: IUser };

        if (!text || text.trim() === "") {
            res.status(400).json({
                success: false,
                message: "Comment text is required"
            });
            return;
        }

        const post = await Post.findById(postId);
        if (!post) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        // Increment comment count
        await Post.findByIdAndUpdate(postId, {
            $inc: { commentCount: 1 }
        });

        const file = req.file as Express.Multer.File | undefined;
        let fileDoc: string | null = null;
        if (file) {
            try {
                const url = await uploadOnCloudinary(file.path);
                await fs.promises.unlink(file.path);
                fileDoc = url;
            } catch (fileError) {
                console.error("Error processing file:", fileError);
                if (fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            }
        }

        const newComment = await Comment.create({
            user: user._id,
            post: post._id,
            text: text.trim()
        });

        if (fileDoc) {
            newComment.mediaUrl = fileDoc;
            await newComment.save();
        }

        // Populate user data
        await newComment.populate({
            path: "user",
            select: "name username email profilePic bio"
        });

        // Format response
        const formattedComment = {
            id: (newComment._id as any).toString(),
            text: newComment.text,
            mediaUrl: newComment.mediaUrl || "",
            user: {
                id: (newComment.user as any)._id.toString(),
                name: (newComment.user as any).name,
                username: (newComment.user as any).username,
                email: (newComment.user as any).email,
                imageUrl: (newComment.user as any).profilePic,
                bio: (newComment.user as any).bio || ""
            },
            postId: newComment.post.toString(),
            parentComment: newComment.parentComment?.toString() || null,
            replyCount: newComment.replyCount || 0,
            likeCount: newComment.likeCount || 0,
            createdAt: newComment.createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: newComment.updatedAt?.toISOString() || new Date().toISOString()
        };

        res.status(201).json(formattedComment);
        return;

    } catch (error) {
        console.log("error: ", error);
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}


export const replyComment = async (req: Request, res: Response) => {
    try {
        const { text } = req.body;
        const { commentId } = req.params;
        const { user } = (req as any) as { user: IUser };

        if (!text || text.trim() === "") {
            res.status(400).json({
                success: false,
                message: "Reply text is required"
            });
            return;
        }

        const parentComment = await Comment.findById(commentId);
        if (!parentComment) {
            res.status(404).json({
                success: false,
                message: "parent comment not found"
            });
            return;
        }

        const post = await Post.findById(parentComment.post);
        if (!post) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        // Increment reply count and comment count
        await Promise.all([
            Comment.findByIdAndUpdate(commentId, { $inc: { replyCount: 1 } }),
            Post.findByIdAndUpdate(post._id, { $inc: { commentCount: 1 } })
        ]);

        const file = req.file as Express.Multer.File | undefined;
        let fileDoc: string | null = null;
        if (file) {
            try {
                const url = await uploadOnCloudinary(file.path);
                await fs.promises.unlink(file.path);
                fileDoc = url;
            } catch (fileError) {
                console.error("Error processing file:", fileError);
                if (fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            }
        }

        const newComment = await Comment.create({
            user: user._id,
            post: post._id,
            text: text.trim(),
            parentComment: parentComment._id
        });

        if (fileDoc) {
            newComment.mediaUrl = fileDoc;
            await newComment.save();
        }

        // Populate user data
        await newComment.populate({
            path: "user",
            select: "name username email profilePic bio"
        });

        // Format response
        const formattedComment = {
            id: (newComment._id as any).toString(),
            text: newComment.text,
            mediaUrl: newComment.mediaUrl || "",
            user: {
                id: (newComment.user as any)._id.toString(),
                name: (newComment.user as any).name,
                username: (newComment.user as any).username,
                email: (newComment.user as any).email,
                imageUrl: (newComment.user as any).profilePic,
                bio: (newComment.user as any).bio || ""
            },
            postId: newComment.post.toString(),
            parentComment: newComment.parentComment?.toString() || null,
            replyCount: newComment.replyCount || 0,
            likeCount: newComment.likeCount || 0,
            createdAt: newComment.createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: newComment.updatedAt?.toISOString() || new Date().toISOString()
        };

        res.status(201).json(formattedComment);
        return;

    } catch (error) {
        console.log("error: ", error);
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}


export const getReplies = async (req: Request, res: Response) => {
    try {
        const { commentId } = req.params;

        const replies: IComment[] = await Comment.find({
            parentComment: commentId
        })
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .sort({ createdAt: 1 })
            .lean();

        // Format replies
        const formattedReplies = replies
            .filter((reply: any) => reply.user && reply.user._id)
            .map((reply: any) => ({
                id: reply._id.toString(),
                text: reply.text,
                mediaUrl: reply.mediaUrl || "",
                user: {
                    id: reply.user._id.toString(),
                    name: reply.user.name,
                    username: reply.user.username,
                    email: reply.user.email,
                    imageUrl: reply.user.profilePic,
                    bio: reply.user.bio || ""
                },
                postId: reply.post.toString(),
                parentComment: reply.parentComment?.toString() || null,
                replyCount: reply.replyCount || 0,
                likeCount: reply.likeCount || 0,
                createdAt: reply.createdAt?.toISOString() || new Date().toISOString(),
                updatedAt: reply.updatedAt?.toISOString() || new Date().toISOString()
            }));

        res.status(200).json({
            replies: formattedReplies,
            total: formattedReplies.length
        });
        return;

    } catch (error) {
        console.log("error: ", error);
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}


export const getCommentsOnPost = async (req: Request, res: Response) => {
    try {
        const { postId } = req.params;

        // Get top-level comments (no parentComment)
        const comments: IComment[] = await Comment.find({
            post: postId,
            parentComment: null
        })
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .sort({ createdAt: -1 })
            .lean();

        // Format comments
        const formattedComments = comments
            .filter((comment: any) => comment.user && comment.user._id)
            .map((comment: any) => ({
                id: comment._id.toString(),
                text: comment.text,
                mediaUrl: comment.mediaUrl || "",
                user: {
                    id: comment.user._id.toString(),
                    name: comment.user.name,
                    username: comment.user.username,
                    email: comment.user.email,
                    imageUrl: comment.user.profilePic,
                    bio: comment.user.bio || ""
                },
                postId: comment.post.toString(),
                parentComment: null,
                replyCount: comment.replyCount || 0,
                likeCount: comment.likeCount || 0,
                createdAt: comment.createdAt?.toISOString() || new Date().toISOString(),
                updatedAt: comment.updatedAt?.toISOString() || new Date().toISOString()
            }));

        res.status(200).json({
            comments: formattedComments,
            total: formattedComments.length
        });
        return;

    } catch (error) {
        console.log("error: ", error);
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}


export const deleteComment = async (req: Request, res: Response) => {
    try {
        const { commentId } = req.params;
        const { user } = (req as any) as { user: IUser }
        const userId = user._id;

        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(400).json({ success: false, message: "Invalid comment ID" });
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            return res.status(404).json({ success: false, message: "Comment not found" });
        }

        if (comment.user.toString() !== userId.toString()) {
            return res.status(403).json({ success: false, message: "Not authorized to delete this comment" });
        }
        comment.text = "⧉ [deleted]";
        comment.mediaUrl = undefined;
        comment.user = new mongoose.Types.ObjectId("000000000000000000000000"); 
        await comment.save();

        return res.status(200).json({
            success: true,
            message: "Comment deleted (soft delete)",
            comment: {
                id: comment._id,
                text: comment.text,
                isDeleted: true,
            },
        });

    } catch (error: any) {
        console.error("Error deleting comment:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while deleting comment",
            error: error.message,
        });
    }
}


export const getCommentsOfUser = async (req: Request, res: Response) => {
    try{
        const { user } = (req as any) as { user: IUser };
        const userComments: IComment[] = await Comment.find({ user: user._id });

        res.status(200).json({
            success: true,
            message: "comments fetched successfully",
            data: userComments
        });
        return;

    } catch(error: any){
        console.error("Error deleting comment:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while deleting comment",
            error: error.message,
        });
    }
}