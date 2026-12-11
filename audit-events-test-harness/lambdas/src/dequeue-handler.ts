import { PutItemCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";
import type { LambdaInterface } from "@aws-lambda-powertools/commons/types";
import { Logger } from "@aws-lambda-powertools/logger";
import { SQSEvent, SQSBatchItemFailure } from "aws-lambda";

export const logger = new Logger();
export const dbClient = new DynamoDBClient({ region: process.env.REGION });
export const snsClient = new SNSClient({ region: process.env.REGION });

export class DequeueLambdaHandler implements LambdaInterface {
    async handler(event: SQSEvent): Promise<{ batchItemFailures: SQSBatchItemFailure[] }> {
        logger.info("Starting to process records");

        const tableName = process.env.EVENTS_TABLE_NAME;
        const relayTopicArn = process.env.RELAY_TOPIC_ARN;
        const batchItemFailures: SQSBatchItemFailure[] = [];

        for (const { body, messageId } of event.Records) {
            let eventData: ReturnType<typeof this.getEventData>;
            try {
                eventData = this.getEventData(body);
            } catch (error) {
                batchItemFailures.push({ itemIdentifier: messageId });
                logger.error({ message: "Error reading event", messageId, error });
                continue;
            }

            const { partitionKey, sessionId, eventName, timestamp } = eventData;
            const nowInSeconds = Math.floor(Date.now() / 1000);
            const ttl = nowInSeconds + 360;

            const putItemCommand: PutItemCommand = new PutItemCommand({
                TableName: tableName,
                Item: {
                    partitionKey: { S: partitionKey },
                    sortKey: { S: `TXMA#${eventName}#${timestamp}#${messageId}` },
                    event: { S: body },
                    expiryDate: { N: ttl.toString() },
                },
            });

            try {
                await dbClient.send(putItemCommand);
                logger.info({
                    message: "Event successfully saved to table",
                    tableName,
                    partitionKey,
                    sessionId,
                    eventName,
                });
            } catch (error) {
                batchItemFailures.push({ itemIdentifier: messageId });
                logger.error({ message: `Error writing events to DB table ${tableName}`, error });
                continue;
            }

            if (relayTopicArn) {
                try {
                    await snsClient.send(new PublishCommand({ TopicArn: relayTopicArn, Message: body }));
                    logger.info({ message: "Event relayed to SNS topic", relayTopicArn, sessionId, eventName });
                } catch (error) {
                    logger.error({ message: "Error relaying event to SNS topic", relayTopicArn, error });
                }
            }
        }

        logger.info("Finished processing records");
        return { batchItemFailures };
    }

    getEventData(eventBody: string) {
        const body = JSON.parse(eventBody);
        const sessionId: string | undefined = body.user?.session_id;
        const componentId: string | undefined = body.component_id;

        if (!sessionId && !componentId) {
            throw new Error("Event has neither user.session_id nor component_id");
        }

        return {
            partitionKey: sessionId ? `SESSION#${sessionId}` : `COMPONENT#${componentId}`,
            eventName: body.event_name,
            sessionId,
            timestamp: body.timestamp,
        };
    }
}

const handlerClass = new DequeueLambdaHandler();
export const lambdaHandler = handlerClass.handler.bind(handlerClass);
