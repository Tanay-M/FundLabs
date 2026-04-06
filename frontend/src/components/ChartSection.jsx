import React from 'react';
import ReactECharts from 'echarts-for-react';
import { Card, CardContent } from "@/components/ui/card";

export default function ChartSection({ chartData, comparisonData, benchmarkRate, chartColors }) {
    if (!chartData || chartData.length === 0) return null;

    const funds = Object.keys(comparisonData || {}).filter(k => k !== 'chartData');

    // Process data arrays for ECharts
    const dates = chartData.map(d => d.date);
    const benchmarkData = chartData.map(d => (d.benchmark * 100).toFixed(2));
    
    const series = funds.map((fundCode, idx) => {
        const color = chartColors[idx % chartColors.length];
        return {
            name: comparisonData[fundCode].name,
            type: 'line',
            data: chartData.map(d => (d[fundCode] !== undefined ? (d[fundCode] * 100).toFixed(2) : null)),
            symbol: 'none',
            smooth: true,
            lineStyle: {
                width: 3,
                color: color,
                shadowColor: color,
                shadowBlur: 10,
                shadowOffsetY: 2
            },
            itemStyle: { color: color },
            // Faux-3D / Volumetric Area gradient
            areaStyle: {
                color: {
                    type: 'linear',
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                        { offset: 0, color: color + '40' }, // 25% opacity
                        { offset: 1, color: color + '00' }  // 0% opacity
                    ]
                }
            },
            animationDuration: 2000,
            animationEasing: 'cubicOut'
        };
    });

    // Add benchmark series
    series.push({
        name: `Benchmark ${(benchmarkRate * 100).toFixed(1)}%`,
        type: 'line',
        data: benchmarkData,
        symbol: 'none',
        lineStyle: {
            width: 2,
            type: 'dashed',
            color: '#888888',
        },
        itemStyle: { color: '#888888' },
        animationDuration: 2000,
    });

    const options = {
        backgroundColor: 'transparent',
        tooltip: {
            trigger: 'axis',
            backgroundColor: '#1a1a1a',
            borderColor: 'var(--gold)',
            borderWidth: 1,
            textStyle: {
                color: '#ffffff',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 12
            },
            valueFormatter: (value) => value ? `${value}%` : '-',
            axisPointer: {
                type: 'cross',
                label: {
                    backgroundColor: '#1a1a1a'
                }
            }
        },
        legend: {
            textStyle: {
                color: '#B0B0B0',
                fontFamily: "'DM Sans', sans-serif"
            },
            top: 0
        },
        grid: {
            left: '3%',
            right: '4%',
            bottom: '3%',
            top: '15%',
            containLabel: true
        },
        xAxis: {
            type: 'category',
            boundaryGap: false,
            data: dates,
            axisLabel: {
                color: '#888888',
                fontFamily: "'JetBrains Mono', monospace",
            },
            splitLine: {
                show: true,
                lineStyle: {
                    color: 'rgba(212,175,55,0.05)',
                    type: 'dashed'
                }
            }
        },
        yAxis: {
            type: 'value',
            axisLabel: {
                color: '#888888',
                fontFamily: "'JetBrains Mono', monospace",
                formatter: '{value}%'
            },
            splitLine: {
                show: true,
                lineStyle: {
                    color: 'rgba(212,175,55,0.05)',
                    type: 'dashed'
                }
            }
        },
        series: series
    };

    return (
        <Card className="shadow-lg border border-[rgba(212,175,55,0.2)] bg-[#0d0d0d] transition-all duration-300 hover:border-[var(--gold)]/40 rounded-[12px] fade-up delay-200">
            <CardContent className="p-6">
                <h3 className="font-serif text-2xl text-white mb-6 tracking-wide drop-shadow-md">Rolling Returns Comparison</h3>
                <div className="h-[400px] w-full">
                    <ReactECharts 
                        option={options} 
                        style={{ height: '100%', width: '100%' }}
                        theme="dark"
                    />
                </div>
            </CardContent>
        </Card>
    );
}
