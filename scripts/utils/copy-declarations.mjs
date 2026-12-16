import { copyFile, mkdir, readdir } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../");
const srcDir = resolve(rootDir, "src");
const destDir = resolve(rootDir, "dist/distribution/types");

async function copyDeclarations(currentDir) {
  const entries = await readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await copyDeclarations(fullPath);
    } else if (entry.isFile() && entry.name.endsWith(".d.ts")) {
      const relPath = relative(srcDir, fullPath);
      const targetPath = join(destDir, relPath);
      await mkdir(dirname(targetPath), { recursive: true });
      await copyFile(fullPath, targetPath);
    }
  }
}

await copyDeclarations(srcDir);
