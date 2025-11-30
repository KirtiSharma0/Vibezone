import { Router } from "express";
import { createPost, deletePost, updatePost, getSinglePost, getPosts, getRecentPosts, getUserPost, uploadFile, searchPosts, likePost, savePost, deleteSavedPost } from "../controllers/post.controller";
import userAuth from "../middlewares/userAuth";
import { upload } from "../middlewares/multer";

const postRouter: Router = Router();

postRouter.post('/upload', userAuth, upload.single("file"), uploadFile);
postRouter.post('/save', userAuth, savePost);
postRouter.delete('/save/:id', userAuth, deleteSavedPost);
postRouter.get('/recent', userAuth, getRecentPosts);
postRouter.get('/search', searchPosts);
postRouter.get('/user/:id', getUserPost);
postRouter.get('/', getPosts); 
postRouter.post('/', userAuth, createPost);
postRouter.put('/:id/like', userAuth, likePost);
postRouter.put('/:id', userAuth, updatePost);
postRouter.get('/:id', getSinglePost);
postRouter.delete('/:id', userAuth, deletePost);

export default postRouter;