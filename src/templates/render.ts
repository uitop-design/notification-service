export type TemplateVariables = Record<string, string | number | boolean>;

const PLACEHOLDER = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

/** Unique placeholder names in the given texts, e.g. `Hi {{firstName}}` -> `['firstName']`. */
export function extractVariables(...texts: Array<string | null | undefined>): string[] {
  const names = new Set<string>();
  for (const text of texts) {
    if (!text) continue;
    for (const match of text.matchAll(PLACEHOLDER)) {
      names.add(match[1]);
    }
  }
  return [...names].sort();
}

export function missingVariables(required: string[], provided: TemplateVariables): string[] {
  return required.filter((name) => provided[name] === undefined || provided[name] === '');
}

/** Replaces `{{name}}` placeholders. Unknown placeholders are left as they are. */
export function render(text: string, variables: TemplateVariables): string {
  return text.replace(PLACEHOLDER, (whole, name: string) => {
    const value = variables[name];
    return value === undefined ? whole : String(value);
  });
}
