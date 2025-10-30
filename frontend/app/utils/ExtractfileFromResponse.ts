export function ExtractfileFromResponse(response: string) {
    const regex = /<boltAction[^>]*filePath="([^"]+)"[^>]*>([\s\S]*?)<\/boltAction>/g;
    const files: { path: string; content: string }[] = [];
  
    let match;
    while ((match = regex.exec(response)) !== null) {
      const [, path, content] = match;
      files.push({ path, content: content.trim() });
    }
    console.log("files : ",files)
    return files;
  }