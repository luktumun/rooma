import { NextRequest, NextResponse } from "next/server";
import { getMongoClientPromise } from "@/lib/mongodb";
import { getFirebaseAdminAuth } from "@/lib/firebase-admin";

export const runtime = "nodejs";

function propertiesCollection() {
  return getMongoClientPromise().then((client) =>
    client.db(process.env.MONGODB_DB || "rooma").collection("properties")
  );
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const query: Record<string, unknown> = {};
    const search = params.get("search")?.trim();
    const kind = params.get("kind");
    const maxPrice = Number(params.get("maxPrice"));

    if (search) {
      query.$or = [
        { location: { $regex: escapeRegex(search), $options: "i" } },
        { title: { $regex: escapeRegex(search), $options: "i" } },
        { address: { $regex: escapeRegex(search), $options: "i" } }
      ];
    }
    if (kind === "Flat" || kind === "Room") query.kind = kind;
    if (Number.isFinite(maxPrice) && maxPrice > 0) query.price = { $lte: maxPrice };

    const collection = await propertiesCollection();
    const docs = await collection.find(query, { projection: { ownerId: 0 } }).sort({ createdAt: -1 }).limit(100).toArray();
    return NextResponse.json(docs.map(({ _id, ...property }) => ({ ...property, id: String(_id) })));
  } catch (error) {
    console.error("Could not load rental properties:", error);
    return NextResponse.json({ error: "Could not load properties. Check your database configuration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Sign in to publish a property." }, { status: 401 });

    let uid: string;
    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
      uid = decoded.uid;
    } catch (error) {
      if (error instanceof Error && error.message.includes("not configured")) {
        return NextResponse.json({ error: "Firebase server authentication is not configured." }, { status: 503 });
      }
      return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
    }

    const body = await request.json();
    const required = ["title", "kind", "location", "address", "description", "image"];
    if (required.some((key) => typeof body[key] !== "string" || !body[key].trim())) {
      return NextResponse.json({ error: "Fill in all required property details." }, { status: 400 });
    }
    const price = Number(body.price);
    const bedrooms = Number(body.bedrooms);
    const bathrooms = Number(body.bathrooms);
    const area = Number(body.area);
    if (
      !["Flat", "Room"].includes(body.kind) || !Number.isFinite(price) || price <= 0 ||
      !Number.isInteger(bedrooms) || bedrooms < 0 || !Number.isInteger(bathrooms) || bathrooms < 0 ||
      !Number.isFinite(area) || area < 0
    ) {
      return NextResponse.json({ error: "Enter valid property type, rent, and room details." }, { status: 400 });
    }

    let imageUrl: URL;
    try {
      imageUrl = new URL(body.image);
    } catch {
      return NextResponse.json({ error: "Enter a valid photo URL." }, { status: 400 });
    }
    if (!["http:", "https:"].includes(imageUrl.protocol)) {
      return NextResponse.json({ error: "Photo URL must use HTTP or HTTPS." }, { status: 400 });
    }

    const property = {
      title: body.title.trim().slice(0, 100),
      kind: body.kind,
      price,
      location: body.location.trim().slice(0, 100),
      address: body.address.trim().slice(0, 160),
      bedrooms,
      bathrooms,
      area,
      image: imageUrl.toString(),
      description: body.description.trim().slice(0, 1500),
      amenities: Array.isArray(body.amenities)
        ? body.amenities.filter((item: unknown): item is string => typeof item === "string").slice(0, 12)
        : [],
      furnished: Boolean(body.furnished),
      ownerId: uid,
      createdAt: new Date().toISOString()
    };

    const collection = await propertiesCollection();
    const result = await collection.insertOne(property);
    return NextResponse.json({ ...property, id: result.insertedId.toString() }, { status: 201 });
  } catch (error) {
    console.error("Could not publish rental property:", error);
    return NextResponse.json({ error: "Could not publish property. Check your database configuration." }, { status: 503 });
  }
}
