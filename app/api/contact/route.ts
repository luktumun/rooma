import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please submit a valid inquiry." }, { status: 400 });
  }

  const { name, email, message, propertyTitle } = body;
  if (
    typeof name !== "string" || !name.trim() || name.length > 100 ||
    typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof message !== "string" || !message.trim() || message.length > 2000 ||
    typeof propertyTitle !== "string" || !propertyTitle.trim()
  ) {
    return NextResponse.json({ error: "Add your name, a valid email, and a short message." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = process.env.CONTACT_EMAIL;
  if (!apiKey || !from || !to) {
    return NextResponse.json({ error: "Email service is not configured. Please try again later." }, { status: 503 });
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: email,
      subject: `Rooma inquiry: ${propertyTitle.slice(0, 120)}`,
      text: `From: ${name.trim()} <${email}>\nProperty: ${propertyTitle.trim()}\n\n${message.trim()}`
    })
  });

  if (!response.ok) {
    console.error("Resend email request failed:", response.status, await response.text());
    return NextResponse.json({ error: "We couldn't send your message. Please try again." }, { status: 502 });
  }

  return NextResponse.json({ success: true });
}
