import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DEFAULT_TIME_ZONE } from "@/config/app";
import { todayDiaryPath } from "@/lib/dates";

/**
 * Sends the visitor to today's Diary with a temporary redirect (307): the one rule behind `/` and
 * `/diary` (NUT-15 AC-4). `connection()` comes first on purpose: "today" must be read on every
 * request, never at build time. Without it, Next.js would prerender the redirect with the build
 * date as soon as nothing else on the route is dynamic (today the root layout makes it so).
 */
export async function redirectToTodayDiary(): Promise<never> {
  await connection();
  redirect(todayDiaryPath(DEFAULT_TIME_ZONE));
}
