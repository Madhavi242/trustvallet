import { json, requireUser } from "@/lib/http";

export async function GET(request: Request) {
  const { user, error } = await requireUser(request);
  if (error) return error;
  return json({ user });
}
