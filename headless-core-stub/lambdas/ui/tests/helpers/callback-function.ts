import { InvokeCommand, type InvokeCommandOutput } from "@aws-sdk/client-lambda";
import { CALLBACK_FUNCTION_NAME } from "./app";
import { lambdaClientMock } from "./lambda-client";

export const callbackFunctionResponds = (statusCode: number, body: string) =>
    lambdaClientMock.on(InvokeCommand, { FunctionName: CALLBACK_FUNCTION_NAME }).resolves({
        Payload: new TextEncoder().encode(JSON.stringify({ statusCode, body })) as InvokeCommandOutput["Payload"],
    });

export const callbackFunctionInvocations = () =>
    lambdaClientMock.commandCalls(InvokeCommand, { FunctionName: CALLBACK_FUNCTION_NAME }).map((call) => {
        const [command] = call.args;
        const event = JSON.parse(command.input.Payload as string);

        return event.queryStringParameters;
    });
