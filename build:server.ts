import esbuild from "esbuild";

esbuild.build({
  entryPoints: ["server.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  outfile: "dist/server.cjs",
  external: ["express", "better-sqlite3"],
}).catch(() => process.exit(1));
