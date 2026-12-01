import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { appUrl, sendEmail } from "@/lib/email";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000";
const secret = process.env.BETTER_AUTH_SECRET;

if (!secret && process.env.NODE_ENV === "production") {
  throw new Error("BETTER_AUTH_SECRET is required in production");
}

const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  };
}
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  };
}

export const auth = betterAuth({
  appName: "Novara",
  baseURL,
  secret: secret ?? "local-development-only-secret-change-before-deploy",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  trustedOrigins: [baseURL],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Novara password",
        text: `Use this link within one hour: ${url}`,
        html: `<p>Use this link within one hour to reset your Novara password.</p><p><a href="${url}">Reset password</a></p>`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your Novara email",
        text: `Verify your email: ${url}`,
        html: `<p>Welcome to Novara. Verify your email to finish setting up your account.</p><p><a href="${url}">Verify email</a></p>`,
      });
    },
  },
  socialProviders,
  accountLinking: {
    enabled: true,
    disableImplicitLinking: true,
    trustedProviders: [],
    allowDifferentEmails: false,
    requireLocalEmailVerified: true,
  },
  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        await sendEmail({
          to: user.email,
          subject: "Confirm your Novara email change",
          text: "Confirm that you want to change this account from " + user.email + " to " + newEmail + ". If you did not ask for this, ignore this message and your email stays the same. Confirm within one hour: " + url,
          html: "<p>Confirm that you want to change this account from <strong>" + user.email + "</strong> to <strong>" + newEmail + "</strong>.</p><p>If you did not ask for this, ignore this message and your email stays the same.</p><p><a href=\"" + url + "\">Confirm the change</a></p>",
        });
      },
    },
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "student", input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          await db.insert(schema.profile).values({ userId: createdUser.id }).onConflictDoNothing();
          await db.insert(schema.consent).values({
            userId: createdUser.id,
            kind: "privacy",
            policyVersion: "2026-11-30",
          });
        },
      },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: process.env.NODE_ENV === "production" ? 10 : 20 },
    },
  },
  advanced: {
    useSecureCookies: (process.env.BETTER_AUTH_URL ?? "").startsWith("https://"),
  },
  plugins: [nextCookies()],
});

export { appUrl };