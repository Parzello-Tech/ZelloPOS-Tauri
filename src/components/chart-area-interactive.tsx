"use client"

import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import { useIsMobile } from "@/hooks/use-mobile"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"

export const description = "Grafik tren penjualan harian POS"

const chartData = [
  { date: "2026-11-14", tunai: 1850000, nonTunai: 1420000 },
  { date: "2026-11-15", tunai: 2120000, nonTunai: 1980000 },
  { date: "2026-11-16", tunai: 2450000, nonTunai: 2210000 },
  { date: "2026-11-17", tunai: 1590000, nonTunai: 1350000 },
  { date: "2026-11-18", tunai: 1740000, nonTunai: 1620000 },
  { date: "2026-11-19", tunai: 1910000, nonTunai: 1840000 },
  { date: "2026-11-20", tunai: 2050000, nonTunai: 1790000 },
  { date: "2026-11-21", tunai: 2320000, nonTunai: 2150000 },
  { date: "2026-11-22", tunai: 2680000, nonTunai: 2490000 },
  { date: "2026-11-23", tunai: 2510000, nonTunai: 2380000 },
  { date: "2026-11-24", tunai: 1640000, nonTunai: 1520000 },
  { date: "2026-11-25", tunai: 1820000, nonTunai: 1710000 },
  { date: "2026-11-26", tunai: 1970000, nonTunai: 1880000 },
  { date: "2026-11-27", tunai: 2140000, nonTunai: 2040000 },
  { date: "2026-11-28", tunai: 2290000, nonTunai: 2190000 },
  { date: "2026-11-29", tunai: 2740000, nonTunai: 2610000 },
  { date: "2026-11-30", tunai: 2890000, nonTunai: 2720000 },
  { date: "2026-12-01", tunai: 1980000, nonTunai: 1940000 },
  { date: "2026-12-02", tunai: 1760000, nonTunai: 1690000 },
  { date: "2026-12-03", tunai: 1920000, nonTunai: 1830000 },
  { date: "2026-12-04", tunai: 2180000, nonTunai: 2090000 },
  { date: "2026-12-05", tunai: 2410000, nonTunai: 2350000 },
  { date: "2026-12-06", tunai: 2830000, nonTunai: 2680000 },
  { date: "2026-12-07", tunai: 2640000, nonTunai: 2540000 },
  { date: "2026-12-08", tunai: 1890000, nonTunai: 1810000 },
  { date: "2026-12-09", tunai: 2040000, nonTunai: 1960000 },
  { date: "2026-12-10", tunai: 2190000, nonTunai: 2120000 },
  { date: "2026-12-11", tunai: 2360000, nonTunai: 2280000 },
  { date: "2026-12-12", tunai: 1980000, nonTunai: 2270000 },
  { date: "2026-12-13", tunai: 2150000, nonTunai: 2700000 },
]

const chartConfig = {
  penjualan: {
    label: "Penjualan",
  },
  tunai: {
    label: "Tunai",
    color: "var(--primary)",
  },
  nonTunai: {
    label: "Non-Tunai (QRIS/Kartu/Transfer)",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

export function ChartAreaInteractive() {
  const isMobile = useIsMobile()
  const [timeRange, setTimeRange] = React.useState("30d")

  React.useEffect(() => {
    if (isMobile) {
      setTimeRange("7d")
    }
  }, [isMobile])

  const filteredData = React.useMemo(() => {
    const days = timeRange === "7d" ? 7 : timeRange === "14d" ? 14 : 30
    return chartData.slice(-days)
  }, [timeRange])

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Tren Penjualan Harian</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">
            Perbandingan omzet Tunai dan Non-Tunai
          </span>
          <span className="@[540px]/card:hidden">Omzet Tunai vs Non-Tunai</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            value={[timeRange]}
            onValueChange={(values) => {
              if (values.length > 0) setTimeRange(values[0])
            }}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
          >
            <ToggleGroupItem value="30d">30 Hari</ToggleGroupItem>
            <ToggleGroupItem value="14d">14 Hari</ToggleGroupItem>
            <ToggleGroupItem value="7d">7 Hari</ToggleGroupItem>
          </ToggleGroup>
          <Select
            value={timeRange}
            onValueChange={(value) => {
              if (value) setTimeRange(value)
            }}
          >
            <SelectTrigger
              className="flex w-36 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Pilih rentang waktu"
            >
              <SelectValue placeholder="30 Hari" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="30d" className="rounded-lg">
                30 Hari
              </SelectItem>
              <SelectItem value="14d" className="rounded-lg">
                14 Hari
              </SelectItem>
              <SelectItem value="7d" className="rounded-lg">
                7 Hari
              </SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-[250px] w-full"
        >
          <AreaChart data={filteredData}>
            <defs>
              <linearGradient id="fillTunai" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-tunai)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-tunai)"
                  stopOpacity={0.1}
                />
              </linearGradient>
              <linearGradient id="fillNonTunai" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-nonTunai)"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-nonTunai)"
                  stopOpacity={0.1}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value)
                return date.toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "short",
                })
              }}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) =>
                    new Date(value).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  }
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="text-muted-foreground">
                        {name === "tunai" ? "Tunai" : "Non-Tunai"}
                      </span>
                      <span className="font-mono font-medium tabular-nums">
                        Rp {Number(value).toLocaleString("id-ID")}
                      </span>
                    </div>
                  )}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="nonTunai"
              type="natural"
              fill="url(#fillNonTunai)"
              stroke="var(--color-nonTunai)"
              stackId="a"
            />
            <Area
              dataKey="tunai"
              type="natural"
              fill="url(#fillTunai)"
              stroke="var(--color-tunai)"
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
