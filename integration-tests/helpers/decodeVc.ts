import { decodeJwt } from "jose";

export function decodeVc(jwt: string) {
    try {
        return decodeJwt(jwt);
    } catch (err: unknown) {
        throw new Error(`Failed to decode VC JWT: ${(err as Error).message}`, {
            cause: err,
        });
    }
}
