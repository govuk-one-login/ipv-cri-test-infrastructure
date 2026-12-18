import { LambdaClient } from "@aws-sdk/client-lambda";
import { mockClient } from "aws-sdk-client-mock";

export const lambdaClientMock = mockClient(LambdaClient);
