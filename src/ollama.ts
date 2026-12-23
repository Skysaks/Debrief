import { SCHEMA } from "./prompt.ts";

export const ADRESSE = "http://127.0.0.1:11434";
export const MODELE = "gemma4:12b";
/** Au-delà, un Mac de 16 Go manque de mémoire. Mieux vaut le dire que tronquer. */
export const CONTEXTE_MAX = 16384;
const SORTIE = 6000;

export class ErreurOllama extends Error {}

/** Approximation prudente pour du français : 3 caractères par jeton. */
export const jetons = (s: string) => Math.ceil(s.length / 3);

export async function modelesInstalles(adresse = ADRESSE): Promise<string[]> {
  const r = await fetch(`${adresse}/api/tags`, { signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new ErreurOllama(`Ollama répond ${r.status}.`);
  const d = (await r.json()) as { models?: { name: string }[] };
  return (d.models ?? []).map((m) => m.name);
}

export interface Reponse { texte: string; secondes: number }

export async function interroger(
  prompt: string, modele = MODELE, options: { adresse?: string; signal?: AbortSignal } = {},
): Promise<Reponse> {
  const besoin = jetons(prompt) + SORTIE;
  if (besoin > CONTEXTE_MAX) {
    throw new ErreurOllama(`Transcription trop longue pour un traitement local fiable (environ ${besoin} jetons, maximum ${CONTEXTE_MAX}). Découpez-la et analysez la partie où l'on négocie.`);
  }
  const debut = Date.now();
  let r: Response;
  try {
    r = await fetch(`${options.adresse ?? ADRESSE}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal ?? null,
      body: JSON.stringify({
        model: modele, stream: false, think: false, format: SCHEMA,
        messages: [{ role: "user", content: prompt }],
        // Sans num_ctx, Ollama coupe le début du prompt sans prévenir.
        options: { temperature: 0, seed: 1, num_ctx: Math.max(8192, Math.ceil(besoin / 2048) * 2048), num_predict: SORTIE },
      }),
    });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw e;
    throw new ErreurOllama("Ollama ne répond pas. Ouvrez l'application Ollama, puis réessayez.");
  }
  if (r.status === 403) throw new ErreurOllama("Ollama refuse cette page. Lancez-la avec « npm run dev » au lieu d'ouvrir le fichier directement.");
  if (r.status === 404) throw new ErreurOllama(`Le modèle ${modele} n'est pas installé. Dans le Terminal : ollama pull ${modele}`);
  if (!r.ok) throw new ErreurOllama(`Ollama répond ${r.status} : ${(await r.text()).slice(0, 200)}`);
  const d = (await r.json()) as { message?: { content?: string }; done_reason?: string };
  if (d.done_reason === "length") throw new ErreurOllama("Réponse coupée avant la fin : la transcription contient trop de mouvements pour ce modèle.");
  return { texte: d.message?.content ?? "", secondes: (Date.now() - debut) / 1000 };
}
