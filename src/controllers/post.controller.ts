import { Request, Response } from "express";
import { IUser, User } from "../models/user";
import fs from 'fs'
import { uploadOnCloudinary } from "../utils/cloudinary";
import { IPost, Post } from "../models/post";
import { Types } from "mongoose";
import { Connection } from "../models/connection";
import { ConnectionStatus } from "../types/connection.types";
import { SavedPost } from "../models/savedPost";

const formatPost = (post: any, likes?: any[]) => {
    const imageUrls = (post.imageUrls && post.imageUrls.length > 0) 
        ? post.imageUrls 
        : (post.imageUrl ? [post.imageUrl] : []);
    const imageIds = (post.imageIds && post.imageIds.length > 0) 
        ? post.imageIds 
        : (post.imageId ? [post.imageId] : imageUrls);
    
    const postLikes = likes || post.likes || [];
    
    return {
        id: (post._id || post.id || post).toString(),
        caption: post.caption,
        imageUrl: imageUrls[0] || "", 
        imageUrls: imageUrls, 
        imageId: imageIds[0] || "",
        imageIds: imageIds, 
        location: post.location || "",
        tags: post.tags || [],
        likes: postLikes.map((like: any) => like?._id?.toString() || like?.toString() || like).filter(Boolean),
        creator: {
            id: (post.user?._id || post.user?.id || post.user).toString(),
            name: post.user?.name || "",
            username: post.user?.username || "",
            email: post.user?.email || "",
            imageUrl: post.user?.profilePic || "",
            bio: post.user?.bio || ""
        },
        createdAt: (post.createdAt || post.date || new Date()).toISOString(),
        updatedAt: (post.updatedAt || post.createdAt || new Date()).toISOString()
    };
};

export const uploadFile = async (req: Request, res: Response) => {
    try {
        const file = req.file;
        
        if (!file) {
            res.status(400).json({
                success: false,
                message: "No file provided"
            });
            return;
        }

        const url = await uploadOnCloudinary(file.path);
        
        res.status(200).json({
            url,
            imageUrl: url,
            fileUrl: url
        });
        return;

    } catch (error: any) {
        console.log("Upload error: ", error);
        res.status(500).json({
            success: false,
            message: error.message || "internal server error"
        });
        return;
    }
}

export const createPost = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { caption, imageUrl, imageUrls, imageId, imageIds, location, tags } = req.body;

        if (!caption || caption.trim().length === 0) {
            res.status(400).json({
                success: false,
                message: "caption cant be empty"
            });
            return;
        }

        let finalImageUrls: string[] = [];
        let finalImageIds: string[] = [];

        if (imageUrls && Array.isArray(imageUrls) && imageUrls.length > 0) {
            finalImageUrls = imageUrls;
            finalImageIds = imageIds && Array.isArray(imageIds) ? imageIds : imageUrls;
        } else if (imageUrl) {
            finalImageUrls = [imageUrl];
            finalImageIds = [imageId || imageUrl];
        } else {
            res.status(400).json({
                success: false,
                message: "At least one image is required"
            });
            return;
        }

        const tagsArray = Array.isArray(tags) ? tags : (tags ? tags.split(",").map((tag: string) => tag.trim()).filter((tag: string) => tag.length > 0) : []);

        const newPost: IPost = await Post.create({
            user: user._id,
            caption,
            imageUrl: finalImageUrls[0] || "", 
            imageUrls: finalImageUrls,
            imageId: finalImageIds[0] || "",
            imageIds: finalImageIds,
            location: location || "",
            tags: tagsArray,
            likes: [],
            likeCount: 0,
            commentCount: 0
        });

        await User.findByIdAndUpdate(user._id, {
            $inc: { postCount: 1 }
        });

        await newPost.populate({
            path: "user",
            select: "name username email profilePic bio"
        });

        const formattedPost = formatPost(newPost, []);

        res.status(201).json(formattedPost);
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


export const updatePost = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { user } = (req as any) as { user: IUser };
        const { caption, imageUrl, imageUrls, imageId, imageIds, location, tags } = req.body;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const post: IPost | null = await Post.findById(id);
        if (!post) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        if (post.user.toString() !== user._id.toString()) {
            res.status(403).json({
                success: false,
                message: "You are not authorized to update this post"
            });
            return;
        }

        let finalImageUrls: string[] = [];
        let finalImageIds: string[] = [];

        if (imageUrls && Array.isArray(imageUrls) && imageUrls.length > 0) {
            finalImageUrls = imageUrls;
            finalImageIds = imageIds && Array.isArray(imageIds) ? imageIds : imageUrls;
        } else if (imageUrl) {
            finalImageUrls = [imageUrl];
            finalImageIds = [imageId || imageUrl];
        } else {
            finalImageUrls = (post.imageUrls && post.imageUrls.length > 0) ? post.imageUrls : (post.imageUrl ? [post.imageUrl] : []);
            finalImageIds = (post.imageIds && post.imageIds.length > 0) ? post.imageIds : (post.imageId ? [post.imageId] : finalImageUrls);
        }

        const tagsArray = Array.isArray(tags) ? tags : (tags ? tags.split(",").map((tag: string) => tag.trim()).filter((tag: string) => tag.length > 0) : []);

        const updatedPost = await Post.findByIdAndUpdate(
            id,
            {
                caption: caption || post.caption,
                imageUrl: finalImageUrls[0] || post.imageUrl,
                imageUrls: finalImageUrls,
                imageId: finalImageIds[0] || post.imageId || post.imageUrl,
                imageIds: finalImageIds,
                location: location !== undefined ? location : post.location,
                tags: tagsArray.length > 0 ? tagsArray : post.tags,
            },
            { new: true }
        ).populate({
            path: "user",
            select: "name username email profilePic bio"
        }).populate({
            path: "likes",
            select: "_id"
        });

        if (!updatedPost) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        const updatedImageUrls = (updatedPost.imageUrls && updatedPost.imageUrls.length > 0) 
            ? updatedPost.imageUrls 
            : (updatedPost.imageUrl ? [updatedPost.imageUrl] : []);
        const updatedImageIds = (updatedPost.imageIds && updatedPost.imageIds.length > 0) 
            ? updatedPost.imageIds 
            : (updatedPost.imageId ? [updatedPost.imageId] : updatedImageUrls);

        const formattedPost = {
            id: (updatedPost._id as Types.ObjectId).toString(),
            caption: updatedPost.caption,
            imageUrl: updatedImageUrls[0] || "",
            imageUrls: updatedImageUrls,
            imageId: updatedImageIds[0] || "",
            imageIds: updatedImageIds,
            location: updatedPost.location || "",
            tags: updatedPost.tags || [],
            likes: ((updatedPost.likes as any[]) || []).map((like: any) => like._id?.toString() || like.toString()),
            creator: {
                id: (updatedPost.user as any)._id.toString(),
                name: (updatedPost.user as any).name,
                username: (updatedPost.user as any).username,
                email: (updatedPost.user as any).email,
                imageUrl: (updatedPost.user as any).profilePic,
                bio: (updatedPost.user as any).bio || ""
            },
            createdAt: (updatedPost as any).createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: (updatedPost as any).updatedAt?.toISOString() || new Date().toISOString()
        };

        res.status(200).json(formattedPost);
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

export const deletePost = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { user } = (req as any) as { user: IUser };

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const deletedPost: IPost | null = await Post.findByIdAndDelete(id);
        if (!deletedPost) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        await User.findByIdAndUpdate(deletedPost.user, {
            $inc: { postCount: -1 }
        });

        res.status(200).json({
            success: true,
            message: "post deleted successfully"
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


export const getSinglePost = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const post: IPost | null = await Post.findById(id)
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .lean();

        if (!post) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        const formattedPost = formatPost(post, post.likes);

        res.status(200).json(formattedPost);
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


export const getPosts = async (req: Request, res: Response) => {
    try {
        const { page = 0, limit = 9 } = req.query;
        const skip = Number(page) * Number(limit);

        const posts: IPost[] = await Post.find()
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .sort({ 
                likeCount: -1,  
                createdAt: -1   
            })
            .skip(skip)
            .limit(Number(limit))
            .lean();

        const total = await Post.countDocuments();

        const formattedPosts = posts
            .filter((post: any) => post.user && post.user._id) 
            .map((post: any) => formatPost(post, post.likes));

        res.status(200).json({
            posts: formattedPosts,
            total,
            page: Number(page),
            limit: Number(limit)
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

export const getRecentPosts = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { limit = 20 } = req.query;

        const connections = await Connection.find({
            $or: [
                { fromUserId: user._id, status: ConnectionStatus.ACCEPTED },
                { toUserId: user._id, status: ConnectionStatus.ACCEPTED }
            ]
        }).lean();

        const connectedUserIds = [
            user._id, 
            ...connections.map((conn: any) => 
                conn.fromUserId.toString() === user._id.toString() 
                    ? conn.toUserId 
                    : conn.fromUserId
            )
        ];

        const posts: IPost[] = await Post.find({
            user: { $in: connectedUserIds }
        })
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .sort({ createdAt: -1 })
            .limit(Number(limit))
            .lean();

        const total = await Post.countDocuments({
            user: { $in: connectedUserIds }
        });

        const formattedPosts = posts
            .filter((post: any) => post.user && post.user._id) 
            .map((post: any) => formatPost(post, post.likes));

        res.status(200).json({
            posts: formattedPosts,
            total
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

export const getUserPost = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const posts: IPost[] = await Post.find({ user: id })
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .sort({ createdAt: -1 })
            .lean();

        const total = posts.length;

        const formattedPosts = posts.map((post: any) => formatPost(post, post.likes));

        res.status(200).json({
            posts: formattedPosts,
            total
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

export const searchPosts = async (req: Request, res: Response) => {
    try {
        const { q } = req.query;

        if (!q || typeof q !== 'string') {
            res.status(400).json({
                success: false,
                message: "search query is required"
            });
            return;
        }

        const searchRegex = new RegExp(q, 'i');
        
        const posts: IPost[] = await Post.find({
            $or: [
                { caption: searchRegex },
                { tags: { $in: [searchRegex] } },
                { location: searchRegex }
            ]
        })
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .sort({ createdAt: -1 })
            .lean();

        const total = posts.length;

        const formattedPosts = posts
            .filter((post: any) => post.user && post.user._id)
            .map((post: any) => ({
                id: post._id.toString(),
                caption: post.caption,
                imageUrl: post.imageUrl,
                imageId: post.imageId || post.imageUrl,
                location: post.location || "",
                tags: post.tags || [],
                likes: (post.likes || []).map((like: any) => like?._id?.toString() || like?.toString()).filter(Boolean),
                creator: {
                    id: post.user._id.toString(),
                    name: post.user.name,
                    username: post.user.username,
                    email: post.user.email,
                    imageUrl: post.user.profilePic,
                    bio: post.user.bio || ""
                },
                createdAt: post.createdAt?.toISOString() || new Date().toISOString(),
                updatedAt: post.updatedAt?.toISOString() || new Date().toISOString()
            }));

        res.status(200).json({
            posts: formattedPosts,
            total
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

export const likePost = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { id } = req.params;
        const { likes } = req.body;

        if (!Array.isArray(likes)) {
            res.status(400).json({
                success: false,
                message: "likes must be an array"
            });
            return;
        }

        const likesObjectIds = likes
            .filter((id: string) => Types.ObjectId.isValid(id))
            .map((id: string) => new Types.ObjectId(id));

        const updatedPost = await Post.findByIdAndUpdate(
            id,
            {
                likes: likesObjectIds,
                likeCount: likesObjectIds.length
            },
            { new: true }
        )
            .populate({
                path: "user",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "likes",
                select: "_id"
            })
            .lean();

        if (!updatedPost) {
            res.status(404).json({
                success: false,
                message: "post not found"
            });
            return;
        }

        const postAny = updatedPost as any;
        const formattedPost = {
            id: postAny._id.toString(),
            caption: updatedPost.caption,
            imageUrl: updatedPost.imageUrl,
            imageId: updatedPost.imageId || updatedPost.imageUrl,
            location: updatedPost.location || "",
            tags: updatedPost.tags || [],
            likes: (updatedPost.likes || []).map((like: any) => like?._id?.toString() || like?.toString()).filter(Boolean),
            creator: {
                id: (updatedPost.user as any)._id.toString(),
                name: (updatedPost.user as any).name,
                username: (updatedPost.user as any).username,
                email: (updatedPost.user as any).email,
                imageUrl: (updatedPost.user as any).profilePic,
                bio: (updatedPost.user as any).bio || ""
            },
            createdAt: postAny.createdAt?.toISOString() || new Date().toISOString(),
            updatedAt: postAny.updatedAt?.toISOString() || new Date().toISOString()
        };

        res.status(200).json(formattedPost);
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

export const savePost = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { postId } = req.body;

        if (!postId) {
            res.status(400).json({
                success: false,
                message: "postId is required"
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

        const existingSave = await SavedPost.findOne({
            user: user._id,
            post: postId
        });

        if (existingSave) {
            res.status(200).json({
                id: existingSave._id.toString()
            });
            return;
        }

        const savedPost = await SavedPost.create({
            user: user._id,
            post: postId
        });

        res.status(201).json({
            id: savedPost._id.toString()
        });
        return;

    } catch (error: any) {
        console.log("error: ", error);
        if (error.code === 11000) {
            const existingSave = await SavedPost.findOne({
                user: (req as any).user._id,
                post: req.body.postId
            });
            if (existingSave) {
                res.status(200).json({
                    id: existingSave._id.toString()
                });
                return;
            }
        }
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}

export const deleteSavedPost = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const deletedSave = await SavedPost.findByIdAndDelete(id);
        if (!deletedSave) {
            res.status(404).json({
                success: false,
                message: "saved post not found"
            });
            return;
        }

        res.status(200).json({
            status: "success"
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
