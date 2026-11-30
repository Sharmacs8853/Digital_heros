# Print-engine fonts

Static TrueType instances (weights 400 and 700) of the three designer fonts, used by
the server-side print engine to measure text and render proofs and print files
exactly like the browser editor (ADR-020).

| File                             | Family         | Source           | Licence                   |
| -------------------------------- | -------------- | ---------------- | ------------------------- |
| `inter-400.ttf`, `inter-700.ttf` | Inter          | Google Fonts API | SIL Open Font License 1.1 |
| `space-grotesk-400/700.ttf`      | Space Grotesk  | Google Fonts API | SIL Open Font License 1.1 |
| `jetbrains-mono-400/700.ttf`     | JetBrains Mono | Google Fonts API | SIL Open Font License 1.1 |

The SIL OFL 1.1 allows bundling and redistributing these fonts with software.
Full licence text: https://openfontlicense.org/open-font-license-official-text/

To refresh them, request `https://fonts.googleapis.com/css2?family=<Family>:wght@<400|700>`
**without** a browser User-Agent (the API then returns `format('truetype')` URLs) and
download each `src:` URL. Check that each file starts with the bytes `00 01 00 00`.
