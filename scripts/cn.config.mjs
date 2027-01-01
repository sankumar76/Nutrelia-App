// The custom theme names `cn` must know, applied when `npm run cn:build` compiles its tables
// (architecture section 10, UI rule 2). The default tables would read `text-h2` as a text colour and
// drop the real colour class next to it. Add any later custom size, colour or shadow step to the
// same lists (they are the `@theme` names in globals.css), then run `npm run cn:build`.
const config = {
  extend: {
    classGroups: {
      "font-size": [{ text: ["h1", "h2", "body", "small"] }],
      shadow: [{ shadow: ["elevated"] }],
    },
  },
};

export default config;
