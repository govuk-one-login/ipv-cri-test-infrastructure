import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CLIENT_ID, DEFAULT_SHARED_CLAIMS } from "../../../../utils/src/constants";
import { createApp } from "../../src/app";
import { validateOverridesForm } from "../../src/controllers/overrides.controller";
import { OVERRIDES_PATH, UI_ROOT } from "../../src/paths";
import { configureEnvironment, CRI_FRONTEND_URL } from "../helpers/app";
import {
    START_FUNCTION_RESPONSE,
    startFunctionInvocations,
    startFunctionMock,
    startFunctionResponds,
    startFunctionSucceeds,
} from "../helpers/start-function";

const sharedClaimsOverrides = {
    name: [
        {
            nameParts: [
                { type: "GivenName", value: "SCROOGE" },
                { type: "FamilyName", value: "MCDUCK" },
            ],
        },
    ],
    birthDate: [{ value: "1867-07-08" }],
};

const validForm = {
    client_id: DEFAULT_CLIENT_ID,
    authorise_base_url: CRI_FRONTEND_URL,
    shared_claims: JSON.stringify(sharedClaimsOverrides),
    context: "",
};

beforeEach(() => {
    startFunctionMock.reset();
    configureEnvironment();
});

const submitForm = (form: Record<string, string>) => request(createApp()).post(OVERRIDES_PATH).type("form").send(form);

describe("validateOverridesForm", () => {
    it("parses the shared claims", () => {
        expect(validateOverridesForm(validForm)).toMatchObject({
            authoriseBase: new URL(CRI_FRONTEND_URL),
            sharedClaims: sharedClaimsOverrides,
        });
    });

    it("requires shared claims", () => {
        expect(validateOverridesForm({ ...validForm, shared_claims: "  " })).toMatchObject({
            errors: { sharedClaims: "Enter the shared claims" },
        });
    });

    it("rejects shared claims that are not JSON", () => {
        expect(validateOverridesForm({ ...validForm, shared_claims: "{ name: " })).toMatchObject({
            values: { sharedClaims: "{ name:" },
            errors: { sharedClaims: "Shared claims must be valid JSON" },
        });
    });

    it.each(["[]", "null", '"KENNETH"'])("rejects shared claims that are not an object: %s", (sharedClaimsJson) => {
        expect(validateOverridesForm({ ...validForm, shared_claims: sharedClaimsJson })).toMatchObject({
            errors: { sharedClaims: "Shared claims must be a JSON object" },
        });
    });

    it("reports shared claims errors alongside the start form errors", () => {
        expect(validateOverridesForm({ ...validForm, client_id: "", shared_claims: "" })).toMatchObject({
            errors: { clientId: "Enter an OAuth Client ID", sharedClaims: "Enter the shared claims" },
        });
    });
});

describe("GET /ui/overrides", () => {
    it("renders the form with the default shared claims", async () => {
        const response = await request(createApp()).get(OVERRIDES_PATH);

        expect(response.status).toBe(200);
        expect(response.text).toMatch(/<title>Shared claims overrides - .+<\/title>/);
        expect(response.text).toMatch(new RegExp(`<input[^>]+name="client_id"[^>]+value="${DEFAULT_CLIENT_ID}"`));
        expect(response.text).toContain("&quot;KENNETH&quot;");
        expect(response.text).toContain(`value="${CRI_FRONTEND_URL}"`);
        expect(response.text).not.toContain("govuk-error-summary");
    });

    it("resets the whole form by reloading the page", async () => {
        const response = await request(createApp()).get(OVERRIDES_PATH);

        expect(response.text).toMatch(
            new RegExp(
                `<a href="${OVERRIDES_PATH}" role="button"[^>]*class="govuk-button govuk-button--secondary"[^>]*>\\s*Reset\\s*</a>`,
            ),
        );
    });

    it.each([UI_ROOT, OVERRIDES_PATH])("shows that %s is starting the journey once submitted", async (path) => {
        const response = await request(createApp()).get(path);

        expect(response.text).toContain('data-submitting-text="Starting…"');
        expect(response.text).toContain('form.addEventListener("submit"');
    });

    it("is linked to from the start page", async () => {
        const response = await request(createApp()).get(UI_ROOT);

        expect(response.text).toContain(`href="${OVERRIDES_PATH}"`);
    });
});

describe("POST /ui/overrides", () => {
    it("sends the overrides to the stub and redirects to the authorise endpoint", async () => {
        startFunctionSucceeds();

        const response = await submitForm({ ...validForm, context: "check_details" });

        expect(response.status).toBe(302);
        const location = new URL(response.headers.location);
        expect(location.origin).toBe(CRI_FRONTEND_URL);
        expect(location.searchParams.get("request")).toBe(START_FUNCTION_RESPONSE.request);
        const [invocation] = startFunctionInvocations();
        expect(invocation.overrides).toEqual({
            client_id: DEFAULT_CLIENT_ID,
            shared_claims: sharedClaimsOverrides,
            context: "check_details",
            return_to_ui: true,
        });
    });

    it("leaves out context when it is blank", async () => {
        startFunctionSucceeds();

        await submitForm(validForm);

        const [invocation] = startFunctionInvocations();
        expect(invocation.overrides).not.toHaveProperty("context");
    });

    it("sends a client id that is not in the start page's list", async () => {
        startFunctionSucceeds();

        await submitForm({ ...validForm, client_id: "some-other-client" });

        const [invocation] = startFunctionInvocations();
        expect(invocation.overrides.client_id).toBe("some-other-client");
    });

    it("keeps a custom client id when the form has errors", async () => {
        const response = await submitForm({ ...validForm, client_id: "some-other-client", shared_claims: "" });

        expect(response.status).toBe(400);
        expect(response.text).toContain('value="some-other-client"');
    });

    it("renders field errors on the overrides page without calling the stub", async () => {
        const response = await submitForm({ ...validForm, shared_claims: "not json" });

        expect(response.status).toBe(400);
        expect(response.text).toContain("There is a problem");
        expect(response.text).toContain('href="#shared_claims">Shared claims must be valid JSON');
        expect(response.text).toContain("not json</textarea>");
        expect(startFunctionInvocations()).toHaveLength(0);
    });

    it("renders stub failures on the overrides page", async () => {
        startFunctionResponds(400, { message: "Claims set failed validation" });

        const response = await submitForm(validForm);

        expect(response.status).toBe(502);
        expect(response.text).toMatch(/<title>Shared claims overrides - .+<\/title>/);
        expect(response.text).toContain("Claims set failed validation");
    });

    it("escapes the shared claims", async () => {
        const response = await submitForm({ ...validForm, shared_claims: "</textarea><script>alert(1)</script>" });

        expect(response.status).toBe(400);
        expect(response.text).not.toContain("<script>alert(1)</script>");
        expect(response.text).toContain("&lt;/textarea&gt;&lt;script&gt;");
    });
});

describe("POST /ui/start", () => {
    it("always sends the default shared claims", async () => {
        startFunctionSucceeds();

        await request(createApp())
            .post(`${UI_ROOT}/start`)
            .type("form")
            .send({ client_id: DEFAULT_CLIENT_ID, authorise_base_url: CRI_FRONTEND_URL });

        const [invocation] = startFunctionInvocations();
        expect(invocation.overrides).toEqual({
            client_id: DEFAULT_CLIENT_ID,
            shared_claims: DEFAULT_SHARED_CLAIMS,
            return_to_ui: true,
        });
    });
});
