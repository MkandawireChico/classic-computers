import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      chatbotRoute: "online",
      providerKeyConfigured: Boolean(process.env.GROQ_API_KEY?.trim()),
    },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
