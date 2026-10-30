import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { User, type UserDocument } from "../api/v1/users/users.model";
import config from "./env";

// Configure Google OAuth Strategy
passport.use(
        new GoogleStrategy(
                {
                        clientID: config.GOOGLE_CLIENT_ID || "",
                        clientSecret: config.GOOGLE_CLIENT_SECRET || "",
                        callbackURL:
                                config.GOOGLE_CALLBACK_URL ||
                                "http://localhost:3000/api/v1/auth/google/callback",
                        scope: ["profile", "email"],
                },
                async (_accessToken, _refreshToken, profile, done) => {
                        try {
                                // Check if user already exists
                                let user = await User.findOne({
                                        googleId: profile.id,
                                });

                                if (!user) {
                                        // Check if user exists with the same email
                                        const email =
                                                profile.emails?.[0]?.value;
                                        if (email) {
                                                user = await User.findOne({
                                                        email,
                                                });

                                                if (user) {
                                                        // Link existing account with Google
                                                        user.googleId =
                                                                profile.id;
                                                        user.googleProfile = {
                                                                id: profile.id,
                                                                displayName:
                                                                        profile.displayName,
                                                                emails:
                                                                        profile.emails ||
                                                                        [],
                                                                photos:
                                                                        profile.photos ||
                                                                        [],
                                                        };
                                                        user.authProvider =
                                                                "google";
                                                        await user.save();
                                                }
                                        }

                                        if (!user) {
                                                // Create new user
                                                const username = `google_${profile.id}`;
                                                const name =
                                                        profile.displayName ||
                                                        "Google User";
                                                const email =
                                                        profile.emails?.[0]
                                                                ?.value || "";

                                                // Generate a random password for Google users
                                                const randomPassword =
                                                        Math.random()
                                                                .toString(36)
                                                                .slice(-10);

                                                user = new User({
                                                        username,
                                                        name,
                                                        email,
                                                        password: randomPassword, // Will be hashed by pre-save hook
                                                        phone: "", // Will need to be filled later
                                                        googleId: profile.id,
                                                        googleProfile: {
                                                                id: profile.id,
                                                                displayName:
                                                                        profile.displayName,
                                                                emails:
                                                                        profile.emails ||
                                                                        [],
                                                                photos:
                                                                        profile.photos ||
                                                                        [],
                                                        },
                                                        authProvider: "google",
                                                });

                                                await user.save();
                                        }
                                }

                                // Update last login
                                user.lastLogin = new Date();
                                await user.save();

                                return done(null, user);
                        } catch (error) {
                                return done(error as Error);
                        }
                },
        ),
);

// Serialize user for session
passport.serializeUser((user: Express.User, done) => {
        done(null, (user as UserDocument)._id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
        try {
                const user = await User.findById(id);
                done(null, user);
        } catch (error) {
                done(error);
        }
});

export default passport;
