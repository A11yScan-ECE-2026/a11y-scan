import { config } from "./config.js";

/** Envoie (optionnellement) le résultat à l'API d'Amine. Ne fait jamais planter l'audit. */
export async function notifyApi(payload) {
  if (!config.apiCallbackUrl) return;
  try {
    await fetch(`${config.apiCallbackUrl}/${encodeURIComponent(payload.auditId)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn("[notify] API injoignable :", err.message);
  }
}
