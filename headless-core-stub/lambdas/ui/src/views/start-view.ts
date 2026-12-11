import { DEFAULT_CLIENT_ID, DEFAULT_SHARED_CLAIMS } from "../../../../utils/src/constants";
import { errorModel } from "./error-model";

export const START_TEMPLATE = "start.njk";

export type StartFormValues = {
    clientId: string;
    authoriseBaseUrl: string;
};

export type FieldErrors = Partial<Record<keyof StartFormValues | "form", string>>;

export const START_FIELD_IDS: Record<string, string> = {
    clientId: "client_id",
    authoriseBaseUrl: "authorise_base_url",
};

const CLIENT_ID_OPTIONS = [
    { value: DEFAULT_CLIENT_ID, text: "IPV CORE STUB AWS HEADLESS" },
    { value: "ipv-core-stub-aws-build", text: "IPV CORE STUB (THIRD PARTY STUB)" },
    { value: "ipv-core-stub-aws-build_3rdparty", text: "IPV CORE STUB (THIRD PARTY PROD)" },
];

export const clientIdItems = (selectedClientId: string) =>
    CLIENT_ID_OPTIONS.map((option) => ({ ...option, selected: option.value === selectedClientId }));

const namePart = (type: string): string =>
    DEFAULT_SHARED_CLAIMS.name?.[0]?.nameParts?.find((part) => part.type === type)?.value ?? "";

const name = {
    givenName: namePart("GivenName"),
    familyName: namePart("FamilyName"),
};

export const startModel = ({ values, errors = {} }: { values: StartFormValues; errors?: FieldErrors }) => ({
    title: "Start a journey",
    values,
    clientIdItems: clientIdItems(values.clientId),
    name,
    ...errorModel(errors, START_FIELD_IDS),
});
