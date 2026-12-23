import type { Response } from "express";
import type { ClaimsSetOverrides } from "../../../start/src/types/claims-set-overrides";
import { invokeStartFunction, StartFunctionError } from "../client/start-function";
import { buildAuthoriseUrl } from "./authorise-url";
import { logger } from "./logger";

export const redirectToAuthorise = async (
    res: Response,
    {
        authoriseBase,
        claimsSetOverrides,
        renderError,
    }: { authoriseBase: URL; claimsSetOverrides: ClaimsSetOverrides; renderError: (message: string) => void },
): Promise<void> => {
    try {
        const { client_id, request } = await invokeStartFunction({ ...claimsSetOverrides, return_to_ui: true });
        const authoriseUrl = buildAuthoriseUrl({ base: authoriseBase, clientId: client_id, request });

        logger.info("Starting journey", { clientId: client_id, authoriseOrigin: authoriseUrl.origin });
        res.redirect(302, authoriseUrl.toString());
    } catch (error) {
        logger.error("Problem starting journey", error as Error);
        const message = error instanceof StartFunctionError ? error.message : "Problem starting journey";
        res.status(502);
        renderError(message);
    }
};
