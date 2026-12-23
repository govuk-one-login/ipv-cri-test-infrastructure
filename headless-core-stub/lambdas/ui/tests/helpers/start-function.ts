import { InvokeCommand, type InvokeCommandOutput } from "@aws-sdk/client-lambda";
import { START_FUNCTION_NAME } from "./app";
import { lambdaClientMock } from "./lambda-client";

export const startFunctionMock = lambdaClientMock;

export const START_FUNCTION_RESPONSE = { client_id: "ipv-core-stub-aws-headless", request: "encrypted.jwt" };

export const startFunctionResponds = (statusCode: number, body: object) =>
    startFunctionMock.on(InvokeCommand, { FunctionName: START_FUNCTION_NAME }).resolves({
        Payload: new TextEncoder().encode(
            JSON.stringify({ statusCode, body: JSON.stringify(body) }),
        ) as InvokeCommandOutput["Payload"],
    });

export const startFunctionSucceeds = () => startFunctionResponds(200, START_FUNCTION_RESPONSE);

export const startFunctionInvocations = () =>
    startFunctionMock.commandCalls(InvokeCommand, { FunctionName: START_FUNCTION_NAME }).map((call) => {
        const [command] = call.args;
        const { FunctionName, Payload } = command.input;
        const event = JSON.parse(Payload as string);

        return { functionName: FunctionName, overrides: JSON.parse(event.body) };
    });
