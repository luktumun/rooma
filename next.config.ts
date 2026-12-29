import type { NextConfig } from "next";

const firebaseAuthDomain =
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || "";
const firebaseAuthOrigin = firebaseAuthDomain
  ? /^https?:\/\//i.test(firebaseAuthDomain)
    ? firebaseAuthDomain.replace(/\/+$/, "")
    : `https://${firebaseAuthDomain}`
  : "";
const firebaseAuthProxyDomain =
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_PROXY_DOMAIN ||
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  "";

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  env: {
    NEXT_PUBLIC_FIREBASE_API_KEY:
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "",
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      firebaseAuthDomain,
    NEXT_PUBLIC_FIREBASE_AUTH_PROXY_DOMAIN: firebaseAuthProxyDomain,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "",
    NEXT_PUBLIC_FIREBASE_APP_ID:
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || "",
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || process.env.VITE_FIREBASE_STORAGE_BUCKET || "",
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || ""
  },
  async rewrites() {
    if (!firebaseAuthProxyDomain || !firebaseAuthOrigin) return [];
    return [{
      source: "/__/auth/:path*",
      destination: `${firebaseAuthOrigin}/__/auth/:path*`
    }];
  }
};

export default nextConfig;
