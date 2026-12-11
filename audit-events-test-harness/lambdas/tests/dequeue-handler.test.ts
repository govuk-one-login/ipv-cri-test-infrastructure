import { SQSEvent } from "aws-lambda";
import { PutItemCommand } from "@aws-sdk/client-dynamodb";
import { dbClient, logger, lambdaHandler } from "../src/dequeue-handler";
import { vi, it, describe, expect, afterEach } from "vitest";

vi.mock("@aws-sdk/client-dynamodb", () => ({
    DynamoDBClient: vi.fn().mockImplementation(function () {
        return {
            send: vi.fn(),
        };
    }),
    PutItemCommand: vi.fn().mockImplementation(function () {}),
}));

vi.mock("@aws-lambda-powertools/logger", () => ({
    Logger: vi.fn().mockImplementation(function () {
        return {
            info: vi.fn(),
            error: vi.fn(),
        };
    }),
}));

describe("dequeue-handler", () => {
    const body1 = JSON.stringify({
        event_name: "TEST_EVENT",
        timestamp: "12345678",
        user: {
            session_id: "sessionId1",
        },
    });
    const body2 = JSON.stringify({
        event_name: "TEST_EVENT",
        timestamp: "12345678",
        user: {
            session_id: "sessionId2",
        },
    });
    const event = {
        Records: [
            { messageId: "11111", body: body1 },
            { messageId: "22222", body: body2 },
        ],
    };

    afterEach(() => vi.resetAllMocks());

    it("Returns no batchItemFailures if all events were successfully put into the DB", async () => {
        vi.spyOn(dbClient, "send").mockReturnValueOnce();

        const result = await lambdaHandler(event as SQSEvent);
        expect(logger.info).toHaveBeenCalledWith("Starting to process records");
        expect(logger.info).toHaveBeenCalledWith({
            message: "Event successfully saved to table",
            tableName: "audit-events-table",
            partitionKey: "SESSION#sessionId1",
            sessionId: "sessionId1",
            eventName: "TEST_EVENT",
        });
        expect(logger.info).toHaveBeenCalledWith({
            message: "Event successfully saved to table",
            tableName: "audit-events-table",
            partitionKey: "SESSION#sessionId2",
            sessionId: "sessionId2",
            eventName: "TEST_EVENT",
        });
        expect(PutItemCommand).toHaveBeenCalledWith(
            expect.objectContaining({
                TableName: "audit-events-table",
                Item: expect.objectContaining({
                    partitionKey: { S: "SESSION#sessionId1" },
                    sortKey: { S: "TXMA#TEST_EVENT#12345678#11111" },
                    event: { S: body1 },
                }),
            }),
        );
        expect(PutItemCommand).toHaveBeenCalledWith(
            expect.objectContaining({
                TableName: "audit-events-table",
                Item: expect.objectContaining({
                    partitionKey: { S: "SESSION#sessionId2" },
                    sortKey: { S: "TXMA#TEST_EVENT#12345678#22222" },
                    event: { S: body2 },
                }),
            }),
        );
        expect(logger.info).toHaveBeenCalledWith("Finished processing records");
        expect(result).toEqual({ batchItemFailures: [] });
    });

    it("Returns batchItemFailures if events could not be put into the DB", async () => {
        const error = new Error("Failed to send to DDB");
        vi.spyOn(dbClient, "send").mockImplementationOnce(() => {
            throw error;
        });

        const result = await lambdaHandler(event as SQSEvent);
        expect(logger.error).toHaveBeenCalledWith({
            message: "Error writing events to DB table audit-events-table",
            error,
        });
        expect(logger.info).toHaveBeenCalledWith("Finished processing records");
        expect(result).toEqual({
            batchItemFailures: [{ itemIdentifier: "11111" }],
        });
    });

    it("Saves events without a session under their component", async () => {
        const sessionlessBody = JSON.stringify({
            component_id: "review-ob.dev.account.gov.uk",
            event_name: "OB_WEBHOOK_RECEIVED",
            timestamp: "12345678",
            extensions: { consentId: "consent-1" },
        });

        const result = await lambdaHandler({ Records: [{ messageId: "33333", body: sessionlessBody }] } as SQSEvent);

        expect(PutItemCommand).toHaveBeenCalledWith(
            expect.objectContaining({
                Item: expect.objectContaining({
                    partitionKey: { S: "COMPONENT#review-ob.dev.account.gov.uk" },
                    sortKey: { S: "TXMA#OB_WEBHOOK_RECEIVED#12345678#33333" },
                }),
            }),
        );
        expect(result).toEqual({ batchItemFailures: [] });
    });

    it("Fails only the events that cannot be read", async () => {
        const unkeyedBody = JSON.stringify({ event_name: "TEST_EVENT", timestamp: "12345678" });
        const unreadableEvent = {
            Records: [
                { messageId: "44444", body: unkeyedBody },
                { messageId: "55555", body: "not json" },
                { messageId: "11111", body: body1 },
            ],
        };

        const result = await lambdaHandler(unreadableEvent as SQSEvent);

        expect(logger.error).toHaveBeenCalledWith(
            expect.objectContaining({ message: "Error reading event", messageId: "44444" }),
        );
        expect(logger.error).toHaveBeenCalledWith(
            expect.objectContaining({ message: "Error reading event", messageId: "55555" }),
        );
        expect(dbClient.send).toHaveBeenCalledTimes(1);
        expect(result).toEqual({
            batchItemFailures: [{ itemIdentifier: "44444" }, { itemIdentifier: "55555" }],
        });
    });
});
