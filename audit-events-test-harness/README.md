# Test Harness

This is a test harness that listens to events from the TxMA SQS queue and puts them into a test events table which can
then be accessed using an API to allow automated testing of TxMA events.

The test harness is its own stack and can be deployed to whichever accounts it's needed in by using the GitHub action.

Please note this should only be used in dev and build environments as staging and above are integrated with TxMA.

## How to use

1. `TxmaStackName` can be provided to tell the test harness which audit event queue it should be listening to
2. Events added to this queue are saved to the stack's `AuditEventsTable` and are available for 6 mins
3. Retrieve events from the table with `GET /events` (see below)

### Retrieving events

`GET <TestHarnessExecuteUrl>events?partitionKey=<partitionKey>&sortKey=<sortKey>`

- The base URL is the stack's `TestHarnessExecuteUrl` output
- Requests must be signed with SigV4 for the `execute-api` service (see `integration-tests/helpers/fetch.ts`)
- Both query parameters are required. `sortKey` is matched as a prefix, so `TXMA#<event_name>` returns every event with
  that name. Don't forget to encode the parameters.

#### Example response

```json
[
    {
        "partitionKey": {
            "S": "SESSION#1fbc5730-9d17-416d-b2ca-0be90e1e93f5"
        },
        "sortKey": {
            "S": "TXMA#OB_VC_ISSUED#1765450000#3f2b..."
        },
        "event": {
            "S": "{\"event_name\":\"OB_VC_ISSUED\",...}"
        }
    }
]
```

### Event keys

| Event                         | `partitionKey`             | `sortKey`                                        |
|-------------------------------|----------------------------|--------------------------------------------------|
| Has `user.session_id`         | `SESSION#<session_id>`     | `TXMA#<event_name>#<timestamp>#<sqs message id>` |
| No session (e.g. OB webhooks) | `COMPONENT#<component_id>` | `TXMA#<event_name>#<timestamp>#<sqs message id>` |

Events without a session from every test run share a partition so you will need to filter the results on a field from
the event (for ex. `extensions.consentId`).

## Architecture

Architecture diagram in an example CRI account

![Architecture diagram](docs/test-harness.png)
