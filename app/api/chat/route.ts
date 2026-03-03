import { NextResponse } from 'next/server';
import { generateText } from '@/src/services/hfService';

export async function POST(req: Request) {
  try {
    const { messages, persona } = await req.json();
    
    if (!process.env.HF_API_KEY) {
      return NextResponse.json({ error: "HF_API_KEY is not configured" }, { status: 500 });
    }

    const text = await generateText(messages, persona);
    return NextResponse.json({ text });
  } catch (error: any) {
    console.error("Chat API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate response" }, { status: 500 });
  }
}
