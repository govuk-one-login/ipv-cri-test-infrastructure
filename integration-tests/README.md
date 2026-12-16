# Test Resources Integration Tests

To run integration tests against a deployed stack, ensure that you are authenticated for the correct account and run:

To run the callback integration tests against imposter, run `docker compose up`.

```
STACK_NAME={test-resources-stack-name} IMPOSTER_URL={imposter url} AWS_REGION=eu-west-2 npm run test:integration
```

# Test Resources Callback integration tests - Check HMRC

Authenticate against the correct Check HMRC AWS account to use the deployed Check HMRC stack to retrieve the private api
key id.

Run against a deployed stack and use the following command:

```
STACK_NAME={test-resources-stack-name} CHECK_HMRC_PRIVATE_API_ID={private-api-id) AWS_REGION=eu-west-2 npm run test:integration:hmrc
```

# Test Resources Callback integration tests - Imposter

To run the callback integration tests against imposter, run `docker compose up`.

Authenticate against AWS account to fetch the required SSM config.

Then run the following command:

`STACK_NAME={test-resources-stack-name} IMPOSTER_URL={imposter url } npm run test:integration`
