const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const output = path.join(root, "dist");

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

const publicFiles = [
  "index.html",
  "CNAME",
  "google1603c48e0783f248.html",
  "wallet-admin.html"
];

for (const relativePath of publicFiles) {
  const source = path.join(root, relativePath);
  if (!fs.existsSync(source)) {
    throw new Error("Required public file is missing: " + relativePath);
  }
  fs.copyFileSync(source, path.join(output, relativePath));
}

const walletAdminDirectory = path.join(root, "wallet-admin");
if (fs.existsSync(walletAdminDirectory)) {
  fs.cpSync(walletAdminDirectory, path.join(output, "wallet-admin"), {
    recursive: true
  });
}

console.log("Prepared the restricted public site in dist.");
