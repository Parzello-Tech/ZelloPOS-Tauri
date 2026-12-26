import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type PosMenuId } from "@/lib/pos-menu"
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ClockIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

type TransactionStatus = "Selesai" | "Hold" | "Void" | "Refund"

interface PosTransactionRow {
  id: string
  time: string
  cashier: string
  itemCount: number
  paymentMethod: "Tunai" | "QRIS" | "Kartu" | "Split" | "Belum Bayar"
  total: number
  status: TransactionStatus
  synced: boolean
}

const recentTransactions: PosTransactionRow[] = [
  {
    id: "INV-20261213-0068",
    time: "21:48",
    cashier: "Kasir Utama",
    itemCount: 4,
    paymentMethod: "QRIS",
    total: 128000,
    status: "Selesai",
    synced: false,
  },
  {
    id: "INV-20261213-0067",
    time: "21:35",
    cashier: "Kasir Utama",
    itemCount: 2,
    paymentMethod: "Tunai",
    total: 54000,
    status: "Selesai",
    synced: false,
  },
  {
    id: "HOLD-20261213-003",
    time: "21:27",
    cashier: "Kasir Utama",
    itemCount: 5,
    paymentMethod: "Belum Bayar",
    total: 115000,
    status: "Hold",
    synced: false,
  },
  {
    id: "INV-20261213-0066",
    time: "21:14",
    cashier: "Kasir Utama",
    itemCount: 6,
    paymentMethod: "Split",
    total: 245000,
    status: "Selesai",
    synced: true,
  },
  {
    id: "INV-20261213-0065",
    time: "20:52",
    cashier: "Kasir Utama",
    itemCount: 1,
    paymentMethod: "Kartu",
    total: 185000,
    status: "Refund",
    synced: true,
  },
  {
    id: "INV-20261213-0064",
    time: "20:40",
    cashier: "Kasir Utama",
    itemCount: 3,
    paymentMethod: "Tunai",
    total: 76000,
    status: "Void",
    synced: true,
  },
  {
    id: "INV-20261213-0063",
    time: "20:19",
    cashier: "Kasir Utama",
    itemCount: 3,
    paymentMethod: "Tunai",
    total: 92000,
    status: "Selesai",
    synced: true,
  },
]

function statusBadgeVariant(
  status: TransactionStatus
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "Selesai":
      return "secondary"
    case "Hold":
      return "outline"
    case "Void":
    case "Refund":
      return "destructive"
  }
}

export function PosRecentTransactions({
  onNavigate,
}: {
  onNavigate: (id: PosMenuId) => void
}) {
  const [filterTab, setFilterTab] = React.useState("all")
  const [query, setQuery] = React.useState("")

  const filteredRows = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return recentTransactions.filter((row) => {
      if (filterTab === "selesai" && row.status !== "Selesai") return false
      if (filterTab === "hold" && row.status !== "Hold") return false
      if (
        filterTab === "retur" &&
        row.status !== "Void" &&
        row.status !== "Refund"
      ) {
        return false
      }
      if (!q) return true
      return (
        row.id.toLowerCase().includes(q) ||
        row.cashier.toLowerCase().includes(q) ||
        row.paymentMethod.toLowerCase().includes(q)
      )
    })
  }, [filterTab, query])

  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Transaksi Terbaru</CardTitle>
            <CardDescription>
              Aktivitas kasir hari ini beserta status sinkronisasi lokal
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <SearchIcon className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari no. struk / metode..."
                className="h-9 pr-8 pl-8"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95"
                >
                  <XIcon className="size-3.5 stroke-[2.2]" />
                </button>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("transaksi")}
            >
              Semua Transaksi
              <ArrowRightIcon className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={filterTab} onValueChange={setFilterTab}>
            <TabsList>
              <TabsTrigger value="all">Semua</TabsTrigger>
              <TabsTrigger value="selesai">Selesai</TabsTrigger>
              <TabsTrigger value="hold">Hold Bill</TabsTrigger>
              <TabsTrigger value="retur">Void & Retur</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead>No. Struk</TableHead>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Kasir</TableHead>
                  <TableHead className="text-right">Item</TableHead>
                  <TableHead>Metode Bayar</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sync</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="h-20 text-center text-muted-foreground"
                    >
                      Tidak ada transaksi yang cocok.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {row.id}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {row.time}
                      </TableCell>
                      <TableCell>{row.cashier}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.itemCount}
                      </TableCell>
                      <TableCell>{row.paymentMethod}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        Rp {row.total.toLocaleString("id-ID")}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(row.status)}>
                          {row.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {row.synced ? (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <CheckCircle2Icon className="size-3.5 text-emerald-500" />
                            Tersinkron
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                            <ClockIcon className="size-3.5" />
                            Antrean Lokal
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
