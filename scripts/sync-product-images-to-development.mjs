/**
 * Copy product image objects from the production Supabase Storage bucket
 * into the development project's matching bucket.
 *
 * Required environment variables:
 *   SOURCE_SUPABASE_URL
 *   SOURCE_SUPABASE_ANON_KEY (legacy anon JWT or publishable key)
 *   DEV_SUPABASE_URL
 *   DEV_SUPABASE_SERVICE_ROLE_KEY (legacy service_role JWT or new sb_secret key)
 *
 * Run: node scripts/sync-product-images-to-development.mjs
 * Dry run: node scripts/sync-product-images-to-development.mjs --dry-run
 *
 * Production is read-only. All Storage uploads target development.
 * Supabase API keys are sent through the apikey header. Authorization is
 * reserved for end-user access tokens and is intentionally omitted here.
 */

const required = [
  "SOURCE_SUPABASE_URL",
  "SOURCE_SUPABASE_ANON_KEY",
  "DEV_SUPABASE_URL",
  "DEV_SUPABASE_SERVICE_ROLE_KEY",
];

for (const name of required) {
  if (!process.env[name]) {
    console.error(`Missing environment variable: ${name}`);
    process.exitCode = 1;
  }
}

if (required.some((name) => !process.env[name])) {
  throw new Error("Set all required environment variables before running this script.");
}

const sourceUrl = process.env.SOURCE_SUPABASE_URL.replace(/\/$/, "");
const sourceKey = process.env.SOURCE_SUPABASE_ANON_KEY;
const devUrl = process.env.DEV_SUPABASE_URL.replace(/\/$/, "");
const devKey = process.env.DEV_SUPABASE_SERVICE_ROLE_KEY;
const dryRun = process.argv.includes("--dry-run");
const bucket = "product-images";

const response = await fetch(
  `${sourceUrl}/rest/v1/product_images?select=storage_path&order=storage_path.asc`,
  {
    headers: {
      apikey: sourceKey,
    },
  },
);

if (!response.ok) {
  throw new Error(`Could not read production image paths: ${response.status} ${await response.text()}`);
}

const records = await response.json();
const paths = [...new Set(records.map((row) => row.storage_path).filter(Boolean))];

console.log(`Found ${paths.length} unique product image objects.`);

if (dryRun) {
  console.log("Dry run complete. No files were uploaded.");
} else {
  let copied = 0;
  let failed = 0;

  for (const [index, path] of paths.entries()) {
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const download = await fetch(
      `${sourceUrl}/storage/v1/object/public/${bucket}/${encodedPath}`,
    );

    if (!download.ok) {
      failed += 1;
      console.error(`[${index + 1}/${paths.length}] Download failed: ${path} (${download.status})`);
      continue;
    }

    const file = await download.arrayBuffer();
    const upload = await fetch(
      `${devUrl}/storage/v1/object/${bucket}/${encodedPath}`,
      {
        method: "POST",
        headers: {
          apikey: devKey,
          "Content-Type": download.headers.get("content-type") || "application/octet-stream",
          "x-upsert": "true",
          "Cache-Control": "3600",
        },
        body: file,
      },
    );

    if (!upload.ok) {
      failed += 1;
      console.error(`[${index + 1}/${paths.length}] Upload failed: ${path} (${upload.status}) ${await upload.text()}`);
      continue;
    }

    copied += 1;
    console.log(`[${index + 1}/${paths.length}] Copied ${path}`);
  }

  console.log(`Finished. Copied: ${copied}. Failed: ${failed}. Total: ${paths.length}.`);
  if (failed > 0) process.exitCode = 1;
}
