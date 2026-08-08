"use client";

import { useEffect, useRef, useState } from "react";
import type { WebContainerProcess } from "@webcontainer/api";
import { useWebContainer } from "../hooks/useWebContainer";
import { flattenFiles, toFileSystemTree } from "../utils/FileSystemTree";
import type { FileNode } from "../utils/type";

type Status = "idle" | "booting" | "mounting" | "installing" | "starting" | "ready" | "error";

const STATUS_LABEL: Record<Status, string> = {
  idle: "Waiting for the generated files…",
  booting: "Booting WebContainer…",
  mounting: "Mounting project files…",
  installing: "Installing dependencies (npm install)…",
  starting: "Starting the dev server…",
  ready: "Dev server is running",
  error: "Something went wrong",
};

export function PreviewFrame({ files }: { files?: FileNode }) {
  const { webcontainer, error: bootError } = useWebContainer();
  const [status, setStatus] = useState<Status>("booting");
  const [url, setUrl] = useState<string>();
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string>();

  const startedRef = useRef(false);
  const devProcessRef = useRef<WebContainerProcess>(null);
  const filesRef = useRef(files);
  filesRef.current = files;

  const hasFiles = Boolean(files);

  const appendLog = (chunk: string) =>
    setLogs((prev) => [...prev, chunk].slice(-200));

  // Boot / install / run the project once files are available. The generated
  // files keep changing while the model streams steps, so the boot sequence
  // reads them from a ref and only depends on whether any file exists yet.
  useEffect(() => {
    const files = filesRef.current;
    if (!webcontainer || !files || startedRef.current) return;
    startedRef.current = true;

    const pipe = (process: WebContainerProcess) =>
      process.output.pipeTo(new WritableStream({ write: appendLog }));

    (async () => {
      try {
        setStatus("mounting");
        await webcontainer.mount(toFileSystemTree(files));

        setStatus("installing");
        const install = await webcontainer.spawn("npm", ["install"]);
        pipe(install);
        const installExit = await install.exit;
        if (installExit !== 0) {
          throw new Error(`npm install exited with code ${installExit}`);
        }

        setStatus("starting");
        const dev = await webcontainer.spawn("npm", ["run", "dev"]);
        devProcessRef.current = dev;
        pipe(dev);
      } catch (err) {
        startedRef.current = false;
        setStatus("error");
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
  }, [webcontainer, hasFiles]);

  // Hot-write later file updates into the already running container.
  useEffect(() => {
    if (!webcontainer || !files || status !== "ready") return;

    (async () => {
      for (const file of flattenFiles(files)) {
        const dir = file.path.split("/").slice(0, -1).join("/");
        if (dir) await webcontainer.fs.mkdir(dir, { recursive: true });
        await webcontainer.fs.writeFile(file.path, file.content);
      }
    })().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : String(err));
    });
  }, [webcontainer, files, status]);

  useEffect(() => {
    if (!webcontainer) return;

    const unsubscribeServer = webcontainer.on("server-ready", (_port, serverUrl) => {
      setUrl(serverUrl);
      setStatus("ready");
    });
    const unsubscribeError = webcontainer.on("error", ({ message }) => {
      setStatus("error");
      setError(message);
    });

    return () => {
      unsubscribeServer();
      unsubscribeError();
    };
  }, [webcontainer]);

  useEffect(() => {
    return () => {
      devProcessRef.current?.kill();
    };
  }, []);

  useEffect(() => {
    if (bootError) {
      setStatus("error");
      setError(bootError);
    }
  }, [bootError]);

  useEffect(() => {
    if (webcontainer && status === "booting" && !hasFiles) setStatus("idle");
  }, [webcontainer, status, hasFiles]);

  if (url) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-gray-800 bg-[#0D1117] px-3 py-1.5 text-xs text-gray-400">
          <span className="h-2 w-2 rounded-full bg-green-400" />
          <span className="truncate">{url}</span>
        </div>
        <iframe
          title="Live preview"
          src={url}
          className="h-full w-full flex-1 bg-white"
          allow="cross-origin-isolated"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <p className={status === "error" ? "text-red-400" : "text-gray-300"}>
        {STATUS_LABEL[status]}
      </p>
      {error && <p className="max-w-xl text-sm text-red-400">{error}</p>}
      {logs.length > 0 && (
        <pre className="mt-2 max-h-64 w-full max-w-2xl overflow-auto rounded-md bg-[#0B0C10] p-3 text-left font-mono text-xs text-gray-400">
          {logs.join("")}
        </pre>
      )}
    </div>
  );
}
