import { spawn } from "node:child_process";
import { context } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * this basically simulates exactly what esbuild would do when deploying UiFunction
 * keeping the dev server aligned in this way means that what runs locally is also what runs in the lambda
 */
const here = dirname(fileURLToPath(import.meta.url));

const outfile = join(here, ".build/local.mjs");

let server;

const stopServer = () =>
    new Promise((resolve) => {
        if (!server || server.exitCode !== null || server.signalCode !== null) {
            resolve();
            return;
        }
        server.once("exit", resolve);
        server.kill();
    });

const restartServer = {
    name: "restart-server",
    setup(build) {
        build.onEnd(async (result) => {
            if (result.errors.length) {
                return;
            }
            await stopServer();
            server = spawn(process.execPath, [outfile], { stdio: "inherit" });
        });
    },
};

const ctx = await context({
    entryPoints: [join(here, "src/handler/local-handler.ts")],
    outfile,
    bundle: true,
    platform: "node",
    format: "esm",
    target: "es2024",
    sourcemap: "inline",
    loader: {
        ".css": "text",
        ".njk": "text",
        ".svg": "text",
        ".woff2": "dataurl",
    },
    banner: {
        js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
    },
    plugins: [restartServer],
});

await ctx.watch();
