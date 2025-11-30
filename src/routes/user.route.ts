import { Router } from "express";
import userAuth from "../middlewares/userAuth";
import { getProfile, updateProfile, getCurrentUser, getUsers, getLikedPosts, searchUsers } from "../controllers/user.controller";

const userRouter: Router = Router();

userRouter.get('/', getUsers);
userRouter.get('/me', userAuth, getCurrentUser);
userRouter.get('/search', searchUsers);
userRouter.get('/:id/liked-posts', getLikedPosts);
userRouter.put('/:id', userAuth, updateProfile);
userRouter.get('/:id', getProfile);

export default userRouter;