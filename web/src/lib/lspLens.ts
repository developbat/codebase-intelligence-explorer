import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";

import { api } from "../api";

class ErrorLensWidget extends WidgetType {
  constructor(
    readonly message: string,
    readonly severity: "error" | "warning",
  ) {
    super();
  }

  eq(other: ErrorLensWidget): boolean {
    return other.message === this.message && other.severity === this.severity;
  }

  toDOM(): HTMLElement {
    const element = document.createElement("span");
    element.className = `cm-error-lens is-${this.severity}`;
    element.textContent = this.message;
    element.title = this.message;
    return element;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * Show the first LSP error/warning of each line at the end of that line.
 * Diagnostics come from the same language server as the gutter; the fetch is
 * debounced and generation-guarded so stale responses never overwrite newer text.
 */
export function lspErrorLens(projectId: string, filePath: string): Extension {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet = Decoration.none;
      private timer: number | null = null;
      private generation = 0;
      private destroyed = false;

      constructor(private readonly view: EditorView) {
        this.schedule(700);
      }

      update(update: ViewUpdate): void {
        if (update.docChanged) this.schedule(1_100);
      }

      destroy(): void {
        this.destroyed = true;
        if (this.timer !== null) window.clearTimeout(this.timer);
      }

      private schedule(delay: number): void {
        if (this.timer !== null) window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => {
          this.timer = null;
          void this.refresh();
        }, delay);
      }

      private async refresh(): Promise<void> {
        const generation = ++this.generation;
        const text = this.view.state.doc.toString();
        const result = await api.lsp
          .diagnostics(projectId, filePath, text.length <= 900_000 ? text : undefined)
          .catch(() => null);
        if (!result?.supported || generation !== this.generation) return;
        if (this.destroyed) return;
        const doc = this.view.state.doc;
        const items = result.diagnostics
          .filter((item) => item.severity === "error" || item.severity === "warning")
          .filter((item) => item.line >= 1 && item.line <= doc.lines)
          .sort((left, right) => left.line - right.line || left.character - right.character);
        const seen = new Set<number>();
        const builder = new RangeSetBuilder<Decoration>();
        for (const item of items) {
          if (seen.has(item.line) || seen.size >= 80) continue;
          seen.add(item.line);
          const line = doc.line(item.line);
          const message = item.message.replace(/\s+/g, " ").trim().slice(0, 160);
          if (!message) continue;
          builder.add(
            line.to,
            line.to,
            Decoration.widget({
              widget: new ErrorLensWidget(
                message,
                item.severity as "error" | "warning",
              ),
              side: 1,
            }),
          );
        }
        this.decorations = builder.finish();
        // Ask CodeMirror to re-read plugin decorations after the async update.
        this.view.dispatch({});
      }
    },
    { decorations: (value) => value.decorations },
  );
}
