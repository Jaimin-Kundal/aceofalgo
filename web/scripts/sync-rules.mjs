/** Copies PROBLEM_STATEMENT.md to where the /rules page reads it. Runs before every `npm run build`. */
import { copyFileSync, existsSync } from "node:fs";

const from = new URL("../../PROBLEM_STATEMENT.md", import.meta.url);
if (existsSync(from)) copyFileSync(from, new URL("../content/rules.md", import.meta.url));
