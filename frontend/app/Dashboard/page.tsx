'use client'

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { ExtractfileFromResponse } from "../utils/ExtractfileFromResponse";
import { StructureFile } from "../utils/StructureFile";
import { FileNode, fileStr } from "../utils/type";
import { FileTree } from "../components/FileTree";
import { parseXml } from "../utils/ParseXml";

export default function BoltClonePage() {
  const [submitted, setSubmitted] = useState(false);
  const [input, setInput] = useState("");
  const [activeTab, setActiveTab] = useState("code");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [files, setFiles] = useState<FileNode>();
  const [steps,setSteps]=useState<fileStr[]>([]);

  const BACKEND_URL = "http://localhost:3001";

  const handleSubmit = async () => {
    if (input.trim()) {
      if (!submitted) setSubmitted(true);
      setMessages((prev) => [...prev, input]);
      await init(input);
      setInput("");
    }
  };

  const init = async (prompt: string) => {
    try {
      const response = await axios.post(`${BACKEND_URL}/template`, { prompt });
      const uiPrompts = response.data.ui_prompt;

      const combinedXML = uiPrompts.join("\n");

      // 🪄 Parse all steps at once
      const parsedSteps = parseXml(combinedXML);
      setSteps(parsedSteps);

      await executeSteps(parsedSteps);

      const extractedFiles = ExtractfileFromResponse(uiPrompts);
      const structure = StructureFile(extractedFiles);
      
      setFiles(structure);
    } catch (err) {
      console.error("Error fetching files:", err);
    }
  };

  const executeSteps=async(stepsToRun: fileStr[])=>{
        for(let i = 0 ; i<stepsToRun.length ; i++){
            const step = stepsToRun[i];

            setSteps(prev =>
                prev.map((s, idx) => (idx === i ? { ...s, status: "in-progress" } : s))
            );
            const files = [{ path: step.path!, content: step.content! }];

            const structured = StructureFile(files);

            setFiles(prev => {
                if (!prev) return structured;
              
                const mergeChildren = (target: any, source: any) => {
                  for (const srcChild of source.children || []) {
                    const existing = target.children?.find((c: any) => c.name === srcChild.name);
                    if (existing) {
                      if (srcChild.children) mergeChildren(existing, srcChild);
                    } else {
                      target.children = target.children || [];
                      target.children.push(srcChild);
                    }
                  }
                };
              
                mergeChildren(prev, structured);
                return { ...prev };
              });

            await new Promise(res => setTimeout(res, 700));

            setSteps(prev =>
                prev.map((s, idx) => (idx === i ? { ...s, status: "completed" } : s))
            );
        }
  }
  console.log("steps : ",steps)
  console.log("console : ",files)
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
                <div key={idx} className="bg-gray-800 p-3 rounded-lg text-sm">
                  You: {msg}
                </div>
              ))}
              <div className="bg-blue-900/30 border border-blue-700 p-3 rounded-lg text-sm">
                {steps.map(u=>(
                    <div key={u.id} className="text-sm mb-2">
                    <span className="font-semibold">{u.title}</span> — 
                    <span className={u.status === 'completed' ? 'text-green-400' : u.status === 'in-progress' ? 'text-yellow-400' : 'text-gray-400'}>
                      {u.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-gray-800 pt-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 bg-gray-900 text-gray-300 p-2 rounded-md text-sm outline-none"
              />
              <button
                onClick={handleSubmit}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm"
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

            {activeTab === "code" ? (
              <div className="flex h-full">
                <div className="w-1/4 border-r border-gray-800 p-3 text-sm bg-[#0B0C10]">
                {files ? (
                    <FileTree node={files} onSelectFile={setSelectedFile} selectedFile={selectedFile} />
                  ) : (
                    <p>Loading project...</p>
                  )}
                </div>

                <div className="flex-1 p-4 overflow-auto bg-[#0D1117]">
                    <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">
                        {selectedFile?.content || "Select a file from the sidebar"}
                    </pre>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-400 text-lg">
                [Live Preview Area]
              </div>
            )}
          </motion.div>
        </div>
      )}
    </div>
  );
}
