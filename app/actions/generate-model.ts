"use server";

import { fal } from "@fal-ai/client";

export async function generateModelAction(imageDataUri: string): Promise<{ url: string }> {
  fal.config({ credentials: process.env.FAL_KEY });

  const result = await fal.subscribe("fal-ai/trellis", {
    input: {
      image_url: imageDataUri,
      ss_guidance_strength: 7.5,
      ss_sampling_steps: 12,
      slat_guidance_strength: 3,
      slat_sampling_steps: 12,
      mesh_simplify: 0.95,
      texture_size: 1024 as unknown as "1024",
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const url: string = (result.data as any).model_mesh.url;
  return { url };
}
