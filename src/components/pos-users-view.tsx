import * as React from "react"
import { toast } from "sonner"
import { PageAppBar } from "@/components/page-app-bar"
import { ProBadge, ProUsageBar } from "@/components/pos-pro-gate"
import { DEFAULT_FREE_LIMITS } from "@/lib/pos-subscription"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  addStaffMemberInSupabase,
  deleteStaffMemberInSupabase,
  fetchStoreInviteCodeFromSupabase,
  regenerateInviteCodeInSupabase,
  updateStaffMemberInSupabase,
} from "@/lib/staff-service"
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_LIST,
  type PermissionKey,
  type PosUser,
  type RolePermissionsMap,
  type UserRole,
} from "@/lib/pos-users"
import { getPosMenuMeta } from "@/lib/pos-menu"
import { useI18n } from "@/hooks/use-app-lang"
import { cn } from "@/lib/utils"
import {
  CheckCircle2Icon,
  ChevronRightIcon,
  CopyIcon,
  CrownIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  MonitorIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SquarePenIcon,
  TicketIcon,
  Trash2Icon,
  UserCheckIcon,
  UserCogIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
  BarChart3Icon,
} from "lucide-react"

interface UserFormState {
  id?: string
  name: string
  username: string
  role: UserRole
  pin: string
  active: boolean
}

const EMPTY_USER_FORM: UserFormState = {
  name: "",
  username: "",
  role: "Karyawan",
  pin: "",
  active: true,
}

type RoleChipFilter = "all" | "owner" | "staff"

function generateInviteCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  let code = ""
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function roleDisplayLabel(
  role: UserRole,
  t: (idText: string, enText: string) => string
) {
  return role === "Owner" ? "Owner" : t("Karyawan", "Staff")
}

export function PosUsersView({
  storeId,
  inviteCode: propInviteCode,
  onInviteCodeChange,
  currentUserId,
  currentUserEmail,
  currentUserRole = "OWNER",
  users,
  setUsers,
  permissions,
  setPermissions,
  canUseMultiStaff = true,
  onOpenSubscription,
  onOpenPerformance,
  onBack,
}: {
  storeId?: string | null
  inviteCode?: string | null
  onInviteCodeChange?: (next: string) => void
  currentUserId?: string | null
  currentUserEmail?: string | null
  currentUserRole?: "OWNER" | "KARYAWAN"
  users: PosUser[]
  setUsers: React.Dispatch<React.SetStateAction<PosUser[]>>
  permissions: RolePermissionsMap
  setPermissions: React.Dispatch<React.SetStateAction<RolePermissionsMap>>
  canUseMultiStaff?: boolean
  onOpenSubscription?: () => void
  onOpenPerformance?: () => void
  onBack?: () => void
}) {
  const { lang, t } = useI18n()
  const [inviteCode, setInviteCode] = React.useState(propInviteCode ?? "")
  const [rbacRole, setRbacRole] = React.useState<"Karyawan" | "Owner">("Karyawan")
  const isCurrentUserOwner = currentUserRole === "OWNER"
  const [showInviteCode, setShowInviteCode] = React.useState(false)
  const [confirmRegenOpen, setConfirmRegenOpen] = React.useState(false)
  const [isMutating, setIsMutating] = React.useState(false)

  React.useEffect(() => {
    setInviteCode(propInviteCode ?? "")
  }, [propInviteCode])

  // Pastikan invite_code selalu terbaru dari tabel public.stores di Supabase
  React.useEffect(() => {
    if (!storeId) return
    let cancelled = false
    void fetchStoreInviteCodeFromSupabase(storeId).then((code) => {
      if (cancelled || code === null) return
      setInviteCode(code)
      onInviteCodeChange?.(code)
    })
    return () => {
      cancelled = true
    }
  }, [storeId, onInviteCodeChange])
  const [searchQuery, setSearchQuery] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<RoleChipFilter>("all")
  const [formOpen, setFormOpen] = React.useState(false)
  const [form, setForm] = React.useState<UserFormState>(EMPTY_USER_FORM)
  const [deleteTarget, setDeleteTarget] = React.useState<PosUser | null>(null)

  const currentSelfId = React.useMemo(() => {
    const emailLower = (currentUserEmail ?? "").trim().toLowerCase()
    const matched = users.find(
      (u) =>
        (currentUserId && (u.userId === currentUserId || u.id === currentUserId)) ||
        (emailLower && u.username.toLowerCase() === emailLower)
    )
    return matched?.id ?? null
  }, [users, currentUserId, currentUserEmail])

  const stats = React.useMemo(() => {
    const ownerCount = users.filter((u) => u.role === "Owner").length
    const staffCount = users.length - ownerCount
    return { total: users.length, ownerCount, staffCount }
  }, [users])

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter === "owner" && u.role !== "Owner") return false
      if (roleFilter === "staff" && u.role === "Owner") return false
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      )
    })
  }, [users, searchQuery, roleFilter])

  const handleCopyInvite = async () => {
    if (!inviteCode) {
      toast.info(
        t(
          "Belum ada kode undangan. Tekan Regenerate untuk membuat kode.",
          "No invite code yet. Tap Regenerate to create one."
        )
      )
      return
    }
    try {
      await navigator.clipboard.writeText(inviteCode)
      toast.success(t("Kode undangan disalin", "Invite code copied"))
    } catch {
      toast.error(t("Gagal menyalin kode", "Failed to copy code"))
    }
  }

  const handleRegenerateInvite = async () => {
    if (isMutating) return
    const next = generateInviteCode()
    setIsMutating(true)
    try {
      const res = await regenerateInviteCodeInSupabase(storeId, next)
      if (res.error) {
        toast.error(
          t(
            `Gagal memperbarui kode undangan: ${res.error}`,
            `Failed to update invite code: ${res.error}`
          )
        )
        return
      }
      setInviteCode(next)
      onInviteCodeChange?.(next)
      setConfirmRegenOpen(false)
      toast.success(
        t("Kode undangan toko diperbarui", "Store invite code updated")
      )
    } finally {
      setIsMutating(false)
    }
  }

  const openCreateForm = () => {
    if (!canUseMultiStaff && users.length >= DEFAULT_FREE_LIMITS.maxStaffMembers) {
      toast.info(
        t(
          "Paket Gratis maksimal 1 akun (Owner). Upgrade ke Pro untuk menambah karyawan.",
          "Free plan allows up to 1 account (Owner). Upgrade to Pro to add staff."
        )
      )
      onOpenSubscription?.()
      return
    }
    setForm(EMPTY_USER_FORM)
    setFormOpen(true)
  }

  const openEditForm = (user: PosUser) => {
    setForm({
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      pin: user.pin,
      active: user.active,
    })
    setFormOpen(true)
  }

  const handleSaveUser = async () => {
    if (isMutating) return
    if (form.id) {
      setIsMutating(true)
      try {
        const res = await updateStaffMemberInSupabase({
          storeId,
          memberId: form.id,
          role: form.role,
          active: form.active,
        })
        if (res.error) {
          toast.error(
            t(
              `Gagal memperbarui staf: ${res.error}`,
              `Failed to update staff: ${res.error}`
            )
          )
          return
        }
        setUsers((prev) =>
          prev.map((u) =>
            u.id === form.id ? { ...u, role: form.role, active: form.active } : u
          )
        )
        toast.success(
          t(`Data "${form.name}" diperbarui`, `"${form.name}" updated`)
        )
        setFormOpen(false)
      } finally {
        setIsMutating(false)
      }
    } else {
      const email = form.username.trim().toLowerCase()
      if (!email) {
        toast.error(
          t("Email pengguna wajib diisi", "User email is required")
        )
        return
      }
      const duplicate = users.find((u) => u.username.toLowerCase() === email)
      if (duplicate) {
        toast.error(
          t(
            `Email "${email}" sudah terdaftar`,
            `Email "${email}" is already registered`
          )
        )
        return
      }
      setIsMutating(true)
      try {
        const res = await addStaffMemberInSupabase({
          storeId,
          email,
          role: form.role,
        })
        if (res.error || !res.user) {
          toast.error(res.error || t("Gagal menambahkan staf", "Failed to add staff"))
          return
        }
        setUsers((prev) => [...prev, res.user!])
        toast.success(
          t(
            `"${res.user.name}" berhasil ditambahkan ke toko`,
            `"${res.user.name}" added to the store`
          )
        )
        setFormOpen(false)
      } finally {
        setIsMutating(false)
      }
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || isMutating) return
    setIsMutating(true)
    try {
      const res = await deleteStaffMemberInSupabase({
        storeId,
        memberId: deleteTarget.id,
      })
      if (res.error) {
        toast.error(
          t(
            `Gagal menghapus staf: ${res.error}`,
            `Failed to remove staff: ${res.error}`
          )
        )
        return
      }
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id))
      toast.success(
        t(`Staf "${deleteTarget.name}" dihapus`, `Staff "${deleteTarget.name}" removed`)
      )
      setDeleteTarget(null)
    } finally {
      setIsMutating(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-8 lg:px-6">
      <PageAppBar
        title={t("Staf & Tim Toko", "Staff & Store Team")}
        centerTitle
        backIcon="arrow"
        onBack={onBack}
        backAriaLabel={t("Kembali", "Back")}
        right={
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 dark:bg-muted dark:text-foreground">
            <ShieldCheckIcon className="size-3.5 text-[#6FA800] stroke-[2]" />
            <span className="hidden sm:inline">
              {currentUserRole === "OWNER"
                ? t("Pemilik Toko", "Store Owner")
                : t("Karyawan", "Staff")}
            </span>
            <span className="sm:hidden">
              {currentUserRole === "OWNER" ? "Owner" : t("Staf", "Staff")}
            </span>
          </span>
        }
      />

      {!canUseMultiStaff && (
        <ProUsageBar
          label={t("Kuota Akun Tim", "Team Account Quota")}
          current={users.length}
          max={DEFAULT_FREE_LIMITS.maxStaffMembers}
          onUpgrade={onOpenSubscription}
        />
      )}

      {/* Card: Kode Undangan Toko */}
      <div className="space-y-3 rounded-[18px] border border-neutral-100 bg-white p-4 dark:border-border dark:bg-card">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-[11px] border border-[#D4F08F]/60 bg-[#F2FBE0] text-[#6FA800] dark:border-lime-500/30 dark:bg-lime-500/15 dark:text-lime-400">
            <TicketIcon className="size-4.5 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[14px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Kode Undangan Toko", "Store Invite Code")}
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Bagikan ke karyawan saat bergabung",
                "Share with staff when joining"
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-[12px] bg-neutral-50 px-3.5 py-2.5 dark:bg-muted/50">
          <span
            className={cn(
              "font-mono text-[16px] font-bold text-neutral-950 dark:text-foreground",
              inviteCode ? "tracking-[0.26em] sm:tracking-[0.34em]" : "text-[13px] tracking-normal text-neutral-400",
              showInviteCode ? "select-all" : "select-none"
            )}
          >
            {!inviteCode
              ? t("Belum dibuat", "Not created")
              : showInviteCode
                ? inviteCode
                : "••••••••"}
          </span>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setShowInviteCode((prev) => !prev)}
              aria-label={
                showInviteCode
                  ? t("Sembunyikan kode undangan", "Hide invite code")
                  : t("Tampilkan kode undangan", "Show invite code")
              }
              title={
                showInviteCode
                  ? t("Sembunyikan kode", "Hide code")
                  : t("Tampilkan kode", "Show code")
              }
              className="flex size-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
            >
              {showInviteCode ? (
                <EyeOffIcon className="size-4 stroke-[1.9]" />
              ) : (
                <EyeIcon className="size-4 stroke-[1.9]" />
              )}
            </button>
            <button
              type="button"
              onClick={handleCopyInvite}
              aria-label={t("Salin kode undangan", "Copy invite code")}
              title={t("Salin kode", "Copy code")}
              className="flex size-8 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-200/60 hover:text-neutral-900 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent"
            >
              <CopyIcon className="size-4 stroke-[1.9]" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmRegenOpen(true)}
              aria-label={t("Buat ulang kode undangan", "Regenerate invite code")}
              title={t("Buat kode baru", "Generate new code")}
              className="ml-0.5 flex size-8 items-center justify-center rounded-lg border border-amber-200/70 bg-amber-50 text-amber-600 transition-colors hover:bg-amber-100 active:scale-95 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400 dark:hover:bg-amber-500/25"
            >
              <RefreshCwIcon className="size-3.5 stroke-[2.2]" />
            </button>
          </div>
        </div>
      </div>

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[19px] font-extrabold leading-none text-neutral-950 tabular-nums dark:text-foreground">
              {stats.total}
            </span>
            <UsersIcon className="size-4 text-neutral-400" />
          </div>
          <p className="mt-1.5 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Total Anggota", "Total Members")}
          </p>
        </div>

        <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[19px] font-extrabold leading-none text-neutral-950 tabular-nums dark:text-foreground">
              {stats.staffCount}
            </span>
            <UserCheckIcon className="size-4 text-neutral-400" />
          </div>
          <p className="mt-1.5 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
            {t("Kasir / Staf", "Cashier / Staff")}
          </p>
        </div>

        <div className="rounded-[16px] border border-neutral-100 bg-white px-3 py-2.5 dark:border-border dark:bg-card">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[19px] font-extrabold leading-none text-neutral-950 tabular-nums dark:text-foreground">
              {stats.ownerCount}
            </span>
            <CrownIcon className="size-4 text-neutral-400" />
          </div>
          <p className="mt-1.5 truncate text-[11px] font-medium text-neutral-500 dark:text-muted-foreground">
            Owner
          </p>
        </div>
      </div>

      {/* Shortcut ke Kinerja & Aktivitas Staf */}
      {onOpenPerformance && (
        <button
          type="button"
          onClick={onOpenPerformance}
          className="flex w-full items-center justify-between gap-3 rounded-[16px] border border-neutral-100 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#B5E354]/80 hover:bg-[#FAFEF2] dark:border-border dark:bg-card dark:hover:border-lime-500/40"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <BarChart3Icon className="size-4 shrink-0 text-[#6FA800] stroke-[2]" />
            <span className="truncate text-[13px] font-semibold text-neutral-900 dark:text-foreground">
              {t("Lihat Kinerja & Aktivitas Staf", "View Staff Performance & Activity")}
            </span>
          </div>
          <ChevronRightIcon className="size-4 shrink-0 text-neutral-400" />
        </button>
      )}

      {/* Search Bar */}
      <div className="relative w-full">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t(
            "Cari nama atau username...",
            "Search name or username..."
          )}
          className="h-11 rounded-[14px] border-neutral-200/80 bg-white pr-9 pl-10 text-sm dark:border-border dark:bg-card"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label={t("Hapus pencarian", "Clear search")}
            className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 active:scale-95 dark:hover:bg-muted dark:hover:text-foreground"
          >
            <XIcon className="size-3.5 stroke-[2.2]" />
          </button>
        )}
      </div>

      {/* Role Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: t("Semua", "All") },
          { id: "owner", label: "Owner" },
          { id: "staff", label: t("Kasir / Karyawan", "Cashier / Staff") },
        ].map((chip) => {
          const isActive = roleFilter === chip.id
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setRoleFilter(chip.id as RoleChipFilter)}
              className={cn(
                "h-9 rounded-full px-4 text-[12.5px] font-bold transition-all active:scale-95",
                isActive
                  ? "bg-neutral-950 text-white dark:bg-foreground dark:text-background"
                  : "border border-neutral-200/80 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-border dark:bg-card dark:text-muted-foreground"
              )}
            >
              {chip.label}
            </button>
          )
        })}
      </div>

      {/* Tombol Tambah Staf Baru */}
      {(() => {
        const staffLocked =
          !canUseMultiStaff && users.length >= DEFAULT_FREE_LIMITS.maxStaffMembers
        return (
          <button
            type="button"
            onClick={openCreateForm}
            className={cn(
              "flex h-11 w-full items-center justify-center gap-2 rounded-[14px] text-[14px] font-bold transition-colors active:scale-[0.99]",
              staffLocked
                ? "border border-amber-300/80 bg-amber-50 text-amber-800 hover:bg-amber-100/70 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                : "bg-[#A3E60D] text-neutral-950 hover:bg-[#95D60A]"
            )}
          >
            {staffLocked ? (
              <LockIcon className="size-4 stroke-[2.2]" />
            ) : (
              <UserPlusIcon className="size-4 stroke-[2.2]" />
            )}
            <span>{t("Tambah Staf Baru", "Add New Staff")}</span>
            {staffLocked && <ProBadge />}
          </button>
        )
      })()}

      {/* Daftar Card Staf */}
      {filteredUsers.length === 0 ? (
        <div className="rounded-[18px] border border-dashed border-neutral-200 bg-white py-10 text-center text-sm text-muted-foreground dark:border-border dark:bg-card">
          {t(
            "Tidak ada staf yang cocok dengan pencarian.",
            "No staff match your search."
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredUsers.map((user) => {
            const isCurrentOwner = user.id === currentSelfId
            const isOwner = user.role === "Owner"
            const isSupervisor = false

            return (
              <div
                key={user.id}
                className="space-y-2.5 rounded-[18px] border border-neutral-100 bg-white p-3.5 transition-all duration-150 hover:border-neutral-200 dark:border-border dark:bg-card dark:hover:border-border/80"
              >
                {/* Baris Info Utama */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[13px] font-bold text-neutral-700 dark:bg-muted dark:text-foreground">
                      {getInitials(user.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[14.5px] font-bold text-neutral-950 dark:text-foreground">
                          {user.name}
                        </p>
                        {isCurrentOwner && (
                          <span className="rounded-md bg-[#F2FBE0] px-1.5 py-0.5 text-[10px] font-semibold text-[#3F6212] dark:bg-lime-500/20 dark:text-lime-300">
                            {t("Anda", "You")}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[12px] text-neutral-500 dark:text-muted-foreground">
                        {user.username}
                      </p>
                    </div>
                  </div>

                  {/* Role Badge */}
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      isOwner
                        ? "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300"
                        : isSupervisor
                          ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    )}
                  >
                    {isOwner ? (
                      <ShieldCheckIcon className="size-3 stroke-[2]" />
                    ) : (
                      <MonitorIcon className="size-3 stroke-[2]" />
                    )}
                    <span>{roleDisplayLabel(user.role, t)}</span>
                  </span>
                </div>

                {/* Baris Status + Aksi */}
                <div className="flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 dark:border-border">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[11.5px] font-medium",
                      user.active
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-neutral-500 dark:text-muted-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        user.active ? "bg-emerald-500" : "bg-neutral-400"
                      )}
                    />
                    {user.active
                      ? t("Aktif", "Active")
                      : t("Nonaktif", "Inactive")}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(user)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[12px] font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 active:scale-95 dark:text-muted-foreground dark:hover:bg-accent dark:hover:text-foreground"
                    >
                      <SquarePenIcon className="size-3.5 stroke-[1.9]" />
                      <span>{t("Edit", "Edit")}</span>
                    </button>
                    {!isCurrentOwner && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(user)}
                        className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[12px] font-semibold text-[#EF4444] transition-colors hover:bg-red-50 active:scale-95 dark:text-red-400 dark:hover:bg-red-500/15"
                      >
                        <Trash2Icon className="size-3.5 stroke-[1.9]" />
                        <span>{t("Hapus", "Delete")}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pengaturan Hak Akses per Level (RBAC) */}
      <section className="space-y-3 rounded-[22px] border border-neutral-100 bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)] dark:border-border dark:bg-card">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F2FBE0] text-[#5C8F00] dark:bg-lime-500/15 dark:text-lime-400">
              <ShieldCheckIcon className="size-4.5 stroke-[2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
                  {t("Pembatasan Akses per Level", "Role-Based Access Control")}
                </h3>
                {!canUseMultiStaff && <ProBadge />}
              </div>
              <p className="mt-0.5 text-[12px] text-neutral-500 dark:text-muted-foreground">
                {t(
                  "Atur halaman dan fitur yang dapat diakses oleh setiap level pengguna di toko ini.",
                  "Configure which pages and features each user role can access in this store."
                )}
              </p>
            </div>
          </div>

          {isCurrentUserOwner && rbacRole === "Karyawan" && (
            <button
              type="button"
              onClick={() => {
                setPermissions((prev) => ({
                  ...prev,
                  Karyawan: { ...DEFAULT_ROLE_PERMISSIONS.Karyawan },
                }))
                toast.success(
                  t(
                    "Hak akses Karyawan dikembalikan ke default",
                    "Staff permissions reset to default"
                  )
                )
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-neutral-200/80 bg-white px-2.5 text-[11.5px] font-semibold text-neutral-700 transition-colors hover:bg-neutral-50 active:scale-95 dark:border-border dark:bg-muted/40 dark:text-foreground dark:hover:bg-accent"
            >
              <RefreshCwIcon className="size-3.5" />
              <span>{t("Reset Default", "Reset Default")}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-neutral-100 p-1 dark:bg-muted">
          <button
            type="button"
            onClick={() => setRbacRole("Karyawan")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-[10px] py-2 text-[12.5px] font-bold transition-all",
              rbacRole === "Karyawan"
                ? "bg-white text-neutral-950 shadow-xs dark:bg-card dark:text-foreground"
                : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
            )}
          >
            <MonitorIcon className="size-3.5 stroke-[2]" />
            <span>{t("Karyawan", "Staff")}</span>
          </button>
          <button
            type="button"
            onClick={() => setRbacRole("Owner")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-[10px] py-2 text-[12.5px] font-bold transition-all",
              rbacRole === "Owner"
                ? "bg-white text-neutral-950 shadow-xs dark:bg-card dark:text-foreground"
                : "text-neutral-500 hover:text-neutral-900 dark:text-muted-foreground"
            )}
          >
            <CrownIcon className="size-3.5 stroke-[2]" />
            <span>Owner</span>
          </button>
        </div>

        {rbacRole === "Owner" && (
          <div className="flex items-center gap-2 rounded-[14px] border border-[#D7F09A] bg-[#F6FDEA] px-3 py-2 text-[12px] font-medium text-[#3F6212] dark:border-lime-500/30 dark:bg-lime-500/10 dark:text-lime-300">
            <ShieldIcon className="size-4 shrink-0" />
            <span>
              {t(
                "Owner selalu memiliki akses penuh ke seluruh halaman dan fitur agar toko tidak terkunci.",
                "Owners always have full access to all pages and features so the store cannot be locked out."
              )}
            </span>
          </div>
        )}

        {!canUseMultiStaff && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#A3E60D]/40 bg-[#131C26] px-3.5 py-2.5 text-white">
            <div className="flex items-center gap-2 text-[12px] text-neutral-200">
              <CrownIcon className="size-4 shrink-0 text-[#A3E60D]" />
              <span>
                {t(
                  "Custom RBAC & multi-karyawan tersedia di paket Pro.",
                  "Custom RBAC & multi-staff are available on the Pro plan."
                )}
              </span>
            </div>
            {onOpenSubscription && (
              <button
                type="button"
                onClick={onOpenSubscription}
                className="rounded-lg bg-[#A3E60D] px-2.5 py-1 text-[11px] font-extrabold text-neutral-950 transition-colors hover:bg-[#95D60A]"
              >
                {t("Upgrade", "Upgrade")}
              </button>
            )}
          </div>
        )}

        <div className="divide-y divide-neutral-100 rounded-[16px] border border-neutral-100 dark:divide-border dark:border-border">
          {PERMISSION_LIST.map((item) => {
            const enabled =
              rbacRole === "Owner"
                ? true
                : Boolean(permissions[rbacRole]?.[item.key])
            const canToggle =
              isCurrentUserOwner && canUseMultiStaff && rbacRole === "Karyawan"
            const togglePermission = (key: PermissionKey) => {
              if (!canToggle) return
              setPermissions((prev) => {
                const nextValue = !prev[rbacRole]?.[key]
                return {
                  ...prev,
                  [rbacRole]: {
                    ...prev[rbacRole],
                    [key]: nextValue,
                  },
                }
              })
            }

            return (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-neutral-950 dark:text-foreground">
                    {lang === "EN" ? item.labelEn : item.label}
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-neutral-500 dark:text-muted-foreground">
                    {lang === "EN" ? item.descriptionEn : item.description}
                  </p>
                  {item.menus && item.menus.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {item.menus.map((menuId) => (
                        <span
                          key={menuId}
                          className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600 dark:bg-muted dark:text-muted-foreground"
                        >
                          {getPosMenuMeta(menuId, lang).title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  disabled={!canToggle}
                  onClick={() => togglePermission(item.key)}
                  className={cn(
                    "relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
                    enabled
                      ? "bg-[#8BD100]"
                      : "bg-neutral-200 dark:bg-neutral-700",
                    canToggle ? "cursor-pointer" : "cursor-not-allowed opacity-60"
                  )}
                >
                  <span
                    className={cn(
                      "inline-block size-4.5 rounded-full bg-white shadow-xs transition-transform",
                      enabled ? "translate-x-5.5" : "translate-x-1"
                    )}
                  />
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* Drawer Tambah / Edit Staf */}
      <Drawer open={formOpen} onOpenChange={setFormOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-1 text-left">
            <div className="flex items-center gap-2.5">
              {form.id ? (
                <UserCogIcon className="size-4.5 shrink-0 text-neutral-500 stroke-[1.9]" />
              ) : (
                <UserPlusIcon className="size-4.5 shrink-0 text-neutral-500 stroke-[1.9]" />
              )}
              <DrawerTitle className="text-[16px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
                {form.id
                  ? t("Edit Data Staf", "Edit Staff")
                  : t("Tambah Staf Baru", "Add New Staff")}
              </DrawerTitle>
            </div>
            <DrawerDescription className="text-[12px] text-neutral-500 dark:text-muted-foreground">
              {form.id
                ? t(
                    `Sesuaikan peran atau status untuk ${form.name}`,
                    `Adjust role or status for ${form.name}`
                  )
                : t(
                    "Undang anggota tim yang sudah terdaftar di POS System",
                    "Invite a team member already registered in POS System"
                  )}
            </DrawerDescription>
          </DrawerHeader>

          <div className="space-y-3.5 px-5 py-3">
            {/* Mode Tambah: Input Email */}
            {!form.id && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="staff-email"
                  className="text-[12px] font-semibold text-neutral-700 dark:text-foreground"
                >
                  {t("Email Pengguna", "User Email")}
                </Label>
                <div className="relative">
                  <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
                  <Input
                    id="staff-email"
                    type="email"
                    value={form.username}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, username: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveUser()
                    }}
                    placeholder={t("karyawan@example.com", "staff@example.com")}
                    className="h-10 rounded-[12px] border-neutral-200/80 pl-10 text-sm dark:border-border"
                  />
                </div>
              </div>
            )}

            {/* Peran / Hak Akses */}
            <div className="space-y-1.5">
              <Label className="text-[12px] font-semibold text-neutral-700 dark:text-foreground">
                {t("Peran / Hak Akses", "Role / Access")}
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, role: "Karyawan" }))
                  }
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-colors active:scale-[0.99]",
                    form.role !== "Owner"
                      ? "border-[#9AD914] bg-[#F8FDF0] dark:border-lime-500/50 dark:bg-lime-500/10"
                      : "border-neutral-200/80 bg-white hover:bg-neutral-50 dark:border-border dark:bg-muted/20"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <MonitorIcon
                      className={cn(
                        "size-4 shrink-0 stroke-[1.9]",
                        form.role !== "Owner"
                          ? "text-[#5C8F00] dark:text-lime-400"
                          : "text-neutral-400"
                      )}
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-[12.5px] font-semibold leading-tight",
                          form.role !== "Owner"
                            ? "text-neutral-950 dark:text-foreground"
                            : "text-neutral-600 dark:text-muted-foreground"
                        )}
                      >
                        {t("Karyawan", "Staff")}
                      </p>
                      {!form.id && (
                        <p className="mt-0.5 truncate text-[10.5px] text-neutral-400">
                          {t("Kasir & penjualan", "Cashier & sales")}
                        </p>
                      )}
                    </div>
                  </div>
                  {form.role !== "Owner" && (
                    <CheckCircle2Icon className="size-4 shrink-0 text-[#6FA800] dark:text-lime-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, role: "Owner" }))}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-colors active:scale-[0.99]",
                    form.role === "Owner"
                      ? "border-[#9AD914] bg-[#F8FDF0] dark:border-lime-500/50 dark:bg-lime-500/10"
                      : "border-neutral-200/80 bg-white hover:bg-neutral-50 dark:border-border dark:bg-muted/20"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ShieldIcon
                      className={cn(
                        "size-4 shrink-0 stroke-[1.9]",
                        form.role === "Owner"
                          ? "text-[#5C8F00] dark:text-lime-400"
                          : "text-neutral-400"
                      )}
                    />
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-[12.5px] font-semibold leading-tight",
                          form.role === "Owner"
                            ? "text-neutral-950 dark:text-foreground"
                            : "text-neutral-600 dark:text-muted-foreground"
                        )}
                      >
                        Owner
                      </p>
                      {!form.id && (
                        <p className="mt-0.5 truncate text-[10.5px] text-neutral-400">
                          {t("Kelola toko penuh", "Full store access")}
                        </p>
                      )}
                    </div>
                  </div>
                  {form.role === "Owner" && (
                    <CheckCircle2Icon className="size-4 shrink-0 text-[#6FA800] dark:text-lime-400" />
                  )}
                </button>
              </div>
            </div>

            {/* Mode Edit: Status Akun */}
            {form.id && (
              <div className="space-y-1.5">
                <Label className="text-[12px] font-semibold text-neutral-700 dark:text-foreground">
                  {t("Status Akun", "Account Status")}
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, active: true }))
                    }
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-colors active:scale-[0.99]",
                      form.active
                        ? "border-emerald-400/80 bg-emerald-50/40 dark:border-emerald-500/50 dark:bg-emerald-500/10"
                        : "border-neutral-200/80 bg-white hover:bg-neutral-50 dark:border-border dark:bg-muted/20"
                    )}
                  >
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-neutral-900 dark:text-foreground">
                      <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                      {t("Aktif", "Active")}
                    </span>
                    {form.active && (
                      <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, active: false }))
                    }
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-colors active:scale-[0.99]",
                      !form.active
                        ? "border-amber-400/80 bg-amber-50/40 dark:border-amber-500/50 dark:bg-amber-500/10"
                        : "border-neutral-200/80 bg-white hover:bg-neutral-50 dark:border-border dark:bg-muted/20"
                    )}
                  >
                    <span className="flex items-center gap-2 text-[12.5px] font-semibold text-neutral-900 dark:text-foreground">
                      <span className="size-1.5 shrink-0 rounded-full bg-amber-500" />
                      {t("Pending", "Pending")}
                    </span>
                    {!form.active && (
                      <CheckCircle2Icon className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <DrawerFooter className="flex-row gap-2 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-[12px] text-[13px] font-semibold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              onClick={handleSaveUser}
              className="h-10 flex-[1.2] rounded-[12px] bg-[#A3E60D] text-[13px] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              {form.id
                ? t("Simpan Perubahan", "Save Changes")
                : t("Tambahkan Staf", "Add Staff")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Hapus Staf */}
      <Drawer
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[17px] font-extrabold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Hapus Staf?", "Remove Staff?")}
            </DrawerTitle>
            <DrawerDescription className="text-[13px] text-neutral-500 dark:text-muted-foreground">
              {t("Akun ", "Account ")}
              <span className="font-bold text-neutral-900 dark:text-foreground">
                {deleteTarget?.name}
              </span>{" "}
              {t(
                "akan dihapus dari daftar tim toko.",
                "will be removed from the store team."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2.5 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1 rounded-[14px] font-bold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              onClick={confirmDelete}
              className="h-11 flex-1 rounded-[14px] bg-[#EF4444] font-bold text-white hover:bg-[#DC2626]"
            >
              {t("Ya, Hapus", "Yes, Remove")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Konfirmasi Buat Ulang Kode Undangan */}
      <Drawer open={confirmRegenOpen} onOpenChange={setConfirmRegenOpen}>
        <DrawerContent className="sm:mx-auto sm:max-w-md sm:border-x">
          <DrawerHeader className="px-5 pt-4 pb-2 text-left">
            <DrawerTitle className="text-[16px] font-bold tracking-tight text-neutral-950 dark:text-foreground">
              {t("Buat Kode Undangan Baru?", "Generate New Invite Code?")}
            </DrawerTitle>
            <DrawerDescription className="text-[12.5px] text-neutral-500 dark:text-muted-foreground">
              {t(
                "Kode undangan lama tidak akan bisa digunakan lagi oleh karyawan baru yang belum bergabung.",
                "The old invite code will no longer work for new staff who have not joined yet."
              )}
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2 px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 flex-1 rounded-[12px] text-[13px] font-semibold"
                />
              }
            >
              {t("Batal", "Cancel")}
            </DrawerClose>
            <Button
              type="button"
              onClick={handleRegenerateInvite}
              className="h-10 flex-1 rounded-[12px] bg-[#A3E60D] text-[13px] font-bold text-neutral-950 hover:bg-[#95D60A]"
            >
              {t("Ya, Buat Baru", "Yes, Generate New")}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
