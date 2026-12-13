import * as React from "react"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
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
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_LIST,
  type PermissionKey,
  type PosUser,
  type RolePermissionsMap,
  type UserRole,
} from "@/lib/pos-users"
import {
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserXIcon,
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
  role: "Kasir",
  pin: "",
  active: true,
}

const ROLES: UserRole[] = ["Kasir", "Supervisor", "Admin"]

function roleBadgeVariant(
  role: UserRole
): "default" | "secondary" | "outline" {
  switch (role) {
    case "Admin":
      return "default"
    case "Supervisor":
      return "secondary"
    case "Kasir":
      return "outline"
  }
}

export function PosUsersView({
  users,
  setUsers,
  permissions,
  setPermissions,
}: {
  users: PosUser[]
  setUsers: React.Dispatch<React.SetStateAction<PosUser[]>>
  permissions: RolePermissionsMap
  setPermissions: React.Dispatch<React.SetStateAction<RolePermissionsMap>>
}) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<string>("Semua")
  const [revealedPins, setRevealedPins] = React.useState<Record<string, boolean>>(
    {}
  )

  const [formOpen, setFormOpen] = React.useState(false)
  const [form, setForm] = React.useState<UserFormState>(EMPTY_USER_FORM)

  const stats = React.useMemo(() => {
    const activeCount = users.filter((u) => u.active).length
    const adminCount = users.filter((u) => u.active && u.role === "Admin").length
    return {
      total: users.length,
      activeCount,
      adminCount,
    }
  }, [users])

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== "Semua" && u.role !== roleFilter) return false
      if (!q) return true
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      )
    })
  }, [users, searchQuery, roleFilter])

  const openCreateForm = () => {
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

  const handleSaveUser = () => {
    const name = form.name.trim()
    const username = form.username.trim().toLowerCase()
    const pin = form.pin.trim()

    if (!name) {
      toast.error("Nama lengkap wajib diisi")
      return
    }
    if (!username) {
      toast.error("Username wajib diisi")
      return
    }
    if (!/^\d{4,6}$/.test(pin)) {
      toast.error("PIN harus terdiri dari 4 sampai 6 digit angka")
      return
    }
    const duplicateUsername = users.some(
      (u) => u.username.toLowerCase() === username && u.id !== form.id
    )
    if (duplicateUsername) {
      toast.error(`Username "${username}" sudah digunakan`)
      return
    }

    if (form.id) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === form.id
            ? { ...u, name, username, role: form.role, pin, active: form.active }
            : u
        )
      )
      toast.success(`Data pengguna "${name}" diperbarui`)
    } else {
      const newUser: PosUser = {
        id: `usr-${Date.now()}`,
        name,
        username,
        role: form.role,
        pin,
        active: form.active,
        lastLogin: "Belum pernah login",
      }
      setUsers((prev) => [newUser, ...prev])
      toast.success(`Pengguna "${name}" (${form.role}) ditambahkan`)
    }

    setFormOpen(false)
  }

  const toggleUserActive = (user: PosUser) => {
    if (
      user.active &&
      user.role === "Admin" &&
      users.filter((u) => u.active && u.role === "Admin").length <= 1
    ) {
      toast.error("Minimal harus ada 1 akun Admin yang aktif")
      return
    }
    const nextActive = !user.active
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, active: nextActive } : u))
    )
    toast.info(
      nextActive
        ? `Akun "${user.name}" diaktifkan`
        : `Akun "${user.name}" dinonaktifkan`
    )
  }

  const togglePermission = (role: UserRole, key: PermissionKey) => {
    if (role === "Admin") return
    setPermissions((prev) => ({
      ...prev,
      [role]: {
        ...prev[role],
        [key]: !prev[role][key],
      },
    }))
    toast.success(`Hak akses peran ${role} diperbarui`)
  }

  const resetDefaultPermissions = () => {
    setPermissions(DEFAULT_ROLE_PERMISSIONS)
    toast.info("Matriks hak akses dikembalikan ke default")
  }

  return (
    <div className="space-y-4 px-4 lg:px-6">
      {/* Ringkasan Pengguna & Peran */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pengguna Aktif</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.activeCount} / {stats.total} Akun
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akun Admin Aktif</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {stats.adminCount} Admin
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Keamanan Otorisasi</CardDescription>
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRoundIcon className="size-4 text-primary" />
              PIN Kasir & Supervisor (4–6 Digit)
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Tab Pengguna & Matriks Hak Akses */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheckIcon className="size-4 text-primary" />
            Hak Akses & Manajemen Pengguna
          </CardTitle>
          <CardDescription>
            Kelola akun kasir/supervisor/admin beserta batasan izin tiap peran
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="users">
            <TabsList>
              <TabsTrigger value="users">
                Daftar Pengguna ({users.length})
              </TabsTrigger>
              <TabsTrigger value="rbac">Matriks Hak Akses (RBAC)</TabsTrigger>
            </TabsList>

            {/* Tab 1: Daftar Pengguna */}
            <TabsContent value="users" className="space-y-4 pt-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:max-w-xs">
                    <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama atau username..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    value={roleFilter}
                    onValueChange={(v) => {
                      if (v) setRoleFilter(v)
                    }}
                  >
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Semua">Semua Peran</SelectItem>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button size="sm" onClick={openCreateForm}>
                  <PlusIcon className="size-4" />
                  Tambah Pengguna
                </Button>
              </div>

              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Nama</TableHead>
                      <TableHead>Username</TableHead>
                      <TableHead>Peran</TableHead>
                      <TableHead>PIN</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Terakhir Login</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="h-24 text-center text-muted-foreground"
                        >
                          Tidak ada pengguna yang cocok.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredUsers.map((user) => {
                        const isPinShown = Boolean(revealedPins[user.id])
                        return (
                          <TableRow key={user.id}>
                            <TableCell className="font-medium">
                              {user.name}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {user.username}
                            </TableCell>
                            <TableCell>
                              <Badge variant={roleBadgeVariant(user.role)}>
                                {user.role}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5 font-mono text-xs">
                                <span>
                                  {isPinShown
                                    ? user.pin
                                    : "•".repeat(user.pin.length)}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="size-6"
                                  onClick={() =>
                                    setRevealedPins((prev) => ({
                                      ...prev,
                                      [user.id]: !prev[user.id],
                                    }))
                                  }
                                >
                                  {isPinShown ? (
                                    <EyeOffIcon className="size-3.5" />
                                  ) : (
                                    <EyeIcon className="size-3.5" />
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={user.active ? "secondary" : "outline"}
                              >
                                {user.active ? "Aktif" : "Nonaktif"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {user.lastLogin}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8"
                                  title="Edit pengguna"
                                  onClick={() => openEditForm(user)}
                                >
                                  <PencilIcon className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8"
                                  title={
                                    user.active
                                      ? "Nonaktifkan akun"
                                      : "Aktifkan akun"
                                  }
                                  onClick={() => toggleUserActive(user)}
                                >
                                  {user.active ? (
                                    <UserXIcon className="size-4 text-destructive" />
                                  ) : (
                                    <UserCheckIcon className="size-4 text-emerald-600" />
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* Tab 2: Matriks Hak Akses (RBAC) */}
            <TabsContent value="rbac" className="space-y-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  Centang fitur yang diizinkan untuk peran Kasir dan Supervisor.
                  Peran Admin selalu memiliki akses penuh.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetDefaultPermissions}
                >
                  <RotateCcwIcon className="size-4" />
                  Reset Default
                </Button>
              </div>

              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead>Fitur / Izin Akses</TableHead>
                      <TableHead className="w-28 text-center">Kasir</TableHead>
                      <TableHead className="w-28 text-center">
                        Supervisor
                      </TableHead>
                      <TableHead className="w-28 text-center">Admin</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {PERMISSION_LIST.map((perm) => (
                      <TableRow key={perm.key}>
                        <TableCell>
                          <div className="font-medium">{perm.label}</div>
                          <div className="text-xs text-muted-foreground">
                            {perm.description}
                          </div>
                        </TableCell>
                        {ROLES.map((role) => (
                          <TableCell key={role} className="text-center">
                            <div className="flex justify-center">
                              <Checkbox
                                checked={permissions[role][perm.key]}
                                disabled={role === "Admin"}
                                onCheckedChange={() =>
                                  togglePermission(role, perm.key)
                                }
                              />
                            </div>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Sheet Tambah / Edit Pengguna */}
      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {form.id ? "Edit Pengguna" : "Tambah Pengguna Baru"}
            </SheetTitle>
            <SheetDescription>
              Atur identitas, peran, dan PIN otorisasi pengguna lokal.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-4 px-4">
            <div className="space-y-1.5">
              <Label htmlFor="usr-name">Nama Lengkap</Label>
              <Input
                id="usr-name"
                value={form.name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                }
                placeholder="Contoh: Dimas Pratama"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="usr-username">Username</Label>
              <Input
                id="usr-username"
                value={form.username}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, username: e.target.value }))
                }
                className="font-mono"
                placeholder="Contoh: dimas.kasir"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Peran (Role)</Label>
              <Select
                value={form.role}
                onValueChange={(val) => {
                  if (val === "Kasir" || val === "Supervisor" || val === "Admin") {
                    setForm((prev) => ({ ...prev, role: val }))
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kasir">Kasir</SelectItem>
                  <SelectItem value="Supervisor">Supervisor</SelectItem>
                  <SelectItem value="Admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="usr-pin">PIN Otorisasi (4–6 digit angka)</Label>
              <Input
                id="usr-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={form.pin}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    pin: e.target.value.replace(/\D/g, ""),
                  }))
                }
                className="font-mono tracking-widest"
                placeholder="••••"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={form.active}
                onCheckedChange={(c) =>
                  setForm((prev) => ({ ...prev, active: Boolean(c) }))
                }
              />
              <span>Akun aktif (dapat login ke POS)</span>
            </label>
          </div>

          <SheetFooter className="pt-2">
            <Button className="w-full" onClick={handleSaveUser}>
              {form.id ? "Simpan Perubahan" : "Tambah Pengguna"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
