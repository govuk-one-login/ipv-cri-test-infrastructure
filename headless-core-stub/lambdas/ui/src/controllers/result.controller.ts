import type { Request, Response } from "express";
import { base64Decode, base64Encode } from "../../../../utils/src/base64";
import { CallbackFunctionError, invokeCallbackFunction } from "../client/callback-function";
import { trimmedFormValue } from "../util/form-values";
import { logger } from "../util/logger";
import { RESULT_TEMPLATE, resultErrorModel, resultModel } from "../views/result-view";

export const headlessState = (state: string): string => {
    try {
        const payload = JSON.parse(base64Decode(state));
        delete payload.return_to_ui;
        return base64Encode(JSON.stringify(payload));
    } catch {
        return state;
    }
};

const get = async (req: Request, res: Response): Promise<void> => {
    const code = trimmedFormValue(req.query.code);
    const state = trimmedFormValue(req.query.state);
    const clientId = trimmedFormValue(req.query.client_id);
    const error = trimmedFormValue(req.query.error);

    if (error) {
        const description = trimmedFormValue(req.query.error_description);
        res.render(
            RESULT_TEMPLATE,
            resultErrorModel(`The CRI returned ${error}${description ? `: ${description}` : ""}`),
        );
        return;
    }

    if (!code) {
        res.status(400).render(RESULT_TEMPLATE, resultErrorModel("No auth code found"));
        return;
    }

    let jwt: string;
    try {
        jwt = await invokeCallbackFunction({
            code,
            ...(state && { state: headlessState(state) }),
            ...(clientId && { client_id: clientId }),
        });
    } catch (callbackError) {
        logger.error("Problem exchanging the auth code", callbackError as Error);
        const message =
            callbackError instanceof CallbackFunctionError ? callbackError.message : "Problem exchanging the auth code";
        res.status(502).render(RESULT_TEMPLATE, resultErrorModel(message));
        return;
    }

    res.render(RESULT_TEMPLATE, resultModel(jwt));
};

export { get };
