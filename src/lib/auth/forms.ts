import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});
export const activationSchema = z
  .object({
    password: z.string().min(12).max(128),
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm);
export const inviteSchema = z.object({
  token_hash: z
    .string()
    .min(16)
    .max(1024)
    .regex(/^[A-Za-z0-9_-]+$/),
});

// Bounded stream read: Content-Length alone is caller-controlled and not sufficient.
export async function authForm(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Invalid form");
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 16384) {
        await reader.cancel();
        throw new Error("Invalid form");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks).toString("utf8");
  const values = new URLSearchParams(body);
  for (const key of values.keys()) if (values.getAll(key).length !== 1) throw new Error("Invalid form");
  return Object.fromEntries(values);
}
