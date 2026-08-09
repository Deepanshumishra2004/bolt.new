import Anthropic from '@anthropic-ai/sdk';
import 'dotenv/config';
import { BASE_PROMPT, getSystemPrompt } from './prompts.js';
import express from "express";
import type { TextBlock } from '@anthropic-ai/sdk/resources';
import { reactBasePrompt } from './defaults/react.js';
import { nodeBasePrompt } from './defaults/node.js';
import cors from "cors";

const app = express();
app.use(express.json({ limit: '10mb' }));
app.use(cors());

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY // defaults to process.env["ANTHROPIC_API_KEY"]
});

const MODEL = 'claude-sonnet-4-5';

function existingFilesNote(basePrompt: string) {
  return `Here is an artifact that contains all files of the project visible to you.\nConsider the contents of ALL files in the project.\n\n${basePrompt}\n\nHere is a list of files that exist on the file system but are not being shown to you:\n\n  - .gitignore\n  - package-lock.json\n`;
}

app.post('/template', async (req, res) => {
  const prompt = req.body.prompt;

  if (typeof prompt !== 'string' || !prompt.trim()) {
    res.status(400).json({ message: 'prompt is required' });
    return;
  }

  try {
    const response = await anthropic.messages.create({
      messages: [{ role: 'user', content: prompt }],
      model: MODEL,
      max_tokens: 200,
      system: "the see the user prompt tell the relvant stack with this ethier 'react' or 'node'. just one word . don't send any extra thing"
    });

    const ans = (response.content[0] as TextBlock).text.trim().toLowerCase();

    if (ans === 'react') {
      res.json({
        PROMPT: [BASE_PROMPT, existingFilesNote(reactBasePrompt)],
        ui_prompt: [reactBasePrompt]
      });
      return;
    }

    if (ans === 'node') {
      res.json({
        PROMPT: [BASE_PROMPT, existingFilesNote(nodeBasePrompt)],
        ui_prompt: [nodeBasePrompt]
      });
      return;
    }

    res.status(400).json({ message: 'the message has not relavant stack' });
  } catch (err) {
    console.error('/template failed', err);
    res.status(500).json({ message: err instanceof Error ? err.message : 'unexpected error' });
  }
});

app.post('/chat', async (req, res) => {
  const messages = req.body.messages;

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ message: 'messages must be a non empty array' });
    return;
  }

  try {
    const response = await anthropic.messages.create({
      messages,
      model: MODEL,
      max_tokens: 8000,
      system: getSystemPrompt()
    });

    const text = response.content
      .filter((block): block is TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    res.json({ response: text });
  } catch (err) {
    console.error('/chat failed', err);
    res.status(500).json({ message: err instanceof Error ? err.message : 'unexpected error' });
  }
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`backend listening on http://localhost:${port}`));
