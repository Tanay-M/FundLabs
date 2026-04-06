"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import { Search, X, Play } from "lucide-react"

const availableFunds = [
  "Axis Bluechip Fund",
  "HDFC Mid-Cap Opportunities",
  "SBI Small Cap Fund",
  "Mirae Asset Large Cap",
  "Parag Parikh Flexi Cap",
  "Kotak Emerging Equity",
  "ICICI Pru Technology",
  "Nippon India Growth",
]

export function Sidebar() {
  const [selectedFunds, setSelectedFunds] = useState<string[]>([
    "Axis Bluechip Fund",
    "HDFC Mid-Cap Opportunities",
  ])
  const [searchQuery, setSearchQuery] = useState("")
  const [timePeriod, setTimePeriod] = useState([5])
  const [benchmarkRate, setBenchmarkRate] = useState([7])

  const filteredFunds = availableFunds.filter(
    (fund) =>
      fund.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !selectedFunds.includes(fund)
  )

  const addFund = (fund: string) => {
    if (!selectedFunds.includes(fund) && selectedFunds.length < 4) {
      setSelectedFunds([...selectedFunds, fund])
      setSearchQuery("")
    }
  }

  const removeFund = (fund: string) => {
    setSelectedFunds(selectedFunds.filter((f) => f !== fund))
  }

  return (
    <aside className="w-80 border-r border-border bg-sidebar p-6 flex flex-col gap-8">
      {/* Search Section */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Select Funds
        </h3>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search funds..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-input border-border focus:border-primary focus:ring-primary/20"
          />
        </div>

        {/* Search Results Dropdown */}
        {searchQuery && filteredFunds.length > 0 && (
          <div className="absolute z-10 mt-1 w-64 rounded-xl border border-border bg-card shadow-lg">
            {filteredFunds.slice(0, 5).map((fund) => (
              <button
                key={fund}
                onClick={() => addFund(fund)}
                className="w-full px-4 py-3 text-left text-sm hover:bg-muted transition-colors first:rounded-t-xl last:rounded-b-xl"
              >
                {fund}
              </button>
            ))}
          </div>
        )}

        {/* Selected Funds Tags */}
        <div className="flex flex-wrap gap-2">
          {selectedFunds.map((fund) => (
            <span
              key={fund}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-primary/15 text-primary border border-primary/30"
            >
              {fund.split(" ").slice(0, 2).join(" ")}
              <button
                onClick={() => removeFund(fund)}
                className="hover:text-primary-foreground hover:bg-primary rounded-full p-0.5 transition-colors"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Time Period Slider */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Time Period
          </h3>
          <span className="text-sm font-semibold text-primary">
            {timePeriod[0]} Years
          </span>
        </div>
        <Slider
          value={timePeriod}
          onValueChange={setTimePeriod}
          min={1}
          max={10}
          step={1}
          className="[&_[data-slot=slider-track]]:bg-muted [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-primary [&_[data-slot=slider-thumb]]:bg-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>1 Year</span>
          <span>10 Years</span>
        </div>
      </div>

      {/* Benchmark Rate Slider */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Benchmark Rate
          </h3>
          <span className="text-sm font-semibold text-primary">
            {benchmarkRate[0]}%
          </span>
        </div>
        <Slider
          value={benchmarkRate}
          onValueChange={setBenchmarkRate}
          min={1}
          max={15}
          step={0.5}
          className="[&_[data-slot=slider-track]]:bg-muted [&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-primary [&_[data-slot=slider-thumb]]:bg-primary"
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>1%</span>
          <span>15%</span>
        </div>
      </div>

      {/* Run Comparison Button */}
      <div className="mt-auto">
        <Button className="w-full h-12 text-base font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/25 transition-all hover:shadow-primary/40">
          <Play className="h-5 w-5" />
          Run Comparison
        </Button>
      </div>
    </aside>
  )
}
