export type BuiltinToolGroup =
  | "Productivity"
  | "Data"
  | "Text"
  | "Development"
  | "Project Management"
  | "Utilities";

export interface BuiltinToolSpec {
  id: string;
  group: BuiltinToolGroup;
  name: string;
  description: string;
  input: "json" | "text" | "none";
  example?: string;
  implemented: boolean;
}

export type BuiltinResult =
  | { kind: "table"; title?: string; columns: string[]; rows: Array<Array<string | number>> }
  | {
      kind: "chart";
      title?: string;
      chart: "bar" | "line";
      labels: string[];
      series: Array<{ name: string; values: number[] }>;
    }
  | { kind: "json"; title?: string; value: unknown }
  | { kind: "text"; title?: string; text: string };
