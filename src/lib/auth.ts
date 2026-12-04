import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { generateUniqueMateId } from "@/lib/mateId";
import { getOrCreateFallbackUser } from "@/lib/devFallbackStore";

const DEMO_EMAIL = (process.env.DEMO_USER_EMAIL || "xyz223@gmail.com")
  .toLowerCase()
  .trim();
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || "xyz223@";

const googleClientId = (
  process.env.GOOGLE_CLIENT_ID ||
  process.env.AUTH_GOOGLE_ID ||
  ""
).trim();
const googleClientSecret = (
  process.env.GOOGLE_CLIENT_SECRET ||
  process.env.AUTH_GOOGLE_SECRET ||
  ""
).trim();

export const hasGoogleOAuthConfigured = Boolean(
  googleClientId &&
    googleClientSecret &&
    !googleClientId.startsWith("your-google") &&
    !googleClientId.includes("your-google-client-id")
);

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    }),
    CredentialsProvider({
      id: "credentials",
      name: "Meet-O-Mania Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = (credentials?.email ?? "").toLowerCase().trim();
        const password = credentials?.password ?? "";

        if (!email || !password) {
          return null;
        }

        if (email !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
          return null;
        }

        // Try persisting demo user to MongoDB first; fall back cleanly if MongoDB is unavailable
        try {
          await connectDB();
          let dbUser = await User.findOne({ email });
          if (!dbUser) {
            const mateId = await generateUniqueMateId(async (candidate) => {
              const found = await User.exists({ mateId: candidate });
              return Boolean(found);
            });
            dbUser = await User.create({
              googleId: `demo-${email}`,
              email,
              name: "Meet-O-Mania Scholar",
              avatar: "",
              mateId,
            });
          }
          return {
            id: dbUser._id.toString(),
            email: dbUser.email,
            name: dbUser.name,
            image: dbUser.avatar || "",
            mateId: dbUser.mateId,
          };
        } catch (err) {
          console.warn(
            "[NextAuth credentials] MongoDB unavailable, using in-memory demo profile:",
            err instanceof Error ? err.message : err
          );
          const fallback = await getOrCreateFallbackUser(email, "Meet-O-Mania Scholar");
          return {
            id: fallback.id,
            email: fallback.email,
            name: fallback.name,
            image: fallback.avatar,
            mateId: fallback.mateId,
          };
        }
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "credentials") {
        return true;
      }

      if (account?.provider !== "google") {
        return false;
      }

      try {
        await connectDB();
        const googleId = account.providerAccountId;
        const email = (user.email ?? "").toLowerCase().trim();
        if (!email || !googleId) {
          return false;
        }

        const existingUser = await User.findOne({
          $or: [{ googleId }, { email }],
        });

        if (existingUser) {
          let changed = false;
          if (!existingUser.googleId) {
            existingUser.googleId = googleId;
            changed = true;
          }
          if (user.name && existingUser.name !== user.name) {
            existingUser.name = user.name;
            changed = true;
          }
          if (user.image && existingUser.avatar !== user.image) {
            existingUser.avatar = user.image;
            changed = true;
          }
          if (!existingUser.mateId) {
            existingUser.mateId = await generateUniqueMateId(async (candidate) => {
              const found = await User.exists({ mateId: candidate });
              return Boolean(found);
            });
            changed = true;
          }
          if (changed) {
            await existingUser.save();
          }
          return true;
        }

        const mateId = await generateUniqueMateId(async (candidate) => {
          const found = await User.exists({ mateId: candidate });
          return Boolean(found);
        });

        await User.create({
          googleId,
          email,
          name: user.name || email.split("@")[0] || "Meet-O-Mania Scholar",
          avatar: user.image || "",
          mateId,
        });

        return true;
      } catch (error) {
        console.error("[NextAuth signIn] Failed to persist user:", error);
        return false;
      }
    },

    async jwt({ token, user, account }) {
      if (user) {
        const customUser = user as unknown as {
          id?: string;
          mateId?: string;
          image?: string;
          name?: string;
          email?: string;
        };
        if (customUser.id) token.userId = customUser.id;
        if (customUser.mateId) token.mateId = customUser.mateId;
        if (customUser.image) token.avatar = customUser.image;
        if (customUser.name) token.name = customUser.name;
      }

      if (account || !token.mateId || !token.userId) {
        try {
          await connectDB();
          const email = (user?.email ?? token.email ?? "").toLowerCase().trim();
          const dbUser = email ? await User.findOne({ email }).lean() : null;
          if (dbUser) {
            token.userId = dbUser._id.toString();
            token.mateId = dbUser.mateId;
            token.avatar = dbUser.avatar || (token.picture as string) || "";
            token.name = dbUser.name;
          }
        } catch {
          // Keep credentials-hydrated token if MongoDB is unavailable
          if (!token.mateId && token.email) {
            const fallback = await getOrCreateFallbackUser(token.email);
            token.userId = fallback.id;
            token.mateId = fallback.mateId;
            token.name = fallback.name;
          }
        }
      }
      return token;
    },

    async redirect({ url, baseUrl }) {
      if (url.startsWith("/") && !url.startsWith("//")) {
        return `${baseUrl}${url}`;
      }
      try {
        if (new URL(url).origin === baseUrl) {
          return url;
        }
      } catch {
        // Invalid URL -> default to /dashboard
      }
      return `${baseUrl}/dashboard`;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId ?? "";
        session.user.mateId = token.mateId ?? "";
        session.user.avatar = token.avatar ?? session.user.image ?? "";
        session.user.name = token.name ?? session.user.name ?? "Student";
      }
      return session;
    },
  },
  secret:
    process.env.NEXTAUTH_SECRET || "meetomania-local-dev-secret-replace-in-env",
};
