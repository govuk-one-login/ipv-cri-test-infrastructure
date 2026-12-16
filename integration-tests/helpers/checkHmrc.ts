import { APIGatewayClient } from "@aws-sdk/client-api-gateway";
import { signedFetch } from "./fetch";
import { expect } from "vitest";
import { invokeApi } from "./apiGateway";

type startResponseBody = {
    request: string;
    client_id: string;
};

export const completeCheckHmrcJourney = async (
    client: APIGatewayClient,
    testHarnessExecuteUrl: string,
    privateApiGatewayId: string,
) => {
    const startResponse = await signedFetch(new URL("start", testHarnessExecuteUrl).href, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
    });

    expect(startResponse.status).toBe(200);

    const startBody = (await startResponse.json()) as startResponseBody;

    const requestValue = startBody.request;
    const clientId = startBody.client_id;

    const sessionResponse = await invokeApi(client, privateApiGatewayId, {
        method: "POST",
        path: "/session",
        headers: {
            "Content-Type": "application/json",
        },
        jsonBody: {
            request: requestValue,
            client_id: clientId,
        },
    });

    expect(sessionResponse.status).toBe(201);
    const session = JSON.parse(sessionResponse.body!);

    const sessionId = session.session_id;
    const redirectUri = session.redirect_uri;
    const state = session.state;

    const checkResponse = await invokeApi(client, privateApiGatewayId, {
        method: "POST",
        path: "/check",
        headers: {
            "session-id": sessionId,
        },
        jsonBody: {
            nino: "AA123456C",
        },
    });

    expect(checkResponse.status).toBe(200);

    const authCodeResponse = await invokeApi(client, privateApiGatewayId, {
        method: "GET",
        path: "/authorization",
        headers: {
            "session-id": sessionId,
        },
        queryParameters: {
            redirect_uri: redirectUri,
            client_id: clientId,
            response_type: "code",
            state,
            scope: "openid",
        },
    });
    expect(authCodeResponse.status).toBe(200);

    const authBody = JSON.parse(authCodeResponse.body!);

    return {
        authorizationCode: authBody.authorizationCode.value,
        clientId,
        state,
    };
};
