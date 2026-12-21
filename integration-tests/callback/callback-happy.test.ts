import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CLIENT_ID } from "../../headless-core-stub/utils/src/constants";
import { decodeVc } from "../helpers/decodeVc";
import { stackOutputs } from "../helpers/cloudformation";
import { signedFetch } from "../helpers/fetch";
import { buildCallbackUrl, invokeCallback } from "../helpers/callback";
import { completeCheckHmrcJourney } from "../helpers/checkHmrc";
import { APIGatewayClient } from "@aws-sdk/client-api-gateway";
import { CallBackService } from "../../headless-core-stub/lambdas/callback/src/services/callback-service";

const nino = "AA123456C";
const { TestHarnessExecuteUrl } = await stackOutputs(process.env.STACK_NAME);
const testHarnessExecuteUrl = TestHarnessExecuteUrl;

describe("callback request happy path - Check HMRC", { tags: ["check-hmrc-callback"] }, () => {
    let checkHmrcClient: APIGatewayClient;
    let privateApiGatewayId: string;

    beforeAll(async () => {
        checkHmrcClient = new APIGatewayClient({ region: "eu-west-2" });

        privateApiGatewayId = process.env.CHECK_HMRC_PRIVATE_API_ID!;
        if (!privateApiGatewayId) {
            throw new Error("CHECK_HMRC_PRIVATE_API_ID is not provided");
        }
    });

    it("returns 200 with a VC JWT for a valid authorization code", async () => {
        const { authorizationCode, clientId, state } = await completeCheckHmrcJourney(
            checkHmrcClient,
            testHarnessExecuteUrl,
            privateApiGatewayId,
        );

        const response = await signedFetch(
            buildCallbackUrl(testHarnessExecuteUrl, authorizationCode, state, clientId),
            { method: "GET" },
        );
        const body = await response.text();
        expect(response.status).toBe(200);

        const decode = decodeVc(body);
        expect(decode["vc"]).toBeDefined();
    }, 120_000);
});

describe("callback request happy path - Imposter", { tags: ["imposter"] }, () => {
    const imposterUrl = process.env.IMPOSTER_URL;

    beforeEach(() => {
        vi.spyOn(CallBackService.prototype, "fetchApiKeyValue").mockResolvedValue("mock-api-key");
    });

    it("returns 200 when a valid client_id override is provided", async () => {
        const response = await invokeCallback(imposterUrl, testHarnessExecuteUrl, true, DEFAULT_CLIENT_ID);

        expect(response.statusCode).toBe(200);

        const decode = decodeVc(response.body);
        expect(decode["vc"]).toBeDefined();
    });

    it("returns a VC JWT with the expected claims", async () => {
        const response = await invokeCallback(imposterUrl, testHarnessExecuteUrl, true, DEFAULT_CLIENT_ID);

        expect(response.statusCode).toBe(200);

        const decode = decodeVc(response.body);

        expect(decode["vc"]).toMatchObject({
            type: ["VerifiableCredential", "IdentityCheckCredential"],
            credentialSubject: {
                socialSecurityRecord: [
                    {
                        personalNumber: nino,
                    },
                ],
                birthDate: [
                    {
                        value: "1965-07-08",
                    },
                ],
                name: [
                    {
                        nameParts: [
                            {
                                type: "GivenName",
                                value: "KENNETH",
                            },
                            {
                                type: "FamilyName",
                                value: "DECERQUEIRA",
                            },
                        ],
                    },
                ],
            },
            evidence: [
                {
                    type: "IdentityCheck",
                    strengthScore: 2,
                    validityScore: 2,
                    checkDetails: [
                        {
                            checkMethod: "data",
                        },
                    ],
                    txn: "mock_txn_header",
                },
            ],
        });
    });
});
