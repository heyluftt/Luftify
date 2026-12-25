// Checks a signed installer against the app's public key and writes the
// latest.json that installed apps read.
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

// with two arguments it only checks the signature
const [installer, confPath, tag, repository, bodyPath, out] = process.argv.slice(2);
if (!confPath || (tag && !out)) {
  fail("usage: update-manifest.mjs <installer> <tauri.conf.json> [<tag> <owner/repo> <release text> <out>]");
}

const conf = JSON.parse(readFileSync(confPath, "utf8"));
const signature = readFileSync(`${installer}.sig`, "utf8").trim();
if (!signed(readFileSync(installer), signature, conf.plugins.updater.pubkey)) {
  fail("the signature does not fit the public key in tauri.conf.json");
}
if (!tag) process.exit(0);

const version = tag.replace(/^v/, "");
if (conf.version !== version) fail(`the release is ${version}, the app inside says ${conf.version}`);
if (!basename(installer).includes(`_${version}_`)) fail(`${basename(installer)} is not the installer of ${version}`);

const [first, second] = readFileSync(bodyPath, "utf8").replace(/\r\n/g, "\n").split("\n---\n");
const notes = (second ?? first).trim();
const notesEn = second === undefined ? "" : first.trim();
const manifest = {
  version,
  notes,
  ...(notesEn && { notesEn }),
  pub_date: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
  platforms: {
    "windows-x86_64": {
      signature,
      url: `https://github.com/${repository}/releases/download/${tag}/${encodeURIComponent(basename(installer))}`,
    },
  },
};
writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`latest.json for ${version} written`);

// minisign: both files are base64 around the usual text form
function signed(file, signatureBase64, publicKeyBase64) {
  const text = (base64) => Buffer.from(base64, "base64").toString("utf8").split("\n");
  const key = Buffer.from(text(publicKeyBase64)[1], "base64");
  const [, signatureLine, comment, globalLine] = text(signatureBase64);
  const signature = Buffer.from(signatureLine, "base64");
  if (key.length !== 42 || signature.length !== 74) return false;
  if (!key.subarray(2, 10).equals(signature.subarray(2, 10))) return false;
  const ed25519 = createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), key.subarray(10)]),
    format: "der",
    type: "spki",
  });
  const algorithm = signature.subarray(0, 2).toString("latin1");
  const message = algorithm === "ED" ? createHash("blake2b512").update(file).digest() : file;
  const raw = signature.subarray(10);
  const trusted = Buffer.from(comment.replace(/^trusted comment: /, "").replace(/\r$/, ""), "utf8");
  return verify(null, message, ed25519, raw)
    && verify(null, Buffer.concat([raw, trusted]), ed25519, Buffer.from(globalLine, "base64"));
}

function fail(message) {
  console.error(`update-manifest: ${message}`);
  process.exit(1);
}
