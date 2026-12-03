import { BarChart3, Braces, Table2, Type } from "lucide-react";
import type { BuiltinResult } from "../../../shared/builtinTools";
import { MarkdownText } from "./MarkdownText";

export function ToolTable({ result }: { result: Extract<BuiltinResult, { kind: "table" }> }) {
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <Table2 size={13} />
        <strong>{result.title ?? "Tablo"}</strong>
        <span>{result.rows.length} satır</span>
      </div>
      <div className="tool-table-wrap">
        <table>
          <thead>
            <tr>
              {result.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.slice(0, 200).map((row, rowIndex) => (
              <tr key={rowIndex}>
                {result.columns.map((column, columnIndex) => (
                  <td key={column}>{String(row[columnIndex] ?? "")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ToolChart({ result }: { result: Extract<BuiltinResult, { kind: "chart" }> }) {
  const colors = ["#6ea8fe", "#3ddc97", "#ffb86b", "#ff6b6b", "#c084fc"];
  const width = 760;
  const height = 300;
  const pad = { top: 28, right: 18, bottom: 54, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const values = result.series.flatMap((series) => series.values);
  const max = Math.max(1, ...values);
  const stepX = result.labels.length > 0 ? plotW / result.labels.length : plotW;
  const y = (value: number) => pad.top + plotH - (Math.max(0, value) / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <BarChart3 size={13} />
        <strong>{result.title ?? (result.chart === "bar" ? "Çubuk grafik" : "Çizgi grafik")}</strong>
        <span>{result.labels.length} nokta</span>
      </div>
      <div className="tool-chart-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={result.title ?? "Grafik"}>
          {ticks.map((tick) => {
            const value = Math.round(tick * max);
            const lineY = y(value);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={lineY}
                  y2={lineY}
                  stroke="rgba(148,163,184,0.14)"
                  strokeDasharray="3 4"
                />
                <text x={pad.left - 8} y={lineY + 3} textAnchor="end" className="tool-chart-tick">
                  {value}
                </text>
              </g>
            );
          })}
          {result.chart === "bar"
            ? result.labels.map((label, labelIndex) => {
                const groupW = stepX;
                const barW = Math.max(3, (groupW * 0.7) / Math.max(1, result.series.length));
                return (
                  <g key={label}>
                    {result.series.map((series, seriesIndex) => {
                      const value = series.values[labelIndex] ?? 0;
                      const barH = Math.max(0, (value / max) * plotH);
                      const x =
                        pad.left +
                        labelIndex * groupW +
                        groupW * 0.15 +
                        seriesIndex * barW;
                      return (
                        <rect
                          key={series.name}
                          x={x}
                          y={pad.top + plotH - barH}
                          width={barW}
                          height={barH}
                          rx={3}
                          fill={colors[seriesIndex % colors.length]}
                        />
                      );
                    })}
                    <text
                      x={pad.left + labelIndex * groupW + groupW / 2}
                      y={height - 22}
                      textAnchor="middle"
                      className="tool-chart-label"
                    >
                      {label.length > 12 ? `${label.slice(0, 11)}…` : label}
                    </text>
                  </g>
                );
              })
            : result.series.map((series, seriesIndex) => {
                const points = result.labels
                  .map((_, labelIndex) => {
                    const value = series.values[labelIndex] ?? 0;
                    return `${pad.left + labelIndex * stepX + stepX / 2},${y(value)}`;
                  })
                  .join(" ");
                return (
                  <g key={series.name}>
                    <polyline
                      points={points}
                      fill="none"
                      stroke={colors[seriesIndex % colors.length]}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {result.labels.map((label, labelIndex) => (
                      <circle
                        key={label}
                        cx={pad.left + labelIndex * stepX + stepX / 2}
                        cy={y(series.values[labelIndex] ?? 0)}
                        r={3}
                        fill={colors[seriesIndex % colors.length]}
                      />
                    ))}
                  </g>
                );
              })}
          {result.chart === "line"
            ? result.labels.map((label, labelIndex) => (
                <text
                  key={label}
                  x={pad.left + labelIndex * stepX + stepX / 2}
                  y={height - 22}
                  textAnchor="middle"
                  className="tool-chart-label"
                >
                  {label.length > 12 ? `${label.slice(0, 11)}…` : label}
                </text>
              ))
            : null}
        </svg>
      </div>
      <div className="tool-chart-legend">
        {result.series.map((series, index) => (
          <span key={series.name}>
            <i style={{ background: colors[index % colors.length] }} />
            {series.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ToolResultView({ result }: { result: BuiltinResult }) {
  if (result.kind === "table") return <ToolTable result={result} />;
  if (result.kind === "chart") return <ToolChart result={result} />;
  if (result.kind === "json") {
    return (
      <div className="tool-result">
        <div className="tool-result-head">
          <Braces size={13} />
          <strong>{result.title ?? "JSON"}</strong>
        </div>
        <pre className="tool-json">{JSON.stringify(result.value, null, 2)}</pre>
      </div>
    );
  }
  return (
    <div className="tool-result">
      <div className="tool-result-head">
        <Type size={13} />
        <strong>{result.title ?? "Sonuç"}</strong>
      </div>
      <div className="tool-text">
        <MarkdownText value={result.text} />
      </div>
    </div>
  );
}

