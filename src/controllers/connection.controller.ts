import { Request, Response } from "express";
import { Document } from "mongoose";
import { IUser, User } from "../models/user";
import { Connection } from "../models/connection";
import { ConnectionStatus } from "../types/connection.types";

// Send connection request
export const sendConnectionRequest = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { toUserId } = req.body;

        if (!toUserId) {
            res.status(400).json({
                success: false,
                message: "toUserId is required"
            });
            return;
        }

        if (user._id.toString() === toUserId) {
            res.status(400).json({
                success: false,
                message: "Cannot send connection request to yourself"
            });
            return;
        }

        // Check if user exists
        const targetUser = await User.findById(toUserId);
        if (!targetUser) {
            res.status(404).json({
                success: false,
                message: "User not found"
            });
            return;
        }

        // Check if connection already exists
        const existingConnection = await Connection.findOne({
            $or: [
                { fromUserId: user._id, toUserId },
                { fromUserId: toUserId, toUserId: user._id }
            ]
        });

        if (existingConnection) {
            if (existingConnection.status === ConnectionStatus.ACCEPTED) {
                res.status(400).json({
                    success: false,
                    message: "Already connected"
                });
                return;
            } else if (existingConnection.status === ConnectionStatus.PENDING) {
                res.status(400).json({
                    success: false,
                    message: "Connection request already pending"
                });
                return;
            }
        }

        // Create connection request (status will be normalized by pre-save hook)
        const connection = await Connection.create({
            fromUserId: user._id,
            toUserId,
            status: ConnectionStatus.PENDING
        });

        res.status(201).json({
            success: true,
            message: "Connection request sent",
            data: {
                id: connection._id.toString(),
                fromUserId: connection.fromUserId.toString(),
                toUserId: connection.toUserId.toString(),
                status: connection.status
            }
        });
        return;

    } catch (error: any) {
        console.log("error: ", error);
        if (error.code === 11000) {
            res.status(400).json({
                success: false,
                message: "Connection request already exists"
            });
            return;
        }
        res.status(500).json({
            success: false,
            message: "internal server error"
        });
        return;
    }
}

// Accept connection request
export const acceptConnectionRequest = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { fromUserId } = req.body;

        if (!fromUserId) {
            res.status(400).json({
                success: false,
                message: "fromUserId is required"
            });
            return;
        }

        // Only allow accepting if the current user is the recipient (toUserId)
        // This prevents users from accepting requests they sent themselves
        const connection = await Connection.findOne({
            fromUserId,
            toUserId: user._id,
            status: ConnectionStatus.PENDING
        });

        if (!connection) {
            res.status(404).json({
                success: false,
                message: "Connection request not found"
            });
            return;
        }

        // Update status to accepted
        connection.status = ConnectionStatus.ACCEPTED;
        await connection.save();

        // Update friends count for both users
        await Promise.all([
            User.findByIdAndUpdate(fromUserId, { $inc: { friendsCount: 1 } }),
            User.findByIdAndUpdate(user._id, { $inc: { friendsCount: 1 } })
        ]);

        res.status(200).json({
            success: true,
            message: "Connection request accepted",
            data: {
                id: connection._id.toString(),
                fromUserId: connection.fromUserId.toString(),
                toUserId: connection.toUserId.toString(),
                status: connection.status
            }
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

// Reject/Remove connection
export const removeConnection = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { userId } = req.params;

        if (!userId) {
            res.status(400).json({
                success: false,
                message: "userId is required"
            });
            return;
        }

        // Find connection
        const connection = await Connection.findOne({
            $or: [
                { fromUserId: user._id, toUserId: userId },
                { fromUserId: userId, toUserId: user._id }
            ]
        });

        if (!connection) {
            res.status(404).json({
                success: false,
                message: "Connection not found"
            });
            return;
        }

        // If connection was accepted, decrement friends count
        if (connection.status === ConnectionStatus.ACCEPTED) {
            await Promise.all([
                User.findByIdAndUpdate(connection.fromUserId, { $inc: { friendsCount: -1 } }),
                User.findByIdAndUpdate(connection.toUserId, { $inc: { friendsCount: -1 } })
            ]);
        }

        // Delete connection
        await Connection.findByIdAndDelete(connection._id);

        res.status(200).json({
            success: true,
            message: "Connection removed"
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

// Get connection status between current user and another user
export const getConnectionStatus = async (req: Request, res: Response) => {
    try {
        const { user } = (req as any) as { user: IUser };
        const { userId } = req.params;

        if (!userId) {
            res.status(400).json({
                success: false,
                message: "userId is required"
            });
            return;
        }

        if (user._id.toString() === userId) {
            res.status(200).json({
                success: true,
                data: {
                    status: null,
                    isConnected: false,
                    isPending: false
                }
            });
            return;
        }

        // Find connection
        const connection = await Connection.findOne({
            $or: [
                { fromUserId: user._id, toUserId: userId },
                { fromUserId: userId, toUserId: user._id }
            ]
        });

        if (!connection) {
            res.status(200).json({
                success: true,
                data: {
                    status: null,
                    isConnected: false,
                    isPending: false
                }
            });
            return;
        }

        const isConnected = connection.status === ConnectionStatus.ACCEPTED;
        const isPending = connection.status === ConnectionStatus.PENDING;
        const isFromCurrentUser = connection.fromUserId.toString() === user._id.toString();

        res.status(200).json({
            success: true,
            data: {
                status: connection.status,
                isConnected,
                isPending,
                isFromCurrentUser
            }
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

// Get user's connections (accepted)
export const getUserConnections = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;

        if (!userId) {
            res.status(400).json({
                success: false,
                message: "userId is required"
            });
            return;
        }

        // Get accepted connections
        const connections = await Connection.find({
            $or: [
                { fromUserId: userId, status: ConnectionStatus.ACCEPTED },
                { toUserId: userId, status: ConnectionStatus.ACCEPTED }
            ]
        })
            .populate({
                path: "fromUserId",
                select: "name username email profilePic bio"
            })
            .populate({
                path: "toUserId",
                select: "name username email profilePic bio"
            })
            .lean();

        // Format connections to return user objects
        const formattedConnections = connections.map((conn: any) => {
            const isFromUser = conn.fromUserId._id.toString() === userId;
            const connectedUser = isFromUser ? conn.toUserId : conn.fromUserId;
            
            return {
                id: connectedUser._id.toString(),
                name: connectedUser.name,
                username: connectedUser.username,
                email: connectedUser.email,
                imageUrl: connectedUser.profilePic,
                bio: connectedUser.bio || ""
            };
        });

        res.status(200).json({
            success: true,
            data: formattedConnections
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

