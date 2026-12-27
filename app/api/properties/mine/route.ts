import { NextRequest, NextResponse } from "next/server";
import { getFirebaseAdminAuth } from "@/lib/firebase-admin";
import { getMongoClientPromise } from "@/lib/mongodb";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Sign in to view your listings." }, { status: 401 });

  let uid: string;
  try {
    uid = (await getFirebaseAdminAuth().verifyIdToken(token)).uid;
  } catch (error) {
    if (error instanceof Error && error.message.includes("not configured")) {
      return NextResponse.json({ error: "Firebase server authentication is not configured." }, { status: 503 });
    }
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  try {
    const client = await getMongoClientPromise();
    const collection = client.db(process.env.MONGODB_DB || "rooma").collection("properties");
    const docs = await collection.find({ ownerId: uid }, { projection: { ownerId: 0 } })
      .sort({ createdAt: -1 }).limit(100).toArray();
    return NextResponse.json(docs.map(({ _id, ...property }) => ({ ...property, id: String(_id) })));
  } catch (error) {
    console.error("Could not load the user's rental properties:", error);
    return NextResponse.json({ error: "Could not load your listings. Check the database configuration." }, { status: 503 });
  }
}
