import 'dotenv/config'
import express, { Express, Request, Response, NextFunction } from 'express'
import cors from 'cors'
import compression from 'compression';
import cookieParser from 'cookie-parser'
import connectDB from './config/connectDB';
import router from './router';

const app: Express = express();

app.use(cors({
    origin: "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    exposedHeaders: ["Content-Type"]
}));

app.options('*', (req: Request, res: Response) => {
    res.header('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.status(200).end();
});

app.use((req: Request, res: Response, next: NextFunction) => {
    res.header('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    next();
});

app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api', router);

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (err) {
        console.error("Error:", err);
        res.header('Access-Control-Allow-Origin', process.env.FRONTEND_URL || "http://localhost:5173");
        res.header('Access-Control-Allow-Credentials', 'true');
        
        return res.status(err.status || 500).json({
            success: false,
            message: err.message || "Internal server error"
        });
    }
    next();
});


connectDB()
    .then(() => {
        const PORT = process.env.PORT || 5000;
        app.listen(PORT, () => {
            console.log(`app is listening on port ${PORT}`);
        })
    })
    .catch((error) => {
        console.error("Failed to connect to database:", error);
    })