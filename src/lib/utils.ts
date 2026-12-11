import { createCn } from "cn/config";

// This file exists because `components.json` points the shadcn `utils` alias at `@/lib/utils`:
// every component, `components/ui` included, imports `cn` from here, never from the vendor package
// (architecture section 10, UI rule 2). The default `cn` does not know our custom theme names and
// would read `text-h2` as a text colour, dropping the real colour class next to it, so the custom
// sizes and the shadow step are registered here. Add any later custom size, colour or shadow step
// to the same lists (they are the `@theme` names in globals.css).
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [{ text: ["h1", "h2", "body", "small"] }],
      shadow: [{ shadow: ["elevated"] }],
    },
  },
});
