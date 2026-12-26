import "dotenv/config";

const requiredVariables = [
  "MONGODB_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "CSRF_SECRET",
];

const validateEnvironment = () => {
  const missingVariables = requiredVariables.filter(
    (variable) => !process.env[variable],
  );

  if (missingVariables.length > 0) {
    console.error(
      "Missing required environment variables:",
      missingVariables.join(", "),
    );

    process.exit(1);
  }

  if (process.env.JWT_ACCESS_SECRET === process.env.JWT_REFRESH_SECRET) {
    console.error(
      "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different.",
    );

    process.exit(1);
  }

  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
    console.error("CLIENT_URL is required in production.");

    process.exit(1);
  }

  console.log("Environment configuration validated.");
};

export default validateEnvironment;
