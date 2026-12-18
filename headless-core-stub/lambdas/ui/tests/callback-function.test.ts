import { InvokeCommand } from "@aws-sdk/client-lambda";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CallbackFunctionError, invokeCallbackFunction } from "../src/client/callback-function";
import { configureEnvironment } from "./helpers/app";
import { callbackFunctionInvocations, callbackFunctionResponds } from "./helpers/callback-function";
import { lambdaClientMock } from "./helpers/lambda-client";

describe("invokeCallbackFunction", () => {
    beforeEach(() => {
        lambdaClientMock.reset();
        configureEnvironment();
    });

    it("sends the callback query and returns the credential", async () => {
        callbackFunctionResponds(200, "vc.jwt.credential");
        const query = { code: "an-authorization-code", state: "a-state", client_id: "a-client-id" };

        await expect(invokeCallbackFunction(query)).resolves.toBe("vc.jwt.credential");
        expect(callbackFunctionInvocations()).toEqual([query]);
    });

    it("propagates the callback function's error message", async () => {
        callbackFunctionResponds(500, JSON.stringify({ message: "Server error" }));

        await expect(invokeCallbackFunction({ code: "a-code" })).rejects.toThrow(/500: Server error/);
    });

    it("propagates the CRI's credential endpoint error body", async () => {
        callbackFunctionResponds(403, "Forbidden");

        await expect(invokeCallbackFunction({ code: "a-code" })).rejects.toThrow(/403: Forbidden/);
    });

    it("rejects an empty credential", async () => {
        callbackFunctionResponds(200, "");

        await expect(invokeCallbackFunction({ code: "a-code" })).rejects.toThrow(/did not return a credential/);
    });

    it("rejects when the callback function errors", async () => {
        lambdaClientMock.on(InvokeCommand).resolves({ FunctionError: "Unhandled" });

        await expect(invokeCallbackFunction({ code: "a-code" })).rejects.toThrow(CallbackFunctionError);
    });

    it("rejects when the function name is not configured", async () => {
        vi.stubEnv("CALLBACK_FUNCTION_NAME", undefined);

        await expect(invokeCallbackFunction({ code: "a-code" })).rejects.toThrow(
            /CALLBACK_FUNCTION_NAME is not configured/,
        );
    });
});
