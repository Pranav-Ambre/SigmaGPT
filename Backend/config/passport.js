import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

passport.use(
  new LocalStrategy(
    {
      usernameField: "email",
      passwordField: "password",
      session: false,
    },
    async (email, password, done) => {
      try {
        // Find user and explicitly retrieve password hash
        const user = await User.findOne({
          email: email.toLowerCase().trim(),
        }).select("+password");

        if (!user) {
          return done(null, false, {
            message: "Invalid email or password",
          });
        }

        // Compare entered password with stored hash
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
          return done(null, false, {
            message: "Invalid email or password",
          });
        }

        // Remove password before returning user
        const authenticatedUser = user.toObject();
        delete authenticatedUser.password;

        return done(null, authenticatedUser);
      } catch (error) {
        return done(error);
      }
    },
  ),
);

export default passport;
