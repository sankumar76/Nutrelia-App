import { appendFileSync } from "node:fs";

/**
 * Records a measured figure for the QA report. Written to the file named by `QA97_METRICS_FILE` when
 * it is set (so a run can collect them) and never asserted: figures are evidence, not pass criteria.
 */
export function metric(name: string, value: string | number): void {
  const file = process.env["QA97_METRICS_FILE"];
  if (file !== undefined && file !== "") appendFileSync(file, `${name}\t${String(value)}\n`);
}
