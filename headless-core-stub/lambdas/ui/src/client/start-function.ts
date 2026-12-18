import type { ClaimsSetOverrides } from "../../../start/src/types/claims-set-overrides";
import { extractMessage, invokeFunction } from "./base/invoke-function";

export type StartFunctionResponse = {
    client_id: string;
    request: string;
};

export class StartFunctionError extends Error {}

export const invokeStartFunction = async (claimsSetOverrides: ClaimsSetOverrides): Promise<StartFunctionResponse> => {
    const functionName = process.env.START_FUNCTION_NAME;
    if (!functionName) {
        throw new StartFunctionError("START_FUNCTION_NAME is not configured");
    }

    const response = await invokeFunction(
        functionName,
        { body: JSON.stringify(claimsSetOverrides) },
        StartFunctionError,
    );

    if (response.statusCode !== 200) {
        throw new StartFunctionError(`Function returned ${response.statusCode}: ${extractMessage(response.body)}`);
    }

    const { client_id, request } = JSON.parse(response.body as string) as Partial<StartFunctionResponse>;
    if (!client_id || !request) {
        throw new StartFunctionError("Function did not return a client_id and request");
    }

    return { client_id, request };
};
