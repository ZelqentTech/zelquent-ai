import { NextResponse } from 'next/server';
import { generateImage } from '@/src/services/hfService';

export async function POST(req: Request) {
  try {
    const { prompt, persona } = await req.json();
    
    if (!process.env.HF_API_KEY) {
      return NextResponse.json({ error: "HF_API_KEY is not configured" }, { status: 500 });
    }

    const imageUrl = await generateImage(prompt, persona);
    return NextResponse.json({ imageUrl });
  } catch (error: any) {
    console.error("Image API Error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate image" }, { status: 500 });
  }
}
