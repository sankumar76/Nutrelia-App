import { getRequestConfig } from "next-intl/server";
import messages from "@/messages/en.json";

/** Single locale, no locale routing (NFR-10); every string lives in `src/messages/en.json`. */
export default getRequestConfig(() => ({
  locale: "en",
  messages,
}));
