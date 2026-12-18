import { extractMessage, invokeFunction } from "./base/invoke-function";

export type CallbackQuery = {
    code: string;
    state?: string;
    client_id?: string;
};

export class CallbackFunctionError extends Error {}

export const invokeCallbackFunction = async (query: CallbackQuery): Promise<string> => {
    const functionName = process.env.CALLBACK_FUNCTION_NAME;
    if (!functionName) {
        throw new CallbackFunctionError("CALLBACK_FUNCTION_NAME is not configured");
    }

    const response = await invokeFunction(functionName, { queryStringParameters: query }, CallbackFunctionError);

    if (response.statusCode !== 200) {
        throw new CallbackFunctionError(`Function returned ${response.statusCode}: ${extractMessage(response.body)}`);
    }

    if (!response.body) {
        throw new CallbackFunctionError("Function did not return a credential");
    }

    return response.body;
};
