import crypto from "crypto";

const isProduction = process.env.NODE_ENV === "production";

const csrfClientIdentifier = (req, res, next) => {
  let clientId = req.cookies?.csrfClientId;

  if (!clientId) {
    clientId = crypto.randomUUID();

    res.cookie("csrfClientId", clientId, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "strict",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // Make it available to the current request too.
    req.cookies.csrfClientId = clientId;
  }

  next();
};

export default csrfClientIdentifier;
