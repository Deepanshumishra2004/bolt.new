'use client'

import { useState } from "react";
import { FileNode } from "../utils/type";

export function FileTree({
  node,
  onSelectFile,
  selectedPath,
  path = "",
}: {
  node: FileNode;
  onSelectFile: (path: string) => void;
  selectedPath: string | null;
  path?: string;
}) {

  const [isOpen, setIsOpen] = useState(true);

  if (node.type === "file")
    return (
      <div
        className={`cursor-pointer hover:text-blue-400 hover:bg-gray-800 rounded ${selectedPath === path ? 'bg-gray-600' : ''}`}
        onClick={() => onSelectFile(path)}
      >
        📄 {node.name}
      </div>
    );

  return (
    <div className="ml-2">
      <div className="font-semibold hover:bg-gray-600 rounded cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
        📁 {node.name}
      </div>
      {isOpen && (
        <div className="ml-2 border-l pl-2">
          {node.children?.map((child) => (
            <FileTree
              key={`${child.type}-${child.name}`}
              node={child}
              path={path ? `${path}/${child.name}` : child.name}
              onSelectFile={onSelectFile}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      )}
    </div>
  )
}
