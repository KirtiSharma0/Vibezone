import { Request, Response } from 'express'
import { IUser, User } from '../models/user';
import { pick } from 'lodash';
import { Post } from '../models/post';
import { SavedPost } from '../models/savedPost';
import { Types } from 'mongoose';
import { Connection } from '../models/connection';
import { ConnectionStatus } from '../types/connection.types';

export const getUsers = async (req: Request, res: Response) => {
    try {
        const { limit = 10 } = req.query;

        const users = await User.find()
            .select("name username email profilePic bio postCount")
            .sort({ postCount: -1 })
            .limit(Number(limit))
            .lean();

        const formattedUsers = users.map((user: any) => ({
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            imageUrl: user.profilePic,
            bio: user.bio || ""
        }));

        res.status(200).json({
            users: formattedUsers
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

export const searchUsers = async (req: Request, res: Response) => {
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
        
        const users = await User.find({
            $or: [
                { name: searchRegex },
                { username: searchRegex },
                { email: searchRegex }
            ]
        })
            .select("name username email profilePic bio postCount")
            .sort({ postCount: -1 })
            .limit(20)
            .lean();

        const formattedUsers = users.map((user: any) => ({
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            imageUrl: user.profilePic,
            bio: user.bio || ""
        }));

        res.status(200).json({
            users: formattedUsers,
            total: formattedUsers.length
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

export const getCurrentUser = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };

        const userPosts = await Post.find({ user: user._id })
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

        const formattedPosts = userPosts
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

        const savedPosts = await SavedPost.find({ user: user._id })
            .populate({
                path: "post",
                populate: [
                    {
                        path: "user",
                        select: "name username email profilePic bio"
                    },
                    {
                        path: "likes",
                        select: "_id"
                    }
                ]
            })
            .sort({ createdAt: -1 })
            .lean();

        const formattedSavedPosts = savedPosts
            .filter((saved: any) => saved.post && saved.post.user)
            .map((saved: any) => ({
                id: saved._id.toString(),
                post: {
                    id: saved.post._id.toString(),
                    caption: saved.post.caption,
                    imageUrl: saved.post.imageUrl,
                    imageId: saved.post.imageId || saved.post.imageUrl,
                    location: saved.post.location || "",
                    tags: saved.post.tags || [],
                    likes: (saved.post.likes || []).map((like: any) => like?._id?.toString() || like?.toString()).filter(Boolean),
                    creator: {
                        id: saved.post.user._id.toString(),
                        name: saved.post.user.name,
                        username: saved.post.user.username,
                        email: saved.post.user.email,
                        imageUrl: saved.post.user.profilePic,
                        bio: saved.post.user.bio || ""
                    },
                    createdAt: saved.post.createdAt?.toISOString() || new Date().toISOString(),
                    updatedAt: saved.post.updatedAt?.toISOString() || new Date().toISOString()
                },
                user: {
                    id: user._id.toString(),
                    name: user.name,
                    username: user.username,
                    email: user.email,
                    imageUrl: user.profilePic,
                    bio: user.bio || ""
                },
                createdAt: saved.createdAt?.toISOString() || new Date().toISOString()
            }));

        res.status(200).json({
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            imageUrl: user.profilePic,
            bio: user.bio || "",
            posts: formattedPosts,
            save: formattedSavedPosts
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

export const getProfile = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }
        
        const user: IUser | null = await User.findById(id)
            .select("name username email profilePic bio friendsCount postCount")
            .lean();

        if (!user) {
            res.status(404).json({
                success: false,
                message: 'user not found'
            });
            return;
        }

        const connectionsCount = await Connection.countDocuments({
            $or: [
                { fromUserId: (user as any)._id, status: ConnectionStatus.ACCEPTED },
                { toUserId: (user as any)._id, status: ConnectionStatus.ACCEPTED }
            ]
        });

        const userPosts = await Post.find({ user: (user as any)._id })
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

        const formattedPosts = userPosts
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

        const formattedUser = {
            id: (user as any)._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            imageUrl: user.profilePic,
            bio: user.bio || "",
            connectionsCount,
            posts: formattedPosts
        };

        res.status(200).json(formattedUser);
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

export const getLikedPosts = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({
                success: false,
                message: "id not present"
            });
            return;
        }

        const userIdObjectId = new Types.ObjectId(id);
        const likedPosts = await Post.find({
            likes: userIdObjectId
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

        const formattedPosts = likedPosts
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
            total: formattedPosts.length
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


export const updateProfile = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { user } = (req as any) as { user: IUser };
        const { name, bio, imageUrl, imageId } = req.body;

        if (user._id.toString() !== id) {
            res.status(403).json({
                success: false,
                message: "You can only update your own profile"
            });
            return;
        }

        const updates: any = {};
        if (name !== undefined) {
            updates.name = name;
        }
        if (bio !== undefined) {
            updates.bio = bio;
        }
        if (imageUrl !== undefined) {
            updates.profilePic = imageUrl;
        }

        const updatedUser = await User.findByIdAndUpdate(
            id,
            updates,
            {
                new: true,
                runValidators: true
            }
        )
            .select("name username email profilePic bio friendsCount postCount")
            .lean();

        if (!updatedUser) {
            res.status(404).json({
                success: false,
                message: "user not found"
            });
            return;
        }

        const connectionsCount = await Connection.countDocuments({
            $or: [
                { fromUserId: (updatedUser as any)._id, status: ConnectionStatus.ACCEPTED },
                { toUserId: (updatedUser as any)._id, status: ConnectionStatus.ACCEPTED }
            ]
        });

        const formattedUser = {
            id: (updatedUser as any)._id.toString(),
            name: updatedUser.name,
            username: updatedUser.username,
            email: updatedUser.email,
            imageUrl: updatedUser.profilePic,
            bio: updatedUser.bio || "",
            connectionsCount
        };

        res.status(200).json(formattedUser);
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


