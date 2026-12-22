// Generates card-sound variants with Stable Audio Open through a running ComfyUI (WEB-7).
//
// Usage (Node 24+, no install needed):
//   node scripts/generate-sounds.js
//   COMFYUI_URL=http://gpu-box:8188 node scripts/generate-sounds.js
//   ONLY=draw,flip node scripts/generate-sounds.js
//
// Environment (all optional):
//   COMFYUI_URL     ComfyUI server             (default http://127.0.0.1:8188)
//   CHECKPOINT      file in models/checkpoints (default stable-audio-open-1.0.safetensors)
//   TEXT_ENCODER    file in models/text_encoders (default t5_base.safetensors)
//   OUT_DIR         scratch folder             (default sound-variants)
//
// Writes OUT_DIR/<sound>-<n>.<ext> and OUT_DIR/index.html; open the page, listen, pick one per
// sound. Edit SOUNDS below to change prompts, lengths or the number of variants.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const comfyUrl = process.env.COMFYUI_URL ?? 'http://127.0.0.1:8188';
const checkpoint = process.env.CHECKPOINT ?? 'stable-audio-open-1.0.safetensors';
const textEncoder = process.env.TEXT_ENCODER ?? 't5_base.safetensors';
const outDir = process.env.OUT_DIR ?? 'sound-variants';
const variants = 3;

// Freesound-style titles and tags: the model was trained on Freesound, so this phrasing lands best.
const style = 'foley sound effect, isolated, close mic, dry, no room, high quality';

// EmptyLatentAudio's minimum is 1 s; shorter sounds get trimmed when the picks are wired in.
export const SOUNDS = {
  draw: { seconds: 1, prompt: `card drawn, single playing card slid off the top of a deck, soft paper friction, ${style}` },
  flip: { seconds: 1, prompt: `card flip, one playing card turned over and slapped onto a table, short paper snap, ${style}` },
  swap: { seconds: 1, prompt: `card swap, two playing cards quickly slid past each other on a table, light paper swoosh, ${style}` },
  // Picked: seed 3800509528 of this prompt, kept as apps/web/public/sounds/match.flac.
  match: { seconds: 1, prompt: `dealer dealing one playing card from a shoe onto green felt, crisp card snap, casino card table, foley, close-up, dry, high quality recording` },
  wrong: { seconds: 1, prompt: `single plastic poker chip tossed onto a felt table, dull muted clack, ${style}` },
  swish: { seconds: 1.5, prompt: `card shuffle, quick riffle shuffle of a deck of playing cards, casino dealer, ${style}` },
};

// ONLY=draw,flip regenerates just those sounds.
const only = process.env.ONLY?.split(',');

export const buildWorkflow = ({ prompt, seconds, seed, prefix }) => ({
  checkpoint: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: checkpoint } },
  encoder: { class_type: 'CLIPLoader', inputs: { clip_name: textEncoder, type: 'stable_audio' } },
  positive: { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['encoder', 0] } },
  negative: { class_type: 'CLIPTextEncode', inputs: { text: 'music, voice, speech, distorted, hum, noise, reverb, low quality', clip: ['encoder', 0] } },
  latent: { class_type: 'EmptyLatentAudio', inputs: { seconds, batch_size: 1 } },
  sampler: {
    class_type: 'KSampler',
    // Settings from ComfyUI's Stable Audio example workflow.
    inputs: {
      model: ['checkpoint', 0],
      seed,
      steps: 50,
      cfg: 4.98,
      sampler_name: 'dpmpp_3m_sde_gpu',
      scheduler: 'exponential',
      positive: ['positive', 0],
      negative: ['negative', 0],
      latent_image: ['latent', 0],
      denoise: 1,
    },
  },
  decode: { class_type: 'VAEDecodeAudio', inputs: { samples: ['sampler', 0], vae: ['checkpoint', 2] } },
  save: { class_type: 'SaveAudio', inputs: { audio: ['decode', 0], filename_prefix: prefix } },
});

export const buildIndexHtml = (filesBySound) => {
  const sections = Object.entries(filesBySound).map(([sound, files]) => {
    const players = files.map((file) => `<p>${file}<br><audio controls src="${file}"></audio></p>`);
    return `<h2>${sound}</h2>\n${players.join('\n')}`;
  });
  return `<!doctype html>\n<meta charset="utf-8">\n<title>Sound variants</title>\n${sections.join('\n')}\n`;
};

const request = async (path, init) => {
  const response = await fetch(`${comfyUrl}${path}`, init);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${path}: HTTP ${response.status} ${body}`);
  }
  return response;
};

const queuePrompt = async (workflow) => {
  const body = JSON.stringify({ prompt: workflow });
  const response = await request('/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const { prompt_id } = await response.json();
  return prompt_id;
};

const waitForOutputs = async (promptId) => {
  for (;;) {
    const response = await request(`/history/${promptId}`);
    const history = await response.json();
    const entry = history[promptId];
    if (entry?.status?.status_str === 'error') {
      const messages = JSON.stringify(entry.status.messages);
      throw new Error(`prompt ${promptId} failed: ${messages}`);
    }
    if (entry?.status?.completed) return entry.outputs.save.audio;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
};

const download = async ({ filename, subfolder, type }, target) => {
  const query = new URLSearchParams({ filename, subfolder, type });
  const response = await request(`/view?${query}`);
  const bytes = await response.bytes();
  await writeFile(target, bytes);
};

const main = async () => {
  await mkdir(outDir, { recursive: true });
  const filesBySound = {};
  for (const [sound, { prompt, seconds }] of Object.entries(SOUNDS).filter(([sound]) => !only || only.includes(sound))) {
    filesBySound[sound] = [];
    for (let n = 1; n <= variants; n++) {
      const random = Math.random();
      const seed = Math.floor(random * 2 ** 32);
      const workflow = buildWorkflow({ prompt, seconds, seed, prefix: `swap-sounds/${sound}-${n}` });
      const promptId = await queuePrompt(workflow);
      const [output] = await waitForOutputs(promptId);
      const extension = output.filename.split('.').pop();
      const file = `${sound}-${n}.${extension}`;
      const target = join(outDir, file);
      await download(output, target);
      filesBySound[sound].push(file);
      console.log(`${file} (seed ${seed})`);
    }
  }
  const html = buildIndexHtml(filesBySound);
  const indexPath = join(outDir, 'index.html');
  await writeFile(indexPath, html);
  console.log(`Open ${indexPath} to listen.`);
};

// Not import.meta.main: that is Node 24+ only, and older Node would exit silently.
if (import.meta.filename === process.argv[1]) await main();
