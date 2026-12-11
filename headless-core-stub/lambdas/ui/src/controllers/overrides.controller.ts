import type { PersonExtendedMatchingClass } from "@govuk-one-login/data-vocab/credentials";
import type { Request, Response } from "express";
import { DEFAULT_CLIENT_ID } from "../../../../utils/src/constants";
import { trimmedFormValue } from "../util/form-values";
import {
    DEFAULT_SHARED_CLAIMS_JSON,
    OVERRIDES_TEMPLATE,
    type OverridesFieldErrors,
    type OverridesFormValues,
    overridesModel,
} from "../views/overrides-view";
import { redirectToAuthorise } from "../util/redirect-to-authorise";
import { validateStartForm } from "./start.controller";

type ValidatedOverridesForm =
    | { values: OverridesFormValues; authoriseBase: URL; sharedClaims: PersonExtendedMatchingClass }
    | { values: OverridesFormValues; errors: OverridesFieldErrors };

const parseSharedClaims = (json: string): { sharedClaims: PersonExtendedMatchingClass } | { error: string } => {
    if (!json) {
        return { error: "Enter the shared claims" };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(json);
    } catch {
        return { error: "Shared claims must be valid JSON" };
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        return { error: "Shared claims must be a JSON object" };
    }

    return { sharedClaims: parsed as PersonExtendedMatchingClass };
};

export const validateOverridesForm = (body: Record<string, unknown>): ValidatedOverridesForm => {
    const startForm = validateStartForm(body);
    const values: OverridesFormValues = {
        ...startForm.values,
        sharedClaims: trimmedFormValue(body.shared_claims),
        context: trimmedFormValue(body.context),
    };
    const parsedSharedClaims = parseSharedClaims(values.sharedClaims);

    if ("errors" in startForm || "error" in parsedSharedClaims) {
        const errors: OverridesFieldErrors = "errors" in startForm ? { ...startForm.errors } : {};
        if ("error" in parsedSharedClaims) {
            errors.sharedClaims = parsedSharedClaims.error;
        }
        return { values, errors };
    }

    return { values, authoriseBase: startForm.authoriseBase, sharedClaims: parsedSharedClaims.sharedClaims };
};

const get = (_req: Request, res: Response): void => {
    res.render(
        OVERRIDES_TEMPLATE,
        overridesModel({
            values: {
                clientId: DEFAULT_CLIENT_ID,
                authoriseBaseUrl: process.env.CRI_FRONTEND_URL ?? "",
                sharedClaims: DEFAULT_SHARED_CLAIMS_JSON,
                context: "",
            },
        }),
    );
};

const post = async (req: Request, res: Response): Promise<void> => {
    const form = validateOverridesForm(req.body ?? {});

    if ("errors" in form) {
        res.status(400).render(OVERRIDES_TEMPLATE, overridesModel({ values: form.values, errors: form.errors }));
        return;
    }

    await redirectToAuthorise(res, {
        authoriseBase: form.authoriseBase,
        claimsSetOverrides: {
            client_id: form.values.clientId,
            shared_claims: form.sharedClaims,
            ...(form.values.context && { context: form.values.context }),
        },
        renderError: (message) =>
            res.render(OVERRIDES_TEMPLATE, overridesModel({ values: form.values, errors: { form: message } })),
    });
};

export { get, post };
