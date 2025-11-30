import { Router } from "express";
import { signUp, signIn, logout } from "../controllers/auth.controller";
import { getCurrentUser } from "../controllers/user.controller";
import userAuth from "../middlewares/userAuth";

const authRouter: Router = Router();

authRouter.post('/signup', signUp);
authRouter.post('/signin', signIn);
authRouter.post('/logout', logout);
authRouter.get('/me', userAuth, getCurrentUser);

export default authRouter;