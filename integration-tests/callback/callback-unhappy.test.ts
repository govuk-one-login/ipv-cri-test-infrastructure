import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { base64Encode } from "../../headless-core-stub/utils/src/base64";
import { stackOutputs } from "../helpers/cloudformation";
import { invokeCallback } from "../helpers/callback";
import { DEFAULT_CLIENT_ID } from "../../headless-core-stub/utils/src/constants";
import { CallBackService } from "../../headless-core-stub/lambdas/callback/src/services/callback-service";

type ErrorResponseBody = { message: string };

describe("callback endpoint unhappy path", { tags: ["imposter"] }, () => {
    let testHarnessExecuteUrl: string;
    let imposterUrl: string;

    beforeAll(async () => {
        const { TestHarnessExecuteUrl } = await stackOutputs(process.env.STACK_NAME);
        testHarnessExecuteUrl = TestHarnessExecuteUrl;
        imposterUrl = process.env.IMPOSTER_URL ?? (await stackOutputs("third-party-stubs")).ImposterStubApiUrl;
    });

    beforeEach(() => {
        vi.spyOn(CallBackService.prototype, "fetchApiKeyValue").mockResolvedValue("mock-api-key");
    });

    it("returns 500 when the token endpoint rejects the authorization code", async () => {
        const response = await invokeCallback(imposterUrl, testHarnessExecuteUrl, false, DEFAULT_CLIENT_ID);

        const { message } = JSON.parse(response.body) as ErrorResponseBody;

        expect(response.statusCode).toBe(500);
        expect(message).toBe("Server error");
    });

    it("returns 400 when state is not a valid base64 encoded JSON string", async () => {
        const response = await invokeCallback(
            imposterUrl,
            testHarnessExecuteUrl,
            true,
            undefined,
            base64Encode("not-json"),
        );

        const { message } = JSON.parse(response.body) as ErrorResponseBody;

        expect(response.statusCode).toBe(400);
        expect(message).toBe("State param is not a valid JSON base64 encoded string");
    });

    it("returns 500 when an invalid client_id is provided", async () => {
        const response = await invokeCallback(imposterUrl, testHarnessExecuteUrl, true, "no-ssm-params");

        const { message } = JSON.parse(response.body) as ErrorResponseBody;

        expect(response.statusCode).toBe(500);
        expect(message).toBe("Server error");
    });
});
