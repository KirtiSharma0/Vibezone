import mongoose, { Model, Schema, Types } from "mongoose";

export interface ILike extends Document {
    target: Types.ObjectId,
    user: Types.ObjectId,
    createdAt: Date,
    updatedAt: Date
}

const likeSchema: Schema<ILike> = new Schema({
    target: {
        type: Schema.Types.ObjectId,
        required: true
    },

    user: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, { timestamps: true });

likeSchema.index({ target: 1, user: 1 }, { unique: true });

export const Like: Model<ILike> = mongoose.model<ILike>("Like", likeSchema);