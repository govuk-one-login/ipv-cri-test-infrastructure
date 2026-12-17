import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const publicApi = parse(readFileSync(new URL("../public-api.yaml", import.meta.url), "utf8"));
const paths: Record<string, Record<string, unknown>> = publicApi.paths;

const HTTP_METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
const PATH_ITEM_FIELDS = ["summary", "description", "parameters", "servers", "$ref"];

const isPathItemField = (key: string) =>
    HTTP_METHODS.includes(key) || PATH_ITEM_FIELDS.includes(key) || key.startsWith("x-");

describe("public-api.yaml", () => {
    it.each(Object.keys(paths))("%s only contains methods and path item fields", (route) => {
        const routeKeys = Object.keys(paths[route]);

        expect(routeKeys.filter((key) => !isPathItemField(key))).toEqual([]);
    });

    it.each(["/.well-known/jwks.json", "/callback", "/events", "/start", "/ui", "/ui/{proxy+}"])(
        "exposes %s",
        (route) => {
            expect(Object.keys(paths)).toContain(route);
        },
    );
});
