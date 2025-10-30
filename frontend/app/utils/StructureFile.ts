// utils/buildFileTree.ts
import type { FileNode } from "./type"; 

export function StructureFile(files: { path: string; content: string }[]): FileNode {
  const root: FileNode = { name: "root", type: "folder", children: [] };

  for (const file of files) {
    // clean up path and split
    const parts = file.path.split("/").filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!current.children) current.children = [];

      // check if folder/file already exists in children
      let existing = current.children.find((child) => child.name === part);

      // if not exist, create it
      if (!existing) {
        const isFile = i === parts.length - 1;
        existing = {
          name: part,
          type: isFile ? "file" : "folder",
          ...(isFile ? { content: file.content } : { children: [] }),
        };
        current.children.push(existing);
      }

      // move deeper into the tree
      current = existing;
    }
  }

  return root;
}
