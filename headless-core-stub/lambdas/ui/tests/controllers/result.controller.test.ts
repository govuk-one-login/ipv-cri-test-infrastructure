import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { base64Decode, base64Encode } from "../../../../utils/src/base64";
import { createApp } from "../../src/app";
import { headlessState } from "../../src/controllers/result.controller";
import { RESULT_PATH } from "../../src/paths";
import { configureEnvironment } from "../helpers/app";
import { callbackFunctionInvocations, callbackFunctionResponds } from "../helpers/callback-function";
import { lambdaClientMock } from "../helpers/lambda-client";

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

const CREDENTIAL_HEADER = { alg: "ES256", typ: "JWT", kid: "a-key-id" };
const CREDENTIAL_PAYLOAD = {
    iss: "https://review-d.dev.account.gov.uk",
    sub: "urn:fdc:gov.uk:a-subject",
    nbf: 1797600000,
    jti: "urn:uuid:a-jwt-id",
    vc: {
        type: ["VerifiableCredential", "IdentityCheckCredential"],
        evidence: [
            {
                type: "IdentityCheck",
                txn: "a-transaction",
                strengthScore: 3,
                validityScore: 2,
                ci: ["D02"],
                checkDetails: [{ checkMethod: "data" }],
            },
        ],
    },
};
const CREDENTIAL = `${base64Url(CREDENTIAL_HEADER)}.${base64Url(CREDENTIAL_PAYLOAD)}.a-signature`;

const RETURN_TO_UI_STATE = base64Encode(
    JSON.stringify({ aud: "https://review-d.dev.account.gov.uk", return_to_ui: true }),
);

const getResult = (query: Record<string, string>) => request(createApp()).get(RESULT_PATH).query(query);

beforeEach(() => {
    lambdaClientMock.reset();
    configureEnvironment();
});

describe("headlessState", () => {
    it("removes the return_to_ui flag and keeps everything else", () => {
        expect(JSON.parse(base64Decode(headlessState(RETURN_TO_UI_STATE)))).toEqual({
            aud: "https://review-d.dev.account.gov.uk",
        });
    });

    it("ignores an unreadable state", () => {
        expect(headlessState("not-base64-json")).toBe("not-base64-json");
    });
});

describe("GET /ui/result", () => {
    it("exchanges the auth code and shows the decoded credential", async () => {
        callbackFunctionResponds(200, CREDENTIAL);

        const response = await getResult({ code: "a-code", state: RETURN_TO_UI_STATE, client_id: "a-client-id" });

        expect(response.status).toBe(200);
        const [invocation] = callbackFunctionInvocations();
        expect(invocation).toEqual({
            code: "a-code",
            state: headlessState(RETURN_TO_UI_STATE),
            client_id: "a-client-id",
        });

        expect(response.text).toMatch(/<title>Credential issued - .+<\/title>/);
        expect(response.text).toContain("IdentityCheckCredential");
        expect(response.text).toContain("urn:fdc:gov.uk:a-subject");
        expect(response.text).toContain(new Date(1797600000 * 1000).toISOString());
        expect(response.text).toContain("strengthScore");
        expect(response.text).toContain("D02");
        expect(response.text).toContain("1 entry");
        expect(response.text).toContain("&quot;kid&quot;: &quot;a-key-id&quot;");
        expect(response.text).toContain(CREDENTIAL);
        expect(response.text).not.toContain("govuk-error-summary");
    });

    it("shows an error the CRI sent back instead of a code", async () => {
        const response = await getResult({
            error: "oh_no",
            error_description: "Crumbs",
        });

        expect(response.status).toBe(200);
        expect(response.text).toContain("The CRI returned oh_no: Crumbs");
        expect(callbackFunctionInvocations()).toHaveLength(0);
    });

    it("rejects a request without a code", async () => {
        const response = await getResult({});

        expect(response.status).toBe(400);
        expect(response.text).toContain("No auth code found");
        expect(callbackFunctionInvocations()).toHaveLength(0);
    });

    it("shows callback failures", async () => {
        callbackFunctionResponds(403, "Forbidden");

        const response = await getResult({ code: "a-code", state: RETURN_TO_UI_STATE });

        expect(response.status).toBe(502);
        expect(response.text).toContain("Function returned 403: Forbidden");
    });

    it("shows a response that is not a JWT", async () => {
        callbackFunctionResponds(200, "not a jwt");

        const response = await getResult({ code: "a-code" });

        expect(response.status).toBe(200);
        expect(response.text).toContain("The CRI returned something that is not a JWT");
        expect(response.text).toContain("not a jwt");
    });
});
