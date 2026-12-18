import { InvokeCommand, InvokeCommandOutput, LambdaClient } from "@aws-sdk/client-lambda";
import { logger } from "../../util/logger";

const lambdaClient = new LambdaClient({
    region: process.env.AWS_REGION,
    requestHandler: { connectionTimeout: 3_000, requestTimeout: 15_000 },
    maxAttempts: 2,
});

export type FunctionResponse = { statusCode?: number; body?: string };

type FunctionErrorType = new (message: string) => Error;

export const invokeFunction = async (
    functionName: string,
    event: object,
    FunctionError: FunctionErrorType,
): Promise<FunctionResponse> => {
    logger.info("Invoking function", { functionName });
    const startedAt = Date.now();

    let result: InvokeCommandOutput;
    try {
        result = await lambdaClient.send(
            new InvokeCommand({ FunctionName: functionName, Payload: JSON.stringify(event) }),
        );
    } catch (error) {
        logger.error("Could not reach function", {
            functionName,
            durationMs: Date.now() - startedAt,
            error: error as Error,
        });
        throw new FunctionError(`Could not reach function: ${(error as Error).message}`);
    }

    logger.info("Got reply", {
        functionName,
        durationMs: Date.now() - startedAt,
        functionError: result.FunctionError,
    });

    if (result.FunctionError) {
        throw new FunctionError(`Function error: ${result.FunctionError}`);
    }

    const payload = result.Payload ? new TextDecoder().decode(result.Payload) : "";

    try {
        return JSON.parse(payload);
    } catch {
        throw new FunctionError("Function returned a response that could not be parsed");
    }
};

export const extractMessage = (body?: string): string => {
    if (!body) {
        return "no response body";
    }

    try {
        const parsed = JSON.parse(body);
        return parsed.message ?? body;
    } catch {
        return body;
    }
};
