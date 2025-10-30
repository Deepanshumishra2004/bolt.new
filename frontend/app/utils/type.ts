export type FileNode = {
    name: string;
    type: "file" | "folder";
    content?: string;
    children?: FileNode[];
  };

export interface fileStr {
    id: number;
    title: string;
    description: string;
    type: StepType;
    status: 'pending' | 'in-progress' | 'completed';
    path? : string;
    content? : string;
}

export enum StepType {
  createFile,
  createFolder,
  EditFile,
  DeleteFile,
  RunSrcipt
}

export interface Project {
  prompt : string;
  step : fileStr[]
}