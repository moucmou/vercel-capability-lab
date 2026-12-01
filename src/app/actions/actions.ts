"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LAB_COOKIES } from "@/lib/lab-constants";
import { bumpActionCount } from "@/lib/state";

export async function runAction() {
  bumpActionCount();
  const store = await cookies();
  store.set(LAB_COOKIES.action, "ok", {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  redirect("/actions?action=ok");
}
