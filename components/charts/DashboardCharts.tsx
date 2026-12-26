"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FrameworkScore } from "@/types";

export function FrameworkScoreChart({ data }: { data: FrameworkScore[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-500">
        Run a compliance assessment to display framework coverage.
      </div>
    );
  }

  const chartData = data.map((f) => ({
    name: f.framework.replace("Directions, ", ""),
    Score: f.score,
    Compliant: f.compliantCount,
    Gaps: f.nonCompliantCount + f.partialCount + f.needsReviewCount,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "8px",
              color: "#f8fafc",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="Score" radius={[6, 6, 0, 0]} maxBarSize={56}>
            {chartData.map((entry, idx) => (
              <Cell
                key={entry.name}
                fill={idx === 0 ? "#2563eb" : idx === 1 ? "#0284c7" : "#0f766e"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RiskDistributionChart({
  data,
}: {
  data: Array<{ name: string; count: number; color: string }>;
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-500">
        No findings recorded yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="name"
            cx="50%"
            cy="48%"
            innerRadius={52}
            outerRadius={82}
            paddingAngle={3}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "8px",
              color: "#f8fafc",
              fontSize: "12px",
            }}
          />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function EntityRiskComparisonChart({
  items,
}: {
  items: Array<{ name: string; score: number; level: string }>;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-500">
        No records available for risk charting.
      </div>
    );
  }

  const colorFor = (level: string) =>
    level === "Critical"
      ? "#dc2626"
      : level === "High"
      ? "#ea580c"
      : level === "Medium"
      ? "#d97706"
      : "#16a34a";

  const chartData = items.map((i) => ({
    ...i,
    shortName: i.name.length > 22 ? `${i.name.slice(0, 20)}…` : i.name,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 10, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} />
          <YAxis
            type="category"
            dataKey="shortName"
            width={150}
            tick={{ fontSize: 11, fill: "#334155" }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "8px",
              color: "#f8fafc",
              fontSize: "12px",
            }}
            formatter={(value) => [`${value ?? 0} / 100`, "Risk Score"]}
          />
          <Bar dataKey="score" radius={[0, 6, 6, 0]} maxBarSize={26}>
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={colorFor(entry.level)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
