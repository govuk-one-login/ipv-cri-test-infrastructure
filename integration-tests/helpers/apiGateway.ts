import { APIGatewayClient, GetResourcesCommand, TestInvokeMethodCommand } from "@aws-sdk/client-api-gateway";

type BasicHttpMethod = "POST" | "GET" | "PUT" | "DELETE";

interface Request {
    method: BasicHttpMethod;
    path: string;
    headers?: Record<string, string>;
    jsonBody?: Record<string, unknown> | unknown[];
    queryParameters?: Record<string, string>;
}

export const invokeApi = async (client: APIGatewayClient, gatewayId: string, request: Request) => {
    const resources = await client.send(
        new GetResourcesCommand({
            restApiId: gatewayId,
            limit: 500,
        }),
    );
    const resourceId = resources.items?.find((resource) => resource.path === request.path)?.id;

    if (!resourceId) {
        throw new Error(`Resource ID not found for path: ${request.path}`);
    }
    const queryString = request.queryParameters
        ? "?" +
          Object.entries(request.queryParameters)
              .map(([key, value]) => `${key}=${value}`)
              .join("&")
        : "";

    const response = await client.send(
        new TestInvokeMethodCommand({
            restApiId: gatewayId,
            resourceId,
            httpMethod: request.method,
            pathWithQueryString: `${request.path}${queryString}`,
            body: request.jsonBody ? JSON.stringify(request.jsonBody) : undefined,
            headers: {
                ...request.headers,
                ...(request.jsonBody ? { "Content-Type": "application/json" } : {}),
            },
        }),
    );

    return {
        status: response.status,
        body: response.body,
        headers: response.headers,
    };
};
