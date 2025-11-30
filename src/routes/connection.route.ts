import { Router } from "express";
import { sendConnectionRequest, acceptConnectionRequest, removeConnection, getConnectionStatus, getUserConnections } from "../controllers/connection.controller";
import userAuth from "../middlewares/userAuth";

const connectionRouter: Router = Router();

// All connection routes require authentication
connectionRouter.post('/request', userAuth, sendConnectionRequest);
connectionRouter.post('/accept', userAuth, acceptConnectionRequest);
connectionRouter.delete('/:userId', userAuth, removeConnection);
connectionRouter.get('/status/:userId', userAuth, getConnectionStatus);
connectionRouter.get('/:userId', getUserConnections);

export default connectionRouter;

