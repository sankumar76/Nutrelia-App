// Page-side globals the NUT-15 QA specs set inside page.evaluate / addInitScript, declared once so
// the specs need no type assertions (STD-20).
interface Window {
  __w?: number[];
  __qaInline?: boolean;
  __h1?: unknown[];
  __prevented?: boolean[];
  __first?: { bar: boolean; menu: boolean };
}
