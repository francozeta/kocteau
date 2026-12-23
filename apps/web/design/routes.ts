export const groups = [
  { title: "Foundations", items: [["colors", "Colors"], ["typography", "Typography"], ["geometry", "Geometry & motion"]] },
  { title: "Primitives", items: [["button", "Button"], ["input", "Input"], ["tabs", "Tabs"], ["dialog", "Dialog"], ["skeleton", "Skeleton"]] },
  { title: "Patterns", items: [["rating", "Rating"]] },
] as const;

export const pages = [
  ["", "Introduction"],
  ...groups.flatMap(group => [...group.items]),
] as const;

export const pathFor = (id: string) => id ? `/${id}/` : "/";
