import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";

const CODE_FILE = /\.(ts|tsx|js|jsx|mts|cts)$/;

export function readRepoFile(path: string): string {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

export function repoFileExists(path: string): boolean {
  return existsSync(path);
}

function listCodeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) {
      return listCodeFiles(path);
    }
    return CODE_FILE.test(name) ? [path] : [];
  });
}

export function filesMatching(
  pattern: RegExp,
  dirs: readonly string[],
  exclude: readonly string[] = [],
): string[] {
  return dirs
    .flatMap(listCodeFiles)
    .filter((path) => !exclude.includes(path))
    .filter((path) => pattern.test(readRepoFile(path)));
}

function namedBlock(name: string): string {
  return `\\{[^}]*\\b${name}\\b[^}]*\\}`;
}

const PUREUI = `"@pziel\\/pureui"`;

export function importsFromPureui(source: string, name: string): boolean {
  return new RegExp(
    `import\\s+(type\\s+)?${namedBlock(name)}\\s*from\\s*${PUREUI}`,
  ).test(source);
}

export function reexportsTypeFromPureui(source: string, name: string): boolean {
  const direct = new RegExp(
    `export\\s+type\\s+${namedBlock(name)}\\s*from\\s*${PUREUI}`,
  );
  const viaImport = new RegExp(`export\\s+type\\s+${namedBlock(name)}\\s*;`);
  return (
    direct.test(source) ||
    (importsFromPureui(source, name) && viaImport.test(source))
  );
}

export function filesUsingIdentifier(
  name: string,
  dirs: readonly string[],
  exclude: readonly string[] = [],
): string[] {
  return filesMatching(new RegExp(`\\b${name}\\b`), dirs, exclude);
}
