import mongoose, { Types, Document } from "mongoose";

export interface IPost extends Document {
    _id: Types.ObjectId;
    caption: string;
    date: Date;
    user: Types.ObjectId;
    imageUrl: string; 
    imageUrls: string[]; 
    imageId: string;
    imageIds: string[]; 
    location?: string;
    tags: string[];
    likes: Types.ObjectId[];
    commentCount: number;
    likeCount: number;
    createdAt?: Date;
    updatedAt?: Date;
}

const postSchema = new mongoose.Schema<IPost>(
    {
        caption: {
            type: String,
            minLength: 1,
            maxLength: 255,
            required: true,
        },
        date: {
            type: Date,
            default: new Date()
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        imageUrl: {
            type: String,
            default: "",
        },
        imageUrls: {
            type: [String],
            default: [],
        },
        imageId: {
            type: String,
            default: "",
        },
        imageIds: {
            type: [String],
            default: [],
        },
        location: {
            type: String,
            default: "",
        },
        tags: {
            type: [String],
            default: []
        },
        likes: {
            type: [mongoose.Schema.Types.ObjectId],
            ref: "User",
            default: []
        },
        commentCount: {
            type: Number,
            default: 0,
        },
        likeCount: {
            type: Number,
            default: 0,
        }
    },
    { timestamps: true }
);

postSchema.index({ date: -1 });

export const Post = mongoose.model("Post", postSchema);