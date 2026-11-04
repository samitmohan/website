// Copies the study plan from Samit's learning repo into content/, where the
// Interviews page renders it as a section. Run from web/: node scripts/sync-study-plan.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const src = path.join(os.homedir(), "personal/learning/study_plan.md");
const dst = path.join(process.cwd(), "content/study-plan.md");
fs.copyFileSync(src, dst);
console.log(`${src} -> ${dst}`);
