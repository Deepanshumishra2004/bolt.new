'use client'

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { StructureFile } from "../utils/StructureFile";
import { FileNode, fileStr } from "../utils/type";
import { FileTree } from "../components/FileTree";
import { PreviewFrame } from "../components/PreviewFrame";
import { parseXml } from "../utils/ParseXml";

type ChatMessage = { role: "user" | "assistant"; content: string };
type LlmMessage = { role: "user" | "assistant"; content: string };

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3001";

// Everything outside of <boltArtifact> is the prose the model wrote for the user.
function toChatText(response: string) {
  const text = response.replace(/<boltArtifact[\s\S]*?<\/boltArtifact>/g, "").trim();
  return text || "Updated the project files.";
}

function mergeTree(target: FileNode, source: FileNode): FileNode {
  const children = [...(target.children ?? [])];

  for (const srcChild of source.children ?? []) {
    const index = children.findIndex((c) => c.name === srcChild.name);
    if (index === -1) {
      children.push(srcChild);
    } else if (srcChild.type === "file") {
      children[index] = { ...children[index], content: srcChild.content };
    } else {
      children[index] = mergeTree(children[index], srcChild);
    }
  }

  return { ...target, children };
}

function findFile(node: FileNode, path: string): FileNode | undefined {
  const [head, ...rest] = path.split("/");
  const child = node.children?.find((c) => c.name === head);
  if (!child) return undefined;
  return rest.length === 0 ? child : findFile(child, rest.join("/"));
}

export default function BoltClonePage() {
  const [submitted, setSubmitted] = useState(false);
  const [input, setInput] = useState("");
  const [activeTab, setActiveTab] = useState("code");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [llmMessages, setLlmMessages] = useState<LlmMessage[]>([]);
  const [files, setFiles] = useState<FileNode>();
  const [steps, setSteps] = useState<fileStr[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const stepIdRef = useRef(0);

  const selectedContent =
    files && selectedPath ? findFile(files, selectedPath)?.content : undefined;

  const handleSubmit = async () => {
    const prompt = input.trim();
    if (!prompt || loading) return;

    const firstMessage = !submitted;
    if (firstMessage) setSubmitted(true);
    setMessages((prev) => [...prev, { role: "user", content: prompt }]);
    setInput("");
    setError(undefined);
    setLoading(true);

    try {
      if (firstMessage) {
        await init(prompt);
      } else {
        await sendMessage(prompt, llmMessages);
      }
    } catch (err) {
      const message =
        axios.isAxiosError(err) && err.response?.data?.message
          ? String(err.response.data.message)
          : err instanceof Error
            ? err.message
            : "Unexpected error";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const init = async (prompt: string) => {
    const response = await axios.post(`${BACKEND_URL}/template`, { prompt });
    const uiPrompts: string[] = response.data.ui_prompt;
    const basePrompts: string[] = response.data.PROMPT;

    // The template artifact gives us the starter project to boot in WebContainer.
    await executeSteps(parseXml(uiPrompts.join("\n")));

    const history: LlmMessage[] = [
      ...basePrompts.map((content) => ({ role: "user" as const, content })),
      { role: "user" as const, content: prompt },
    ];

    await sendMessage(prompt, history, true);
  };

  const sendMessage = async (
    prompt: string,
    history: LlmMessage[],
    historyIncludesPrompt = false,
  ) => {
    const outgoing: LlmMessage[] = historyIncludesPrompt
      ? history
      : [...history, { role: "user", content: prompt }];

    const { data } = await axios.post(`${BACKEND_URL}/chat`, { messages: outgoing });
    const answer: string = data.response;

    setLlmMessages([...outgoing, { role: "assistant", content: answer }]);
    setMessages((prev) => [...prev, { role: "assistant", content: toChatText(answer) }]);

    await executeSteps(parseXml(answer));
  };

  const executeSteps = async (stepsToRun: fileStr[]) => {
    if (stepsToRun.length === 0) return;

    // Ids coming from the parser restart at 1 for every response, so they are
    // re-numbered here to stay unique across the whole conversation.
    const queued = stepsToRun.map((step) => ({ ...step, id: ++stepIdRef.current }));
    setSteps((prev) => [...prev, ...queued]);

    for (const step of queued) {
      setSteps((prev) =>
        prev.map((s) => (s.id === step.id ? { ...s, status: "in-progress" } : s)),
      );

      if (step.path) {
        const structured = StructureFile([{ path: step.path, content: step.content ?? "" }]);
        setFiles((prev) => (prev ? mergeTree(prev, structured) : structured));
      }

      setSteps((prev) =>
        prev.map((s) => (s.id === step.id ? { ...s, status: "completed" } : s)),
      );
    }
  };

  return (
    <div className="w-full h-screen bg-gradient-to-b from-[#0B0C10] to-[#1F2833] text-white font-sans flex overflow-hidden">
      {!submitted ? (
        <div className="flex flex-col items-center justify-center w-full text-center">
          <motion.h1
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl font-bold mb-6"
          >
            What will you <span className="text-blue-400 italic">build</span> today?
          </motion.h1>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="w-[600px] bg-[#0D1117] border border-gray-800 rounded-xl p-4 flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder="Let's build a prototype to validate my..."
              className="flex-1 bg-transparent outline-none text-gray-300 text-sm"
            />
            <button
              onClick={handleSubmit}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1 rounded-md text-sm"
            >
              Build now →
            </button>
          </motion.div>
        </div>
      ) : (
        <div className="flex w-full h-full">

          <motion.div
            initial={{ width: "100%" }}
            animate={{ width: "25%" }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
            className="border-r border-gray-800 p-4 flex flex-col"
          >
            <h2 className="text-xl font-semibold mb-4">Chat</h2>
            <div className="flex-1 overflow-y-auto space-y-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-sm whitespace-pre-wrap ${
                    msg.role === "user" ? "bg-gray-800" : "bg-blue-900/30 border border-blue-700"
                  }`}
                >
                  <span className="font-semibold">{msg.role === "user" ? "You" : "Bolt"}: </span>
                  {msg.content}
                </div>
              ))}

              {steps.length > 0 && (
                <div className="bg-blue-900/30 border border-blue-700 p-3 rounded-lg text-sm">
                  {steps.map((u) => (
                    <div key={u.id} className="text-sm mb-2">
                      <span className="font-semibold">{u.title}</span> —{" "}
                      <span
                        className={
                          u.status === "completed"
                            ? "text-green-400"
                            : u.status === "in-progress"
                              ? "text-yellow-400"
                              : "text-gray-400"
                        }
                      >
                        {u.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {loading && <div className="text-sm text-gray-400">Bolt is thinking…</div>}
              {error && (
                <div className="bg-red-900/30 border border-red-700 p-3 rounded-lg text-sm text-red-300">
                  {error}
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-gray-800 pt-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                placeholder="Type your message..."
                className="flex-1 bg-gray-900 text-gray-300 p-2 rounded-md text-sm outline-none"
              />
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white px-4 py-2 rounded-md text-sm"
              >
                Send
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="flex-1 flex flex-col"
          >
            <div className="flex items-center justify-between border-b border-gray-800 p-3 bg-[#0D1117]">
              <div className="flex gap-2">
                <button
                  onClick={() => setActiveTab("code")}
                  className={`px-4 py-1 rounded-md text-sm ${activeTab === "code" ? "bg-blue-600" : "bg-gray-800"}`}
                >
                  Code
                </button>
                <button
                  onClick={() => setActiveTab("preview")}
                  className={`px-4 py-1 rounded-md text-sm ${activeTab === "preview" ? "bg-blue-600" : "bg-gray-800"}`}
                >
                  Preview
                </button>
              </div>
            </div>

            <div className={`flex-1 min-h-0 ${activeTab === "code" ? "flex" : "hidden"}`}>
              <div className="w-1/4 border-r border-gray-800 p-3 text-sm bg-[#0B0C10] overflow-auto">
                {files ? (
                  <FileTree node={files} onSelectFile={setSelectedPath} selectedPath={selectedPath} />
                ) : (
                  <p>Loading project...</p>
                )}
              </div>

              <div className="flex-1 p-4 overflow-auto bg-[#0D1117]">
                <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">
                  {selectedContent || "Select a file from the sidebar"}
                </pre>
              </div>
            </div>

            {/* The preview stays mounted so the WebContainer dev server keeps running. */}
            <div className={`flex-1 min-h-0 ${activeTab === "preview" ? "flex" : "hidden"}`}>
              <PreviewFrame files={files} />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
