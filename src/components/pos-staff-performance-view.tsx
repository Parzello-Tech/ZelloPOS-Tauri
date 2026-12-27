import * as React from "react"
import { PageAppBar } from "@/components/page-app-bar"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { localDb } from "@/lib/local-db-store"
import { type PosUser } from "@/lib/pos-users"
import { type StockHistory, type Transaction } from "@/types/database"
import { cn } from "@/lib/utils"
import {
  ActivityIcon,
  BarChart3Icon,
  BoxesIcon,
  ChevronRightIcon,
  LogInIcon,
  RotateCcwIcon,
  SearchIcon,
  ShoppingBagIcon,
  XIcon,
} from "lucide-react"

type PerformanceTab = "kinerja" | "aktivitas"
type PeriodFilter = "today" | "7d" | "30d"
type ActivityCategory = "all" | "transaksi" | "stok" | "void" | "sistem"

interface StaffActivityItem {
  id: string
  dateLabel: string
  time: string
  staffName: string
  staffRole: string
  category: Exclude<ActivityCategory, "all">
  title: string
  detail: string
}

function formatRupiah(value: number) {
  return `Rp ${value.toLocaleString("id-ID")}`
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function roleLabel(role: string) {
  return role
}

export function PosStaffPerformanceView({
  users,
  storeId = "default",
  onBack,
}: {
  users: PosUser[]
  storeId?: string
  onBack?: () => void
}) {
  const [activeTab, setActiveTab] = React.useState<PerformanceTab>("kinerja")
  const [period, setPeriod] = React.useState<PeriodFilter>("7d")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [staffFilter, setStaffFilter] = React.useState<string>("all")
  const [categoryFilter, setCategoryFilter] =
    React.useState<ActivityCategory>("all")
  const [transactions, setTransactions] = React.useState<Transaction[]>([])
  const [stockHistory, setStockHistory] = React.useState<StockHistory[]>([])

  React.useEffect(() => {
    let cancelled = false
    void Promise.all([
      localDb.listTransactions(storeId),
      localDb.listStockHistory(storeId),
    ]).then(([txs, stocks]) => {
      if (cancelled) return
      setTransactions(txs)
      setStockHistory(stocks)
    })
    return () => {
      cancelled = true
    }
  }, [storeId])

  const filteredTransactions = React.useMemo(() => {
    const now = new Date()
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime()
    return transactions.filter((tx) => {
      const ts = tx.created_at ? new Date(tx.created_at).getTime() : 0
      if (!ts) return false
      if (period === "today") return ts >= startOfDay
      if (period === "7d") return ts >= startOfDay - 6 * 86400000
      return ts >= startOfDay - 29 * 86400000
    })
  }, [transactions, period])

  const performanceRows = React.useMemo(() => {
    return users
      .map((u) => {
        const matchId = u.userId ?? u.id
        const userTxs = filteredTransactions.filter(
          (tx) => tx.cashier_id === matchId || tx.cashier_id === u.id
        )
        const successTxs = userTxs.filter((tx) => tx.status === "Berhasil")
        const voidCount = userTxs.filter(
          (tx) => tx.status === "Dibatalkan"
        ).length
        const revenue = successTxs.reduce(
          (s, tx) => s + Number(tx.total_amount || 0),
          0
        )
        return {
          id: u.id,
          name: u.name,
          username: u.username,
          role: roleLabel(u.role),
          active: u.active,
          txCount: successTxs.length,
          revenue,
          voidCount,
          lastActive: u.lastLogin || "-",
        }
      })
      .sort((a, b) => b.revenue - a.revenue)
  }, [users, filteredTransactions])

  const totals = React.useMemo(() => {
    const successTxs = filteredTransactions.filter(
      (tx) => tx.status === "Berhasil"
    )
    const totalRevenue = successTxs.reduce(
      (s, tx) => s + Number(tx.total_amount || 0),
      0
    )
    const totalTx = successTxs.length
    const avgTx = totalTx > 0 ? Math.round(totalRevenue / totalTx) : 0
    return { totalRevenue, totalTx, avgTx }
  }, [filteredTransactions])

  const maxRevenue = Math.max(1, ...performanceRows.map((r) => r.revenue))

  const allActivities = React.useMemo<StaffActivityItem[]>(() => {
    const todayKey = new Date().toISOString().slice(0, 10)
    const yesterdayKey = new Date(Date.now() - 86400000)
      .toISOString()
      .slice(0, 10)
    const userById = new Map<string, PosUser>()
    for (const u of users) {
      if (u.userId) userById.set(u.userId, u)
      userById.set(u.id, u)
    }

    const formatDateLabel = (iso: string | null) => {
      if (!iso) return "Hari Ini"
      const key = iso.slice(0, 10)
      if (key === todayKey) return "Hari Ini"
      if (key === yesterdayKey) return "Kemarin"
      return new Date(iso).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    }

    const formatTime = (iso: string | null) =>
      iso
        ? new Date(iso).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "--:--"

    const raw: { item: StaffActivityItem; sortKey: string }[] = [
      ...filteredTransactions.map((tx) => {
        const staff = tx.cashier_id ? userById.get(tx.cashier_id) : undefined
        const isVoid = tx.status === "Dibatalkan"
        return {
          sortKey: tx.created_at ?? "",
          item: {
            id: `tx-${tx.id}`,
            dateLabel: formatDateLabel(tx.created_at),
            time: formatTime(tx.created_at),
            staffName: staff?.name ?? "Kasir",
            staffRole: staff ? roleLabel(staff.role) : "Karyawan",
            category: (isVoid ? "void" : "transaksi") as Exclude<
              ActivityCategory,
              "all"
            >,
            title: isVoid
              ? `Void transaksi ${tx.local_id ?? tx.id.slice(0, 8)}`
              : `Transaksi ${tx.local_id ?? tx.id.slice(0, 8)} selesai`,
            detail: `${tx.payment_method ?? "Tunai"} • ${formatRupiah(Number(tx.total_amount || 0))}`,
          },
        }
      }),
      ...stockHistory.map((st) => {
        const staff = st.cashier_id ? userById.get(st.cashier_id) : undefined
        return {
          sortKey: st.created_at ?? "",
          item: {
            id: `st-${st.id}`,
            dateLabel: formatDateLabel(st.created_at),
            time: formatTime(st.created_at),
            staffName: staff?.name ?? "Kasir",
            staffRole: staff ? roleLabel(staff.role) : "Karyawan",
            category: "stok" as Exclude<ActivityCategory, "all">,
            title: `Mutasi stok ${st.product_name}`,
            detail: `${st.old_stock} → ${st.new_stock} (${st.quantity_change >= 0 ? "+" : ""}${st.quantity_change})`,
          },
        }
      }),
    ]

    return raw
      .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
      .map((entry) => entry.item)
  }, [users, filteredTransactions, stockHistory])

  const staffOptions = React.useMemo(
    () => Array.from(new Set(allActivities.map((a) => a.staffName))),
    [allActivities]
  )

  const filteredActivities = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allActivities.filter((item) => {
      if (staffFilter !== "all" && item.staffName !== staffFilter) return false
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false
      }
      if (!q) return true
      return (
        item.staffName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      )
    })
  }, [allActivities, searchQuery, staffFilter, categoryFilter])

  const groupedActivities = React.useMemo(() => {
    const groups: { dateLabel: string; items: StaffActivityItem[] }[] = []
    for (const item of filteredActivities) {
      const last = groups[groups.length - 1]
      if (last && last.dateLabel === item.dateLabel) {
        last.items.push(item)
      } else {
        groups.push({ dateLabel: item.dateLabel, items: [item] })
      }
    }
    return groups
  }, [filteredActivities])

  const handleOpenStaffHistory = (staffName: string) => {
    setStaffFilter(staffOptions.includes(staffName) ? staffName : "all")
    setCategoryFilter("all")
    setSearchQuery("")
    setActiveTab("aktivitas")
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title="Kinerja & Aktivitas"
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel="Kembali"
      />

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Tab kinerja dan aktivitas staf"
        className="grid grid-cols-2 gap-1 rounded-[14px] bg-[#EEF1F4] p-1 dark:bg-muted"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "kinerja"}
          onClick={() => setActiveTab("kinerja")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] transition-all active:scale-[0.98]",
            activeTab === "kinerja"
              ? "bg-white font-bold text-neutral-950 shadow-sm dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <BarChart3Icon
            className={cn(
              "size-4",
              activeTab === "kinerja" ? "text-[#6FA800]" : "text-neutral-400"
            )}
          />
          <span>Kinerja Staf</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "aktivitas"}
          onClick={() => setActiveTab("aktivitas")}
          className={cn(
            "flex h-10 items-center justify-center gap-2 rounded-[11px] text-[13px] transition-all active:scale-[0.98]",
            activeTab === "aktivitas"
              ? "bg-white font-bold text-neutral-950 shadow-sm dark:bg-card dark:text-foreground"
              : "font-medium text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
          )}
        >
          <ActivityIcon
            className={cn(
              "size-4",
              activeTab === "aktivitas" ? "text-[#6FA800]" : "text-neutral-400"
            )}
          />
          <span>Riwayat Aktivitas</span>
        </button>
      </div>

      {activeTab === "kinerja" ? (
        <>
          {/* Filter Periode */}
          <div className="flex items-center gap-2">
            {[
              { id: "today", label: "Hari Ini" },
              { id: "7d", label: "7 Hari" },
              { id: "30d", label: "30 Hari" },
            ].map((item) => {
              const isActive = period === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id as PeriodFilter)}
                  className={cn(
                    "h-9 rounded-full px-4 text-[12.5px] font-semibold transition-all active:scale-95",
                    isActive
                      ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                      : "border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                  )}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {/* Ringkasan KPI */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                Total Omzet
              </p>
              <p className="mt-1 truncate text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {formatRupiah(totals.totalRevenue)}
              </p>
            </div>
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                Transaksi
              </p>
              <p className="mt-1 text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {totals.totalTx}
              </p>
            </div>
            <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
              <p className="text-[10.5px] font-medium text-neutral-500 dark:text-muted-foreground">
                Rata-rata
              </p>
              <p className="mt-1 truncate text-[14px] font-extrabold text-neutral-950 tabular-nums sm:text-[15.5px] dark:text-foreground">
                {formatRupiah(totals.avgTx)}
              </p>
            </div>
          </div>

          {/* Daftar Kinerja per Staf */}
          <div className="flex flex-col gap-2.5">
            {performanceRows.map((row, idx) => {
              const pct = Math.max(
                8,
                Math.round((row.revenue / maxRevenue) * 100)
              )
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => handleOpenStaffHistory(row.name)}
                  className="flex w-full flex-col gap-3 rounded-[18px] border border-neutral-100 bg-white p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#B5E354]/80 hover:shadow-[0_6px_20px_rgba(163,230,13,0.12)] dark:border-border dark:bg-card dark:hover:border-lime-500/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-700 dark:bg-muted dark:text-foreground">
                        {getInitials(row.name)}
                        <span className="absolute -top-1 -right-1 flex size-4.5 items-center justify-center rounded-full bg-neutral-900 text-[9.5px] font-bold text-white tabular-nums dark:bg-foreground dark:text-background">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                          {row.name}
                        </p>
                        <p className="truncate text-[11.5px] text-neutral-500 dark:text-muted-foreground">
                          {row.role} &bull; {row.txCount} transaksi
                          {row.voidCount > 0 ? ` • ${row.voidCount} void` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="text-[14px] font-extrabold text-neutral-950 tabular-nums dark:text-foreground">
                        {formatRupiah(row.revenue)}
                      </span>
                      <ChevronRightIcon className="size-4 text-neutral-400" />
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-muted">
                    <div
                      className="h-full rounded-full bg-[#A3E60D] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <>
          {/* Search Bar */}
          <div className="relative w-full">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari aktivitas atau nama staf..."
              className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
              >
                <XIcon className="size-3.5 stroke-[2.2]" />
              </button>
            )}
          </div>

          {/* Filter Staf + Kategori */}
          <div className="flex flex-col gap-2">
            <Select
              value={staffFilter}
              onValueChange={(val) => {
                if (val) setStaffFilter(val)
              }}
            >
              <SelectTrigger className="h-10 w-full rounded-[12px] border-neutral-200/80 bg-white text-[13px] font-semibold data-[size=default]:h-10 dark:border-border dark:bg-card">
                <SelectValue>
                  {staffFilter === "all" ? "Semua Staf" : staffFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Staf</SelectItem>
                {staffOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
              {[
                { id: "all", label: "Semua" },
                { id: "transaksi", label: "Transaksi" },
                { id: "stok", label: "Stok" },
                { id: "void", label: "Void / Refund" },
                { id: "sistem", label: "Login / Kas" },
              ].map((chip) => {
                const isActive = categoryFilter === chip.id
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() =>
                      setCategoryFilter(chip.id as ActivityCategory)
                    }
                    className={cn(
                      "h-8.5 shrink-0 rounded-full px-3.5 text-[12px] font-semibold whitespace-nowrap transition-all active:scale-95",
                      isActive
                        ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                        : "border border-neutral-200/80 bg-white text-neutral-600 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
                    )}
                  >
                    {chip.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Daftar Riwayat Aktivitas */}
          {groupedActivities.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-neutral-200 bg-white py-10 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
              Tidak ada aktivitas yang cocok.
            </div>
          ) : (
            <div className="space-y-4">
              {groupedActivities.map((group) => (
                <div key={group.dateLabel} className="space-y-2">
                  <div className="flex items-center gap-2 px-0.5">
                    <span className="text-[11.5px] font-bold tracking-[0.12em] text-neutral-500 uppercase dark:text-muted-foreground">
                      {group.dateLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
                      ({group.items.length})
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {group.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 rounded-[16px] border border-neutral-100 bg-white px-3.5 py-3 transition-all duration-150 hover:border-neutral-200 dark:border-border dark:bg-card"
                      >
                        <div
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-[11px]",
                            item.category === "transaksi"
                              ? "bg-[#F2FBE0] text-[#6FA800] dark:bg-lime-500/15 dark:text-lime-400"
                              : item.category === "stok"
                                ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                                : item.category === "void"
                                  ? "bg-red-50 text-red-500 dark:bg-red-500/15 dark:text-red-400"
                                  : "bg-neutral-100 text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                          )}
                        >
                          {item.category === "transaksi" ? (
                            <ShoppingBagIcon className="size-4 stroke-[2]" />
                          ) : item.category === "stok" ? (
                            <BoxesIcon className="size-4 stroke-[2]" />
                          ) : item.category === "void" ? (
                            <RotateCcwIcon className="size-4 stroke-[2]" />
                          ) : (
                            <LogInIcon className="size-4 stroke-[2]" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                              {item.title}
                            </p>
                            <span className="shrink-0 text-[11px] font-medium text-neutral-400 tabular-nums">
                              {item.time}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[12px] text-neutral-500 dark:text-muted-foreground">
                            <span className="font-semibold text-neutral-700 dark:text-foreground/80">
                              {item.staffName}
                            </span>{" "}
                            &bull; {item.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
