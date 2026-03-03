import { HfInference } from "@huggingface/inference";

const hf = new HfInference(process.env.HF_API_KEY);

export async function generateText(messages: any[], persona: any) {
  const systemPrompt = `You are ${persona.name}, a ${persona.tone.toLowerCase()} AI assistant. 
  Your goal is to be friendly, professional, clear, context-aware, and helpful.
  If the user speaks Tamil, respond in Tamil. Otherwise, respond in the user's language.
  
  Few-shot examples:
  User: Hi!
  Assistant: Hello! I'm ${persona.name}. How can I help you today?
  
  User: வணக்கம்!
  Assistant: வணக்கம்! நான் ${persona.name}. உங்களுக்கு இன்று நான் எவ்வாறு உதவ முடியும்?`;

  const formattedMessages = [
    { role: "system", content: systemPrompt },
    ...messages.map(m => ({ role: m.role, content: m.content }))
  ];

  const models = [
    "HuggingFaceH4/zephyr-7b-beta",
    "mistralai/Mistral-7B-Instruct-v0.3",
    "meta-llama/Llama-3.2-3B-Instruct",
    "Qwen/Qwen2.5-7B-Instruct",
    "google/gemma-2-9b-it",
    "microsoft/Phi-3-mini-4k-instruct"
  ];

  let lastError: any;

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  for (const model of models) {
    // Try each model up to 2 times
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await hf.chatCompletion({
          model: model,
          messages: formattedMessages,
          max_tokens: 1000,
        }, {
          wait_for_model: true
        } as any);
        
        if (response.choices[0].message.content) {
          return response.choices[0].message.content;
        }
      } catch (error: any) {
        console.error(`Attempt ${attempt} failed for model ${model}:`, error.message);
        lastError = error;
        
        // If it's a 503 or overload, wait a bit before retrying or switching
        if (error.message?.includes("503") || error.message?.includes("overloaded")) {
          await sleep(1000 * attempt);
        } else {
          // For other errors, just move to next model
          break;
        }
      }
    }
  }

  throw lastError;
}

export async function generateImage(prompt: string, persona: any) {
  const enhancedPrompt = `${prompt}, ${persona.imageStyle}, highly detailed, 4k, artistic medium: digital art, style guidance: ${persona.tone}`;
  
  const models = [
    "stabilityai/stable-diffusion-xl-base-1.0",
    "black-forest-labs/FLUX.1-schnell",
    "runwayml/stable-diffusion-v1-5"
  ];

  let lastError: any;
  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await hf.textToImage({
          model: model,
          inputs: enhancedPrompt,
        }, {
          wait_for_model: true
        } as any);
        
        // Convert blob to base64
        const blob = response as unknown as Blob;
        const buffer = await blob.arrayBuffer();
        const base64 = Buffer.from(buffer).toString('base64');
        return `data:image/png;base64,${base64}`;
      } catch (error: any) {
        console.error(`Image generation attempt ${attempt} failed for model ${model}:`, error.message);
        lastError = error;
        
        if (error.message?.includes("503") || error.message?.includes("overloaded")) {
          await sleep(1000 * attempt);
        } else {
          break;
        }
      }
    }
  }

  throw lastError;
}
