import { expect, test } from 'vitest';
import { buildWorkflow, SOUNDS } from './generate-sounds.js';

test('every node link in the workflow points at an existing node output', () => {
  const workflow = buildWorkflow({ prompt: 'x', seconds: 1, seed: 7, prefix: 'p' });
  const links = Object.values(workflow)
    .flatMap((node) => Object.values(node.inputs))
    .filter(Array.isArray);
  for (const [nodeId] of links) expect(workflow).toHaveProperty(nodeId);
  expect(workflow.sampler.inputs.seed).toBe(7);
});

test('every sound respects EmptyLatentAudio minimum length', () => {
  const names = Object.keys(SOUNDS);
  expect(names).toEqual(['draw', 'flip', 'swap', 'match', 'wrong', 'swish']);
  for (const { seconds } of Object.values(SOUNDS)) expect(seconds).toBeGreaterThanOrEqual(1);
});
