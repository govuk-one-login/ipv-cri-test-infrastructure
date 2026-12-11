import { DEFAULT_SHARED_CLAIMS } from "../../../../utils/src/constants";
import { errorModel } from "./error-model";
import { START_FIELD_IDS, type StartFormValues } from "./start-view";

export const OVERRIDES_TEMPLATE = "overrides.njk";

export const DEFAULT_SHARED_CLAIMS_JSON = JSON.stringify(DEFAULT_SHARED_CLAIMS, null, 4);

export type OverridesFormValues = StartFormValues & {
    sharedClaims: string;
    context: string;
};

export type OverridesFieldErrors = Partial<Record<keyof OverridesFormValues | "form", string>>;

const OVERRIDES_FIELD_IDS: Record<string, string> = {
    ...START_FIELD_IDS,
    sharedClaims: "shared_claims",
    context: "context",
};

export const overridesModel = ({
    values,
    errors = {},
}: {
    values: OverridesFormValues;
    errors?: OverridesFieldErrors;
}) => ({
    title: "Shared claims overrides",
    values,
    ...errorModel(errors, OVERRIDES_FIELD_IDS),
});
