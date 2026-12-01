import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  verifySession,
  type Session,
} from "@/lib/session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}
