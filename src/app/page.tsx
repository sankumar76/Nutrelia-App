import { redirectToTodayDiary } from "@/server/redirect-to-today";

/** The signed-in landing is today's Diary (architecture section 12 row 10). */
export default async function HomePage(): Promise<never> {
  return redirectToTodayDiary();
}
