import Anthropic from '@anthropic-ai/sdk';
import 'dotenv/config';
import { BASE_PROMPT, getSystemPrompt } from './prompts.js';
import express from "express";
import { reactBasePrompt } from './defaults/react.js';
import { nodeBasePrompt } from './defaults/node.js';
import cors from "cors";
const app = express();
app.use(express.json());
app.use(cors());
const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY // defaults to process.env["ANTHROPIC_API_KEY"]
});
app.post('/template', async (req, res) => {
    const prompt = req.body.prompt;
    const response = await anthropic.messages.create({
        messages: [{ role: 'user', content: prompt }],
        model: 'claude-sonnet-4-5',
        max_tokens: 200,
        system: "the see the user prompt tell the relvant stack with this ethier 'react' or 'node'. just one word . don't send any extra thing"
    });
    const ans = response.content[0].text;
    if (ans == 'react') {
        res.json({
            PROMPT: [BASE_PROMPT, `Here is an artifact that contains all files of the project visible to you.\nConsider the contents of ALL files in the project.\n\n${reactBasePrompt}\n\nHere is a list of files that exist on the file system but are not being shown to you:\n\n  - .gitignore\n  - package-lock.json\n`],
            ui_prompt: [reactBasePrompt]
        });
    }
    if (ans == 'node') {
        res.json({
            PROMPT: [BASE_PROMPT, `Here is an artifact that contains all files of the project visible to you.\nConsider the contents of ALL files in the project.\n\n${reactBasePrompt}\n\nHere is a list of files that exist on the file system but are not being shown to you:\n\n  - .gitignore\n  - package-lock.json\n`],
            ui_prompt: [nodeBasePrompt]
        });
        return;
    }
    res.status(401).json({ message: 'the message has not relavant stack' });
    return;
});
app.post('/chat', async (req, res) => {
    const message = req.body.message;
    const msg = await anthropic.messages.create({
        messages: message,
        model: 'claude-sonnet-4-5',
        max_tokens: 8000,
        system: getSystemPrompt()
    });
    console.log(msg);
});
app.listen(3001);
//# sourceMappingURL=index.js.map