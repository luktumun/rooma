import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getFirebaseAdminAuth } from "@/lib/firebase-admin";
import { getMongoClientPromise } from "@/lib/mongodb";

export const runtime = "nodejs";

async function getOwnerId(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { ok: false as const, response: NextResponse.json({ error: "Sign in to manage listings." }, { status: 401 }) };
  try {
    const { uid } = await getFirebaseAdminAuth().verifyIdToken(token);
    return { ok: true as const, uid };
  } catch (error) {
    if (error instanceof Error && error.message.includes("not configured")) {
      return { ok: false as const, response: NextResponse.json({ error: "Firebase server authentication is not configured." }, { status: 503 }) };
    }
    return { ok: false as const, response: NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 }) };
  }
}

function parseListing(body: Record<string, unknown>) {
  const fields = ["title", "kind", "location", "address", "description", "image"];
  if (fields.some((key) => typeof body[key] !== "string" || !body[key].trim())) return null;

  const price = Number(body.price);
  const bedrooms = Number(body.bedrooms);
  const bathrooms = Number(body.bathrooms);
  const area = Number(body.area);
  if (
    !["Flat", "Room"].includes(String(body.kind)) || !Number.isFinite(price) || price <= 0 ||
    !Number.isInteger(bedrooms) || bedrooms < 0 || !Number.isInteger(bathrooms) || bathrooms < 0 ||
    !Number.isFinite(area) || area < 0
  ) return null;

  let image: URL;
  try {
    image = new URL(String(body.image));
  } catch {
    return null;
  }
  if (image.protocol !== "https:" && image.protocol !== "http:") return null;

  return {
    title: String(body.title).trim().slice(0, 100),
    kind: body.kind,
    price,
    location: String(body.location).trim().slice(0, 100),
    address: String(body.address).trim().slice(0, 160),
    bedrooms,
    bathrooms,
    area,
    image: image.toString(),
    description: String(body.description).trim().slice(0, 1500),
    amenities: Array.isArray(body.amenities)
      ? body.amenities.filter((item: unknown): item is string => typeof item === "string").slice(0, 12)
      : [],
    furnished: Boolean(body.furnished)
  };
}

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const auth = await getOwnerId(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return NextResponse.json({ error: "Submit valid listing details." }, { status: 400 });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return NextResponse.json({ error: "Submit valid listing details." }, { status: 400 });
  }
  const body = parsed as Record<string, unknown>;
  const listing = parseListing(body);
  if (!listing) return NextResponse.json({ error: "Enter valid property details and a valid photo URL." }, { status: 400 });

  try {
    const client = await getMongoClientPromise();
    const collection = client.db(process.env.MONGODB_DB || "rooma").collection("properties");
    const result = await collection.updateOne(
      { _id: new ObjectId(id), ownerId: auth.uid },
      { $set: { ...listing, updatedAt: new Date().toISOString() } }
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    return NextResponse.json({ ...listing, id });
  } catch (error) {
    console.error("Could not update rental property:", error);
    return NextResponse.json({ error: "Could not update this listing." }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const auth = await getOwnerId(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Listing not found." }, { status: 404 });

  try {
    const client = await getMongoClientPromise();
    const collection = client.db(process.env.MONGODB_DB || "rooma").collection("properties");
    const result = await collection.deleteOne({ _id: new ObjectId(id), ownerId: auth.uid });
    if (!result.deletedCount) return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Could not delete rental property:", error);
    return NextResponse.json({ error: "Could not remove this listing." }, { status: 503 });
  }
}
