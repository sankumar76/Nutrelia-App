import { createCn } from "cn/engine";
import tables from "./cn-tables.generated";

// This file exists because `components.json` points the shadcn `utils` alias at `@/lib/utils`:
// every component, `components/ui` included, imports `cn` from here, never from the vendor package
// (architecture section 10, UI rule 2). The merge tables are compiled ahead and hold only the class
// groups the app uses, which is about 19 KiB (gzipped) less on every route than the runtime tables
// (#47). The default tables do not know our custom theme names and would read `text-h2` as a text
// colour, dropping the real colour class next to it: the custom sizes and the shadow step are
// registered in `scripts/cn.config.mjs`. Run `npm run cn:build` after adding a class.
export const cn = createCn(tables);
