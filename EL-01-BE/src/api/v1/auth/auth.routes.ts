import { type Request, type Response, Router } from "express";
import passport from "passport";
import config from "../../../config/env";
import { generateToken } from "../../../utils/jwt.utils";
import { User, type UserDocument } from "../users/users.model";

const router = Router();

// Google OAuth routes
router.get(
        "/google",
        passport.authenticate("google", { scope: ["profile", "email"] }),
);

router.get(
        "/google/callback",
        passport.authenticate("google", { session: false }),
        (req: Request, res: Response) => {
                try {
                        const user = req.user as UserDocument;

                        if (!user) {
                                res.status(401).json({
                                        error: "Authentication failed",
                                });
                                return;
                        }

                        // Generate JWT token
                        const token = generateToken({ id: user._id });

                        // Redirect to frontend with token
                        const redirectUrl = new URL(
                                config.GOOGLE_CALLBACK_URL ||
                                        "http://localhost:3000/api/v1/auth/google/callback",
                        );
                        redirectUrl.searchParams.set("token", token);
                        redirectUrl.searchParams.set(
                                "user",
                                JSON.stringify({
                                        id: user._id,
                                        username: user.username,
                                        name: user.name,
                                        email: user.email,
                                        typeAccount: user.typeAccount,
                                        authProvider: user.authProvider,
                                }),
                        );

                        res.redirect(redirectUrl.toString());
                } catch (error) {
                        console.error("Google OAuth callback error:", error);
                        res.status(500).json({
                                error: "Authentication failed",
                        });
                }
        },
);

// Get current user info
router.get("/me", async (req: Request, res: Response) => {
        try {
                const authHeader = req.headers.authorization;
                const token = authHeader?.split(" ")[1];

                if (!token) {
                        res.status(401).json({
                                error: "Access token required",
                        });
                        return;
                }

                const { verifyToken } = await import(
                        "../../../utils/jwt.utils"
                );
                const decoded = verifyToken(token) as { id: string };

                const user = await User.findById(decoded.id).select(
                        "-password",
                );

                if (!user) {
                        res.status(401).json({ error: "Invalid token" });
                        return;
                }

                res.json({
                        user: {
                                id: user._id,
                                username: user.username,
                                name: user.name,
                                email: user.email,
                                typeAccount: user.typeAccount,
                                authProvider: user.authProvider,
                                googleProfile: user.googleProfile,
                        },
                });
        } catch (error) {
                console.error("Get user info error:", error);
                res.status(500).json({ error: "Internal server error" });
        }
});

export default router;
