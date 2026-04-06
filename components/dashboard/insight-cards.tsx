"use client"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { TrendingUp, TrendingDown, Trophy, Shield, Target } from "lucide-react"

interface FundInsight {
  name: string
  meanReturn: number
  probabilityOfLoss: number
  beatBenchmark: number
  isBest: boolean
  color: string
}

const fundsData: FundInsight[] = [
  {
    name: "Axis Bluechip Fund",
    meanReturn: 18.5,
    probabilityOfLoss: 8.2,
    beatBenchmark: 92,
    isBest: true,
    color: "#D4AF37",
  },
  {
    name: "HDFC Mid-Cap Opportunities",
    meanReturn: 16.2,
    probabilityOfLoss: 12.5,
    beatBenchmark: 85,
    isBest: false,
    color: "#4CAF50",
  },
  {
    name: "SBI Small Cap Fund",
    meanReturn: 14.8,
    probabilityOfLoss: 15.8,
    beatBenchmark: 78,
    isBest: false,
    color: "#2196F3",
  },
  {
    name: "Benchmark (Nifty 50)",
    meanReturn: 7.0,
    probabilityOfLoss: 18.5,
    beatBenchmark: 50,
    isBest: false,
    color: "#888888",
  },
]

function InsightCard({ fund }: { fund: FundInsight }) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden border-border bg-card transition-all duration-300 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5",
        fund.isBest && "border-primary/60 shadow-lg shadow-primary/10"
      )}
    >
      {/* Best Performer Badge */}
      {fund.isBest && (
        <div className="absolute top-3 right-3">
          <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/20 text-primary text-xs font-semibold">
            <Trophy className="h-3 w-3" />
            Best
          </div>
        </div>
      )}

      <CardContent className="p-6">
        {/* Fund Name */}
        <div className="flex items-center gap-3 mb-6">
          <div
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: fund.color }}
          />
          <h3 className="font-semibold text-foreground truncate pr-16">
            {fund.name}
          </h3>
        </div>

        {/* Mean Return - Large and Bold */}
        <div className="mb-6">
          <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
            Mean Return
          </p>
          <div className="flex items-baseline gap-2">
            <span
              className="text-4xl font-bold"
              style={{ color: fund.color }}
            >
              {fund.meanReturn.toFixed(1)}%
            </span>
            {fund.meanReturn > 10 ? (
              <TrendingUp className="h-5 w-5 text-green-500" />
            ) : (
              <TrendingDown className="h-5 w-5 text-red-500" />
            )}
          </div>
        </div>

        {/* Additional Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Shield className="h-3.5 w-3.5" />
              <span className="text-xs uppercase tracking-wider">Risk</span>
            </div>
            <p className="text-lg font-semibold text-foreground">
              {fund.probabilityOfLoss.toFixed(1)}%
              <span className="text-xs text-muted-foreground ml-1">loss prob.</span>
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Target className="h-3.5 w-3.5" />
              <span className="text-xs uppercase tracking-wider">vs Benchmark</span>
            </div>
            <p className="text-lg font-semibold text-foreground">
              {fund.beatBenchmark}%
              <span className="text-xs text-muted-foreground ml-1">beat rate</span>
            </p>
          </div>
        </div>

        {/* Progress Bar for Beat Benchmark */}
        <div className="mt-4">
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${fund.beatBenchmark}%`,
                backgroundColor: fund.color,
              }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function InsightCards() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {fundsData.map((fund) => (
        <InsightCard key={fund.name} fund={fund} />
      ))}
    </div>
  )
}
