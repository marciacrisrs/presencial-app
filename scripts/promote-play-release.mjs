// Promove uma versão que já está numa faixa da Play (ex.: internal) para outra (ex.: production),
// sem gerar AAB novo. Uso: node scripts/promote-play-release.mjs <packageName> <versionCode> <fromTrack> <toTrack>
import { readFileSync } from 'node:fs';
import { google } from 'googleapis';
import { GoogleAuth } from 'google-auth-library';

const [packageName, versionCodeArg, fromTrack, toTrack] = process.argv.slice(2);
if (!packageName || !versionCodeArg || !fromTrack || !toTrack) {
  console.error('Usage: node scripts/promote-play-release.mjs <packageName> <versionCode> <fromTrack> <toTrack>');
  process.exit(1);
}
const versionCode = String(Number(versionCodeArg));
if (versionCode === 'NaN') {
  console.error(`versionCode inválido: ${versionCodeArg}`);
  process.exit(1);
}

const credentialsJson = process.env.PLAY_STORE_SERVICE_ACCOUNT_JSON;
if (!credentialsJson) {
  console.error('PLAY_STORE_SERVICE_ACCOUNT_JSON is required');
  process.exit(1);
}

const auth = new GoogleAuth({
  credentials: JSON.parse(credentialsJson),
  scopes: ['https://www.googleapis.com/auth/androidpublisher'],
});
const androidPublisher = google.androidpublisher({ version: 'v3', auth: await auth.getClient() });

function fallbackReleaseNotes() {
  const text = readFileSync('distribution/whatsnew/pt-BR/whatsnew', 'utf8').trim();
  return text ? [{ language: 'pt-BR', text }] : undefined;
}

async function promote(changesNotSentForReview) {
  const edit = await androidPublisher.edits.insert({ packageName });
  const editId = edit.data.id;
  let committed = false;
  try {
    const { data: source } = await androidPublisher.edits.tracks.get({ packageName, editId, track: fromTrack });
    const release = (source.releases ?? []).find((r) => (r.versionCodes ?? []).map(String).includes(versionCode));
    if (!release) {
      throw new Error(`A versão ${versionCode} não está na faixa ${fromTrack}.`);
    }
    await androidPublisher.edits.tracks.update({
      packageName,
      editId,
      track: toTrack,
      requestBody: {
        track: toTrack,
        releases: [
          {
            name: release.name,
            versionCodes: [versionCode],
            status: 'completed',
            releaseNotes: release.releaseNotes?.length ? release.releaseNotes : fallbackReleaseNotes(),
          },
        ],
      },
    });
    await androidPublisher.edits.validate({ packageName, editId });
    const params = { packageName, editId };
    if (changesNotSentForReview) params.changesNotSentForReview = true;
    await androidPublisher.edits.commit(params);
    committed = true;
    console.log(`Versão ${versionCode} (${release.name}) enviada de ${fromTrack} para ${toTrack}.`);
  } finally {
    if (!committed) {
      await androidPublisher.edits.delete({ packageName, editId }).catch(() => {});
    }
  }
}

// A Play ora exige, ora recusa changesNotSentForReview, conforme o estado do app no Console.
try {
  await promote(false);
} catch (error) {
  const message = String(error?.message ?? error);
  if (!message.includes('changesNotSentForReview')) throw error;
  console.log('A Play pediu changesNotSentForReview; tentando de novo com ele.');
  await promote(true);
}
