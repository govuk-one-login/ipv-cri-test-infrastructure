import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        include: ["integration-tests/**/*.test.ts"],
        tags: [
            {
                name: "check-hmrc-callback",
                description: "Integration tests using Check HMRC",
                timeout: 120_000,
            },
            {
                name: "imposter",
                description: "Integration tests using Imposter",
            },
        ],
    },
});
