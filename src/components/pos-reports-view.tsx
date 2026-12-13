import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  formatRupiah,
  type PosProduct,
  type PosStockMovement,
} from "@/lib/pos-catalog"
import {
  DownloadIcon,
  FileSpreadsheetIcon,
  PrinterIcon,
  TrendingUpIcon,
} from "lucide-react"

type ReportPeriod = "today" | "7d" | "30d"

interface DailyRecapRow {
  date: string
  transactions: number
  cash: number
  nonCash: number
  discount: number
  tax: number
  netTotal: number
}

interface TopProductRow {
  sku: string
  name: string
  category: string
  qtySold: number
  revenue: number
  estimatedProfit: number
}

const DAILY_RECAP_DATA: DailyRecapRow[] = [
  {
    date: "2026-12-13",
    transactions: 68,
    cash: 2150000,
    nonCash: 2700000,
    discount: 185000,
    tax: 480600,
    netTotal: 4850000,
  },
  {
    date: "2026-12-12",
    transactions: 61,
    cash: 1980000,
    nonCash: 2270000,
    discount: 140000,
    tax: 421200,
    netTotal: 4250000,
  },
  {
    date: "2026-12-11",
    transactions: 64,
    cash: 2360000,
    nonCash: 2280000,
    discount: 165000,
    tax: 459800,
    netTotal: 4640000,
  },
  {
    date: "2026-12-10",
    transactions: 58,
    cash: 2190000,
    nonCash: 2120000,
    discount: 120000,
    tax: 427100,
    netTotal: 4310000,
  },
  {
    date: "2026-12-09",
    transactions: 54,
    cash: 2040000,
    nonCash: 1960000,
    discount: 95000,
    tax: 396400,
    netTotal: 4000000,
  },
  {
    date: "2026-12-08",
    transactions: 50,
    cash: 1890000,
    nonCash: 1810000,
    discount: 110000,
    tax: 366600,
    netTotal: 3700000,
  },
  {
    date: "2026-12-07",
    transactions: 72,
    cash: 2640000,
    nonCash: 2540000,
    discount: 210000,
    tax: 513300,
    netTotal: 5180000,
  },
]

const PAYMENT_METHOD_SUMMARY = [
  { method: "Tunai", amount: 2150000, count: 32, share: "44%" },
  { method: "QRIS / Transfer", amount: 1620000, count: 23, share: "33%" },
  { method: "Kartu (EDC)", amount: 780000, count: 9, share: "16%" },
  { method: "Split Payment", amount: 300000, count: 4, share: "7%" },
]

const TOP_PRODUCTS_TODAY: TopProductRow[] = [
  {
    sku: "KOP-001",
    name: "Kopi Susu Gula Aren",
    category: "Minuman",
    qtySold: 54,
    revenue: 1296000,
    estimatedProfit: 567000,
  },
  {
    sku: "MAK-002",
    name: "Rice Bowl Chicken Teriyaki",
    category: "Makanan",
    qtySold: 28,
    revenue: 980000,
    estimatedProfit: 406000,
  },
  {
    sku: "MAK-001",
    name: "Nasi Goreng Spesial",
    category: "Makanan",
    qtySold: 25,
    revenue: 800000,
    estimatedProfit: 335000,
  },
  {
    sku: "KOP-002",
    name: "Americano",
    category: "Minuman",
    qtySold: 31,
    revenue: 589000,
    estimatedProfit: 310000,
  },
  {
    sku: "PKT-001",
    name: "Paket Sarapan (Kopi + Croissant)",
    category: "Paket",
    qtySold: 12,
    revenue: 504000,
    estimatedProfit: 204000,
  },
]

const chartConfig = {
  cash: {
    label: "Tunai",
    color: "var(--primary)",
  },
  nonCash: {
    label: "Non-Tunai",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n")
  // Tambahkan UTF-8 BOM agar Excel langsung membaca karakter dengan benar
  const blob = new Blob([`\uFEFF${csv}`], {
    type: "text/csv;charset=utf-8;",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function PosReportsView({
  products,
  stockMovements,
}: {
  products: PosProduct[]
  stockMovements: PosStockMovement[]
}) {
  const [period, setPeriod] = React.useState<ReportPeriod>("today")
  const [activeTab, setActiveTab] = React.useState<
    "harian" | "produk" | "stok"
  >("harian")

  const periodFactor = period === "today" ? 1 : period === "7d" ? 7 : 30

  const recapRows = React.useMemo(() => {
    if (period === "today") return DAILY_RECAP_DATA.slice(0, 1)
    return DAILY_RECAP_DATA
  }, [period])

  const kpi = React.useMemo(() => {
    const baseNet = DAILY_RECAP_DATA.reduce((s, r) => s + r.netTotal, 0)
    const baseTx = DAILY_RECAP_DATA.reduce((s, r) => s + r.transactions, 0)
    const baseDiscount = DAILY_RECAP_DATA.reduce((s, r) => s + r.discount, 0)
    const baseTax = DAILY_RECAP_DATA.reduce((s, r) => s + r.tax, 0)

    const netSales =
      period === "today"
        ? DAILY_RECAP_DATA[0].netTotal
        : period === "7d"
          ? baseNet
          : Math.round(baseNet * 4.1)
    const transactions =
      period === "today"
        ? DAILY_RECAP_DATA[0].transactions
        : period === "7d"
          ? baseTx
          : Math.round(baseTx * 4.1)
    const totalDiscount =
      period === "today"
        ? DAILY_RECAP_DATA[0].discount
        : period === "7d"
          ? baseDiscount
          : Math.round(baseDiscount * 4.1)
    const totalTax =
      period === "today"
        ? DAILY_RECAP_DATA[0].tax
        : period === "7d"
          ? baseTax
          : Math.round(baseTax * 4.1)
    const estimatedProfit = Math.round(netSales * 0.42)
    const avgBasket = transactions > 0 ? Math.round(netSales / transactions) : 0

    return {
      netSales,
      transactions,
      totalDiscount,
      totalTax,
      estimatedProfit,
      avgBasket,
    }
  }, [period])

  const topProducts = React.useMemo(() => {
    const multiplier = period === "today" ? 1 : period === "7d" ? 6.5 : 26
    return TOP_PRODUCTS_TODAY.map((row) => ({
      ...row,
      qtySold: Math.round(row.qtySold * multiplier),
      revenue: Math.round(row.revenue * multiplier),
      estimatedProfit: Math.round(row.estimatedProfit * multiplier),
    }))
  }, [period])

  const paymentSummary = React.useMemo(() => {
    const multiplier = period === "today" ? 1 : period === "7d" ? 6.4 : 26.2
    return PAYMENT_METHOD_SUMMARY.map((item) => ({
      ...item,
      amount: Math.round(item.amount * multiplier),
      count: Math.round(item.count * multiplier),
    }))
  }, [period])

  const handleExportActiveCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10)
    if (activeTab === "harian") {
      downloadCsvFile(
        `laporan-harian-${dateStamp}.csv`,
        [
          "Tanggal",
          "Jumlah Transaksi",
          "Tunai",
          "Non-Tunai",
          "Diskon",
          "Pajak",
          "Total Bersih",
        ],
        recapRows.map((r) => [
          r.date,
          r.transactions,
          r.cash,
          r.nonCash,
          r.discount,
          r.tax,
          r.netTotal,
        ])
      )
      toast.success("Laporan rekap harian berhasil diekspor (CSV / Excel)")
      return
    }

    if (activeTab === "produk") {
      downloadCsvFile(
        `laporan-produk-terlaris-${dateStamp}.csv`,
        ["SKU", "Nama Produk", "Kategori", "Qty Terjual", "Omzet", "Est. Laba"],
        topProducts.map((p) => [
          p.sku,
          p.name,
          p.category,
          p.qtySold,
          p.revenue,
          p.estimatedProfit,
        ])
      )
      toast.success("Laporan produk terlaris berhasil diekspor (CSV / Excel)")
      return
    }

    downloadCsvFile(
      `laporan-mutasi-stok-${dateStamp}.csv`,
      [
        "Waktu",
        "Produk",
        "Varian",
        "SKU",
        "Jenis",
        "Perubahan",
        "Stok Awal",
        "Stok Akhir",
        "Catatan",
      ],
      stockMovements.map((m) => [
        m.timestamp,
        m.productName,
        m.variantName ?? "",
        m.sku,
        m.type,
        m.delta,
        m.beforeStock,
        m.afterStock,
        m.note,
      ])
    )
    toast.success("Laporan mutasi stok berhasil diekspor (CSV / Excel)")
  }

  const handlePrintPdf = () => {
    toast.info("Membuka dialog cetak / simpan PDF laporan...")
    window.print()
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* Toolbar Periode & Ekspor */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="text-base font-semibold">
              Laporan Penjualan & Ekspor Data
            </div>
            <p className="text-sm text-muted-foreground">
              Rekap omzet, metode pembayaran, produk terlaris, dan mutasi stok (
              {products.filter((p) => !p.archived).length} produk aktif)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={period}
              onValueChange={(v) => {
                if (v === "today" || v === "7d" || v === "30d") setPeriod(v)
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Hari Ini</SelectItem>
                <SelectItem value="7d">7 Hari Terakhir</SelectItem>
                <SelectItem value="30d">30 Hari Terakhir</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={handleExportActiveCsv}>
              <FileSpreadsheetIcon className="size-4" />
              Ekspor CSV / Excel
            </Button>
            <Button size="sm" onClick={handlePrintPdf}>
              <PrinterIcon className="size-4" />
              Cetak / PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPI Laporan */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Omzet Bersih</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatRupiah(kpi.netSales)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Rata-rata {formatRupiah(kpi.avgBasket)} / struk
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Jumlah Transaksi</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {kpi.transactions} Struk
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <TrendingUpIcon className="size-3.5" />
            <span>Periode {periodFactor === 1 ? "Hari Ini" : `${periodFactor} Hari`}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Estimasi Laba Kotor</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatRupiah(kpi.estimatedProfit)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Margin kotor estimasi ~42%
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Diskon & Pajak (PPN)</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatRupiah(kpi.totalTax)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Total diskon: {formatRupiah(kpi.totalDiscount)}
          </CardContent>
        </Card>
      </div>

      {/* Grafik & Rincian Metode Pembayaran */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">
              Grafik Penjualan Tunai vs Non-Tunai
            </CardTitle>
            <CardDescription>
              Perbandingan omzet harian berdasarkan metode pembayaran
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[240px] w-full">
              <BarChart data={[...DAILY_RECAP_DATA].reverse()}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) =>
                    new Date(val).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                    })
                  }
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000000)}jt`}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value, name) => (
                        <div className="flex w-full items-center justify-between gap-4">
                          <span className="text-muted-foreground">
                            {name === "cash" ? "Tunai" : "Non-Tunai"}
                          </span>
                          <span className="font-mono font-medium tabular-nums">
                            {formatRupiah(Number(value))}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar
                  dataKey="cash"
                  fill="var(--color-cash)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="nonCash"
                  fill="var(--color-nonCash)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">
              Ringkasan Metode Pembayaran
            </CardTitle>
            <CardDescription>
              Rincian pemasukan pada periode terpilih
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {paymentSummary.map((item) => (
              <div
                key={item.method}
                className="flex items-center justify-between rounded-lg border px-3 py-2.5"
              >
                <div>
                  <div className="text-sm font-medium">{item.method}</div>
                  <div className="text-xs text-muted-foreground">
                    {item.count} transaksi
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums">
                    {formatRupiah(item.amount)}
                  </div>
                  <Badge variant="secondary" className="text-[10px]">
                    {item.share}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Tabel Detail Laporan */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Detail Rekap & Ekspor</CardTitle>
            <CardDescription>
              Pilih tab laporan lalu klik Ekspor CSV untuk mengunduh data
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportActiveCsv}>
            <DownloadIcon className="size-4" />
            Ekspor Tab Ini
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={activeTab}
            onValueChange={(v) =>
              setActiveTab(v as "harian" | "produk" | "stok")
            }
          >
            <TabsList>
              <TabsTrigger value="harian">Rekap Harian</TabsTrigger>
              <TabsTrigger value="produk">Produk Terlaris</TabsTrigger>
              <TabsTrigger value="stok">
                Mutasi Stok ({stockMovements.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="harian" className="pt-2">
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead className="text-right">Struk</TableHead>
                      <TableHead className="text-right">Tunai</TableHead>
                      <TableHead className="text-right">Non-Tunai</TableHead>
                      <TableHead className="text-right">Diskon</TableHead>
                      <TableHead className="text-right">Pajak</TableHead>
                      <TableHead className="text-right">Total Bersih</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recapRows.map((row) => (
                      <TableRow key={row.date}>
                        <TableCell className="font-medium tabular-nums">
                          {new Date(row.date).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.transactions}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRupiah(row.cash)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatRupiah(row.nonCash)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          -{formatRupiah(row.discount)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {formatRupiah(row.tax)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatRupiah(row.netTotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="produk" className="pt-2">
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>SKU</TableHead>
                      <TableHead>Produk</TableHead>
                      <TableHead>Kategori</TableHead>
                      <TableHead className="text-right">Qty Terjual</TableHead>
                      <TableHead className="text-right">Omzet</TableHead>
                      <TableHead className="text-right">Est. Laba</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts.map((p) => (
                      <TableRow key={p.sku}>
                        <TableCell className="font-mono text-xs">
                          {p.sku}
                        </TableCell>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{p.category}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {p.qtySold}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatRupiah(p.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(p.estimatedProfit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="stok" className="pt-2">
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Waktu</TableHead>
                      <TableHead>Produk</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead className="text-right">Perubahan</TableHead>
                      <TableHead className="text-right">Stok Akhir</TableHead>
                      <TableHead>Catatan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockMovements.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {m.timestamp}
                        </TableCell>
                        <TableCell className="font-medium">
                          {m.productName}
                          {m.variantName ? ` (${m.variantName})` : ""}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {m.sku}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{m.type}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {m.delta > 0 ? `+${m.delta}` : m.delta}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.afterStock}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {m.note}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
