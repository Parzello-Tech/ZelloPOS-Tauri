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
import { type PosUser } from "@/lib/pos-users"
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

const SAMPLE_ACTIVITIES: StaffActivityItem[] = [
  {
    id: "act-1",
    dateLabel: "Hari Ini",
    time: "21:14",
    staffName: "Budi Santoso",
    staffRole: "Kasir",
    category: "transaksi",
    title: "Transaksi #TRX-2419 selesai",
    detail: "QRIS • Rp 45.000 (2 item)",
  },
  {
    id: "act-2",
    dateLabel: "Hari Ini",
    time: "20:52",
    staffName: "Siti Rahma",
    staffRole: "Supervisor",
    category: "void",
    title: "Void transaksi #TRX-2415",
    detail: "Salah input varian • Rp 22.000",
  },
  {
    id: "act-3",
    dateLabel: "Hari Ini",
    time: "19:30",
    staffName: "Kasir Utama",
    staffRole: "Owner",
    category: "stok",
    title: "Update stok Kopi Susu Gula Aren",
    detail: "Penyesuaian manual: 18 → 42 pcs",
  },
  {
    id: "act-4",
    dateLabel: "Hari Ini",
    time: "18:05",
    staffName: "Budi Santoso",
    staffRole: "Kasir",
    category: "transaksi",
    title: "Transaksi #TRX-2411 selesai",
    detail: "Tunai • Rp 68.000 (4 item)",
  },
  {
    id: "act-5",
    dateLabel: "Hari Ini",
    time: "08:00",
    staffName: "Budi Santoso",
    staffRole: "Kasir",
    category: "sistem",
    title: "Login shift pagi",
    detail: "Kas awal Rp 200.000 • Perangkat POS-1",
  },
  {
    id: "act-6",
    dateLabel: "Kemarin",
    time: "21:40",
    staffName: "Siti Rahma",
    staffRole: "Supervisor",
    category: "sistem",
    title: "Tutup kasir shift malam",
    detail: "Total setoran tunai Rp 1.420.000",
  },
  {
    id: "act-7",
    dateLabel: "Kemarin",
    time: "16:18",
    staffName: "Siti Rahma",
    staffRole: "Supervisor",
    category: "stok",
    title: "Stok masuk Croissant Butter",
    detail: "Restock supplier: +30 pcs",
  },
  {
    id: "act-8",
    dateLabel: "Kemarin",
    time: "14:22",
    staffName: "Kasir Utama",
    staffRole: "Owner",
    category: "transaksi",
    title: "Transaksi #TRX-2398 selesai",
    detail: "Kartu • Rp 125.000 (5 item)",
  },
]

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
  if (role === "Admin") return "Owner"
  return role
}

export function PosStaffPerformanceView({
  users,
  onBack,
}: {
  users: PosUser[]
  onBack?: () => void
}) {
  const [activeTab, setActiveTab] = React.useState<PerformanceTab>("kinerja")
  const [period, setPeriod] = React.useState<PeriodFilter>("7d")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [staffFilter, setStaffFilter] = React.useState<string>("all")
  const [categoryFilter, setCategoryFilter] =
    React.useState<ActivityCategory>("all")

  const factor = period === "today" ? 1 : period === "7d" ? 6 : 22

  const performanceRows = React.useMemo(() => {
    const baseStats = [
      { tx: 24, omzet: 1420000, voidCount: 0, lastActive: "2 mnt lalu" },
      { tx: 19, omzet: 980000, voidCount: 1, lastActive: "15 mnt lalu" },
      { tx: 14, omzet: 760000, voidCount: 0, lastActive: "1 jam lalu" },
      { tx: 11, omzet: 540000, voidCount: 2, lastActive: "3 jam lalu" },
    ]
    return users
      .map((u, idx) => {
        const preset = baseStats[idx % baseStats.length]
        const txCount = preset.tx * factor
        const revenue = preset.omzet * factor
        const voidCount =
          preset.voidCount > 0
            ? Math.max(1, Math.round(preset.voidCount * (factor === 1 ? 1 : factor / 3)))
            : 0
        return {
          id: u.id,
          name: u.name,
          username: u.username,
          role: roleLabel(u.role),
          active: u.active,
          txCount,
          revenue,
          voidCount,
          lastActive: u.lastLogin || preset.lastActive,
        }
      })
      .sort((a, b) => b.revenue - a.revenue)
  }, [users, factor])

  const totals = React.useMemo(() => {
    const totalRevenue = performanceRows.reduce((s, r) => s + r.revenue, 0)
    const totalTx = performanceRows.reduce((s, r) => s + r.txCount, 0)
    const avgTx = totalTx > 0 ? Math.round(totalRevenue / totalTx) : 0
    return { totalRevenue, totalTx, avgTx }
  }, [performanceRows])

  const maxRevenue = Math.max(1, ...performanceRows.map((r) => r.revenue))

  const allActivities = React.useMemo(() => {
    const names = new Set(SAMPLE_ACTIVITIES.map((a) => a.staffName))
    const extra: StaffActivityItem[] = users
      .filter((u) => !names.has(u.name))
      .slice(0, 3)
      .map((u, idx) => ({
        id: `act-u-${u.id}`,
        dateLabel: "Hari Ini",
        time: `${12 + idx}:10`,
        staffName: u.name,
        staffRole: roleLabel(u.role),
        category: "sistem",
        title: "Akses perangkat kasir",
        detail: `Login sebagai ${roleLabel(u.role)}`,
      }))
    return [...extra, ...SAMPLE_ACTIVITIES]
  }, [users])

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
