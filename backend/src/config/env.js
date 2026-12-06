import dotenv from "dotenv";

dotenv.config();

const parsedPort = Number.parseInt(process.env.PORT || "5000", 10);

export const env = {
  port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  mongodbUri: process.env.MONGODB_URI || "",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1d",
};

export function hasConfiguredMongoUri() {
  return (
    Boolean(env.mongodbUri) &&
    !env.mongodbUri.includes("<username>") &&
    !env.mongodbUri.includes("<password>")
  );
}
