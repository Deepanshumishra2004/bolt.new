import { StepType, fileStr } from "./type";

export function parseXml(xmlString: string): fileStr[] {
  // Regex to match all boltAction tags (case-insensitive, multiline)
  const regex = /<boltAction[^>]*filePath="([^"]+)"[^>]*>([\s\S]*?)<\/boltAction>/gi;

  const steps: fileStr[] = [];
  let match;
  let idCounter = 1;

  while ((match = regex.exec(xmlString)) !== null) {
    const [_, filePath, content] = match;

    // Determine type
    const typeMatch = /type="([^"]+)"/i.exec(match[0]);
    const typeAttr = typeMatch ? typeMatch[1] : "file";

    let type: StepType;
    switch (typeAttr.toLowerCase()) {
      case "file":
        type = StepType.createFile;
        break;
      case "folder":
        type = StepType.createFolder;
        break;
      case "edit":
        type = StepType.EditFile;
        break;
      case "delete":
        type = StepType.DeleteFile;
        break;
      case "run":
      case "script":
        type = StepType.RunSrcipt;
        break;
      default:
        type = StepType.createFile;
    }

    steps.push({
      id: idCounter++,
      title: `${StepType[type]}: ${filePath}`,
      description: `Performing ${typeAttr} operation on ${filePath}`,
      type,
      status: "pending",
      path: filePath,
      content: content.trim(),
    });
  }

  return steps;
}
