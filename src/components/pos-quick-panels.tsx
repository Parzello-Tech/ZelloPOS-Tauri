import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { type PosMenuId } from "@/lib/pos-menu"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BanknoteIcon,
  ClockIcon,
  CreditCardIcon,
  PauseCircleIcon,
  QrCodeIcon,
  RefreshCwIcon,
  ShoppingCartIcon,
  SplitIcon,
} from "lucide-react"

const paymentBreakdown = [
  {
    label: "Tunai",
    amount: "Rp 2.150.000",
    share: "44%",
    count: "32 struk",
    icon: BanknoteIcon,
  },
  {
    label: "Transfer / QRIS",
    amount: "Rp 1.620.000",
    share: "33%",
    count: "23 struk",
    icon: QrCodeIcon,
  },
  {
    label: "Kartu (Debit/Kredit)",
    amount: "Rp 780.000",
    share: "16%",
    count: "9 struk",
    icon: CreditCardIcon,
  },
  {
    label: "Split Payment",
    amount: "Rp 300.000",
    share: "7%",
    count: "4 struk",
    icon: SplitIcon,
  },
]

const lowStockItems = [
  { name: "Kopi Susu Gula Aren 250ml", sku: "KOP-001", stock: 2, min: 10 },
  { name: "Cup Plastik 16oz + Tutup", sku: "PKG-016", stock: 3, min: 25 },
  { name: "Susu UHT Full Cream 1L", sku: "BHN-004", stock: 4, min: 12 },
  { name: "Teh Tarik Botol 330ml", sku: "TEH-002", stock: 5, min: 15 },
]

export function PosShiftBanner({
  onNavigate,
}: {
  onNavigate: (id: PosMenuId) => void
}) {
  return (
    <div className="px-4 lg:px-6">
      <Card>
        <CardContent className="flex flex-col justify-between gap-4 py-4 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClockIcon className="size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Shift Malam • Kasir Utama</span>
                <Badge variant="secondary">Shift Aktif</Badge>
                <Badge variant="outline" className="gap-1">
                  <RefreshCwIcon className="size-3" />
                  3 Antrean Sync
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Dibuka pukul 14:00 • Modal awal Rp 500.000 • Kas laci estimasi Rp
                2.650.000
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("transaksi")}
            >
              <PauseCircleIcon className="size-4" />
              Hold Bill (3)
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("shift")}
            >
              Tutup Shift
            </Button>
            <Button size="sm" onClick={() => onNavigate("kasir")}>
              <ShoppingCartIcon className="size-4" />
              Buka Kasir (POS)
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function PosPaymentAndStockPanels({
  onNavigate,
}: {
  onNavigate: (id: PosMenuId) => void
}) {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-2 lg:px-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Metode Pembayaran Hari Ini</CardTitle>
            <CardDescription>
              Distribusi pemasukan per metode transaksi
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate("laporan")}
          >
            Rekap
            <ArrowRightIcon className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {paymentBreakdown.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg border px-3 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-md bg-muted">
                    <Icon className="size-4 text-foreground" />
                  </div>
                  <div>
                    <div className="text-sm font-medium">{item.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.count}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums">
                    {item.amount}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.share}
                  </div>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Peringatan Stok Menipis</CardTitle>
            <CardDescription>
              Produk yang perlu segera di-restock atau opname
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onNavigate("stok")}>
            Kelola Stok
            <ArrowRightIcon className="size-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {lowStockItems.map((item) => (
            <div
              key={item.sku}
              className="flex items-center justify-between rounded-lg border px-3 py-2.5"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <AlertTriangleIcon className="size-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">{item.name}</div>
                  <div className="text-xs text-muted-foreground">
                    SKU: {item.sku} • Min. {item.min} unit
                  </div>
                </div>
              </div>
              <Badge variant={item.stock <= 3 ? "destructive" : "outline"}>
                Sisa {item.stock}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
