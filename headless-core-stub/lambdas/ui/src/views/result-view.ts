import { decodeJwt, decodeProtectedHeader, type JWTPayload } from "jose";

export const RESULT_TEMPLATE = "result.njk";

type SummaryRow = { key: { text: string }; value: { text: string } };

type Evidence = Record<string, unknown>;

type VerifiableCredential = {
    type?: string[];
    evidence?: Evidence[];
};

const TITLE = "Credential issued";

const row = (key: string, value: string): SummaryRow => ({ key: { text: key }, value: { text: value } });

const formatTime = (seconds?: number): string | undefined =>
    seconds === undefined ? undefined : new Date(seconds * 1000).toISOString();

const formatEvidenceValue = (value: unknown): string | undefined => {
    if (["string", "number", "boolean"].includes(typeof value)) {
        return String(value);
    }

    if (Array.isArray(value)) {
        if (value.every((item) => typeof item !== "object")) {
            return value.length ? value.join(", ") : "None";
        }
        return `${value.length} ${value.length === 1 ? "entry" : "entries"}`;
    }

    return undefined;
};

const evidenceRows = (evidence: Evidence): SummaryRow[] =>
    Object.entries(evidence).flatMap(([key, value]) => {
        const formatted = formatEvidenceValue(value);
        return formatted === undefined ? [] : [row(key, formatted)];
    });

const credentialRows = (payload: JWTPayload, credential: VerifiableCredential): SummaryRow[] => {
    const credentialTypes = credential.type?.filter((type) => type !== "VerifiableCredential") ?? [];
    const rows: [string, string | undefined][] = [
        ["Credential type", credentialTypes.join(", ") || undefined],
        ["Issuer", payload.iss],
        ["Subject", payload.sub],
        ["Issued", formatTime(payload.nbf ?? payload.iat)],
        ["Expires", formatTime(payload.exp)],
        ["JWT ID", payload.jti],
    ];

    return rows.flatMap(([key, value]) => (value === undefined ? [] : [row(key, value)]));
};

const formatJson = (value: unknown): string => JSON.stringify(value, null, 4);

export const resultModel = (jwt: string) => {
    let header;
    let payload: JWTPayload;
    try {
        header = decodeProtectedHeader(jwt);
        payload = decodeJwt(jwt);
    } catch {
        return { ...resultErrorModel("The CRI returned something that is not a JWT"), jwt };
    }

    const credential = (payload.vc ?? {}) as VerifiableCredential;

    return {
        title: TITLE,
        jwt,
        summaryRows: credentialRows(payload, credential),
        evidence: (credential.evidence ?? []).map(evidenceRows),
        header: formatJson(header),
        payload: formatJson(payload),
    };
};

export const resultErrorModel = (message: string) => ({
    title: TITLE,
    errorList: [{ text: message }],
});
