import { Router } from "express";
import userAuth from "../middlewares/userAuth";
import { upload } from "../middlewares/multer";
import { 
    addCommentOnPost, 
    replyComment, 
    getCommentsOnPost, 
    getReplies, 
    deleteComment 
} from "../controllers/comment.controller";

const commentRouter: Router = Router();

// Get comments on a post (must be before /:commentId routes)
commentRouter.get('/post/:postId', getCommentsOnPost);
commentRouter.get('/:commentId/replies', getReplies);

// Add comment to post
commentRouter.post('/post/:postId', userAuth, upload.single("file"), addCommentOnPost);

// Reply to comment
commentRouter.post('/:commentId/reply', userAuth, upload.single("file"), replyComment);

// Delete comment
commentRouter.delete('/:commentId', userAuth, deleteComment);

export default commentRouter;