import { base64Encode } from "../../headless-core-stub/utils/src/base64";
import { CallbackLambdaHandler } from "../../headless-core-stub/lambdas/callback/src/callback-handler";
import type { APIGatewayProxyEvent } from "aws-lambda";

export const generateAuthCode = (valid: boolean) =>
    `${valid ? "good-code" : "bad-code"}-${Math.floor(Math.random() * 1e5)}`;

export const buildState = (imposterUrl: string, testHarnessExecuteUrl: string) =>
    base64Encode(
        JSON.stringify({
            aud: imposterUrl,
            redirect_uri: new URL("callback", testHarnessExecuteUrl).href,
        }),
    );

export const buildCallbackUrl = (testHarnessExecuteUrl: string, code: string, state: string, clientId?: string) => {
    const url = new URL("callback", testHarnessExecuteUrl);

    url.searchParams.set("code", code);
    url.searchParams.set("state", state);

    if (clientId) {
        url.searchParams.set("client_id", clientId);
    }
    return url.href;
};

export const invokeCallback = async (
    imposterUrl: string,
    testHarnessExecuteUrl: string,
    validCode = true,
    clientId?: string,
    stateOverride?: string,
) => {
    const handler = new CallbackLambdaHandler();

    const event = {
        queryStringParameters: {
            code: generateAuthCode(validCode),
            state: stateOverride ?? buildState(imposterUrl, testHarnessExecuteUrl),
            ...(clientId ? { client_id: clientId } : {}),
        },
    } as unknown as APIGatewayProxyEvent;
    return handler.handler(event);
};
