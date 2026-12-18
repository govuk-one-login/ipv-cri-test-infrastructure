import { Router } from "express";
import { assetsController, overridesController, resultController, startController } from "./controllers";
import { FAVICON_PATH, OVERRIDES_PATH, RESULT_PATH, START_PATH, STYLESHEET_PATH, UI_ROOT } from "./paths";

export const routes = (): Router => {
    const router = Router();

    router.get(STYLESHEET_PATH, assetsController.getStylesheet);
    router.get(FAVICON_PATH, assetsController.getFavicon);

    router.get(UI_ROOT, startController.get);
    router.post(START_PATH, startController.post);

    router.get(OVERRIDES_PATH, overridesController.get);
    router.post(OVERRIDES_PATH, overridesController.post);

    router.get(RESULT_PATH, resultController.get);

    return router;
};
