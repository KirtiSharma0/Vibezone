import mongoose, { Schema, Document, Model } from "mongoose";

export interface IComment extends Document {
  user: mongoose.Types.ObjectId;
  post: mongoose.Types.ObjectId;
  text: string;
  parentComment?: mongoose.Types.ObjectId;
  mediaUrl?: string;
  replyCount: Number;
  likeCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema: Schema<IComment> = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    text: { type: String, required: true, trim: true },
    parentComment: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    mediaUrl: { type: String },
    likeCount: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

const Comment: Model<IComment> = mongoose.model<IComment>("Comment", CommentSchema);

export default Comment;
