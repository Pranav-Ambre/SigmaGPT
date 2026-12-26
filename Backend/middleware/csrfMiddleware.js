import { doubleCsrf } from "csrf-csrf";

const isProduction = process.env.NODE_ENV === "production";

const { generateCsrfToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => {
    if (!process.env.CSRF_SECRET) {
      throw new Error("CSRF_SECRET is missing");
    }

    return process.env.CSRF_SECRET;
  },

  // Stable identifier for this browser client.
  // The signed double-submit cookie provides token integrity.
  getSessionIdentifier: (req) => req.cookies?.csrfClientId || "",

  cookieName: "csrfSecret",

  cookieOptions: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "strict",
    path: "/",
  },

  size: 64,

  ignoredMethods: ["GET", "HEAD", "OPTIONS"],

  getCsrfTokenFromRequest: (req) => req.headers["x-csrf-token"],
});

export { generateCsrfToken, doubleCsrfProtection };
