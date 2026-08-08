import type { FileSystemTree } from "@webcontainer/api";
import type { FileNode } from "./type";

// Converts the UI file tree into the shape WebContainer's `mount` expects.
export function toFileSystemTree(node: FileNode): FileSystemTree {
  const tree: FileSystemTree = {};

  for (const child of node.children ?? []) {
    if (child.type === "file") {
      tree[child.name] = { file: { contents: child.content ?? "" } };
    } else {
      tree[child.name] = { directory: toFileSystemTree(child) };
    }
  }

  return tree;
}

// Flattens the tree back into `path -> content` pairs, used to write
// incremental updates into an already mounted container.
export function flattenFiles(
  node: FileNode,
  prefix = "",
): { path: string; content: string }[] {
  const files: { path: string; content: string }[] = [];

  for (const child of node.children ?? []) {
    const path = prefix ? `${prefix}/${child.name}` : child.name;
    if (child.type === "file") {
      files.push({ path, content: child.content ?? "" });
    } else {
      files.push(...flattenFiles(child, path));
    }
  }

  return files;
}
