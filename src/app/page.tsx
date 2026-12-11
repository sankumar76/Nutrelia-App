import { redirect } from "next/navigation";
import { DEFAULT_TIME_ZONE } from "@/config/app";
import { todayInZone } from "@/lib/dates";

/** The signed-in landing is today's Diary (architecture section 12 row 10); a temporary redirect (307). */
export default function HomePage(): never {
  redirect(`/diary/${todayInZone(DEFAULT_TIME_ZONE)}`);
}
