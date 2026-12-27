import { v2 as cloudinary } from "cloudinary";
import { NextRequest, NextResponse } from "next/server";
import { getFirebaseAdminAuth } from "@/lib/firebase-admin";

export const runtime = "nodejs";

const maxFileSize = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function matchesFileType(buffer: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/webp") {
    return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

function getProviderStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("error" in error)) return undefined;
  const detail = error.error;
  if (!detail || typeof detail !== "object" || !("http_code" in detail)) return undefined;
  const status = Number(detail.http_code);
  return Number.isInteger(status) ? status : undefined;
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxFileSize + 64 * 1024) {
    return NextResponse.json({ error: "Choose an image smaller than 5 MB." }, { status: 413 });
  }

  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Sign in before uploading a photo." }, { status: 401 });

  try {
    await getFirebaseAdminAuth().verifyIdToken(token);
  } catch (error) {
    if (error instanceof Error && error.message.includes("not configured")) {
      return NextResponse.json({ error: "Firebase server authentication is not configured." }, { status: 503 });
    }
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return NextResponse.json({ error: "Photo uploads are not configured. Add Cloudinary credentials to .env." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
  }
  if (!allowedTypes.has(file.type)) {
    return NextResponse.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 415 });
  }
  if (file.size === 0 || file.size > maxFileSize) {
    return NextResponse.json({ error: "Choose an image smaller than 5 MB." }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesFileType(buffer, file.type)) {
    return NextResponse.json({ error: "The selected file is not a valid image." }, { status: 415 });
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true
  });

  try {
    const uploaded = await cloudinary.uploader.upload(
      `data:${file.type};base64,${buffer.toString("base64")}`,
      { folder: "rooma/listings", resource_type: "image" }
    );
    return NextResponse.json({ url: uploaded.secure_url });
  } catch (error) {
    const status = getProviderStatus(error);
    console.error("Cloudinary photo upload failed. Provider status:", status ?? "unknown");
    if (status === 401 || status === 403) {
      return NextResponse.json({
        error: "Cloudinary rejected the credentials. Verify the cloud name, API key, and API secret in .env, then restart the app."
      }, { status: 502 });
    }
    return NextResponse.json({ error: "Photo upload failed. Please try again." }, { status: 502 });
  }
}
