import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const dirty = !!execFileSync("git", ["status", "--porcelain"], {
  encoding: "utf8",
}).trim();
fs.writeFileSync(
  "public/build-info.json",
  JSON.stringify({
    name: "X Grid",
    version: "1.0.0",
    commit,
    dirty,
    source: `https://github.com/sergioxdev1/x-grid/tree/${commit}`,
  }),
);
fs.writeFileSync(
  "public/SOURCE.txt",
  `X Grid 1.0.0\nSource: https://github.com/sergioxdev1/x-grid/tree/${commit}\nMPL-2.0; see LICENSE.txt and NOTICE.txt.\n${dirty ? "Built from a modified working tree.\n" : ""}`,
);
for (const [source, dest] of [
  ["LICENSE", "LICENSE.txt"],
  ["NOTICE.md", "NOTICE.txt"],
])
  fs.copyFileSync(source, "public/" + dest);
const pkg = JSON.parse(fs.readFileSync("package.json", "utf8")),
  seen = new Set(),
  parts = [];
function visit(name, base) {
  const req = createRequire(path.resolve(base, "package.json"));
  let location;
  try {
    location = req.resolve(name + "/package.json");
  } catch {
    return;
  }
  if (seen.has(location)) return;
  seen.add(location);
  const data = JSON.parse(fs.readFileSync(location, "utf8")),
    directory = path.dirname(location);
  const texts = fs
    .readdirSync(directory)
    .filter(
      (n) =>
        /^(license|licence|notice|copying)(\.|$)/i.test(n) &&
        fs.statSync(path.join(directory, n)).isFile(),
    )
    .map((n) => fs.readFileSync(path.join(directory, n), "utf8"));
  parts.push(
    `${name} ${data.version}\nLicense: ${data.license || "See package repository"}\n${typeof data.repository === "object" ? data.repository.url : data.repository || ""}\n${texts.join("\n")}\n`,
  );
  for (const child of Object.keys(data.dependencies || {}))
    visit(child, directory);
}
for (const name of [
  ...Object.keys(pkg.dependencies),
  "workbox-window",
  "workbox-precaching",
  "workbox-routing",
  "workbox-core",
  "workbox-strategies",
])
  visit(name, ".");
fs.writeFileSync(
  "public/THIRD-PARTY-NOTICES.txt",
  parts.join("\n" + "=".repeat(72) + "\n"),
);
