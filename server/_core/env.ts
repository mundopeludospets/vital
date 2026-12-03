import crypto from "crypto";

const fallbackRuntimeSecret = crypto.randomBytes(32).toString("hex");
if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  console.warn("[Security] WARNING: JWT_SECRET is not set in production. Using ephemeral secret.");
}

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET || fallbackRuntimeSecret,
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};
