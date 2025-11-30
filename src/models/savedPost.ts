import mongoose, { Document, Types } from "mongoose";

export interface ISavedPost extends Document {
    _id: Types.ObjectId;
    user: Types.ObjectId;
    post: Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
}

const savedPostSchema = new mongoose.Schema<ISavedPost>(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        post: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Post",
            required: true,
        }
    },
    { timestamps: true }
);

savedPostSchema.index({ user: 1, post: 1 }, { unique: true });

export const SavedPost = mongoose.model<ISavedPost>("SavedPost", savedPostSchema);

