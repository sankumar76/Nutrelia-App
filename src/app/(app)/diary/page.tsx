import { requireUser } from "@/server/auth/guards";
import { redirectToTodayDiary } from "@/server/redirect-to-today";

/** `/diary` opens today's Diary in the user's time zone (NUT-15 AC-4). */
export default async function DiaryIndexPage(): Promise<never> {
  await requireUser();
  return redirectToTodayDiary();
}
