export function candidates(text: string, limit = 40) {
  const tokens = text.match(/[a-zA-Z][\w'-]+|[\u3400-\u9fff]{2,6}|\d+(?:\.\d+)?/g) ?? [];
  return [...new Set(tokens)].slice(0, limit);
}

export function sentences(text: string) {
  return text.split(/(?<=[。！？.!?])\s*|\n+/).map(line => line.trim()).filter(Boolean);
}
