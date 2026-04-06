"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts"

const chartData = [
  { month: "Jan 2021", fund1: 100, fund2: 100, benchmark: 100 },
  { month: "Apr 2021", fund1: 108, fund2: 105, benchmark: 103 },
  { month: "Jul 2021", fund1: 115, fund2: 112, benchmark: 106 },
  { month: "Oct 2021", fund1: 122, fund2: 118, benchmark: 109 },
  { month: "Jan 2022", fund1: 118, fund2: 115, benchmark: 107 },
  { month: "Apr 2022", fund1: 125, fund2: 120, benchmark: 110 },
  { month: "Jul 2022", fund1: 130, fund2: 128, benchmark: 113 },
  { month: "Oct 2022", fund1: 128, fund2: 125, benchmark: 115 },
  { month: "Jan 2023", fund1: 138, fund2: 132, benchmark: 118 },
  { month: "Apr 2023", fund1: 145, fund2: 140, benchmark: 121 },
  { month: "Jul 2023", fund1: 155, fund2: 148, benchmark: 124 },
  { month: "Oct 2023", fund1: 162, fund2: 155, benchmark: 127 },
  { month: "Jan 2024", fund1: 170, fund2: 162, benchmark: 130 },
  { month: "Apr 2024", fund1: 178, fund2: 170, benchmark: 133 },
  { month: "Jul 2024", fund1: 185, fund2: 175, benchmark: 136 },
  { month: "Oct 2024", fund1: 195, fund2: 182, benchmark: 139 },
]

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{
    name: string
    value: number
    color: string
  }>
  label?: string
}

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-border bg-card p-4 shadow-xl">
        <p className="text-sm font-medium text-muted-foreground mb-2">{label}</p>
        {payload.map((entry, index) => (
          <div key={index} className="flex items-center gap-2 text-sm">
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-semibold text-foreground">
              {entry.value.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function PerformanceChart() {
  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-foreground">
          Performance Comparison
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorFund1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#D4AF37" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorFund2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4CAF50" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#4CAF50" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorBenchmark" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#888888" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#888888" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#2A2A2A"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tick={{ fill: "#888888", fontSize: 12 }}
                axisLine={{ stroke: "#2A2A2A" }}
                tickLine={{ stroke: "#2A2A2A" }}
              />
              <YAxis
                tick={{ fill: "#888888", fontSize: 12 }}
                axisLine={{ stroke: "#2A2A2A" }}
                tickLine={{ stroke: "#2A2A2A" }}
                tickFormatter={(value) => `${value}`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                wrapperStyle={{ paddingTop: "20px" }}
                formatter={(value) => (
                  <span className="text-sm text-muted-foreground">{value}</span>
                )}
              />
              <Area
                type="monotone"
                dataKey="fund1"
                name="Axis Bluechip"
                stroke="#D4AF37"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorFund1)"
              />
              <Area
                type="monotone"
                dataKey="fund2"
                name="HDFC Mid-Cap"
                stroke="#4CAF50"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorFund2)"
              />
              <Area
                type="monotone"
                dataKey="benchmark"
                name="Benchmark (7%)"
                stroke="#888888"
                strokeWidth={2}
                strokeDasharray="5 5"
                fillOpacity={1}
                fill="url(#colorBenchmark)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
