import { redirect } from "next/navigation";
import { DEFAULT_TIME_ZONE } from "@/config/app";
import { todayInZone } from "@/lib/dates";

/** `/diary` opens today's Diary in the user's time zone (NUT-15 AC-4); a temporary redirect (307). */
export default function DiaryIndexPage(): never {
  redirect(`/diary/${todayInZone(DEFAULT_TIME_ZONE)}`);
}
