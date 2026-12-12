# Common-password list (AUTH-02, NUT-17)

`common-passwords.txt` is the list that `src/server/auth/common-passwords.ts` checks a new password
against on the server (no external call). One lowercase password per line, most common first.

## Source and licence

| Item       | Value                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source     | SecLists, `Passwords/Common-Credentials/10k-most-common.txt` (https://github.com/danielmiessler/SecLists)                                                           |
| Version    | Last commit touching that file: `913b327317496d062bcc7cace524aaad8a693be2` (2026-09-08). Downloaded 2026-12-12                                                      |
| Licence    | MIT, Copyright (c) 2018 Daniel Miessler. Permits use, copy, modification and redistribution; the notice below must travel with the copies                           |
| Processing | Kept the entries of 8 or more characters (shorter ones already fail the length rule), lowercased, de-duplicated, order kept. 2,087 entries from the original 10,000 |

The checked-in file contains no personal data: it is a list of widely used passwords, not of leaked
accounts.

## Changing the list

A new or replaced list needs a permissive licence recorded in this file (a list without a recorded
licence fails AC-3 of STORY-02.01). The loader fails closed: when the file is missing from the
deployed function, registration is refused with the generic server error. `next.config.ts`
(`outputFileTracingIncludes`) puts the file into each route that sets a password, and
`scripts/check-build-trace.ts` asserts that after `next build` (CI).

## Licence text

```
MIT License

Copyright (c) 2018 Daniel Miessler

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
